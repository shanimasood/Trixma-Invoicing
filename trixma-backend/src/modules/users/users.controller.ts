import { Body, Controller, Get, Patch, UseGuards } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { UsersService } from './users.service';
import { UpdateMeDto } from './dto/update-me.dto';
import { CurrentUser } from '../../common/decorators/current-user.decorator';

@Controller('me')
@UseGuards(AuthGuard(['jwt', 'api-token']))
export class UsersController {
  constructor(private users: UsersService) {}

  @Get()
  me(@CurrentUser() user: any) {
    return user;
  }

  @Patch()
  update(@CurrentUser() user: any, @Body() dto: UpdateMeDto) {
    return this.users.update(user.id, dto);
  }
}
