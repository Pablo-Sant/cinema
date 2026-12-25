import { BadRequestException, ConflictException } from '@nestjs/common';
import { PrismaService } from 'src/prisma/prisma.service';
import { SeatReservationStoreService } from './seat-reservation-store.service';
import { SeatReservationsService } from './seat-reservations.service';

describe('SeatReservationsService', () => {
  let service: SeatReservationsService;
  let prisma: jest.Mocked<PrismaService>;
  let reservationStore: jest.Mocked<SeatReservationStoreService>;
  let sessionSeatFindMany: jest.Mock;
  let sessionSeatUpdateMany: jest.Mock;

  beforeEach(() => {
    sessionSeatFindMany = jest.fn();
    sessionSeatUpdateMany = jest.fn();

    prisma = {
      showtime_schedule: { findFirst: jest.fn() },
      seats: { findMany: jest.fn() },
      seat_status: {
        findMany: jest.fn(),
        findUnique: jest.fn(),
      },
      session_seat_status: {
        updateMany: sessionSeatUpdateMany,
      },
      $transaction: jest.fn(),
    } as unknown as jest.Mocked<PrismaService>;

    reservationStore = {
      findUserReservation: jest.fn().mockResolvedValue(null),
      findReservation: jest.fn().mockResolvedValue(null),
      tryAcquireSeatLocks: jest.fn().mockResolvedValue({ acquired: true }),
      saveReservation: jest.fn().mockResolvedValue(undefined),
      removeReservation: jest.fn().mockResolvedValue(undefined),
      releaseSeatLocks: jest.fn().mockResolvedValue(undefined),
    } as unknown as jest.Mocked<SeatReservationStoreService>;

    service = new SeatReservationsService(prisma, reservationStore);
  });

  it('rejects empty or duplicate seat selections before acquiring locks', async () => {
    await expect(
      service.reserve({
        showtimeId: 'show-1',
        seatIds: [],
        companyId: 'company-1',
        userId: 'identity-1',
      }),
    ).rejects.toThrow(BadRequestException);
    await expect(
      service.reserve({
        showtimeId: 'show-1',
        seatIds: ['seat-1', 'seat-1'],
        companyId: 'company-1',
        userId: 'identity-1',
      }),
    ).rejects.toThrow(BadRequestException);

    expect(reservationStore.tryAcquireSeatLocks).not.toHaveBeenCalled();
  });

  it('creates an expiring reservation for available seats', async () => {
    (prisma.showtime_schedule.findFirst as jest.Mock).mockResolvedValue({
      id: 'show-1',
      room_id: 'room-1',
      start_time: new Date(Date.now() + 60_000),
      session_status: { name: 'Aberta para Vendas' },
    });
    (prisma.seats.findMany as jest.Mock).mockResolvedValue([
      { id: 'seat-1' },
      { id: 'seat-2' },
    ]);
    (prisma.seat_status.findMany as jest.Mock).mockResolvedValue([
      { id: 'available-status', name: 'Disponível' },
    ]);
    (prisma.seat_status.findUnique as jest.Mock).mockResolvedValue({
      id: 'reserved-status',
    });
    sessionSeatFindMany.mockResolvedValue([
      {
        seat_id: 'seat-1',
        status: 'available-status',
        seat_status: { name: 'Disponível' },
        sale_id: null,
        reservation_uuid: null,
        expiration_date: null,
      },
      {
        seat_id: 'seat-2',
        status: 'available-status',
        seat_status: { name: 'Disponível' },
        sale_id: null,
        reservation_uuid: null,
        expiration_date: null,
      },
    ]);
    sessionSeatUpdateMany.mockResolvedValue({ count: 2 });
    (prisma.$transaction as jest.Mock).mockImplementation(async (callback) =>
      callback({
        session_seat_status: {
          findMany: sessionSeatFindMany,
          updateMany: sessionSeatUpdateMany,
        },
      }),
    );

    const result = await service.reserve({
      showtimeId: 'show-1',
      seatIds: ['seat-1', 'seat-2'],
      companyId: 'company-1',
      userId: 'identity-1',
    });

    expect(result).toEqual(
      expect.objectContaining({
        showtime_id: 'show-1',
        seat_ids: ['seat-1', 'seat-2'],
        user_id: 'identity-1',
        company_id: 'company-1',
      }),
    );
    expect(result.expires_at.getTime()).toBeGreaterThan(Date.now());
    expect(reservationStore.saveReservation).toHaveBeenCalledWith(result);
    expect(sessionSeatUpdateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          status: 'reserved-status',
          reservation_uuid: result.reservation_uuid,
        }),
      }),
    );
  });

  it('does not reserve administratively blocked seats', async () => {
    (prisma.showtime_schedule.findFirst as jest.Mock).mockResolvedValue({
      id: 'show-1',
      room_id: 'room-1',
      start_time: new Date(Date.now() + 60_000),
      session_status: { name: 'Aberta para Vendas' },
    });
    (prisma.seats.findMany as jest.Mock).mockResolvedValue([{ id: 'seat-1' }]);
    (prisma.seat_status.findMany as jest.Mock).mockResolvedValue([
      { id: 'available-status', name: 'Disponível' },
    ]);
    (prisma.seat_status.findUnique as jest.Mock).mockResolvedValue({
      id: 'reserved-status',
    });
    sessionSeatFindMany.mockResolvedValue([
      {
        seat_id: 'seat-1',
        status: 'blocked-status',
        seat_status: { name: 'Bloqueado' },
        sale_id: null,
        reservation_uuid: null,
        expiration_date: null,
      },
    ]);
    (prisma.$transaction as jest.Mock).mockImplementation(async (callback) =>
      callback({
        session_seat_status: {
          findMany: sessionSeatFindMany,
          updateMany: sessionSeatUpdateMany,
        },
      }),
    );

    await expect(
      service.reserve({
        showtimeId: 'show-1',
        seatIds: ['seat-1'],
        companyId: 'company-1',
        userId: 'identity-1',
      }),
    ).rejects.toThrow(ConflictException);

    expect(sessionSeatUpdateMany).not.toHaveBeenCalled();
    expect(reservationStore.releaseSeatLocks).toHaveBeenCalled();
    expect(reservationStore.saveReservation).not.toHaveBeenCalled();
  });

  it('clears the Redis reservation and seat locks after checkout succeeds', async () => {
    reservationStore.findReservation.mockResolvedValue({
      showtime_id: 'show-1',
      seat_ids: ['seat-1'],
      expires_at: new Date(Date.now() + 60_000),
      socket_id: 'socket-1',
      reservation_uuid: 'reservation-1',
      user_id: 'identity-1',
      company_id: 'company-1',
    });

    await service.clearAfterSale({
      reservationUuid: 'reservation-1',
      showtimeId: 'show-1',
      seatIds: ['seat-1'],
      userId: 'identity-1',
    });

    expect(reservationStore.removeReservation).toHaveBeenCalledWith({
      reservationUuid: 'reservation-1',
      userId: 'identity-1',
      showtimeId: 'show-1',
    });
    expect(reservationStore.releaseSeatLocks).toHaveBeenCalledWith(
      'show-1',
      ['seat-1'],
      'reservation-1',
    );
  });
});
