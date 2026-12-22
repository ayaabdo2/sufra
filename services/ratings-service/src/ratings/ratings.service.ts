import { Injectable, Logger } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { serviceUrl } from '../common/config';
import { notifyService } from '../common/http/internal-http';
import { RatingAggregate, RatingAggregateDocument } from './rating.schema';
import { AddRatingDto } from './ratings.dto';

const r1 = (n: number) => Math.round(n * 10) / 10;

@Injectable()
export class RatingsService {
  private readonly logger = new Logger(RatingsService.name);
  private readonly restaurantsUrl = serviceUrl('RESTAURANTS_SERVICE_URL', 4101);
  constructor(@InjectModel(RatingAggregate.name) private readonly ratings: Model<RatingAggregateDocument>) {}

  async forRestaurant(slug: string) {
    const a = await this.ratings.findOne({ restaurantSlug: slug });
    return a ? this.toDto(a) : { restaurantSlug: slug, restaurantName: null, count: 0, average: 0, food: 0, delivery: 0, distribution: { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 }, version: 0 };
  }

  /**
   * Top rated = Bayesian average (pulls restaurants with few reviews towards 4.0),
   * so one single 5-star review can't beat 80 reviews averaging 4.8.
   */
  async top(limit: number) {
    const all = await this.ratings.find({ count: { $gt: 0 } });
    const PRIOR = 4.0;
    const WEIGHT = 5;
    return all
      .map((a) => ({ ...this.toDto(a), score: r1((PRIOR * WEIGHT + a.sumStars) / (WEIGHT + a.count)) }))
      .sort((x, y) => y.score - x.score || y.count - x.count)
      .slice(0, limit);
  }

  /** INTERNAL — Reviews (same owner) adds one rating; the new average is pushed to Restaurants (Member 1). */
  async add(dto: AddRatingDto) {
    const a = await this.ratings.findOneAndUpdate(
      { restaurantSlug: dto.restaurantSlug },
      {
        $set: { restaurantName: dto.restaurantName },
        $inc: { count: 1, sumStars: dto.stars, sumFood: dto.food, sumDelivery: dto.delivery, [`distribution.${dto.stars}`]: 1, version: 1 },
      },
      { upsert: true, new: true },
    );
    const out = this.toDto(a!);
    notifyService(this.restaurantsUrl, '/api/restaurants/internal/rating', { slug: dto.restaurantSlug, average: out.average, count: out.count });
    this.logger.log(`Recomputed ${dto.restaurantSlug}: ${out.average}★ from ${out.count} reviews`);
    return out;
  }

  toDto(a: RatingAggregateDocument) {
    const c = a.count || 1;
    return {
      restaurantSlug: a.restaurantSlug, restaurantName: a.restaurantName, count: a.count, average: a.count ? r1(a.sumStars / c) : 0,
      food: a.count ? r1(a.sumFood / c) : 0, delivery: a.count ? r1(a.sumDelivery / c) : 0, distribution: a.distribution, version: a.version,
    };
  }
}
