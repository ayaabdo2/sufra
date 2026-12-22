import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { RatingAggregate, RatingAggregateSchema } from './rating.schema';
import { RatingsController } from './ratings.controller';
import { RatingsService } from './ratings.service';

@Module({
  imports: [MongooseModule.forFeature([{ name: RatingAggregate.name, schema: RatingAggregateSchema }])],
  controllers: [RatingsController],
  providers: [RatingsService],
})
export class RatingsModule {}
