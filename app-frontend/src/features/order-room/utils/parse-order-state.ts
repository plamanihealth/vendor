import type { OrderPreviewState } from '../types/order.types';

const VALID_STATES: ReadonlySet<OrderPreviewState> = new Set([
  'login',
  'ready',
  'invalid',
  'removed',
]);

/**
 * Safely parses the `?state=` query parameter for `/order/` UI previews.
 * Defaults to `'login'` when missing or invalid.
 */
export function parseOrderPreviewState(rawState: string | null): OrderPreviewState {
  if (!rawState) return 'login';
  const normalized = rawState.trim().toLowerCase() as OrderPreviewState;
  return VALID_STATES.has(normalized) ? normalized : 'login';
}
