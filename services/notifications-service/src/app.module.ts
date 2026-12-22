import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { config } from './common/config';
import { HealthController } from './common/health/health.controller';
import { NotificationsModule } from './notifications/notifications.module';

@Module({
  imports: [
    MongooseModule.forRoot(config.mongoUri, { dbName: config.dbName, maxPoolSize: 10, serverSelectionTimeoutMS: 15000 }),
    NotificationsModule,
  ],
  controllers: [HealthController],
})
export class AppModule {}
