/** The frontend only ever talks to the API Gateway. */
export const PUBLIC_GATEWAY = (process.env.NEXT_PUBLIC_GATEWAY_URL ?? 'http://localhost:4000').replace(/\/$/, '');
export const SERVER_GATEWAY = (process.env.GATEWAY_URL ?? process.env.NEXT_PUBLIC_GATEWAY_URL ?? 'http://localhost:4000').replace(/\/$/, '');
export const TOKEN_COOKIE = 'sf_token';
export const USER_COOKIE = 'sf_user';
