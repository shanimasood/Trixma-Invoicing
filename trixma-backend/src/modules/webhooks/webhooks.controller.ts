import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { WebhooksService } from './webhooks.service';
import { CreateWebhookDto, WEBHOOK_EVENTS } from './dto/create-webhook.dto';
import { UpdateWebhookDto } from './dto/update-webhook.dto';
import { CurrentUser } from '../../common/decorators/current-user.decorator';

@Controller('webhooks')
@UseGuards(AuthGuard(['jwt', 'api-token']))
export class WebhooksController {
  constructor(private webhooks: WebhooksService) {}

  // Convenience for the UI: surface the canonical event-name list so we
  // don't hard-code the enum in two places.
  @Get('events')
  events() {
    return WEBHOOK_EVENTS;
  }

  @Get()
  list(@CurrentUser() user: any) {
    return this.webhooks.list(user.id);
  }

  @Post()
  create(@CurrentUser() user: any, @Body() dto: CreateWebhookDto) {
    return this.webhooks.create(user.id, dto);
  }

  @Patch(':id')
  update(
    @CurrentUser() user: any,
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: UpdateWebhookDto,
  ) {
    return this.webhooks.update(user.id, id, dto);
  }

  @Delete(':id')
  remove(
    @CurrentUser() user: any,
    @Param('id', new ParseUUIDPipe()) id: string,
  ) {
    return this.webhooks.remove(user.id, id);
  }
}
