export const ADMIN_ERROR_CODES = [
  'invalidInput',
  'notFound',
  'forbidden',
  'conflict',
  'jobsUnavailable',
  'processingFailed',
] as const;

export type AdminMessageErrorCode = (typeof ADMIN_ERROR_CODES)[number];

/** Maps any safe error code to a key that exists in the `adminErrors` namespace. */
export function adminErrorKey(code: string | null | undefined): AdminMessageErrorCode {
  return ADMIN_ERROR_CODES.includes(code as AdminMessageErrorCode)
    ? (code as AdminMessageErrorCode)
    : 'processingFailed';
}
