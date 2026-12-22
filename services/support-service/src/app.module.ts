import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { config } from './common/config';
import { HealthController } from './common/health/health.controller';
import { SupportModule } from './support/support.module';

@Module({
  imports: [MongooseModule.forRoot(config.mongoUri, { dbName: config.dbName, maxPoolSize: 10, serverSelectionTimeoutMS: 15000 }), SupportModule],
  controllers: [HealthController],
})
export class AppModule {}
