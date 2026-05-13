import { Module } from '@nestjs/common';
import { PassportModule } from '@nestjs/passport';
import { ApiTokensController } from './api-tokens.controller';
import { ApiTokensService } from './api-tokens.service';
import { ApiTokenStrategy } from './api-token.strategy';

@Module({
  imports: [PassportModule],
  controllers: [ApiTokensController],
  providers: [ApiTokensService, ApiTokenStrategy],
  exports: [ApiTokenStrategy],
})
export class ApiTokensModule {}
