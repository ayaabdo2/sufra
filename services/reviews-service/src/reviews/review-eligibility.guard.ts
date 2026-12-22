import { CanActivate, ExecutionContext, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { serviceUrl } from '../common/config';
import { callService } from '../common/http/internal-http';

/**
 * GUARD (custom) — "verified buyer" check: the order in the body must exist in the Orders Service
 * (Member 2), belong to the caller and be delivered. The order is attached to request.order.
 */
@Injectable()
export class ReviewEligibilityGuard implements CanActivate {
  private readonly ordersUrl = serviceUrl('ORDERS_SERVICE_URL', 4202);

  async canActivate(ctx: ExecutionContext): Promise<boolean> {
    const req = ctx.switchToHttp().getRequest();
    const orderId = req.body?.orderId;
    if (!orderId || !/^[a-f0-9]{24}$/i.test(orderId)) throw new NotFoundException('orderId is required');
    const order = await callService<any>(this.ordersUrl, `/api/orders/internal/${orderId}`).catch(() => null);
    if (!order) throw new NotFoundException('Order not found');
    if (order.userId !== req.user.sub) throw new ForbiddenException('You can only review your own orders');
    if (order.status !== 'delivered') throw new ForbiddenException('You can review an order after it is delivered');
    req.order = order;
    return true;
  }
}
