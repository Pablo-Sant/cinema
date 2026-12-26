import {
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { ClsService } from 'nestjs-cls';
import { PrismaService } from 'src/prisma/prisma.service';
import { SeatReservationsService } from 'src/modules/sales/services/seat-reservations.service';
import { CreateCustomerSeatReservationDto } from '../dto/customer-seat-reservation.dto';

@Injectable()
export class CustomerSeatReservationsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly cls: ClsService,
    private readonly reservations: SeatReservationsService,
  ) {}

  async create(dto: CreateCustomerSeatReservationDto) {
    const context = await this.getContext(dto.tenant_slug);
    const reservation = await this.reservations.reserve({
      showtimeId: dto.showtime_id,
      seatIds: dto.seat_ids,
      companyId: context.companyId,
      userId: context.identityId,
    });

    return this.mapReservation(reservation);
  }

  async findForShowtime(showtimeId: string) {
    const context = await this.getContext();
    const reservation = await this.reservations.findForCustomer(
      showtimeId,
      context.companyId,
      context.identityId,
    );
    return reservation ? this.mapReservation(reservation) : null;
  }

  async releaseForShowtime(showtimeId: string) {
    const context = await this.getContext();
    return this.reservations.releaseForCustomer(
      showtimeId,
      context.companyId,
      context.identityId,
    );
  }

  private async getContext(requestedTenantSlug?: string) {
    const companyId = this.cls.get<string>('companyId');
    const customerId = this.cls.get<string>('customerId');
    if (!companyId || !customerId) {
      throw new ForbiddenException('Contexto do cliente não encontrado.');
    }

    const [company, customer] = await Promise.all([
      this.prisma.companies.findFirst({
        where: { id: companyId, active: true, suspended: false },
        select: { tenant_slug: true },
      }),
      this.prisma.customers.findFirst({
        where: { id: customerId, active: true, blocked: false },
        select: { identity_id: true },
      }),
    ]);

    if (!company || !customer?.identity_id) {
      throw new NotFoundException('Cliente ou empresa não encontrados.');
    }
    if (
      (requestedTenantSlug && requestedTenantSlug !== company.tenant_slug) ||
      (this.cls.get<string>('tenantSlug') &&
        this.cls.get<string>('tenantSlug') !== company.tenant_slug)
    ) {
      throw new ForbiddenException('A reserva pertence a outro tenant.');
    }

    return { companyId, identityId: customer.identity_id };
  }

  private mapReservation(reservation: {
    showtime_id: string;
    seat_ids: string[];
    expires_at: Date;
    reservation_uuid: string;
  }) {
    return {
      showtime_id: reservation.showtime_id,
      seat_ids: reservation.seat_ids,
      reservation_uuid: reservation.reservation_uuid,
      expires_at: reservation.expires_at.toISOString(),
    };
  }
}
