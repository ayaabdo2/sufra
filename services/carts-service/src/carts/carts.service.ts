import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { serviceUrl } from '../common/config';
import { callService } from '../common/http/internal-http';
import { Cart, CartDocument } from './cart.schema';
import { AddItemDto } from './carts.dto';

/**
 * Integrations: Menus (Member 1) for item details, Restaurants (Member 1) for delivery fee / minimum / status,
 * Promotions (Member 7) to price the coupon.
 */
@Injectable()
export class CartsService {
  private readonly menusUrl = serviceUrl('MENUS_SERVICE_URL', 4102);
  private readonly restaurantsUrl = serviceUrl('RESTAURANTS_SERVICE_URL', 4101);
  private readonly promotionsUrl = serviceUrl('PROMOTIONS_SERVICE_URL', 4702);

  constructor(@InjectModel(Cart.name) private readonly carts: Model<CartDocument>) {}

  private async load(userId: string) {
    return (await this.carts.findOne({ userId })) ?? (await this.carts.create({ userId }));
  }

  async summary(userId: string) {
    const cart = await this.load(userId);
    if (!cart.restaurantSlug || !cart.items.length) {
      return { userId, restaurant: null, items: [], couponCode: null, subtotal: 0, deliveryFee: 0, discount: 0, total: 0, minOrder: 0, meetsMinimum: false, couponError: null };
    }
    const restaurant = await callService<any>(this.restaurantsUrl, `/api/restaurants/${cart.restaurantSlug}`);
    const subtotal = cart.items.reduce((s, l) => s + l.price * l.qty, 0);
    let discount = 0;
    let couponError: string | null = null;
    let couponTitle: string | null = null;
    if (cart.couponCode) {
      try {
        const v = await callService<any>(this.promotionsUrl, '/api/promotions/internal/validate', {
          method: 'POST',
          body: { code: cart.couponCode, userId, subtotal, deliveryFee: restaurant.deliveryFee, restaurantSlug: cart.restaurantSlug },
        });
        discount = v.discount;
        couponTitle = v.title;
      } catch (e: any) {
        couponError = e.message;
      }
    }
    return {
      userId,
      restaurant: { slug: restaurant.slug, name: restaurant.name, emoji: restaurant.emoji, status: restaurant.status, etaMinutes: restaurant.etaMinutes, area: restaurant.area },
      items: cart.items.map((l) => ({ menuItemId: l.menuItemId, name: l.name, emoji: l.emoji, price: l.price, qty: l.qty, lineTotal: l.price * l.qty })),
      couponCode: cart.couponCode,
      couponTitle,
      couponError,
      subtotal,
      deliveryFee: restaurant.deliveryFee,
      discount,
      total: Math.max(0, subtotal + restaurant.deliveryFee - discount),
      minOrder: restaurant.minOrder,
      meetsMinimum: subtotal >= restaurant.minOrder,
    };
  }

  /** One restaurant per cart (like every delivery app). Adding from another restaurant needs replace=true. */
  async add(userId: string, dto: AddItemDto) {
    const item = await callService<any>(this.menusUrl, `/api/menus/items/${dto.menuItemId}`);
    if (!item.available) throw new ConflictException(`${item.name} is sold out right now`);
    const cart = await this.load(userId);
    if (cart.restaurantSlug && cart.restaurantSlug !== item.restaurantSlug && cart.items.length) {
      if (!dto.replace) throw new ConflictException(`Your cart has items from ${cart.restaurantName}. Empty it first or send replace=true.`);
      cart.items = [];
      cart.couponCode = null;
    }
    if (!cart.restaurantSlug || cart.restaurantSlug !== item.restaurantSlug || !cart.items.length) {
      const r = await callService<any>(this.restaurantsUrl, `/api/restaurants/${item.restaurantSlug}`);
      cart.restaurantSlug = r.slug;
      cart.restaurantName = r.name;
    }
    const line = cart.items.find((l) => l.menuItemId === item.id);
    if (line) line.qty = Math.min(20, line.qty + dto.qty);
    else cart.items.push({ menuItemId: item.id, name: item.name, emoji: item.emoji, price: item.price, qty: dto.qty });
    await cart.save();
    return this.summary(userId);
  }

  async setQty(userId: string, menuItemId: string, qty: number) {
    const cart = await this.load(userId);
    const line = cart.items.find((l) => l.menuItemId === menuItemId);
    if (!line) throw new NotFoundException('This item is not in your cart');
    if (qty === 0) cart.items = cart.items.filter((l) => l.menuItemId !== menuItemId);
    else line.qty = qty;
    if (!cart.items.length) Object.assign(cart, { restaurantSlug: null, restaurantName: null, couponCode: null });
    await cart.save();
    return this.summary(userId);
  }

  async setCoupon(userId: string, code: string | null) {
    const cart = await this.load(userId);
    if (code && !cart.items.length) throw new BadRequestException('Add something to your cart before using a code');
    cart.couponCode = code;
    await cart.save();
    const s = await this.summary(userId);
    if (code && s.couponError) {
      cart.couponCode = null;
      await cart.save();
      throw new ConflictException(s.couponError);
    }
    return s;
  }

  async clear(userId: string) {
    await this.carts.updateOne({ userId }, { items: [], restaurantSlug: null, restaurantName: null, couponCode: null }, { upsert: true });
    return this.summary(userId);
  }

  /** INTERNAL — the Orders Service reads the raw cart at checkout. */
  async raw(userId: string) {
    const cart = await this.load(userId);
    return { userId, restaurantSlug: cart.restaurantSlug, items: cart.items.map((l) => ({ menuItemId: l.menuItemId, qty: l.qty })), couponCode: cart.couponCode };
  }
}
