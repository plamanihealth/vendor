'use client';

import { Search } from 'lucide-react';
import { BrandMark } from '@/components/ui/BrandMark';
import { cn } from '@/utils/cn';
import { AVATAR_TONE_CLASSES } from '../constants';
import type { OrderFilterTab, OrderRecord, OrderStatus } from '../types/order.types';

interface OrderListSidebarProps {
  orders: ReadonlyArray<OrderRecord>;
  activeOrderId: string;
  searchQuery: string;
  filterTab: OrderFilterTab;
  onSearchChange: (value: string) => void;
  onFilterChange: (tab: OrderFilterTab) => void;
  onSelectOrder: (orderId: string) => void;
}

const FILTER_TABS: ReadonlyArray<{ key: OrderFilterTab; label: string }> = [
  { key: 'all', label: 'All' },
  { key: 'open', label: 'Open' },
  { key: 'closed', label: 'Closed' },
];

const STATUS_TEXT_TONE: Record<OrderStatus, string> = {
  Confirmed: 'text-accent',
  Packed: 'text-on-success-container',
  Dispatched: 'text-accent',
  Delivered: 'text-ink-muted',
};

export function OrderListSidebar({
  orders,
  activeOrderId,
  searchQuery,
  filterTab,
  onSearchChange,
  onFilterChange,
  onSelectOrder,
}: OrderListSidebarProps) {
  return (
    <aside className="w-full md:w-[340px] lg:w-[360px] shrink-0 bg-surface md:border-r border-outline flex flex-col min-h-0 h-full font-body">
      {/* Compact header (Pi + Orders) */}
      <div className="h-[60px] px-4 border-b border-outline flex items-center gap-2 shrink-0">
        <BrandMark size="xs" wordmarkText="Orders" />
      </div>

      {/* Sticky search + single-row scrollable filter chips */}
      <div className="px-3.5 pt-3 pb-2.5 border-b border-outline flex flex-col gap-2.5 shrink-0 bg-surface">
        <div className="relative">
          <Search
            className="w-4 h-4 text-ink-timestamp absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
            aria-hidden="true"
          />
          <input
            type="search"
            value={searchQuery}
            onChange={(event) => onSearchChange(event.target.value)}
            placeholder="Search orders or vendors"
            aria-label="Search orders or vendors"
            className="w-full h-9 pl-9 pr-3 rounded-lg bg-surface-inset border border-outline text-[13.5px] font-normal leading-[18px] text-ink placeholder:text-ink-muted focus:border-accent focus:outline-none"
          />
        </div>

        <div
          className="flex items-center gap-1.5 overflow-x-auto pb-0.5"
          role="tablist"
          aria-label="Filter orders"
        >
          {FILTER_TABS.map((tab) => {
            const isSelected = filterTab === tab.key;
            return (
              <button
                key={tab.key}
                type="button"
                role="tab"
                aria-selected={isSelected}
                onClick={() => onFilterChange(tab.key)}
                className={cn(
                  'px-3 py-1 rounded-full border text-[12.5px] leading-[16px] whitespace-nowrap shrink-0 transition-colors cursor-pointer',
                  isSelected
                    ? 'bg-active-chip-bg border-accent-border/70 text-accent font-medium'
                    : 'bg-surface border-outline text-ink-secondary hover:bg-surface-inset font-normal'
                )}
              >
                {tab.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Order list rows */}
      <div className="min-h-0 flex-1 overflow-y-auto py-1.5">
        {orders.length === 0 ? (
          <div className="py-12 px-6 text-center flex flex-col gap-1.5">
            <p className="text-[13.5px] font-normal text-ink-secondary">
              No matching orders found.
            </p>
            <p className="text-[12px] font-normal text-ink-muted">
              Create new orders in the Plamani Android app.
            </p>
          </div>
        ) : (
          <div className="flex flex-col gap-0.5">
            {orders.map((order) => {
              const isActive = order.id === activeOrderId;
              return (
                <button
                  key={order.id}
                  type="button"
                  onClick={() => onSelectOrder(order.id)}
                  className={cn(
                    'w-[calc(100%-16px)] md:w-[calc(100%-16px)] mx-2 text-left rounded-xl px-2.5 md:px-3 py-3 md:py-2.5 flex items-center gap-3 transition-colors cursor-pointer',
                    isActive
                      ? 'md:bg-active-row hover:bg-surface-inset md:hover:bg-active-row'
                      : 'bg-surface hover:bg-surface-inset'
                  )}
                >
                  <span
                    className={cn(
                      'w-11 h-11 md:w-10 md:h-10 rounded-full flex items-center justify-center shrink-0 text-[12px] font-medium',
                      AVATAR_TONE_CLASSES[order.avatarTone]
                    )}
                  >
                    {order.initials}
                  </span>

                  <div className="min-w-0 flex-1">
                    <div className="flex items-baseline justify-between gap-2">
                      <p className="text-[15px] leading-[20px] font-medium text-ink truncate">
                        {order.title}
                      </p>
                      <span className="text-[11.5px] leading-[16px] font-normal text-ink-timestamp tabular-nums shrink-0">
                        {order.updatedAt}
                      </span>
                    </div>

                    <div className="flex items-baseline justify-between gap-2 mt-0.5">
                      <p className="text-[13px] leading-[18px] font-normal text-ink-muted truncate">
                        {order.vendor}
                      </p>
                      <span
                        className={cn(
                          'text-[11px] leading-[15px] font-medium shrink-0',
                          STATUS_TEXT_TONE[order.status]
                        )}
                      >
                        {order.status}
                      </span>
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Quiet padded footer caption */}
      <div className="px-4 py-3.5 border-t border-outline bg-surface shrink-0">
        <p className="text-[12.5px] leading-[18px] font-normal text-ink-muted">
          Create new orders in the Plamani Android app.
        </p>
      </div>
    </aside>
  );
}
