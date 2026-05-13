import {
  ArrayMinSize,
  IsArray,
  IsBoolean,
  IsIn,
  IsOptional,
  IsString,
  IsUrl,
  MaxLength,
  MinLength,
} from 'class-validator';

export const WEBHOOK_EVENTS = [
  'invoice.created',
  'invoice.sent',
  'invoice.viewed',
  'invoice.paid',
  'invoice.overdue',
  'invoice.status_changed',
  'payment.recorded',
] as const;

export class CreateWebhookDto {
  @IsString()
  @MinLength(1)
  @MaxLength(120)
  name: string;

  @IsUrl({ require_protocol: true, require_tld: false }, { message: 'URL must include http:// or https://' })
  @MaxLength(500)
  url: string;

  @IsArray()
  @ArrayMinSize(1)
  @IsIn(WEBHOOK_EVENTS as unknown as string[], { each: true })
  events: string[];

  @IsOptional()
  @IsBoolean()
  active?: boolean;
}
