import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { SupportController } from './support.controller';
import { SupportService } from './support.service';
import { TicketAccessGuard } from './ticket-access.guard';
import { Ticket, TicketSchema } from './ticket.schema';

@Module({
  imports: [MongooseModule.forFeature([{ name: Ticket.name, schema: TicketSchema }])],
  controllers: [SupportController],
  providers: [SupportService, TicketAccessGuard],
})
export class SupportModule {}
