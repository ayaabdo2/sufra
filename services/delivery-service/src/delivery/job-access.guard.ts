import { CanActivate, ExecutionContext, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { Job, JobDocument } from './delivery.schema';

/**
 * GUARD (custom) — a delivery job is visible to the customer who ordered it, couriers, staff and admins.
 * Loads the job by :orderId once and attaches it to request.job.
 */
@Injectable()
export class JobAccessGuard implements CanActivate {
  constructor(@InjectModel(Job.name) private readonly jobs: Model<JobDocument>) {}

  async canActivate(ctx: ExecutionContext): Promise<boolean> {
    const req = ctx.switchToHttp().getRequest();
    const job = await this.jobs.findOne({ orderId: req.params.orderId });
    if (!job) throw new NotFoundException('No courier assigned to this order yet');
    if (job.userId !== req.user.sub && !['courier', 'staff', 'admin'].includes(req.user.role)) throw new ForbiddenException('Not your delivery');
    req.job = job;
    return true;
  }
}
