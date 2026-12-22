import { forwardRef, Inject, Injectable, Logger, NotFoundException, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { serviceUrl } from '../common/config';
import { callService } from '../common/http/internal-http';
import { StartTripDto } from './tracking.dto';
import { TrackingGateway } from './tracking.gateway';
import { Point, Trip, TripDocument } from './trip.schema';

const TICK_MS = Number(process.env.TRACKING_TICK_MS ?? 1000);
const SPEED: Record<string, number> = { bike: 1, motorbike: 2, car: 2 }; // grid units per tick
const WAIT_AT_RESTAURANT_TICKS = 3;

/** Street route on the grid: first along x, then along y, one unit per step. */
function route(a: Point, b: Point): Point[] {
  const pts: Point[] = [];
  let { x, y } = a;
  while (x !== b.x) {
    x += Math.sign(b.x - x);
    pts.push({ x, y });
  }
  while (y !== b.y) {
    y += Math.sign(b.y - y);
    pts.push({ x, y });
  }
  return pts;
}

/**
 * The courier simulator + position store. Every tick each active trip moves 1-2 street blocks; the new
 * position is pushed over WebSockets to the customer's order room and to the fleet room.
 * Reaching the restaurant / customer is reported to the Delivery Service, which updates the order.
 */
@Injectable()
export class TrackingService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(TrackingService.name);
  private readonly deliveryUrl = serviceUrl('DELIVERY_SERVICE_URL', 4401);
  private timer?: NodeJS.Timeout;

  constructor(@InjectModel(Trip.name) private readonly trips: Model<TripDocument>, @Inject(forwardRef(() => TrackingGateway)) private readonly gateway: TrackingGateway) {}

  onModuleInit() {
    // one clock for all trips; active trips survive a restart because their state is in MongoDB
    this.timer = setInterval(() => this.tick().catch((e) => this.logger.warn(e.message)), TICK_MS);
  }
  onModuleDestroy() {
    if (this.timer) clearInterval(this.timer);
  }

  async start(dto: StartTripDto) {
    const toRestaurant = route(dto.from, dto.pickup);
    const toCustomer = route(dto.pickup, dto.dropoff);
    const full = [dto.from, ...toRestaurant, ...toCustomer];
    const trip = await this.trips.findOneAndUpdate(
      { orderId: dto.orderId },
      {
        $set: {
          jobId: dto.jobId, userId: dto.userId, courierId: dto.courierId, courierName: dto.courierName, vehicle: dto.vehicle, color: dto.color ?? '#e5372a',
          pickup: dto.pickup, dropoff: dto.dropoff, route: full, pickupIndex: toRestaurant.length, index: 0,
          phase: toRestaurant.length ? 'to_restaurant' : 'at_restaurant', waitTicks: 0, active: true, finishedAt: null,
        },
      },
      { upsert: true, new: true },
    );
    this.logger.log(`Trip started for order ${dto.orderId}: ${full.length - 1} blocks`);
    this.gateway.emitLocation(this.snapshot(trip!));
    return this.snapshot(trip!);
  }

  async stop(orderId: string) {
    await this.trips.updateOne({ orderId }, { active: false, finishedAt: new Date() });
    return { stopped: true, orderId };
  }

  private async tick() {
    const active = await this.trips.find({ active: true });
    for (const t of active) {
      if (t.phase === 'at_restaurant') {
        if (++t.waitTicks >= WAIT_AT_RESTAURANT_TICKS) {
          t.phase = 'to_customer';
          await this.report(t, 'pickup');
        }
      } else {
        t.index = Math.min(t.route.length - 1, t.index + (SPEED[t.vehicle] ?? 1));
        if (t.phase === 'to_restaurant' && t.index >= t.pickupIndex) {
          t.index = t.pickupIndex;
          t.phase = 'at_restaurant';
        } else if (t.phase === 'to_customer' && t.index >= t.route.length - 1) {
          t.phase = 'arrived';
          t.active = false;
          t.finishedAt = new Date();
          await this.report(t, 'dropoff');
          this.logger.log(`Arrived at the customer for order ${t.orderId}`);
        }
      }
      await t.save();
      this.gateway.emitLocation(this.snapshot(t));
    }
  }

  private report(t: TripDocument, stop: 'pickup' | 'dropoff') {
    return callService(this.deliveryUrl, `/api/delivery/internal/jobs/${t.jobId}/arrived`, { method: 'POST', body: { stop, position: t.route[t.index] } }).catch((e) =>
      this.logger.warn(`Delivery not told about ${stop}: ${e.message}`),
    );
  }

  async forOrder(orderId: string) {
    const t = await this.trips.findOne({ orderId });
    if (!t) throw new NotFoundException('No courier on the way for this order yet');
    return this.snapshot(t, true);
  }

  async fleet() {
    return (await this.trips.find({ active: true })).map((t) => this.snapshot(t));
  }

  snapshot(t: TripDocument, withRoute = false) {
    const speed = SPEED[t.vehicle] ?? 1;
    const remaining = t.route.length - 1 - t.index + (t.phase === 'to_restaurant' || t.phase === 'at_restaurant' ? WAIT_AT_RESTAURANT_TICKS - t.waitTicks : 0);
    return {
      orderId: t.orderId, userId: t.userId, courierId: t.courierId, courierName: t.courierName, vehicle: t.vehicle, color: t.color,
      position: t.route[t.index], pickup: t.pickup, dropoff: t.dropoff, phase: t.phase, active: t.active,
      progress: Math.round((t.index / Math.max(1, t.route.length - 1)) * 100),
      etaSeconds: t.phase === 'arrived' ? 0 : Math.ceil((Math.max(0, remaining) / speed) * (TICK_MS / 1000)),
      ...(withRoute ? { route: t.route, trail: t.route.slice(0, t.index + 1) } : {}),
    };
  }
}
