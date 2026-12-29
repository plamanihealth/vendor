'use client';

import type { RefObject } from 'react';
import { Package } from 'lucide-react';
import type { OrderItemSummary, OrderStatus } from '../types/order.types';
import { formatItemCountLabel, formatItemsPreview } from '../utils/order-room.utils';
import { OrderStatusMenu } from './OrderThreadHeader';

interface OrderItemsStripProps {
  items: ReadonlyArray<OrderItemSummary>;
  status: OrderStatus;
  onStatusChange: (status: OrderStatus) => void;
  onOpenDialog: () => void;
  triggerRef: RefObject<HTMLButtonElement | null>;
}

/**
 * Static single-line summary strip beneath the chat header.
 * Keeps messages steady and opens `OrderItemsDialog` on click.
 */
export function OrderItemsStrip({
  items,
  status,
  onStatusChange,
  onOpenDialog,
  triggerRef,
}: OrderItemsStripProps) {
  const preview = formatItemsPreview(items, 2);

  return (
    <div className="h-[40px] shrink-0 px-3 sm:px-5 border-b border-outline bg-surface-inset/70 flex items-center justify-between gap-3 font-body">
      <div className="min-w-0 flex-1 flex items-center gap-2 text-[13px] text-ink-secondary">
        {/* Mobile status dropdown pill sits cleanly on the same slim sub-bar */}
        <div className="sm:hidden shrink-0">
          <OrderStatusMenu
            status={status}
            onStatusChange={onStatusChange}
            compact
          />
        </div>

        <Package
          className="w-3.5 h-3.5 shrink-0 text-ink-timestamp hidden sm:block"
          aria-hidden="true"
        />

        <p className="min-w-0 truncate text-[13px] leading-[18px]">
          <span className="font-medium text-ink-body tabular-nums whitespace-nowrap">
            {formatItemCountLabel(items.length)}
          </span>
          {preview && (
            <span className="hidden sm:inline font-normal text-ink-muted">
              {' '}· {preview}
            </span>
          )}
        </p>
      </div>

      <button
        ref={triggerRef}
        type="button"
        onClick={onOpenDialog}
        className="shrink-0 text-[13px] leading-[18px] font-medium text-primary hover:underline whitespace-nowrap cursor-pointer"
      >
        View items
      </button>
    </div>
  );
}
