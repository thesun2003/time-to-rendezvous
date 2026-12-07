import type { Rejection, RejectionCode } from './types';

export const rejection = (code: RejectionCode, message: string): Rejection => ({ ok: false, code, message });
