import { CanActivate, ExecutionContext, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { isValidObjectId, Model } from 'mongoose';
import { Ticket, TicketDocument } from './ticket.schema';

/** GUARD (custom) — a ticket is visible to the customer who opened it and to staff/admins (agents). */
@Injectable()
export class TicketAccessGuard implements CanActivate {
  constructor(@InjectModel(Ticket.name) private readonly tickets: Model<TicketDocument>) {}

  async canActivate(ctx: ExecutionContext): Promise<boolean> {
    const req = ctx.switchToHttp().getRequest();
    if (!isValidObjectId(req.params.id)) throw new NotFoundException('Ticket not found');
    const t = await this.tickets.findById(req.params.id);
    if (!t) throw new NotFoundException('Ticket not found');
    if (t.userId !== req.user.sub && !['staff', 'admin'].includes(req.user.role)) throw new ForbiddenException('Not your ticket');
    req.ticket = t;
    return true;
  }
}
