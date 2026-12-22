import { Injectable, Logger, NotFoundException, OnModuleInit } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { serviceUrl } from '../common/config';
import { callService, notifyService } from '../common/http/internal-http';
import { Courier, CourierDocument, Job, JobDocument, Point } from './delivery.schema';
import { CreateJobDto } from './delivery.dto';
import { ZONES } from './zones';

const SEED_COURIERS = [
  { name: 'Hassan Mahmoud', vehicle: 'motorbike', position: { x: 25, y: 48 }, rating: 4.9, color: '#e5372a', accountEmail: 'courier@sufra.app' },
  { name: 'Mona Adel', vehicle: 'motorbike', position: { x: 47, y: 44 }, rating: 4.8, color: '#2563eb' },
  { name: 'Karim Fathy', vehicle: 'bike', position: { x: 33, y: 28 }, rating: 4.7, color: '#2f6b3a' },
  { name: 'Yara Samir', vehicle: 'car', position: { x: 62, y: 80 }, rating: 4.9, color: '#a855f7' },
  { name: 'Omar Nabil', vehicle: 'motorbike', position: { x: 80, y: 40 }, rating: 4.6, color: '#ca8a04' },
  { name: 'Salma Ashraf', vehicle: 'motorbike', position: { x: 85, y: 22 }, rating: 4.8, color: '#ea580c' },
  { name: 'Ziad Lotfy', vehicle: 'car', position: { x: 90, y: 75 }, rating: 4.7, color: '#db2777' },
  { name: 'Nour Hamdy', vehicle: 'bike', position: { x: 14, y: 38 }, rating: 4.9, color: '#0d9488' },
] as const;

export const manhattan = (a: Point, b: Point) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);

/**
 * Integrations: Orders (Member 2) creates jobs and receives picked_up/delivered;
 * Tracking (same owner) drives the courier on the map and reports arrivals;
 * Notifications (Member 7) tells the customer who is coming.
 */
@Injectable()
export class DeliveryService implements OnModuleInit {
  private readonly logger = new Logger(DeliveryService.name);
  private readonly ordersUrl = serviceUrl('ORDERS_SERVICE_URL', 4202);
  private readonly trackingUrl = serviceUrl('TRACKING_SERVICE_URL', 4402);
  private readonly notificationsUrl = serviceUrl('NOTIFICATIONS_SERVICE_URL', 4701);

  constructor(@InjectModel(Courier.name) private readonly couriers: Model<CourierDocument>, @InjectModel(Job.name) private readonly jobs: Model<JobDocument>) {}

  async onModuleInit() {
    if ((await this.couriers.countDocuments()) === 0) {
      await this.couriers.insertMany(SEED_COURIERS as any);
      this.logger.log(`Seeded ${SEED_COURIERS.length} couriers`);
    }
  }

  zones() {
    return ZONES;
  }

  async fleet() {
    const list = await this.couriers.find().sort({ status: 1, name: 1 });
    const active = await this.jobs.find({ status: { $ne: 'delivered' } }).lean();
    return list.map((c) => ({ ...this.courierDto(c), currentJob: active.find((j) => j.courierId === c.id)?.orderCode ?? null }));
  }

  /**
   * DISPATCH — nearest AVAILABLE courier to the restaurant (Manhattan distance on the city grid).
   * If everyone is busy, the courier with the fewest deliveries today takes it.
   */
  async createJob(dto: CreateJobDto) {
    const existing = await this.jobs.findOne({ orderId: dto.orderId });
    if (existing) return this.jobDto(existing);
    let pool = await this.couriers.find({ status: 'available' });
    if (!pool.length) pool = await this.couriers.find({ status: { $ne: 'offline' } }).sort({ deliveries: 1 }).limit(3);
    if (!pool.length) throw new NotFoundException('No courier is online');
    const courier = pool.sort((a, b) => manhattan(a.position, dto.pickup) - manhattan(b.position, dto.pickup))[0];
    courier.status = 'busy';
    await courier.save();
    const job = await this.jobs.create({
      ...dto,
      courierId: courier.id,
      courierName: courier.name,
      vehicle: courier.vehicle,
      distanceUnits: manhattan(courier.position, dto.pickup) + manhattan(dto.pickup, dto.dropoff),
    });
    this.logger.log(`Assigned ${courier.name} to order ${dto.orderCode}`);
    // Tracking (same owner) starts moving the courier on the live map
    await callService(this.trackingUrl, '/api/tracking/internal/start', {
      method: 'POST',
      body: { orderId: job.orderId, jobId: job.id, userId: job.userId, courierId: courier.id, courierName: courier.name, vehicle: courier.vehicle, color: courier.color, from: courier.position, pickup: job.pickup, dropoff: job.dropoff },
    }).catch((e) => this.logger.warn(`Tracking not started: ${e.message}`));
    notifyService(this.notificationsUrl, '/api/notifications/internal', {
      userId: job.userId, type: 'delivery', title: `${courier.name} will deliver your order`, body: `${courier.vehicle} courier, rated ${courier.rating}★ — follow them live on the map.`, link: `/track/${job.orderId}`,
    });
    return this.jobDto(job);
  }

  /** INTERNAL — Tracking reports that the courier reached the restaurant or the customer. */
  async arrived(jobId: string, stop: 'pickup' | 'dropoff', position: Point) {
    const job = await this.jobs.findById(jobId);
    if (!job) throw new NotFoundException('Job not found');
    if (stop === 'pickup' && job.status === 'assigned') {
      job.status = 'picked_up';
      job.pickedUpAt = new Date();
      await job.save();
      await this.tellOrders(job, 'picked_up');
    }
    if (stop === 'dropoff' && job.status !== 'delivered') await this.finish(job, position);
    return this.jobDto(job);
  }

  /** Admin / courier override: mark delivered now (also used by the seed script). */
  async complete(orderId: string) {
    const job = await this.jobs.findOne({ orderId });
    if (!job) throw new NotFoundException('Job not found');
    await callService(this.trackingUrl, `/api/tracking/internal/stop/${orderId}`, { method: 'POST' }).catch(() => undefined);
    if (job.status === 'assigned') {
      job.status = 'picked_up';
      job.pickedUpAt = new Date();
      await job.save();
      await this.tellOrders(job, 'picked_up');
    }
    if (job.status !== 'delivered') await this.finish(job, job.dropoff);
    return this.jobDto(job);
  }

  private async finish(job: JobDocument, position: Point) {
    job.status = 'delivered';
    job.deliveredAt = new Date();
    await job.save();
    await this.couriers.updateOne({ _id: job.courierId }, { status: 'available', position, $inc: { deliveries: 1 } });
    await this.tellOrders(job, 'delivered');
    this.logger.log(`Delivered order ${job.orderCode}`);
  }

  private tellOrders(job: JobDocument, status: 'picked_up' | 'delivered') {
    return callService(this.ordersUrl, `/api/orders/internal/${job.orderId}/delivery-status`, {
      method: 'POST',
      body: { status, courier: { id: job.courierId, name: job.courierName, vehicle: job.vehicle } },
    }).catch((e) => this.logger.warn(`Orders not updated (${status}): ${e.message}`));
  }

  async activeJobs() {
    return (await this.jobs.find({ status: { $ne: 'delivered' } }).sort({ createdAt: 1 })).map((j) => this.jobDto(j));
  }

  async setCourierStatus(id: string, status: 'available' | 'offline') {
    const c = await this.couriers.findById(id);
    if (!c) throw new NotFoundException('Courier not found');
    if (c.status === 'busy') return this.courierDto(c);
    c.status = status;
    await c.save();
    return this.courierDto(c);
  }

  courierDto(c: CourierDocument) {
    return { id: c.id, name: c.name, vehicle: c.vehicle, status: c.status, position: c.position, rating: c.rating, deliveries: c.deliveries, color: c.color };
  }

  jobDto(j: JobDocument) {
    return {
      id: j.id, orderId: j.orderId, orderCode: j.orderCode, customerName: j.customerName, restaurantSlug: j.restaurantSlug, restaurantName: j.restaurantName,
      pickup: j.pickup, dropoff: j.dropoff, area: j.area, status: j.status, distanceUnits: j.distanceUnits, pickedUpAt: j.pickedUpAt, deliveredAt: j.deliveredAt,
      courier: { id: j.courierId, name: j.courierName, vehicle: j.vehicle },
    };
  }
}
