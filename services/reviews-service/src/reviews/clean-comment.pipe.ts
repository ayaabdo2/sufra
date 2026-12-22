import { Injectable, PipeTransform } from '@nestjs/common';
import { CreateReviewDto } from './reviews.dto';

const BLOCKED = ['idiot', 'stupid', 'trash', 'garbage', 'hmar', '7mar', 'kalb'];
const PATTERN = new RegExp(`\\b(${BLOCKED.join('|')})\\b`, 'gi');

/**
 * PIPE (custom) — cleans review text before it is stored: collapses whitespace, masks insults
 * ("trash" -> "t***h") and de-duplicates tags, so the public feed stays readable.
 */
@Injectable()
export class CleanCommentPipe implements PipeTransform<CreateReviewDto, CreateReviewDto> {
  transform(dto: CreateReviewDto): CreateReviewDto {
    const comment = (dto.comment ?? '').replace(/\s+/g, ' ').trim().replace(PATTERN, (w) => w[0] + '*'.repeat(w.length - 2) + w[w.length - 1]);
    return { ...dto, comment, tags: [...new Set(dto.tags ?? [])] };
  }
}
