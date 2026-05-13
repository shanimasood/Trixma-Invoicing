import {
  IsBoolean,
  IsEnum,
  IsInt,
  IsOptional,
  Max,
  Min,
} from 'class-validator';
import { ReminderKind } from '@prisma/client';

export class UpdateReminderDto {
  @IsOptional()
  @IsEnum(ReminderKind)
  kind?: ReminderKind;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(365)
  daysOffset?: number;

  @IsOptional()
  @IsBoolean()
  active?: boolean;
}
