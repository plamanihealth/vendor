'use client';

import { useEffect, useMemo, useRef, useState, type RefObject } from 'react';
import { Search, X } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import type { OrderItemSummary } from '../types/order.types';
import {
  filterOrderItems,
  formatItemCountLabel,
  formatItemMeta,
  formatProductTotalLabel,
  ITEMS_SEARCH_THRESHOLD,
} from '../utils/order-room.utils';

interface OrderItemsDialogProps {
  orderTitle: string;
  vendorName: string;
  items: ReadonlyArray<OrderItemSummary>;
  onClose: () => void;
  restoreFocusRef?: RefObject<HTMLButtonElement | null>;
}

/**
 * Responsive Order Items dialog: centered modal on `sm+`, bottom sheet on mobile.
 * Uses `key={activeOrder.id}` in the parent so search resets cleanly on order change/close.
 */
export function OrderItemsDialog({
  orderTitle,
  vendorName,
  items,
  onClose,
  restoreFocusRef,
}: OrderItemsDialogProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const closeButtonRef = useRef<HTMLButtonElement>(null);

  const shouldShowSearch = items.length >= ITEMS_SEARCH_THRESHOLD;
  const filteredItems = useMemo(
    () => (shouldShowSearch ? filterOrderItems(items, searchQuery) : items),
    [items, searchQuery, shouldShowSearch]
  );

  const isSearching = shouldShowSearch && searchQuery.trim().length > 0;

  useEffect(() => {
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const triggerEl = restoreFocusRef?.current ?? null;
    closeButtonRef.current?.focus();

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        event.stopPropagation();
        onClose();
      }
    }

    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      document.body.style.overflow = previousOverflow;
      triggerEl?.focus();
    };
  }, [onClose, restoreFocusRef]);

  return (
    <div
      className="fixed inset-0 z-50 bg-ink/35 backdrop-blur-[2px] flex items-end sm:items-center justify-center sm:p-4 font-body"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) {
          onClose();
        }
      }}
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="order-items-dialog-title"
        className="w-full max-h-[85dvh] rounded-t-2xl rounded-b-none self-end sm:self-auto sm:max-w-[540px] sm:max-h-[80dvh] sm:rounded-2xl sm:border sm:border-outline bg-surface shadow-xl flex flex-col overflow-hidden"
      >
        {/* Sticky Header */}
        <header className="px-5 py-4 border-b border-outline shrink-0 flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h2
              id="order-items-dialog-title"
              className="text-[15px] leading-[20px] font-medium text-ink"
            >
              Order items
            </h2>
            <p className="text-[12.5px] leading-[18px] font-normal text-ink-muted mt-0.5 truncate">
              {orderTitle} · {vendorName} · {formatItemCountLabel(items.length)}
            </p>
          </div>

          <button
            ref={closeButtonRef}
            type="button"
            aria-label="Close order items"
            onClick={onClose}
            className="inline-flex items-center justify-center w-8 h-8 rounded-lg text-ink-secondary hover:bg-surface-inset hover:text-ink transition-colors shrink-0 cursor-pointer"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </header>

        {/* Conditional Search Bar (only when >= 6 items) */}
        {shouldShowSearch && (
          <div className="px-5 py-2.5 border-b border-outline/60 bg-surface-inset/60 shrink-0">
            <div className="relative">
              <Search
                className="w-4 h-4 text-ink-timestamp absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                type="search"
                value={searchQuery}
                onChange={(event) => setSearchQuery(event.target.value)}
                placeholder="Search product or SKU..."
                aria-label="Search product or SKU"
                className="w-full h-9 pl-9 pr-3 rounded-lg bg-surface border border-outline text-[14px] sm:text-[13.5px] font-normal leading-[18px] text-ink placeholder:text-ink-muted focus:border-accent focus:outline-none"
              />
            </div>
          </div>
        )}

        {/* Scrollable Product List */}
        <div className="min-h-0 flex-1 overflow-y-auto px-5">
          {items.length === 0 ? (
            <p className="py-10 text-center text-[13.5px] font-normal text-ink-muted">
              No items attached to this order.
            </p>
          ) : filteredItems.length === 0 ? (
            <p className="py-10 text-center text-[13.5px] font-normal text-ink-muted">
              No matching items
            </p>
          ) : (
            <ol className="divide-y divide-outline/60">
              {filteredItems.map((item, idx) => {
                const meta = formatItemMeta(item);
                return (
                  <li
                    key={`${item.sku ?? item.name}-${idx}`}
                    className="py-3 px-1 -mx-1 rounded-lg hover:bg-surface-inset/80 flex items-start gap-3 transition-colors"
                  >
                    <span className="w-6 shrink-0 text-[12px] leading-[20px] font-normal text-ink-timestamp tabular-nums pt-0.5">
                      {idx + 1}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="text-[14px] leading-[20px] font-normal text-ink break-words">
                        {item.name}
                      </p>
                      {meta && (
                        <p className="text-[12px] leading-[17px] font-normal text-ink-muted mt-0.5">
                          {meta}
                        </p>
                      )}
                    </div>
                    <span className="shrink-0 text-right text-[13.5px] leading-[20px] font-medium text-ink-body tabular-nums whitespace-nowrap pt-0.5">
                      {item.quantity} {item.unit}
                    </span>
                  </li>
                );
              })}
            </ol>
          )}
        </div>

        {/* Sticky Footer */}
        <footer className="px-5 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] border-t border-outline bg-surface-inset/70 shrink-0 flex items-center justify-between gap-3">
          <p className="text-[12.5px] leading-[18px] font-normal text-ink-muted tabular-nums">
            {isSearching
              ? `Showing ${filteredItems.length} of ${items.length} items`
              : formatProductTotalLabel(items.length)}
          </p>

          <Button
            variant="secondary"
            onClick={onClose}
            className="h-8 px-3.5 rounded-lg text-[13px] font-medium shrink-0"
          >
            Close
          </Button>
        </footer>
      </section>
    </div>
  );
}
