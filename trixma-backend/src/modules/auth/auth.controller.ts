import { Body, Controller, Get, Post, UseGuards } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { AuthService } from './auth.service';
import { SignupDto } from './dto/signup.dto';
import { LoginDto } from './dto/login.dto';
import { CurrentUser } from '../../common/decorators/current-user.decorator';

@Controller('auth')
export class AuthController {
  constructor(private auth: AuthService) {}

  @Post('signup')
  signup(@Body() dto: SignupDto) {
    return this.auth.signup(dto);
  }

  @Post('login')
  login(@Body() dto: LoginDto) {
    return this.auth.login(dto);
  }

  // Mobile axios interceptor calls this on 401 with the stored refresh token.
  // Returns a fresh access+refresh pair (refresh is rotated on every hit).
  @Post('refresh')
  refresh(@Body() body: { refresh_token?: string }) {
    return this.auth.refresh(body?.refresh_token ?? '');
  }

  // Sign-out endpoint — revokes the refresh token server-side. The mobile
  // client wipes local state regardless of the response.
  @Post('logout')
  logout(@Body() body: { refresh_token?: string }) {
    return this.auth.logout(body?.refresh_token);
  }

  @Get('me')
  @UseGuards(AuthGuard(['jwt', 'api-token']))
  me(@CurrentUser() user: any) {
    return user;
  }
}
