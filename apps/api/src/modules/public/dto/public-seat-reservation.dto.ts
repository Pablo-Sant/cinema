import { createZodDto } from 'nestjs-zod';
import { z } from 'zod';

export const PublicSeatReservationSchema = z.object({
  conversation_id: z.string().uuid(),
  seat_codes: z
    .array(z.string().trim().min(2).max(10))
    .min(1)
    .refine(
      (seatCodes) =>
        new Set(seatCodes.map((seatCode) => seatCode.toUpperCase())).size ===
        seatCodes.length,
      'Não repita o mesmo assento.',
    ),
  confirmed: z.literal(true),
});

export class PublicSeatReservationDto extends createZodDto(
  PublicSeatReservationSchema,
) {}

export const PublicSeatReservationReleaseSchema = z.object({
  conversation_id: z.string().uuid(),
});

export class PublicSeatReservationReleaseDto extends createZodDto(
  PublicSeatReservationReleaseSchema,
) {}
