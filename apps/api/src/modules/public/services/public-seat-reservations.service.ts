import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from 'src/prisma/prisma.service';
import { SeatReservationsService } from 'src/modules/sales/services/seat-reservations.service';

@Injectable()
export class PublicSeatReservationsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly seatReservations: SeatReservationsService,
  ) {}

  async reserve(input: {
    showtimeId: string;
    conversationId: string;
    seatCodes: string[];
  }) {
    const showtime = await this.prisma.showtime_schedule.findFirst({
      where: {
        id: input.showtimeId,
        cinema_complexes: { active: true },
      },
      select: {
        id: true,
        room_id: true,
        cinema_complexes: { select: { company_id: true, active: true } },
      },
    });
    if (!showtime?.cinema_complexes.active) {
      throw new NotFoundException('Sessão não encontrada ou indisponível.');
    }

    const company = await this.prisma.companies.findFirst({
      where: {
        id: showtime.cinema_complexes.company_id,
        active: true,
        suspended: false,
      },
      select: { id: true },
    });
    if (!company) {
      throw new NotFoundException('Sessão não encontrada ou indisponível.');
    }

    const requestedCodes = input.seatCodes.map((code) => code.trim().toUpperCase());
    const seats = await this.prisma.seats.findMany({
      where: {
        room_id: showtime.room_id,
        active: { not: false },
        seat_code: { in: requestedCodes, mode: 'insensitive' },
      },
      select: { id: true, seat_code: true },
    });
    const seatByCode = new Map(
      seats.map((seat) => [seat.seat_code.toUpperCase(), seat]),
    );
    const selectedSeats = requestedCodes.map((code) => seatByCode.get(code));
    if (selectedSeats.some((seat) => !seat)) {
      const missingCodes = requestedCodes.filter((code) => !seatByCode.has(code));
      throw new BadRequestException(
        `Assento(s) não encontrado(s) nesta sala: ${missingCodes.join(', ')}.`,
      );
    }

    const reservation = await this.seatReservations.reserve({
      showtimeId: showtime.id,
      seatIds: selectedSeats.map((seat) => seat!.id),
      companyId: company.id,
      userId: input.conversationId,
    });

    return {
      showtime_id: reservation.showtime_id,
      seat_codes: selectedSeats.map((seat) => seat!.seat_code),
      reservation_uuid: reservation.reservation_uuid,
      expires_at: reservation.expires_at,
    };
  }

  async release(input: { showtimeId: string; conversationId: string }) {
    const showtime = await this.prisma.showtime_schedule.findFirst({
      where: {
        id: input.showtimeId,
        cinema_complexes: { active: true },
      },
      select: {
        id: true,
        cinema_complexes: { select: { company_id: true } },
      },
    });
    if (!showtime) {
      throw new NotFoundException('Sessão não encontrada.');
    }

    const company = await this.prisma.companies.findFirst({
      where: {
        id: showtime.cinema_complexes.company_id,
        active: true,
        suspended: false,
      },
      select: { id: true },
    });
    if (!company) {
      throw new NotFoundException('Sessão não encontrada.');
    }

    return this.seatReservations.releaseForCustomer(
      showtime.id,
      company.id,
      input.conversationId,
    );
  }
}
