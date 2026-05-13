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
import { ClientsService } from './clients.service';
import { CreateClientDto } from './dto/create-client.dto';
import { UpdateClientDto } from './dto/update-client.dto';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { PortalService } from '../portal/portal.service';

@Controller('clients')
@UseGuards(AuthGuard(['jwt', 'api-token']))
export class ClientsController {
  constructor(
    private clients: ClientsService,
    private portal: PortalService,
  ) {}

  @Post()
  create(@CurrentUser() user: any, @Body() dto: CreateClientDto) {
    return this.clients.create(user.id, dto);
  }

  @Get()
  list(@CurrentUser() user: any) {
    return this.clients.list(user.id);
  }

  @Get(':id')
  getOne(
    @CurrentUser() user: any,
    @Param('id', new ParseUUIDPipe()) id: string,
  ) {
    return this.clients.getOne(user.id, id);
  }

  @Patch(':id')
  update(
    @CurrentUser() user: any,
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: UpdateClientDto,
  ) {
    return this.clients.update(user.id, id, dto);
  }

  @Delete(':id')
  remove(
    @CurrentUser() user: any,
    @Param('id', new ParseUUIDPipe()) id: string,
  ) {
    return this.clients.remove(user.id, id);
  }

  // Sends a setup-link email to the client and flips portalEnabled on.
  @Post(':id/portal-invite')
  invitePortal(
    @CurrentUser() user: any,
    @Param('id', new ParseUUIDPipe()) id: string,
  ) {
    return this.portal.sendInvitation(user.id, id);
  }

  // Disables the portal and wipes the password — the client can no longer log in.
  @Post(':id/portal-disable')
  disablePortal(
    @CurrentUser() user: any,
    @Param('id', new ParseUUIDPipe()) id: string,
  ) {
    return this.portal.disable(user.id, id);
  }
}
