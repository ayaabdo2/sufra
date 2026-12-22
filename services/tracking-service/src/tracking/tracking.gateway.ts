import { forwardRef, Inject, Logger, UseGuards, UseInterceptors } from '@nestjs/common';
import { ConnectedSocket, MessageBody, OnGatewayConnection, SubscribeMessage, WebSocketGateway, WebSocketServer, WsException } from '@nestjs/websockets';
import { Server, Socket } from 'socket.io';
import { serviceUrl } from '../common/config';
import { verifyToken } from '../common/guards/jwt-auth.guard';
import { callService } from '../common/http/internal-http';
import { TrackOrderDto } from './tracking.dto';
import { TrackingService } from './tracking.service';
import { WsAckTimeInterceptor } from './ws-ack-time.interceptor';
import { WsFleetGuard } from './ws-roles.guard';

/**
 * REAL-TIME (WebSockets via socket.io) — path /ws/tracking
 * client -> server: track_order { orderId }, watch_fleet
 * server -> client: location { orderId, position, phase, etaSeconds, progress, ... }  (every tick)
 */
@WebSocketGateway({ path: '/ws/tracking', cors: { origin: true, credentials: true } })
@UseInterceptors(WsAckTimeInterceptor)
export class TrackingGateway implements OnGatewayConnection {
  private readonly logger = new Logger(TrackingGateway.name);
  private readonly ordersUrl = serviceUrl('ORDERS_SERVICE_URL', 4202);
  @WebSocketServer() server: Server;

  constructor(@Inject(forwardRef(() => TrackingService)) private readonly tracking: TrackingService) {}

  handleConnection(client: Socket) {
    const token = (client.handshake.auth?.token as string) || (client.handshake.query?.token as string);
    try {
      client.data.user = token ? verifyToken(token) : null;
    } catch {
      client.data.user = null;
    }
    if (!client.data.user) {
      client.emit('exception', { status: 'error', message: 'Log in to track an order' });
      client.disconnect();
    }
  }

  /** Customer joins the room of THEIR order (ownership checked with the Orders Service, Member 2). */
  @SubscribeMessage('track_order')
  async trackOrder(@ConnectedSocket() client: Socket, @MessageBody() dto: TrackOrderDto) {
    const user = client.data.user;
    const order = await callService<any>(this.ordersUrl, `/api/orders/internal/${dto.orderId}`).catch(() => null);
    if (!order) throw new WsException('Order not found');
    if (order.userId !== user.sub && !['courier', 'staff', 'admin'].includes(user.role)) throw new WsException('Not your order');
    await client.join(`order:${dto.orderId}`);
    const trip = await this.tracking.forOrder(dto.orderId).catch(() => null);
    return { ok: true, orderStatus: order.status, trip };
  }

  @SubscribeMessage('watch_fleet')
  @UseGuards(WsFleetGuard)
  async watchFleet(@ConnectedSocket() client: Socket) {
    await client.join('fleet');
    return { ok: true, trips: await this.tracking.fleet() };
  }

  emitLocation(snapshot: any) {
    if (!this.server) return;
    this.server.to(`order:${snapshot.orderId}`).to('fleet').emit('location', snapshot);
  }
}
