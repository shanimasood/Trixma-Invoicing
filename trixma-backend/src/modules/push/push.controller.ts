import {
  Body,
  Controller,
  Delete,
  Param,
  Post,
  UseGuards,
} from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { PushService } from './push.service';
import { RegisterPushTokenDto } from './dto/register-push-token.dto';
import { CurrentUser } from '../../common/decorators/current-user.decorator';

@Controller('push-tokens')
@UseGuards(AuthGuard(['jwt', 'api-token']))
export class PushController {
  constructor(private push: PushService) {}

  @Post()
  register(@CurrentUser() user: any, @Body() dto: RegisterPushTokenDto) {
    return this.push.register(user.id, dto);
  }

  @Delete(':token')
  unregister(@CurrentUser() user: any, @Param('token') token: string) {
    return this.push.unregister(user.id, token);
  }
}
