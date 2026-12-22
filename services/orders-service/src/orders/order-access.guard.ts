import { CanActivate, ExecutionContext, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { isValidObjectId, Model } from 'mongoose';
import { Order, OrderDocument } from './order.schema';

/**
 * GUARD (custom) — an order can be read only by the customer who placed it, or by staff/admin.
 * Runs after JwtAuthGuard; attaches the loaded order to request.order.
 */
@Injectable()
export class OrderAccessGuard implements CanActivate {
  constructor(@InjectModel(Order.name) private readonly orders: Model<OrderDocument>) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const req = context.switchToHttp().getRequest();
    if (!isValidObjectId(req.params.id)) throw new NotFoundException('Order not found');
    const order = await this.orders.findById(req.params.id);
    if (!order) throw new NotFoundException('Order not found');
    if (order.userId !== req.user.sub && !['staff', 'admin'].includes(req.user.role)) throw new ForbiddenException('Not your order');
    req.order = order;
    return true;
  }
}
