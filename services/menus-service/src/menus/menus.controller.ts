import { BadRequestException, Body, Controller, Delete, Get, HttpCode, Param, Patch, Post, Query, UseGuards, UseInterceptors } from '@nestjs/common';
import { ApiBearerAuth, ApiQuery, ApiTags } from '@nestjs/swagger';
import { Roles } from '../common/decorators/roles.decorator';
import { InternalKeyGuard } from '../common/guards/internal-key.guard';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { ParseObjectIdPipe } from '../common/pipes/parse-object-id.pipe';
import { Section } from './menu-item.schema';
import { CreateMenuItemDto, QuoteDto, QuoteLineDto, UpdateMenuItemDto } from './menus.dto';
import { MenusService } from './menus.service';
import { ParseSectionPipe } from './parse-section.pipe';
import { PriceLabelInterceptor } from './price-label.interceptor';

@ApiTags('menus')
@Controller('menus')
@UseInterceptors(PriceLabelInterceptor)
export class MenusController {
  constructor(private readonly menus: MenusService) {}

  @Get('restaurant/:slug')
  @ApiQuery({ name: 'section', required: false, example: 'mains' })
  forRestaurant(@Param('slug') slug: string, @Query('section', ParseSectionPipe) section?: Section) {
    return this.menus.forRestaurant(slug, section);
  }

  @Get('search')
  search(@Query('q') q: string) {
    if (!q || q.trim().length < 2) throw new BadRequestException('q must have at least 2 characters');
    return this.menus.search(q.trim());
  }

  @Get('popular')
  popular() {
    return this.menus.popular();
  }

  @Get('items/:id')
  get(@Param('id', ParseObjectIdPipe) id: string) {
    return this.menus.get(id);
  }

  @Post('items')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('admin')
  create(@Body() dto: CreateMenuItemDto) {
    return this.menus.create(dto);
  }

  /** Staff marks a dish sold out / back in stock. */
  @Patch('items/:id')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('admin', 'staff')
  update(@Param('id', ParseObjectIdPipe) id: string, @Body() dto: UpdateMenuItemDto) {
    return this.menus.update(id, dto);
  }

  @Delete('items/:id')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('admin')
  remove(@Param('id', ParseObjectIdPipe) id: string) {
    return this.menus.remove(id);
  }

  /** INTERNAL — authoritative pricing for Carts and Orders (Member 2). */
  @Post('internal/quote')
  @HttpCode(200)
  @UseGuards(InternalKeyGuard)
  quote(@Body() dto: QuoteDto) {
    return this.menus.quote(dto);
  }

  /** INTERNAL — Orders reports sold quantities. */
  @Post('internal/sales')
  @HttpCode(200)
  @UseGuards(InternalKeyGuard)
  sales(@Body() dto: QuoteDto) {
    return this.menus.recordSales(dto.items as QuoteLineDto[]);
  }
}
