import { Injectable, PipeTransform } from '@nestjs/common';
import { SendDto } from './chat.dto';

/**
 * PIPE (custom, WebSocket) — strips HTML tags and control characters and collapses whitespace,
 * so a chat message can never inject markup into the agent console or the customer's page.
 */
@Injectable()
export class SanitizeMessagePipe implements PipeTransform<SendDto, SendDto> {
  transform(dto: SendDto): SendDto {
    const text = dto.text
      .replace(/<[^>]*>/g, '')
      .replace(/[\u0000-\u0008\u000B-\u001F]/g, '')
      .replace(/[ \t]+/g, ' ')
      .trim();
    return { ...dto, text: text || '…' };
  }
}
