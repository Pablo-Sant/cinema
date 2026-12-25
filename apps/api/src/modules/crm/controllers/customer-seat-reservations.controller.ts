import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Post,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { CustomerGuard } from 'src/common/guards/customer.guard';
import { JwtAuthGuard } from 'src/common/guards/jwt-auth.guard';
import { ParseEntityIdPipe } from 'src/common/pipes/parse-entity-id.pipe';
import { CustomerSeatReservationsService } from '../services/customer-seat-reservations.service';
import { CreateCustomerSeatReservationDto } from '../dto/customer-seat-reservation.dto';

@ApiTags('Customer Seat Reservations')
@ApiBearerAuth()
@Controller({ path: 'customer/seat-reservations', version: '1' })
@UseGuards(JwtAuthGuard, CustomerGuard)
export class CustomerSeatReservationsController {
  constructor(private readonly service: CustomerSeatReservationsService) {}

  @Post()
  @ApiOperation({
    summary: 'Reservar assentos para uma sessão',
    description:
      'Cria uma reserva temporária de até 20 assentos por 15 minutos. A mesma chamada pode ser repetida com os mesmos assentos e retorna a reserva ativa.',
  })
  create(@Body() dto: CreateCustomerSeatReservationDto) {
    return this.service.create(dto);
  }

  @Get('showtimes/:showtimeId')
  @ApiOperation({ summary: 'Consultar minha reserva ativa para uma sessão' })
  findForShowtime(@Param('showtimeId', ParseEntityIdPipe) showtimeId: string) {
    return this.service.findForShowtime(showtimeId);
  }

  @Delete('showtimes/:showtimeId')
  @ApiOperation({ summary: 'Liberar minha reserva de uma sessão' })
  releaseForShowtime(
    @Param('showtimeId', ParseEntityIdPipe) showtimeId: string,
  ) {
    return this.service.releaseForShowtime(showtimeId);
  }
}
