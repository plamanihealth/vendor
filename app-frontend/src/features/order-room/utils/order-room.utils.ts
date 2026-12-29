import type { OrderItemSummary } from '../types/order.types';

export const ITEMS_SEARCH_THRESHOLD = 6;

export function formatItemCountLabel(count: number): string {
  return count === 1 ? '1 item' : `${count} items`;
}

export function formatProductTotalLabel(count: number): string {
  return count === 1 ? '1 product total' : `${count} products total`;
}

/**
 * Formats a concise single-line preview capped at `maxNames` items
 * (e.g., `"Corrugated Boxes, Stretch Film, +1 more"`).
 */
export function formatItemsPreview(
  items: ReadonlyArray<OrderItemSummary>,
  maxNames = 2
): string {
  if (items.length === 0) return '';
  const visible = items.slice(0, maxNames).map((item) => item.name);
  const remaining = items.length - visible.length;
  if (remaining > 0) {
    return `${visible.join(', ')}, +${remaining} more`;
  }
  return visible.join(', ');
}

/**
 * Pure filter matching item name, optional SKU, or optional specification note.
 */
export function filterOrderItems(
  items: ReadonlyArray<OrderItemSummary>,
  rawQuery: string
): ReadonlyArray<OrderItemSummary> {
  const query = rawQuery.trim().toLowerCase();
  if (!query) return items;
  return items.filter((item) => {
    const haystack = `${item.name} ${item.sku ?? ''} ${item.spec ?? ''}`.toLowerCase();
    return haystack.includes(query);
  });
}

export function formatItemMeta(item: OrderItemSummary): string {
  const parts = [item.sku, item.spec].filter(Boolean);
  return parts.join(' · ');
}
