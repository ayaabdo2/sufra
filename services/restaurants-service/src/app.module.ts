import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { config } from './common/config';
import { HealthController } from './common/health/health.controller';
import { RestaurantsModule } from './restaurants/restaurants.module';

@Module({
  imports: [MongooseModule.forRoot(config.mongoUri, { dbName: config.dbName, maxPoolSize: 10, serverSelectionTimeoutMS: 15000 }), RestaurantsModule],
  controllers: [HealthController],
})
export class AppModule {}
