import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { serviceUrl } from '../common/config';
import { AuthUser } from '../common/guards/jwt-auth.guard';
import { callService, notifyService } from '../common/http/internal-http';
import { FeedVersion, FeedVersionDocument, REVIEW_TAGS, Review, ReviewDocument } from './review.schema';
import { CreateReviewDto } from './reviews.dto';

@Injectable()
export class ReviewsService {
  private readonly ratingsUrl = serviceUrl('RATINGS_SERVICE_URL', 4502);
  private readonly notificationsUrl = serviceUrl('NOTIFICATIONS_SERVICE_URL', 4701);

  constructor(@InjectModel(Review.name) private readonly reviews: Model<ReviewDocument>, @InjectModel(FeedVersion.name) private readonly versions: Model<FeedVersionDocument>) {}

  private async version(slug: string) {
    const v = await this.versions.findOne({ restaurantSlug: slug });
    return v?.version ?? 0;
  }
  private bump(slug: string) {
    return this.versions.updateOne({ restaurantSlug: slug }, { $inc: { version: 1 } }, { upsert: true });
  }

  /**
   * SHORT POLLING target. Cheap path first: if the client already has the current version
   * (If-None-Match) we skip the query entirely — the ETagInterceptor turns it into 304 Not Modified.
   */
  async feed(slug: string, ifNoneMatch: string | undefined, limit = 20, viewer?: string) {
    const version = await this.version(slug);
    if (ifNoneMatch === `"v${version}"`) return { restaurantSlug: slug, version };
    const list = await this.reviews.find({ restaurantSlug: slug, hidden: false }).sort({ createdAt: -1 }).limit(limit);
    return { restaurantSlug: slug, version, reviews: list.map((r) => this.toDto(r, viewer)), checkedAt: new Date().toISOString() };
  }

  async create(user: AuthUser, order: any, dto: CreateReviewDto) {
    let review: ReviewDocument;
    try {
      review = await this.reviews.create({
        orderId: order.id, orderCode: order.code, restaurantSlug: order.restaurantSlug, restaurantName: order.restaurantName,
        userId: user.sub, userName: user.name, stars: dto.stars, food: dto.food, delivery: dto.delivery, comment: dto.comment ?? '', tags: dto.tags ?? [],
      });
    } catch (e: any) {
      if (e?.code === 11000) throw new ConflictException('You already reviewed this order');
      throw e;
    }
    await this.bump(order.restaurantSlug);
    // INTEGRATION (same owner): update the restaurant's rating aggregate -> which updates Restaurants (Member 1)
    const rating = await callService<any>(this.ratingsUrl, '/api/ratings/internal/add', {
      method: 'POST',
      body: { restaurantSlug: order.restaurantSlug, restaurantName: order.restaurantName, stars: dto.stars, food: dto.food, delivery: dto.delivery },
    }).catch(() => null);
    return { review: this.toDto(review), rating };
  }

  async toggleHelpful(id: string, user: AuthUser) {
    const r = await this.reviews.findById(id);
    if (!r) throw new NotFoundException('Review not found');
    if (r.userId === user.sub) throw new ConflictException("You can't vote on your own review");
    r.helpful = r.helpful.includes(user.sub) ? r.helpful.filter((u) => u !== user.sub) : [...r.helpful, user.sub];
    await r.save();
    await this.bump(r.restaurantSlug);
    return this.toDto(r, user.sub);
  }

  async reply(id: string, text: string, user: AuthUser) {
    const r = await this.reviews.findById(id);
    if (!r) throw new NotFoundException('Review not found');
    r.reply = { text, by: user.name, at: new Date() };
    r.markModified('reply');
    await r.save();
    await this.bump(r.restaurantSlug);
    notifyService(this.notificationsUrl, '/api/notifications/internal', { userId: r.userId, type: 'review', title: `${r.restaurantName} replied to your review`, body: text, link: `/restaurants/${r.restaurantSlug}/reviews` });
    return this.toDto(r);
  }

  async setHidden(id: string, hidden: boolean) {
    const r = await this.reviews.findByIdAndUpdate(id, { hidden }, { new: true });
    if (!r) throw new NotFoundException('Review not found');
    await this.bump(r.restaurantSlug);
    return this.toDto(r);
  }

  async mine(userId: string) {
    return (await this.reviews.find({ userId }).sort({ createdAt: -1 })).map((r) => this.toDto(r, userId));
  }

  guidelines() {
    return {
      rules: [
        { title: 'Only real orders', text: 'You can review an order after it has been delivered to you — one review per order.' },
        { title: 'Rate three things', text: 'Overall stars, the food and the delivery, so restaurants and couriers both get useful feedback.' },
        { title: 'Keep it respectful', text: 'Insults are masked automatically; admins can hide reviews that break the rules.' },
        { title: 'Restaurants can reply', text: 'Staff can answer publicly; you get a notification when they do.' },
        { title: 'Live feed', text: 'Restaurant pages check for new reviews every 5 seconds without reloading.' },
      ],
      tags: REVIEW_TAGS,
    };
  }

  toDto(r: ReviewDocument, viewer?: string) {
    return {
      id: r.id, orderId: r.orderId, orderCode: r.orderCode, restaurantSlug: r.restaurantSlug, restaurantName: r.restaurantName, userName: r.userName,
      stars: r.stars, food: r.food, delivery: r.delivery, comment: r.comment, tags: r.tags, helpfulCount: r.helpful.length,
      helpfulByMe: viewer ? r.helpful.includes(viewer) : false, reply: r.reply, hidden: r.hidden, createdAt: (r as any).createdAt,
    };
  }
}
