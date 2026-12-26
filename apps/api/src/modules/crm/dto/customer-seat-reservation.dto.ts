import { createZodDto } from 'nestjs-zod';
import { z } from 'zod';

export const CreateCustomerSeatReservationSchema = z.object({
  tenant_slug: z.string().min(1),
  showtime_id: z.string().min(1),
  seat_ids: z.array(z.string().min(1)).min(1).max(20),
});

export class CreateCustomerSeatReservationDto extends createZodDto(
  CreateCustomerSeatReservationSchema,
) {}
