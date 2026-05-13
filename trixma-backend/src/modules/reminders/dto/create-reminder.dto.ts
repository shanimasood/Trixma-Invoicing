import {
  IsBoolean,
  IsEnum,
  IsInt,
  IsOptional,
  Max,
  Min,
} from 'class-validator';
import { ReminderKind } from '@prisma/client';

export class CreateReminderDto {
  @IsEnum(ReminderKind)
  kind: ReminderKind;

  @IsInt()
  @Min(1)
  @Max(365)
  daysOffset: number;

  @IsOptional()
  @IsBoolean()
  active?: boolean;
}
