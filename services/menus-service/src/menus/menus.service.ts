import { BadRequestException, Injectable, Logger, NotFoundException, OnModuleInit } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { MenuItem, MenuItemDocument, Section, SECTIONS } from './menu-item.schema';
import { CreateMenuItemDto, QuoteDto, UpdateMenuItemDto } from './menus.dto';
import { SEED_MENU } from './menus.seed';

@Injectable()
export class MenusService implements OnModuleInit {
  private readonly logger = new Logger(MenusService.name);
  constructor(@InjectModel(MenuItem.name) private readonly items: Model<MenuItemDocument>) {}

  async onModuleInit() {
    if ((await this.items.countDocuments()) === 0) {
      await this.items.insertMany(SEED_MENU);
      this.logger.log(`Seeded ${SEED_MENU.length} menu items`);
    }
  }

  /** A restaurant's menu grouped by section, popular items first. */
  async forRestaurant(slug: string, section?: Section) {
    const filter: Record<string, unknown> = { restaurantSlug: slug };
    if (section) filter.section = section;
    const list = (await this.items.find(filter).sort({ popular: -1, ordersCount: -1, price: 1 })).map((i) => this.toDto(i));
    return SECTIONS.map((s) => ({ section: s, items: list.filter((i) => i.section === s) })).filter((g) => g.items.length);
  }

  async search(q: string) {
    const rx = new RegExp(q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
    return (await this.items.find({ $or: [{ name: rx }, { description: rx }] }).limit(30)).map((i) => this.toDto(i));
  }

  async popular(limit = 8) {
    return (await this.items.find({ available: true }).sort({ ordersCount: -1, popular: -1 }).limit(limit)).map((i) => this.toDto(i));
  }

  async get(id: string) {
    const i = await this.items.findById(id);
    if (!i) throw new NotFoundException('Menu item not found');
    return this.toDto(i);
  }

  async create(dto: CreateMenuItemDto) {
    return this.toDto(await this.items.create(dto));
  }

  async update(id: string, dto: UpdateMenuItemDto) {
    const i = await this.items.findByIdAndUpdate(id, dto, { new: true, runValidators: true });
    if (!i) throw new NotFoundException('Menu item not found');
    return this.toDto(i);
  }

  async remove(id: string) {
    const i = await this.items.findByIdAndDelete(id);
    if (!i) throw new NotFoundException('Menu item not found');
    return { deleted: true, id };
  }

  /**
   * INTERNAL — authoritative quote for the Carts/Orders services (Member 2).
   * Prices always come from here, never from the browser; items must belong to the restaurant and be available.
   */
  async quote(dto: QuoteDto) {
    const found = await this.items.find({ _id: { $in: dto.items.map((l) => l.menuItemId) } });
    const byId = new Map(found.map((i) => [i.id, i]));
    const lines = dto.items.map((l) => {
      const i = byId.get(l.menuItemId);
      if (!i) throw new BadRequestException(`Unknown menu item ${l.menuItemId}`);
      if (i.restaurantSlug !== dto.restaurantSlug) throw new BadRequestException(`${i.name} is not on the menu of ${dto.restaurantSlug}`);
      if (!i.available) throw new BadRequestException(`${i.name} is sold out right now`);
      return { menuItemId: i.id, name: i.name, emoji: i.emoji, price: i.price, qty: l.qty, lineTotal: i.price * l.qty };
    });
    return { restaurantSlug: dto.restaurantSlug, lines, subtotal: lines.reduce((s, l) => s + l.lineTotal, 0) };
  }

  /** INTERNAL — Orders reports what was sold (popularity ranking). */
  async recordSales(lines: { menuItemId: string; qty: number }[]) {
    await Promise.all(lines.map((l) => this.items.updateOne({ _id: l.menuItemId }, { $inc: { ordersCount: l.qty } })));
    return { recorded: lines.length };
  }

  toDto(i: MenuItemDocument) {
    return { id: i.id, restaurantSlug: i.restaurantSlug, name: i.name, description: i.description, section: i.section, price: i.price, emoji: i.emoji, available: i.available, popular: i.popular, ordersCount: i.ordersCount };
  }
}
