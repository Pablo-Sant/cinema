import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { randomUUID } from 'crypto';
import { PrismaService } from 'src/prisma/prisma.service';
import { SeatReservationStoreService } from './seat-reservation-store.service';

export interface SeatReservation {
  showtime_id: string;
  seat_ids: string[];
  expires_at: Date;
  socket_id: string;
  reservation_uuid: string;
  user_id?: string;
  company_id: string;
}

interface ReservationInput {
  showtimeId: string;
  seatIds: string[];
  companyId: string;
  userId: string;
  socketId?: string;
}

@Injectable()
export class SeatReservationsService {
  private readonly reservationMinutes = 15;
  private readonly availableStatusNames = ['Disponível', 'Disponivel', 'Livre'];

  constructor(
    private readonly prisma: PrismaService,
    private readonly reservationStore: SeatReservationStoreService,
  ) {}

  async reserve(input: ReservationInput): Promise<SeatReservation> {
    const seatIds = [...new Set(input.seatIds)];
    if (seatIds.length === 0 || seatIds.length !== input.seatIds.length) {
      throw new BadRequestException(
        'Informe uma lista não vazia de assentos sem duplicatas.',
      );
    }

    const showtime = await this.prisma.showtime_schedule.findFirst({
      where: {
        id: input.showtimeId,
        cinema_complexes: { company_id: input.companyId, active: true },
      },
      select: {
        id: true,
        room_id: true,
        start_time: true,
        session_status: { select: { name: true } },
      },
    });
    if (!showtime) {
      throw new NotFoundException('Sessão não encontrada.');
    }
    if (showtime.start_time <= new Date()) {
      throw new BadRequestException('A sessão já começou.');
    }
    if (showtime.session_status?.name !== 'Aberta para Vendas') {
      throw new ConflictException('A sessão não está aberta para vendas.');
    }

    const currentReservation = await this.reservationStore.findUserReservation(
      input.userId,
      input.showtimeId,
    );
    if (currentReservation) {
      if (currentReservation.company_id !== input.companyId) {
        throw new ForbiddenException('Reserva pertence a outra empresa.');
      }
      if (this.sameSeatSet(currentReservation.seat_ids, seatIds)) {
        return currentReservation;
      }
      throw new ConflictException(
        'Você já possui uma reserva ativa para esta sessão. Libere-a antes de selecionar outros assentos.',
      );
    }

    const seats = await this.prisma.seats.findMany({
      where: {
        id: { in: seatIds },
        room_id: showtime.room_id,
        active: { not: false },
      },
      select: { id: true },
    });
    if (seats.length !== seatIds.length) {
      throw new BadRequestException(
        'Um ou mais assentos não pertencem à sala desta sessão ou estão inativos.',
      );
    }

    const availableStatuses = await this.prisma.seat_status.findMany({
      where: {
        company_id: input.companyId,
        name: { in: this.availableStatusNames },
      },
      select: { id: true },
    });
    if (availableStatuses.length === 0) {
      throw new NotFoundException(
        'Status de assento disponível não configurado para esta empresa.',
      );
    }

    const reservedStatus = await this.prisma.seat_status.findUnique({
      where: {
        company_id_name: {
          company_id: input.companyId,
          name: 'Reservado',
        },
      },
      select: { id: true },
    });
    if (!reservedStatus) {
      throw new NotFoundException(
        'Status de reserva não configurado para esta empresa.',
      );
    }

    const reservationUuid = randomUUID();
    const expiresAt = new Date(
      Date.now() + this.reservationMinutes * 60 * 1000,
    );
    const lockResult = await this.reservationStore.tryAcquireSeatLocks({
      showtimeId: input.showtimeId,
      seatIds,
      reservationUuid,
      expiresAt,
    });
    if (!lockResult.acquired) {
      throw new ConflictException(
        `Assento(s) ${lockResult.conflictingSeatIds.join(', ')} não está(ão) disponível(is) no momento.`,
      );
    }

    const availableStatusIds = availableStatuses.map((status) => status.id);
    let databaseReservationCreated = false;
    try {
      await this.prisma.$transaction(async (tx) => {
        const now = new Date();
        const currentSeats = await tx.session_seat_status.findMany({
          where: {
            showtime_id: input.showtimeId,
            seat_id: { in: seatIds },
          },
          include: { seat_status: { select: { name: true } } },
        });

        if (currentSeats.length !== seatIds.length) {
          throw new ConflictException(
            'Um ou mais assentos não estão configurados para esta sessão.',
          );
        }

        const unavailable = currentSeats.find((seat) => {
          const statusName = this.normalize(seat.seat_status.name);
          const isPermanentlyUnavailable =
            seat.sale_id !== null ||
            statusName.includes('bloque') ||
            statusName === 'vendido' ||
            statusName === 'ocupado';
          const hasActiveReservation =
            seat.reservation_uuid !== null &&
            seat.expiration_date !== null &&
            seat.expiration_date > now;
          const canBeClaimed =
            availableStatusIds.includes(seat.status) ||
            (seat.status === reservedStatus.id &&
              seat.reservation_uuid !== null &&
              seat.expiration_date !== null &&
              seat.expiration_date <= now);

          return (
            isPermanentlyUnavailable || hasActiveReservation || !canBeClaimed
          );
        });

        if (unavailable) {
          throw new ConflictException(
            `Assento ${unavailable.seat_id} não está disponível.`,
          );
        }

        const updateResult = await tx.session_seat_status.updateMany({
          where: {
            showtime_id: input.showtimeId,
            seat_id: { in: seatIds },
            sale_id: null,
            OR: [
              {
                status: { in: availableStatusIds },
                OR: [
                  { reservation_uuid: null },
                  { expiration_date: null },
                  { expiration_date: { lte: now } },
                ],
              },
              ...(reservedStatus
                ? [
                    {
                      status: reservedStatus.id,
                      reservation_uuid: { not: null },
                      expiration_date: { lte: now },
                    },
                  ]
                : []),
            ],
          },
          data: {
            status: reservedStatus.id,
            reservation_uuid: reservationUuid,
            reservation_date: now,
            expiration_date: expiresAt,
          },
        });

        if (updateResult.count !== seatIds.length) {
          throw new ConflictException(
            'Não foi possível reservar todos os assentos. Atualize o mapa e tente novamente.',
          );
        }
      });
      databaseReservationCreated = true;

      const reservation: SeatReservation = {
        showtime_id: input.showtimeId,
        seat_ids: seatIds,
        expires_at: expiresAt,
        socket_id: input.socketId ?? '',
        reservation_uuid: reservationUuid,
        user_id: input.userId,
        company_id: input.companyId,
      };
      await this.reservationStore.saveReservation(reservation);
      return reservation;
    } catch (error) {
      if (databaseReservationCreated) {
        try {
          await this.releaseDatabaseReservation(
            input.showtimeId,
            seatIds,
            reservationUuid,
            input.companyId,
          );
        } catch {
          // The hold still expires in the database even if cleanup is unavailable.
        }
      }
      await this.reservationStore.releaseSeatLocks(
        input.showtimeId,
        seatIds,
        reservationUuid,
      );
      throw error;
    }
  }

  async findForCustomer(
    showtimeId: string,
    companyId: string,
    userId: string,
  ): Promise<SeatReservation | null> {
    const reservation = await this.reservationStore.findUserReservation(
      userId,
      showtimeId,
    );
    if (!reservation) {
      return null;
    }
    if (
      reservation.company_id !== companyId ||
      reservation.user_id !== userId
    ) {
      throw new ForbiddenException('Reserva pertence a outro cliente.');
    }
    if (reservation.expires_at <= new Date()) {
      return null;
    }
    return reservation;
  }

  async releaseForCustomer(
    showtimeId: string,
    companyId: string,
    userId: string,
  ): Promise<{ released: boolean; reservation_uuid?: string }> {
    const reservation = await this.findForCustomer(
      showtimeId,
      companyId,
      userId,
    );
    if (!reservation) {
      return { released: false };
    }

    const availableStatus = await this.findAvailableStatus(companyId);
    await this.releaseDatabaseReservation(
      reservation.showtime_id,
      reservation.seat_ids,
      reservation.reservation_uuid,
      companyId,
      availableStatus.id,
    );
    await this.reservationStore.removeReservation({
      reservationUuid: reservation.reservation_uuid,
      userId,
      showtimeId,
    });
    await this.reservationStore.releaseSeatLocks(
      reservation.showtime_id,
      reservation.seat_ids,
      reservation.reservation_uuid,
    );

    return {
      released: true,
      reservation_uuid: reservation.reservation_uuid,
    };
  }

  async clearAfterSale(input: {
    reservationUuid: string;
    showtimeId: string;
    seatIds: string[];
    userId?: string;
  }): Promise<void> {
    const storedReservation = await this.reservationStore.findReservation(
      input.reservationUuid,
    );
    await this.reservationStore.removeReservation({
      reservationUuid: input.reservationUuid,
      userId: input.userId ?? storedReservation?.user_id,
      showtimeId: input.showtimeId,
    });
    await this.reservationStore.releaseSeatLocks(
      input.showtimeId,
      input.seatIds,
      input.reservationUuid,
    );
  }

  private async findAvailableStatus(companyId: string) {
    const statuses = await this.prisma.seat_status.findMany({
      where: {
        company_id: companyId,
        name: { in: this.availableStatusNames },
      },
      select: { id: true, name: true },
    });
    const status = this.availableStatusNames
      .map((name) => statuses.find((item) => item.name === name))
      .find(Boolean);
    if (!status) {
      throw new NotFoundException(
        'Status de assento disponível não configurado para esta empresa.',
      );
    }
    return status;
  }

  private async releaseDatabaseReservation(
    showtimeId: string,
    seatIds: string[],
    reservationUuid: string,
    companyId: string,
    availableStatusId?: string,
  ) {
    const availableStatus = availableStatusId
      ? { id: availableStatusId }
      : await this.findAvailableStatus(companyId);
    await this.prisma.session_seat_status.updateMany({
      where: {
        showtime_id: showtimeId,
        seat_id: { in: seatIds },
        reservation_uuid: reservationUuid,
        sale_id: null,
      },
      data: {
        status: availableStatus.id,
        reservation_uuid: null,
        reservation_date: null,
        expiration_date: null,
      },
    });
  }

  private sameSeatSet(left: string[], right: string[]) {
    return (
      left.length === right.length &&
      left.every((seatId) => right.includes(seatId))
    );
  }

  private normalize(value: string) {
    return value
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .trim();
  }
}
