import 'server-only';

/**
 * E13-02 contract (M9; `m9-originals-core` implements the body). The ONLY place that decides whether a user may open
 * an Original's modules. Server-side only; `userId` always comes from `requireUser()`.
 */
export type OriginalAccessReason =
  /** Pro or Pro BYOK active plan (`resolveActivePlan`): every published Original is open. */
  | 'plan'
  /** A paid `original_purchases` row: lifetime access to that Original (decision 2026-11-20). */
  | 'purchase'
  /** Only the first `originals.sample_module_count` modules are open. */
  | 'sample'
  /** Unpublished (admins may still preview) or unknown Original. */
  | 'none';

export type OriginalAccess = {
  reason: OriginalAccessReason;
  /** True when every module is open (`plan`, `purchase`, or an admin preview). */
  full: boolean;
  /** Number of modules open from the start of the path (order index); `Infinity` when `full`. */
  openModuleCount: number;
};

export async function getOriginalAccess(
  identity: { userId: string; role?: 'user' | 'admin' } | null,
  originalId: string,
): Promise<OriginalAccess> {
  void identity;
  void originalId;
  throw new Error('getOriginalAccess is implemented by the m9-originals-core task');
}
