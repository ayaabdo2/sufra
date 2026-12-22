import { Injectable, PipeTransform } from '@nestjs/common';
import { CreateTicketDto } from './support.dto';

/** PIPE (custom) — tidies a new ticket: trims, collapses spaces and capitalises the subject line. */
@Injectable()
export class TidyTicketPipe implements PipeTransform<CreateTicketDto, CreateTicketDto> {
  transform(dto: CreateTicketDto): CreateTicketDto {
    const subject = dto.subject.replace(/\s+/g, ' ').trim();
    return { ...dto, subject: subject.charAt(0).toUpperCase() + subject.slice(1), message: dto.message.trim() };
  }
}
