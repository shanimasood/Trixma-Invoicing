import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
  UseGuards,
} from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { ApiTokensService } from './api-tokens.service';
import { CreateApiTokenDto } from './dto/create-api-token.dto';
import { CurrentUser } from '../../common/decorators/current-user.decorator';

// API tokens are managed only via JWT (mobile app) — you can't create another
// API token using an API token, to avoid lateral privilege escalation.
@Controller('api-tokens')
@UseGuards(AuthGuard('jwt'))
export class ApiTokensController {
  constructor(private apiTokens: ApiTokensService) {}

  @Get()
  list(@CurrentUser() user: any) {
    return this.apiTokens.list(user.id);
  }

  @Post()
  create(@CurrentUser() user: any, @Body() dto: CreateApiTokenDto) {
    return this.apiTokens.create(user.id, dto);
  }

  @Delete(':id')
  revoke(
    @CurrentUser() user: any,
    @Param('id', new ParseUUIDPipe()) id: string,
  ) {
    return this.apiTokens.revoke(user.id, id);
  }
}
