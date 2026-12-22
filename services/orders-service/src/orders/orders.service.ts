import { BadRequestException, ConflictException, Injectable, Logger } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { serviceUrl } from '../common/config';
import { AuthUser } from '../common/guards/jwt-auth.guard';
import { callService, notifyService } from '../common/http/internal-http';
import { OrderEventsService } from './order-events.service';
import { KITCHEN_TRANSITIONS, Order, OrderDocument, OrderStatus } from './order.schema';
import { CheckoutDto, PaymentWebhookDto } from './orders.dto';

const LONG_POLL_TIMEOUT_MS = Number(process.env.LONG_POLL_TIMEOUT_MS ?? 25_000);
export const STATUS_TEXT: Record<OrderStatus, string> = {
  awaiting_payment: 'Waiting for your card payment',
  placed: 'Order sent to the restaurant',
  accepted: 'The restaurant accepted your order',
  preparing: 'Your food is being prepared 👩‍🍳',
  ready: 'Ready — a courier is being assigned',
  picked_up: 'On the way to you 🛵',
  delivered: 'Delivered — enjoy your meal! 🎉',
  cancelled: 'Order cancelled — refunded to your wallet',
  rejected: 'The restaurant could not take your order — refunded',
};

@Injectable()
export class OrdersService {
  private readonly logger = new Logger(OrdersService.name);
  private readonly cartsUrl = serviceUrl('CARTS_SERVICE_URL', 4201);
  private readonly restaurantsUrl = serviceUrl('RESTAURANTS_SERVICE_URL', 4101);
  private readonly menusUrl = serviceUrl('MENUS_SERVICE_URL', 4102);
  private readonly promotionsUrl = serviceUrl('PROMOTIONS_SERVICE_URL', 4702);
  private readonly paymentsUrl = serviceUrl('PAYMENTS_SERVICE_URL', 4301);
  private readonly walletUrl = serviceUrl('WALLET_SERVICE_URL', 4302);
  private readonly deliveryUrl = serviceUrl('DELIVERY_SERVICE_URL', 4401);
  private readonly notificationsUrl = serviceUrl('NOTIFICATIONS_SERVICE_URL', 4701);
  private readonly selfUrl = (process.env.PUBLIC_URL ?? process.env.RENDER_EXTERNAL_URL ?? 'http://127.0.0.1:4202').replace(/\/$/, '');

  constructor(@InjectModel(Order.name) private readonly orders: Model<OrderDocument>, private readonly events: OrderEventsService) {}

  /**
   * CHECKOUT — a saga across six services:
   *   Carts (own) -> Restaurants + Menus (M1) -> Promotions (M7) -> Delivery zones (M4) -> Wallet or Payments (M3)
   * If the wallet debit fails the order is deleted (compensation). Card orders wait for the payment webhook.
   */
  async checkout(user: AuthUser, dto: CheckoutDto) {
    const cart = await callService<any>(this.cartsUrl, `/api/carts/internal/${user.sub}`);
    if (!cart.restaurantSlug || !cart.items.length) throw new BadRequestException('Your cart is empty');
    const restaurant = await callService<any>(this.restaurantsUrl, `/api/restaurants/${cart.restaurantSlug}`);
    if (restaurant.status === 'closed') throw new ConflictException(`${restaurant.name} is closed right now`);
    const quote = await callService<any>(this.menusUrl, '/api/menus/internal/quote', { method: 'POST', body: { restaurantSlug: cart.restaurantSlug, items: cart.items } });
    if (quote.subtotal < restaurant.minOrder) throw new BadRequestException(`Minimum order at ${restaurant.name} is EGP ${restaurant.minOrder}`);

    let discount = 0;
    if (cart.couponCode) {
      const v = await callService<any>(this.promotionsUrl, '/api/promotions/internal/validate', {
        method: 'POST',
        body: { code: cart.couponCode, userId: user.sub, subtotal: quote.subtotal, deliveryFee: restaurant.deliveryFee, restaurantSlug: restaurant.slug },
      });
      discount = v.discount;
    }
    const zones = await callService<any[]>(this.deliveryUrl, '/api/delivery/zones');
    const zone = zones.find((z) => z.name.toLowerCase() === dto.area.toLowerCase());
    if (!zone) throw new BadRequestException(`We don't deliver to "${dto.area}" yet`);
    const jitter = () => Math.round((Math.random() - 0.5) * 8);
    const dropoff = { x: Math.min(98, Math.max(2, zone.center.x + jitter())), y: Math.min(98, Math.max(2, zone.center.y + jitter())) };

    const order = await this.orders.create({
      code: await this.uniqueCode(),
      userId: user.sub,
      userName: user.name,
      restaurantSlug: restaurant.slug,
      restaurantName: restaurant.name,
      pickup: restaurant.location,
      items: quote.lines.map((l: any) => ({ menuItemId: l.menuItemId, name: l.name, emoji: l.emoji, price: l.price, qty: l.qty })),
      subtotal: quote.subtotal,
      deliveryFee: restaurant.deliveryFee,
      discount,
      couponCode: cart.couponCode,
      total: Math.max(0, quote.subtotal + restaurant.deliveryFee - discount),
      paymentMethod: dto.paymentMethod,
      area: zone.name,
      address: dto.address,
      dropoff,
      notes: dto.notes,
      etaMinutes: restaurant.etaMinutes,
      status: dto.paymentMethod === 'card' ? 'awaiting_payment' : 'placed',
      history: [{ status: dto.paymentMethod === 'card' ? 'awaiting_payment' : 'placed', at: new Date(), by: user.email }],
    });

    if (dto.paymentMethod === 'wallet') {
      try {
        await callService(this.walletUrl, '/api/wallets/internal/debit', {
          method: 'POST',
          body: { userId: user.sub, amount: order.total, reference: `order:${order.id}`, reason: `Order ${order.code} — ${order.restaurantName}` },
        });
      } catch (e) {
        await this.orders.deleteOne({ _id: order._id }); // compensation: no money, no order
        throw e;
      }
      await this.afterPlaced(order);
      return { order: this.toDto(order), checkoutUrl: null };
    }

    const intent = await callService<any>(this.paymentsUrl, '/api/payments/internal/intents', {
      method: 'POST',
      body: { userId: user.sub, amount: order.total, purpose: 'order', description: `Order ${order.code} — ${order.restaurantName}`, referenceIds: [order.id], notifyUrl: `${this.selfUrl}/api/orders/webhooks/payment` },
    });
    order.paymentId = intent.paymentId;
    await order.save();
    return { order: this.toDto(order), checkoutUrl: intent.checkoutUrl };
  }

  /** WEBHOOK from the Payments Service (Member 3) for card orders. Idempotent. */
  async paymentWebhook(evt: PaymentWebhookDto) {
    const order = await this.orders.findOne({ _id: { $in: evt.data.referenceIds }, paymentId: evt.data.paymentId });
    if (!order || order.status !== 'awaiting_payment') return { received: true, ignored: true };
    if (evt.type === 'payment.succeeded') {
      await this.move(order, 'placed', 'payments-service');
      await this.afterPlaced(order);
    } else {
      await this.move(order, 'cancelled', 'payments-service');
    }
    return { received: true, orderId: order.id, status: order.status };
  }

  /** Effects once an order is paid and in the restaurant's queue. */
  private async afterPlaced(order: OrderDocument) {
    this.events.orderChanged(order.id, this.toDto(order));
    await callService(this.cartsUrl, `/api/carts/internal/${order.userId}`, { method: 'DELETE' }).catch(() => undefined);
    notifyService(this.menusUrl, '/api/menus/internal/sales', { restaurantSlug: order.restaurantSlug, items: order.items.map((l) => ({ menuItemId: l.menuItemId, qty: l.qty })) });
    notifyService(this.restaurantsUrl, '/api/restaurants/internal/load', { slug: order.restaurantSlug, delta: 1 });
    if (order.couponCode) notifyService(this.promotionsUrl, '/api/promotions/internal/redeem', { code: order.couponCode, userId: order.userId, orderId: order.id, discount: order.discount });
    this.notify(order);
  }

  async mine(userId: string) {
    return (await this.orders.find({ userId }).sort({ createdAt: -1 }).limit(30)).map((o) => this.toDto(o));
  }

  /** LONG POLL for one order: answer at once if the client is behind, otherwise hold up to 25 s. */
  async waitForOrder(order: OrderDocument, knownVersion: number, onAbort: (cb: () => void) => void) {
    if (order.version > knownVersion) return { changed: true, order: this.toDto(order) };
    const updated = await this.events.wait<any>(`order:${order.id}`, LONG_POLL_TIMEOUT_MS, onAbort);
    return updated ? { changed: true, order: updated } : { changed: false, version: knownVersion };
  }

  async queue(restaurantSlug?: string) {
    const filter: Record<string, unknown> = { status: { $in: ['placed', 'accepted', 'preparing', 'ready', 'picked_up'] } };
    if (restaurantSlug) filter.restaurantSlug = restaurantSlug;
    const list = await this.orders.find(filter).sort({ createdAt: 1 }).limit(100);
    return { boardVersion: this.events.board, orders: list.map((o) => this.toDto(o)) };
  }

  /** LONG POLL for the kitchen board: returns when ANY order changes. */
  async waitForBoard(since: number, restaurantSlug: string | undefined, onAbort: (cb: () => void) => void) {
    if (this.events.board > since) return { changed: true, ...(await this.queue(restaurantSlug)) };
    const v = await this.events.wait<number>('board', LONG_POLL_TIMEOUT_MS, onAbort);
    return v ? { changed: true, ...(await this.queue(restaurantSlug)) } : { changed: false, boardVersion: since };
  }

  /** Kitchen staff: placed -> accepted -> preparing -> ready (or rejected). "ready" dispatches a courier (Member 4). */
  async kitchenUpdate(order: OrderDocument, next: OrderStatus, by: AuthUser) {
    if (!(KITCHEN_TRANSITIONS[order.status] ?? []).includes(next)) throw new ConflictException(`Cannot move order from "${order.status}" to "${next}"`);
    await this.move(order, next, by.email);
    if (next === 'rejected') {
      await this.refund(order);
      notifyService(this.restaurantsUrl, '/api/restaurants/internal/load', { slug: order.restaurantSlug, delta: -1 });
    }
    if (next === 'ready') {
      try {
        const job = await callService<any>(this.deliveryUrl, '/api/delivery/internal/jobs', {
          method: 'POST',
          body: { orderId: order.id, orderCode: order.code, userId: order.userId, customerName: order.userName, restaurantSlug: order.restaurantSlug, restaurantName: order.restaurantName, pickup: order.pickup, dropoff: order.dropoff, area: order.area },
        });
        order.courier = job.courier;
        order.version++;
        await order.save();
        this.events.orderChanged(order.id, this.toDto(order));
      } catch (e: any) {
        this.logger.warn(`Could not dispatch a courier for ${order.code}: ${e.message}`);
      }
    }
    return this.toDto(order);
  }

  /** INTERNAL — the Delivery Service (Member 4) reports pick-up and delivery. */
  async deliveryUpdate(order: OrderDocument, status: 'picked_up' | 'delivered', courier?: { id: string; name: string; vehicle: string }) {
    if (status === 'picked_up' && order.status !== 'ready') return this.toDto(order);
    if (status === 'delivered' && order.status !== 'picked_up') return this.toDto(order);
    if (courier) order.courier = courier;
    if (status === 'delivered') order.deliveredAt = new Date();
    await this.move(order, status, 'delivery-service');
    if (status === 'picked_up') notifyService(this.restaurantsUrl, '/api/restaurants/internal/load', { slug: order.restaurantSlug, delta: -1 });
    return this.toDto(order);
  }

  async cancelByCustomer(order: OrderDocument, user: AuthUser) {
    if (order.userId !== user.sub) throw new ConflictException('Only the customer can cancel');
    if (!['placed', 'awaiting_payment'].includes(order.status)) throw new ConflictException('The restaurant already accepted this order');
    const wasPaid = order.status === 'placed';
    await this.move(order, 'cancelled', user.email);
    if (wasPaid) {
      await this.refund(order);
      notifyService(this.restaurantsUrl, '/api/restaurants/internal/load', { slug: order.restaurantSlug, delta: -1 });
    }
    return this.toDto(order);
  }

  /** Public numbers for the ISR "popular right now" page. */
  async popular() {
    const since = new Date(Date.now() - 7 * 24 * 3600_000);
    const list = await this.orders.find({ createdAt: { $gte: since }, status: { $nin: ['awaiting_payment', 'cancelled', 'rejected'] } }).lean();
    const dishes = new Map<string, any>();
    const restaurants = new Map<string, any>();
    for (const o of list as any[]) {
      const r = restaurants.get(o.restaurantSlug) ?? { slug: o.restaurantSlug, name: o.restaurantName, orders: 0 };
      r.orders++;
      restaurants.set(o.restaurantSlug, r);
      for (const l of o.items) {
        const d = dishes.get(l.menuItemId) ?? { menuItemId: l.menuItemId, name: l.name, emoji: l.emoji, restaurantSlug: o.restaurantSlug, restaurantName: o.restaurantName, qty: 0 };
        d.qty += l.qty;
        dishes.set(l.menuItemId, d);
      }
    }
    const delivered = (list as any[]).filter((o) => o.deliveredAt);
    const avgMinutes = delivered.length ? Math.round(delivered.reduce((s, o) => s + (new Date(o.deliveredAt).getTime() - new Date(o.createdAt).getTime()) / 60000, 0) / delivered.length) : null;
    return {
      ordersThisWeek: list.length,
      deliveredThisWeek: delivered.length,
      averageDeliveryMinutes: avgMinutes,
      topDishes: [...dishes.values()].sort((a, b) => b.qty - a.qty).slice(0, 8),
      topRestaurants: [...restaurants.values()].sort((a, b) => b.orders - a.orders).slice(0, 5),
      generatedAt: new Date().toISOString(),
    };
  }

  stats() {
    return { waitingLongPollRequests: this.events.waiters, boardVersion: this.events.board };
  }

  private async move(order: OrderDocument, status: OrderStatus, by: string) {
    order.status = status;
    order.history.push({ status, at: new Date(), by });
    order.version++;
    await order.save();
    this.events.orderChanged(order.id, this.toDto(order)); // wakes every waiting long-poll request
    if (status !== 'placed') this.notify(order);
  }

  private async refund(order: OrderDocument) {
    await callService(this.walletUrl, '/api/wallets/internal/refund', {
      method: 'POST',
      body: { userId: order.userId, amount: order.total, reference: `order:${order.id}`, reason: `Refund for order ${order.code}` },
    }).catch((e) => this.logger.error(`Refund failed for ${order.code}: ${e.message}`));
  }

  private notify(order: OrderDocument) {
    const type = ['picked_up', 'delivered'].includes(order.status) ? 'delivery' : 'order';
    notifyService(this.notificationsUrl, '/api/notifications/internal', {
      userId: order.userId,
      type,
      title: `${order.restaurantName}: ${order.status.replace('_', ' ')}`,
      body: STATUS_TEXT[order.status],
      link: ['picked_up'].includes(order.status) ? `/track/${order.id}` : `/orders/${order.id}`,
    });
  }

  private async uniqueCode() {
    const alphabet = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
    for (let i = 0; i < 10; i++) {
      const code = Array.from({ length: 4 }, () => alphabet[Math.floor(Math.random() * alphabet.length)]).join('');
      if (!(await this.orders.exists({ code }))) return code;
    }
    return Date.now().toString(36).slice(-5).toUpperCase();
  }

  toDto(o: OrderDocument) {
    return {
      id: o.id, code: o.code, userId: o.userId, userName: o.userName, restaurantSlug: o.restaurantSlug, restaurantName: o.restaurantName,
      pickup: o.pickup, dropoff: o.dropoff, area: o.area, address: o.address, items: o.items, subtotal: o.subtotal, deliveryFee: o.deliveryFee,
      discount: o.discount, couponCode: o.couponCode, total: o.total, paymentMethod: o.paymentMethod, paymentId: o.paymentId, notes: o.notes ?? null,
      status: o.status, statusText: STATUS_TEXT[o.status], history: o.history, version: o.version, courier: o.courier, etaMinutes: o.etaMinutes,
      deliveredAt: o.deliveredAt, createdAt: (o as any).createdAt,
    };
  }
}
