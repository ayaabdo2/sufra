import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { DeliveryController } from './delivery.controller';
import { Courier, CourierSchema, Job, JobSchema } from './delivery.schema';
import { DeliveryService } from './delivery.service';
import { JobAccessGuard } from './job-access.guard';

@Module({
  imports: [MongooseModule.forFeature([{ name: Courier.name, schema: CourierSchema }, { name: Job.name, schema: JobSchema }])],
  controllers: [DeliveryController],
  providers: [DeliveryService, JobAccessGuard],
})
export class DeliveryModule {}
