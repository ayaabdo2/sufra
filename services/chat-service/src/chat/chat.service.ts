import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { Message, MessageDocument, SenderRole } from './message.schema';

@Injectable()
export class ChatService {
  constructor(@InjectModel(Message.name) private readonly messages: Model<MessageDocument>) {}

  async add(ticketId: string, senderId: string | null, senderName: string, senderRole: SenderRole, text: string) {
    const m = await this.messages.create({ ticketId, senderId, senderName, senderRole, text, seenBy: senderId ? [senderId] : [] });
    return this.toDto(m);
  }

  async history(ticketId: string, limit = 100) {
    return (await this.messages.find({ ticketId }).sort({ createdAt: 1 }).limit(limit)).map((m) => this.toDto(m));
  }

  async agentHasReplied(ticketId: string) {
    return !!(await this.messages.exists({ ticketId, senderRole: 'agent' }));
  }

  async markSeen(ticketId: string, userId: string) {
    const res = await this.messages.updateMany({ ticketId, seenBy: { $ne: userId } }, { $push: { seenBy: userId } });
    return res.modifiedCount;
  }

  toDto(m: MessageDocument) {
    return { id: m.id, ticketId: m.ticketId, senderId: m.senderId, senderName: m.senderName, senderRole: m.senderRole, text: m.text, seenBy: m.seenBy, createdAt: (m as any).createdAt };
  }
}
