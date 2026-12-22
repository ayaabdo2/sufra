import { HttpException, HttpStatus, Injectable, Logger } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { callService } from '../common/http/internal-http';
import { serviceUrl } from '../common/config';
import { Transaction, TransactionDocument, Wallet, WalletDocument } from './wallet.schema';
import { PaymentWebhookDto } from './wallet.dto';

const WELCOME_BONUS = 300;

@Injectable()
export class WalletService {
  private readonly logger = new Logger(WalletService.name);
  private readonly paymentsUrl = serviceUrl('PAYMENTS_SERVICE_URL', 4301);
  private readonly selfUrl = (process.env.PUBLIC_URL ?? process.env.RENDER_EXTERNAL_URL ?? 'http://127.0.0.1:4302').replace(/\/$/, '');

  constructor(
    @InjectModel(Wallet.name) private readonly wallets: Model<WalletDocument>,
    @InjectModel(Transaction.name) private readonly txns: Model<TransactionDocument>,
  ) {}

  /** Lazily creates the wallet; new customers get a welcome bonus so they can order immediately. */
  async getOrCreate(userId: string) {
    let w = await this.wallets.findOne({ userId });
    if (!w) {
      try {
        w = await this.wallets.create({ userId, balance: 0 });
        await this.credit(userId, WELCOME_BONUS, `welcome:${userId}`, 'Welcome bonus 🎉');
        w = await this.wallets.findOne({ userId });
      } catch (e: any) {
        if (e?.code !== 11000) throw e;
        w = await this.wallets.findOne({ userId });
      }
    }
    return { userId, balance: w!.balance, currency: w!.currency };
  }

  async transactions(userId: string) {
    const list = await this.txns.find({ userId }).sort({ createdAt: -1 }).limit(50).lean();
    return list.map((t: any) => ({ id: String(t._id), type: t.type, amount: t.amount, reason: t.reason, reference: t.reference, balanceAfter: t.balanceAfter, at: t.createdAt }));
  }

  /** Top-up goes through Member 3's own Payments Service; the money arrives by webhook. */
  async topUp(userId: string, amount: number) {
    await this.getOrCreate(userId);
    return callService<{ paymentId: string; checkoutUrl: string }>(this.paymentsUrl, '/api/payments/internal/intents', {
      method: 'POST',
      body: {
        userId,
        amount,
        purpose: 'wallet_topup',
        description: `Wallet top-up EGP ${amount}`,
        referenceIds: [userId],
        notifyUrl: `${this.selfUrl}/api/wallets/webhooks/payment`,
      },
    });
  }

  async handlePaymentWebhook(evt: PaymentWebhookDto) {
    if (evt.type !== 'payment.succeeded' || evt.data.purpose !== 'wallet_topup') return { received: true, ignored: true };
    const result = await this.credit(evt.data.userId, evt.data.amount, `topup:${evt.data.paymentId}`, 'Wallet top-up');
    return { received: true, credited: result.applied, balance: result.balance };
  }

  /**
   * ATOMIC debit: the balance check and the decrement are ONE MongoDB operation
   * ({ balance: { $gte: amount } } + $inc), so two parallel orders can never overspend the wallet.
   */
  async debit(userId: string, amount: number, reference: string, reason: string) {
    await this.getOrCreate(userId);
    const key = `debit:${reference}`;
    const existing = await this.txns.findOne({ idempotencyKey: key });
    if (existing) return { applied: false, balance: existing.balanceAfter, duplicate: true };
    const w = await this.wallets.findOneAndUpdate({ userId, balance: { $gte: amount } }, { $inc: { balance: -amount } }, { new: true });
    if (!w) throw new HttpException('Insufficient wallet balance', HttpStatus.PAYMENT_REQUIRED);
    try {
      await this.txns.create({ userId, type: 'debit', amount, reason, reference, balanceAfter: w.balance, idempotencyKey: key });
    } catch (e: any) {
      if (e?.code === 11000) {
        await this.wallets.updateOne({ userId }, { $inc: { balance: amount } }); // lost a race with a duplicate: undo
        return { applied: false, duplicate: true, balance: w.balance + amount };
      }
      throw e;
    }
    return { applied: true, balance: w.balance };
  }

  async refund(userId: string, amount: number, reference: string, reason: string) {
    return this.credit(userId, amount, `refund:${reference}`, reason);
  }

  private async credit(userId: string, amount: number, reference: string, reason: string) {
    const key = `credit:${reference}`;
    if (await this.txns.exists({ idempotencyKey: key })) {
      const w = await this.wallets.findOne({ userId });
      return { applied: false, balance: w?.balance ?? 0 };
    }
    const w = await this.wallets.findOneAndUpdate({ userId }, { $inc: { balance: amount } }, { new: true, upsert: true });
    try {
      await this.txns.create({ userId, type: 'credit', amount, reason, reference, balanceAfter: w!.balance, idempotencyKey: key });
    } catch (e: any) {
      if (e?.code === 11000) {
        await this.wallets.updateOne({ userId }, { $inc: { balance: -amount } });
        return { applied: false, balance: w!.balance - amount };
      }
      throw e;
    }
    this.logger.log(`Credited ${amount} to ${userId} (${reason})`);
    return { applied: true, balance: w!.balance };
  }
}
