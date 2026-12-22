import { CallHandler, ExecutionContext, Injectable, NestInterceptor } from '@nestjs/common';
import { map, Observable } from 'rxjs';

/**
 * INTERCEPTOR (custom) — makes SHORT POLLING cheap.
 * Feed and summary responses carry a `version` (bumped on every new review / rating). We expose it as an ETag; when the browser polls again
 * with `If-None-Match: "v42"` and nothing changed, we answer `304 Not Modified` with an empty body.
 * Result: polling every 5 seconds costs almost nothing until a review actually arrives.
 */
@Injectable()
export class ETagInterceptor implements NestInterceptor {
  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    const req = context.switchToHttp().getRequest();
    const res = context.switchToHttp().getResponse();
    return next.handle().pipe(
      map((data: any) => {
        if (data?.version === undefined) return data;
        const etag = `"v${data.version}"`;
        res.setHeader('ETag', etag);
        res.setHeader('Cache-Control', 'no-cache');
        if (req.headers['if-none-match'] === etag) {
          res.status(304);
          return undefined;
        }
        return data;
      }),
    );
  }
}
