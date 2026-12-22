import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { WebhookDispatcherService } from '../webhooks/webhook-dispatcher.service';
import { IncomingWebhookLogInterceptor } from './incoming-webhook-log.interceptor';
import { Payment, PaymentSchema, ProcessedEvent, ProcessedEventSchema, WebhookDelivery, WebhookDeliverySchema } from './payment.schema';
import { PaymentsController } from './payments.controller';
import { PaymentsService } from './payments.service';

@Module({
  imports: [
    MongooseModule.forFeature([
      { name: Payment.name, schema: PaymentSchema },
      { name: WebhookDelivery.name, schema: WebhookDeliverySchema },
      { name: ProcessedEvent.name, schema: ProcessedEventSchema },
    ]),
  ],
  controllers: [PaymentsController],
  providers: [PaymentsService, WebhookDispatcherService, IncomingWebhookLogInterceptor],
})
export class PaymentsModule {}
