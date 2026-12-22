import { Injectable, Logger, NotFoundException, OnModuleInit } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { isValidObjectId, Model } from 'mongoose';
import { Cuisine, CUISINES, Restaurant, RestaurantDocument, RestaurantStatus } from './restaurant.schema';
import { CreateRestaurantDto, UpdateRestaurantDto } from './restaurants.dto';
import { SEED_RESTAURANTS } from './restaurants.seed';
import { StatusStreamService } from './status-stream.service';

export const BUSY_THRESHOLD = 4;

@Injectable()
export class RestaurantsService implements OnModuleInit {
  private readonly logger = new Logger(RestaurantsService.name);
  constructor(@InjectModel(Restaurant.name) private readonly restaurants: Model<RestaurantDocument>, private readonly stream: StatusStreamService) {}

  async onModuleInit() {
    if ((await this.restaurants.countDocuments()) === 0) {
      await this.restaurants.insertMany(SEED_RESTAURANTS);
      this.logger.log(`Seeded ${SEED_RESTAURANTS.length} restaurants`);
    }
  }

  /** ETA = base prep time + 3 min per order already in the kitchen + ~10 min delivery. */
  eta(r: { basePrepMinutes: number; activeOrders: number }) {
    return r.basePrepMinutes + r.activeOrders * 3 + 10;
  }

  async list(cuisine?: Cuisine, area?: string, status?: string) {
    const filter: Record<string, unknown> = {};
    if (cuisine) filter.cuisine = cuisine;
    if (area) filter.area = area;
    if (status) filter.status = status;
    const rank = { open: 0, busy: 1, closed: 2 } as const;
    const list = await this.restaurants.find(filter).sort({ 'rating.average': -1, name: 1 });
    return list.sort((a, b) => rank[a.status] - rank[b.status]).map((r) => this.toDto(r));
  }

  async cuisines() {
    const all = await this.restaurants.find().select('cuisine').lean();
    return CUISINES.map((c) => ({ cuisine: c, restaurants: all.filter((r) => r.cuisine === c).length }));
  }

  async areas() {
    return (await this.restaurants.distinct('area')).sort();
  }

  async get(idOrSlug: string) {
    return this.toDto(await this.findOrFail(idOrSlug));
  }

  async create(dto: CreateRestaurantDto) {
    return this.toDto(await this.restaurants.create(dto));
  }

  async update(idOrSlug: string, dto: UpdateRestaurantDto) {
    const r = await this.findOrFail(idOrSlug);
    Object.assign(r, dto);
    await r.save();
    this.broadcast(r, 'details updated');
    return this.toDto(r);
  }

  async remove(idOrSlug: string) {
    const r = await this.findOrFail(idOrSlug);
    await r.deleteOne();
    return { deleted: true, slug: r.slug };
  }

  /** Staff sets open / busy / closed by hand, or "auto" to let the kitchen load decide. */
  async setStatus(idOrSlug: string, status: RestaurantStatus | 'auto') {
    const r = await this.findOrFail(idOrSlug);
    if (status === 'auto') {
      r.manualStatus = false;
      r.status = r.activeOrders >= BUSY_THRESHOLD ? 'busy' : 'open';
    } else {
      r.manualStatus = true;
      r.status = status;
    }
    await r.save();
    this.broadcast(r, status === 'auto' ? 'automatic status' : `set to ${status} by staff`);
    return this.toDto(r);
  }

  /**
   * INTERNAL — the Orders Service (Member 2) reports kitchen load (+1 / -1).
   * In automatic mode the restaurant flips to "busy" at 4+ active orders and back to "open" below that;
   * either way the new ETA is pushed to every open SSE connection.
   */
  async applyLoad(slug: string, delta: number) {
    const r = await this.findOrFail(slug);
    r.activeOrders = Math.max(0, r.activeOrders + delta);
    if (!r.manualStatus) r.status = r.activeOrders >= BUSY_THRESHOLD ? 'busy' : 'open';
    await r.save();
    this.broadcast(r, delta > 0 ? 'new order in the kitchen' : 'order left the kitchen');
    return this.toDto(r);
  }

  /** INTERNAL — the Ratings Service (Member 5) pushes the new average after a review. */
  async applyRating(slug: string, average: number, count: number) {
    const r = await this.findOrFail(slug);
    r.rating = { average, count };
    r.markModified('rating');
    await r.save();
    this.broadcast(r, 'new rating');
    return this.toDto(r);
  }

  snapshot = async (slug?: string) => (slug ? this.get(slug) : this.list());

  private broadcast(r: RestaurantDocument, reason: string) {
    this.stream.publish({ slug: r.slug, status: r.status, activeOrders: r.activeOrders, etaMinutes: this.eta(r), rating: r.rating, reason, at: new Date().toISOString() });
  }

  async findOrFail(idOrSlug: string) {
    const r = isValidObjectId(idOrSlug) ? await this.restaurants.findById(idOrSlug) : await this.restaurants.findOne({ slug: idOrSlug });
    if (!r) throw new NotFoundException('Restaurant not found');
    return r;
  }

  toDto(r: RestaurantDocument) {
    return {
      id: r.id, slug: r.slug, name: r.name, tagline: r.tagline, cuisine: r.cuisine, area: r.area, address: r.address, location: r.location,
      emoji: r.emoji, color: r.color, status: r.status, manualStatus: r.manualStatus, activeOrders: r.activeOrders, etaMinutes: this.eta(r),
      deliveryFee: r.deliveryFee, minOrder: r.minOrder, rating: r.rating, tags: r.tags,
    };
  }
}
