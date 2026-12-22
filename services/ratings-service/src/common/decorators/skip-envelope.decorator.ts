import { SetMetadata } from '@nestjs/common';

/** Mark a handler whose response must NOT be wrapped by ResponseEnvelopeInterceptor (HTML, raw webhooks...). */
export const SKIP_ENVELOPE = 'skipEnvelope';
export const SkipEnvelope = () => SetMetadata(SKIP_ENVELOPE, true);
