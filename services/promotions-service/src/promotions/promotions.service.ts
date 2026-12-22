import { ConflictException, Injectable, Logger, NotFoundException, OnModuleInit } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { serviceUrl } from '../common/config';
import { notifyService } from '../common/http/internal-http';
import { Promotion, PromotionDocument, Redemption, RedemptionDocument } from './promotion.schema';
import { CreatePromotionDto, ValidateDto } from './promotions.dto';

const DAY = 24 * 3600_000;
const SEED = [
  { code: 'YALLA20', title: '20% off everything', description: '20% off orders above EGP 100 at every restaurant, up to EGP 60.', type: 'percent', value: 20, minOrder: 100, maxDiscount: 60, emoji: '🔥', color: '#e5372a', days: 14 },
  { code: 'FREEDEL', title: 'Free delivery', description: 'No delivery fee on orders above EGP 80.', type: 'free_delivery', value: 0, minOrder: 80, emoji: '🛵', color: '#2f6b3a', days: 7 },
  { code: 'WELCOME50', title: 'EGP 50 off your order', description: 'EGP 50 off any order above EGP 150. One use per customer.', type: 'fixed', value: 50, minOrder: 150, emoji: '👋', color: '#2563eb', days: 30 },
  { code: 'KOSHARY10', title: 'EGP 10 off at Koshary Corner', description: 'Valid only at Koshary Corner, any order above EGP 50.', type: 'fixed', value: 10, minOrder: 50, restaurantSlug: 'koshary-corner', emoji: '🍲', color: '#ca8a04', days: 10 },
  { code: 'SWEET15', title: '15% off desserts', description: '15% off at Om Ali & Co, up to EGP 30.', type: 'percent', value: 15, minOrder: 60, maxDiscount: 30, restaurantSlug: 'om-ali-co', emoji: '🍮', color: '#9d174d', days: 5 },
];

@Injectable()
export class PromotionsService implements OnModuleInit {
  private readonly logger = new Logger(PromotionsService.name);
  private readonly notificationsUrl = serviceUrl('NOTIFICATIONS_SERVICE_URL', 4701);

  constructor(@InjectModel(Promotion.name) private readonly promos: Model<PromotionDocument>, @InjectModel(Redemption.name) private readonly redemptions: Model<RedemptionDocument>) {}

  async onModuleInit() {
    if ((await this.promos.countDocuments()) === 0) {
      const now = Date.now();
      await this.promos.insertMany(SEED.map(({ days, ...p }) => ({ ...p, startsAt: new Date(now - DAY), endsAt: new Date(now + days * DAY) })));
      this.logger.log(`Seeded ${SEED.length} promotions`);
    }
  }

  async live() {
    const now = new Date();
    return (await this.promos.find({ active: true, startsAt: { $lte: now }, endsAt: { $gt: now } }).sort({ endsAt: 1 })).map((p) => this.toDto(p));
  }

  async all() {
    return (await this.promos.find().sort({ createdAt: -1 })).map((p) => this.toDto(p));
  }

  async codes() {
    return (await this.promos.find({ active: true }).select('code').lean()).map((p) => p.code);
  }

  async get(code: string) {
    const p = await this.promos.findOne({ code });
    if (!p) throw new NotFoundException('Offer not found');
    return this.toDto(p);
  }

  async create(dto: CreatePromotionDto) {
    const { announce, endsAt, ...data } = dto;
    const p = await this.promos.create({ ...data, code: dto.code.toUpperCase(), startsAt: new Date(), endsAt: endsAt ? new Date(endsAt) : new Date(Date.now() + 7 * DAY) });
    if (announce !== false) this.broadcast(p, '🎁 New offer');
    return this.toDto(p);
  }

  async setActive(code: string, active: boolean) {
    const p = await this.promos.findOneAndUpdate({ code }, { active }, { new: true });
    if (!p) throw new NotFoundException('Offer not found');
    return this.toDto(p);
  }

  /** Flash deal: pushes the offer to every customer with the app open (Notifications SSE, same owner). */
  async flash(code: string) {
    const p = await this.promos.findOne({ code });
    if (!p) throw new NotFoundException('Offer not found');
    this.broadcast(p, '⚡ Flash deal');
    return { sent: true, code };
  }

  /**
   * INTERNAL — Carts and Orders (Member 2) price a coupon. Checks dates, minimum, restaurant,
   * global usage limit and whether this customer already used it.
   */
  async validate(dto: ValidateDto) {
    const p = await this.promos.findOne({ code: dto.code.toUpperCase() });
    const now = new Date();
    if (!p || !p.active) throw new NotFoundException('This code does not exist');
    if (p.startsAt > now || p.endsAt <= now) throw new ConflictException('This code has expired');
    if (p.usageLimit !== null && p.usedCount >= p.usageLimit) throw new ConflictException('This code has been fully used');
    if (p.restaurantSlug && p.restaurantSlug !== dto.restaurantSlug) throw new ConflictException(`This code only works at ${p.restaurantSlug.replace(/-/g, ' ')}`);
    if (dto.subtotal < p.minOrder) throw new ConflictException(`Add EGP ${p.minOrder - dto.subtotal} more to use ${p.code} (minimum EGP ${p.minOrder})`);
    if (await this.redemptions.exists({ redemptionKey: `${p.code}:${dto.userId}` })) throw new ConflictException('You already used this code');
    let discount = p.type === 'percent' ? Math.round((dto.subtotal * p.value) / 100) : p.type === 'fixed' ? p.value : dto.deliveryFee;
    if (p.maxDiscount) discount = Math.min(discount, p.maxDiscount);
    discount = Math.min(discount, dto.subtotal + dto.deliveryFee);
    return { code: p.code, title: p.title, type: p.type, discount };
  }

  /** INTERNAL — Orders reports the code was used. Idempotent thanks to the unique redemptionKey. */
  async redeem(code: string, userId: string, orderId: string, discount: number) {
    try {
      await this.redemptions.create({ redemptionKey: `${code}:${userId}`, code, userId, orderId, discount });
      await this.promos.updateOne({ code }, { $inc: { usedCount: 1 } });
      return { redeemed: true };
    } catch (e: any) {
      if (e?.code === 11000) return { redeemed: false, duplicate: true };
      throw e;
    }
  }

  private broadcast(p: PromotionDocument, prefix: string) {
    notifyService(this.notificationsUrl, '/api/notifications/internal', { broadcast: true, type: 'promo', title: `${prefix}: ${p.title}`, body: `Use code ${p.code}. ${p.description}`, link: `/offers/${p.code}` });
  }

  toDto(p: PromotionDocument) {
    return {
      id: p.id, code: p.code, title: p.title, description: p.description, type: p.type, value: p.value, minOrder: p.minOrder, maxDiscount: p.maxDiscount,
      restaurantSlug: p.restaurantSlug, startsAt: p.startsAt, endsAt: p.endsAt, usageLimit: p.usageLimit, usedCount: p.usedCount, active: p.active, emoji: p.emoji, color: p.color,
    };
  }
}
