import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseBoolPipe,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { ProductsService } from './products.service';
import { CreateProductDto } from './dto/create-product.dto';
import { UpdateProductDto } from './dto/update-product.dto';
import { AdjustStockDto } from './dto/adjust-stock.dto';
import { CurrentUser } from '../../common/decorators/current-user.decorator';

@Controller('products')
@UseGuards(AuthGuard(['jwt', 'api-token']))
export class ProductsController {
  constructor(private products: ProductsService) {}

  @Post()
  create(@CurrentUser() user: any, @Body() dto: CreateProductDto) {
    return this.products.create(user.id, dto);
  }

  @Get()
  list(
    @CurrentUser() user: any,
    @Query('includeInactive', new ParseBoolPipe({ optional: true })) includeInactive?: boolean,
  ) {
    return this.products.list(user.id, includeInactive ?? false);
  }

  // Must come before `:id` so the literal segment matches first
  // (otherwise ParseUUIDPipe rejects "low-stock").
  @Get('low-stock')
  listLowStock(@CurrentUser() user: any) {
    return this.products.listLowStock(user.id);
  }

  @Get(':id')
  getOne(
    @CurrentUser() user: any,
    @Param('id', new ParseUUIDPipe()) id: string,
  ) {
    return this.products.getOne(user.id, id);
  }

  @Post(':id/stock-adjust')
  adjustStock(
    @CurrentUser() user: any,
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: AdjustStockDto,
  ) {
    return this.products.adjustStock(user.id, id, dto.delta);
  }

  @Patch(':id')
  update(
    @CurrentUser() user: any,
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: UpdateProductDto,
  ) {
    return this.products.update(user.id, id, dto);
  }

  @Delete(':id')
  remove(
    @CurrentUser() user: any,
    @Param('id', new ParseUUIDPipe()) id: string,
  ) {
    return this.products.remove(user.id, id);
  }
}
