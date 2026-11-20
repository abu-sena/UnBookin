import 'server-only';
import { SourceError } from '@/lib/sources/errors';

/**
 * M9 admin error codes. Only these safe codes cross a Server Action boundary;
 * vendor/database messages never do. UI copy lives in `messages/id.json` under
 * `adminErrors`.
 */
export const ADMIN_ERROR_CODES = [
  'invalidInput',
  'notFound',
  'forbidden',
  'conflict',
  'jobsUnavailable',
  'processingFailed',
] as const;

export type AdminErrorCode = (typeof ADMIN_ERROR_CODES)[number];

export class AdminError extends Error {
  readonly code: AdminErrorCode;

  constructor(code: AdminErrorCode) {
    super(code);
    this.name = 'AdminError';
    this.code = code;
  }
}

export type AdminActionResult<T> = { ok: true; data: T } | { ok: false; error: AdminErrorCode };

export function toAdminErrorCode(error: unknown): AdminErrorCode {
  if (error instanceof AdminError) return error.code;
  if (error instanceof SourceError) {
    if (error.code === 'invalidInput' || error.code === 'notFound') return error.code;
    if (error.code === 'jobsUnavailable') return 'jobsUnavailable';
    return 'processingFailed';
  }
  if (error instanceof SyntaxError) return 'invalidInput';
  return 'processingFailed';
}

export function adminFailure(error: unknown): { ok: false; error: AdminErrorCode } {
  return { ok: false, error: toAdminErrorCode(error) };
}
