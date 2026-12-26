import {
  Body,
  Controller,
  Delete,
  HttpCode,
  HttpStatus,
  Param,
  Post,
} from '@nestjs/common';
import {
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { Public } from 'src/common/decorators/public.decorator';
import { WriteThrottle } from 'src/common/decorators/auth-throttle.decorator';
import { ParseEntityIdPipe } from 'src/common/pipes/parse-entity-id.pipe';
import {
  PublicSeatReservationDto,
  PublicSeatReservationReleaseDto,
} from '../dto/public-seat-reservation.dto';
import { PublicSeatReservationsService } from '../services/public-seat-reservations.service';

@ApiTags('Public Seat Reservations')
@Controller({ path: 'public/showtimes', version: '1' })
export class PublicSeatReservationsController {
  constructor(
    private readonly publicSeatReservations: PublicSeatReservationsService,
  ) {}

  @Post(':id/reservations')
  @Public()
  @WriteThrottle()
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({
    summary: 'Reservar assentos de uma sessão para a conversa atual',
    description:
      'Cria uma reserva temporária de 15 minutos após confirmação explícita. O identificador da conversa serve como identidade temporária até a etapa de login.',
  })
  @ApiResponse({ status: 201, description: 'Assentos reservados temporariamente.' })
  @ApiResponse({ status: 409, description: 'Um ou mais assentos deixaram de estar disponíveis.' })
  async reserve(
    @Param('id', ParseEntityIdPipe) showtimeId: string,
    @Body() dto: PublicSeatReservationDto,
  ) {
    return this.publicSeatReservations.reserve({
      showtimeId,
      conversationId: dto.conversation_id,
      seatCodes: dto.seat_codes,
    });
  }

  @Delete(':id/reservations')
  @Public()
  @WriteThrottle()
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Liberar a reserva ativa desta conversa' })
  @ApiResponse({ status: 200, description: 'Resultado da liberação da reserva.' })
  async release(
    @Param('id', ParseEntityIdPipe) showtimeId: string,
    @Body() dto: PublicSeatReservationReleaseDto,
  ) {
    return this.publicSeatReservations.release({
      showtimeId,
      conversationId: dto.conversation_id,
    });
  }
}
