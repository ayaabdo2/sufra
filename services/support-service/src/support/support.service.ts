import { BadRequestException, ConflictException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { serviceUrl } from '../common/config';
import { AuthUser } from '../common/guards/jwt-auth.guard';
import { callService, notifyService } from '../common/http/internal-http';
import { CreateTicketDto } from './support.dto';
import { Category, Ticket, TicketDocument } from './ticket.schema';

const HIGH: Category[] = ['late', 'missing_item', 'payment'];
const SLA_MINUTES = { high: 5, normal: 15, low: 60 };
const LABEL: Record<Category, string> = { late: 'Late delivery', missing_item: 'Missing item', wrong_item: 'Wrong item', quality: 'Food quality', payment: 'Payment problem', other: 'Other' };

@Injectable()
export class SupportService {
  private readonly ordersUrl = serviceUrl('ORDERS_SERVICE_URL', 4202);
  private readonly chatUrl = serviceUrl('CHAT_SERVICE_URL', 4602);
  private readonly walletUrl = serviceUrl('WALLET_SERVICE_URL', 4302);
  private readonly notificationsUrl = serviceUrl('NOTIFICATIONS_SERVICE_URL', 4701);

  constructor(@InjectModel(Ticket.name) private readonly tickets: Model<TicketDocument>) {}

  faq() {
    return [
      { q: 'My order is late — what can I do?', a: 'Open the live tracker to see where your courier is. If it is more than 15 minutes past the estimate, open a "Late delivery" ticket and an agent will join the chat within 5 minutes.' },
      { q: 'Something is missing from my order', a: 'Open a "Missing item" ticket from the order page. Agents can refund the item straight to your Sufra wallet.' },
      { q: 'How do refunds work?', a: 'Refunds go to your wallet instantly and can be used on your next order. Card payments for cancelled orders are also refunded to the wallet.' },
      { q: 'Can I cancel an order?', a: 'Yes, until the restaurant accepts it. After that, contact support.' },
      { q: 'How fast does support answer?', a: 'High priority tickets (late, missing item, payment) within 5 minutes, others within 15 minutes.' },
    ];
  }

  /** New ticket: optional order check with Orders (Member 2), priority rules, then a live chat room is opened (same owner). */
  async create(user: AuthUser, dto: CreateTicketDto) {
    let order: any = null;
    if (dto.orderId) {
      order = await callService<any>(this.ordersUrl, `/api/orders/internal/${dto.orderId}`);
      if (order.userId !== user.sub) throw new ForbiddenException('This order is not yours');
    }
    if (dto.category === 'late' && !order) throw new BadRequestException('Choose the order that is late');
    const priority = HIGH.includes(dto.category) ? 'high' : dto.category === 'other' ? 'low' : 'normal';
    const t = await this.tickets.create({
      code: await this.uniqueCode(),
      userId: user.sub,
      userName: user.name,
      orderId: order?.id ?? null,
      orderCode: order?.code ?? null,
      restaurantName: order?.restaurantName ?? null,
      orderTotal: order?.total ?? null,
      category: dto.category,
      subject: dto.subject,
      priority,
      slaDueAt: new Date(Date.now() + SLA_MINUTES[priority] * 60_000),
    });
    await callService(this.chatUrl, '/api/chat/internal/rooms', {
      method: 'POST',
      body: { ticketId: t.id, code: t.code, userId: user.sub, userName: user.name, message: dto.message, priority, category: LABEL[dto.category], slaMinutes: SLA_MINUTES[priority] },
    }).catch(() => undefined);
    return this.toDto(t);
  }

  async mine(userId: string) {
    return (await this.tickets.find({ userId }).sort({ createdAt: -1 })).map((t) => this.toDto(t));
  }

  async queue(status?: string) {
    const filter = status ? { status } : { status: { $ne: 'resolved' } };
    const list = await this.tickets.find(filter).sort({ createdAt: 1 }).limit(100);
    const rank = { high: 0, normal: 1, low: 2 };
    return list.map((t) => this.toDto(t)).sort((a, b) => rank[a.priority] - rank[b.priority]);
  }

  async assign(t: TicketDocument, agent: AuthUser) {
    if (t.status === 'resolved') throw new ConflictException('Ticket already resolved');
    t.assignee = { id: agent.sub, name: agent.name };
    t.status = 'in_progress';
    t.markModified('assignee');
    await t.save();
    this.system(t.id, `${agent.name} from Sufra support joined the chat.`);
    return this.toDto(t);
  }

  /** Refund to the customer's wallet (Member 3) — idempotent per ticket thanks to the wallet's reference key. */
  async refund(t: TicketDocument, amount: number, reason: string, agent: AuthUser) {
    if (t.orderTotal !== null && t.refundAmount + amount > t.orderTotal) throw new BadRequestException(`Refund can't exceed the order total (EGP ${t.orderTotal})`);
    await callService(this.walletUrl, '/api/wallets/internal/refund', {
      method: 'POST',
      body: { userId: t.userId, amount, reference: `support:${t.id}:${t.refundAmount + amount}`, reason: `Support ${t.code}: ${reason}` },
    });
    t.refundAmount += amount;
    if (!t.firstResponseAt) t.firstResponseAt = new Date();
    await t.save();
    this.system(t.id, `💸 ${agent.name} refunded EGP ${amount} to your wallet (${reason}).`);
    notifyService(this.notificationsUrl, '/api/notifications/internal', { userId: t.userId, type: 'support', title: `Refund: EGP ${amount}`, body: `${reason} — credited to your Sufra wallet.`, link: '/wallet' });
    return this.toDto(t);
  }

  async resolve(t: TicketDocument, by: AuthUser) {
    t.status = 'resolved';
    t.resolvedAt = new Date();
    await t.save();
    this.system(t.id, `✅ Ticket resolved by ${by.name}. Thanks for your patience!`);
    if (by.sub !== t.userId) notifyService(this.notificationsUrl, '/api/notifications/internal', { userId: t.userId, type: 'support', title: `${t.code} resolved`, body: t.subject, link: `/support/tickets/${t.id}` });
    return this.toDto(t);
  }

  /** INTERNAL — Chat (same owner) reports the first agent message -> SLA measured. */
  async firstResponse(ticketId: string) {
    await this.tickets.updateOne({ _id: ticketId, firstResponseAt: null }, { firstResponseAt: new Date() });
    return { ok: true };
  }

  async internalGet(id: string) {
    const t = await this.tickets.findById(id);
    if (!t) throw new NotFoundException('Ticket not found');
    return this.toDto(t);
  }

  /** Public numbers for the ISR status page. */
  async stats() {
    const all = await this.tickets.find().lean();
    const answered = all.filter((t: any) => t.firstResponseAt);
    const resolved = all.filter((t: any) => t.resolvedAt);
    const minutes = (a: any, b: any) => (new Date(b).getTime() - new Date(a).getTime()) / 60000;
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    return {
      open: all.filter((t: any) => t.status === 'open').length,
      inProgress: all.filter((t: any) => t.status === 'in_progress').length,
      resolvedToday: resolved.filter((t: any) => new Date(t.resolvedAt) >= today).length,
      averageFirstResponseMinutes: answered.length ? Math.round((answered.reduce((s: number, t: any) => s + minutes(t.createdAt, t.firstResponseAt), 0) / answered.length) * 10) / 10 : null,
      averageResolutionMinutes: resolved.length ? Math.round(resolved.reduce((s: number, t: any) => s + minutes(t.createdAt, t.resolvedAt), 0) / resolved.length) : null,
      withinSla: answered.length ? Math.round((answered.filter((t: any) => new Date(t.firstResponseAt) <= new Date(t.slaDueAt)).length / answered.length) * 100) : 100,
      byCategory: Object.entries(LABEL).map(([k, label]) => ({ category: k, label, count: all.filter((t: any) => t.category === k).length })),
      generatedAt: new Date().toISOString(),
    };
  }

  private system(ticketId: string, text: string) {
    notifyService(this.chatUrl, '/api/chat/internal/system', { ticketId, text });
  }

  private async uniqueCode() {
    for (let i = 0; i < 10; i++) {
      const code = `SUP-${Math.floor(1000 + Math.random() * 9000)}`;
      if (!(await this.tickets.exists({ code }))) return code;
    }
    return `SUP-${Date.now().toString().slice(-6)}`;
  }

  toDto(t: TicketDocument) {
    return {
      id: t.id, code: t.code, userId: t.userId, userName: t.userName, orderId: t.orderId, orderCode: t.orderCode, restaurantName: t.restaurantName,
      category: t.category, categoryLabel: LABEL[t.category], subject: t.subject, status: t.status, priority: t.priority, assignee: t.assignee,
      refundAmount: t.refundAmount, slaDueAt: t.slaDueAt, firstResponseAt: t.firstResponseAt, resolvedAt: t.resolvedAt, createdAt: (t as any).createdAt,
    };
  }
}
