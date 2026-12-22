import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { Promotion, PromotionSchema, Redemption, RedemptionSchema } from './promotion.schema';
import { PromotionsController } from './promotions.controller';
import { PromotionsService } from './promotions.service';

@Module({
  imports: [MongooseModule.forFeature([{ name: Promotion.name, schema: PromotionSchema }, { name: Redemption.name, schema: RedemptionSchema }])],
  controllers: [PromotionsController],
  providers: [PromotionsService],
})
export class PromotionsModule {}
