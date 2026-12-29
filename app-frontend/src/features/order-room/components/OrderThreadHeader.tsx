'use client';

import { useEffect, useRef, useState } from 'react';
import { ArrowLeft, Check, ChevronDown, Share2 } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { cn } from '@/utils/cn';
import {
  AVATAR_TONE_CLASSES,
  MOCK_OWNER,
  ORDER_STATUS_OPTIONS,
  ORDER_STATUS_TONE,
} from '../constants';
import type { OrderParticipant, OrderRecord, OrderStatus } from '../types/order.types';
import { ViewedByPopover } from './ViewedByPopover';

interface OrderThreadHeaderProps {
  order: OrderRecord;
  participants: ReadonlyArray<OrderParticipant>;
  onBackToList: () => void;
  onStatusChange: (status: OrderStatus) => void;
  onShareLink: () => void;
  onRemoveParticipant: (participantId: string) => void;
  onSignOut: () => void;
}

export function OrderStatusMenu({
  status,
  onStatusChange,
  compact = false,
}: {
  status: OrderStatus;
  onStatusChange: (status: OrderStatus) => void;
  compact?: boolean;
}) {
  const [isOpen, setIsOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!isOpen) return;
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') setIsOpen(false);
    }
    function handleClickOutside(event: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    }
    document.addEventListener('keydown', handleKeyDown);
    document.addEventListener('mousedown', handleClickOutside);
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [isOpen]);

  return (
    <div className="relative shrink-0" ref={menuRef}>
      <button
        type="button"
        aria-haspopup="menu"
        aria-expanded={isOpen}
        onClick={() => setIsOpen((open) => !open)}
        className="rounded-full cursor-pointer"
      >
        <StatusBadge
          tone={ORDER_STATUS_TONE[status]}
          withDot
          className={cn(
            'cursor-pointer hover:brightness-95 transition whitespace-nowrap font-medium',
            compact ? 'px-2.5 py-0.5 text-[11.5px]' : 'px-2.5 py-1 text-[12px]'
          )}
        >
          <span>{status}</span>
          <ChevronDown className="w-3 h-3" aria-hidden="true" />
        </StatusBadge>
      </button>

      {isOpen && (
        <div
          role="menu"
          aria-label="Change order status"
          className={cn(
            'absolute top-8 z-40 w-40 rounded-xl bg-surface border border-outline shadow-lg p-1 flex flex-col gap-0.5',
            compact ? 'left-0' : 'right-0'
          )}
        >
          {ORDER_STATUS_OPTIONS.map((statusOption) => {
            const isCurrent = statusOption === status;
            return (
              <button
                key={statusOption}
                type="button"
                role="menuitem"
                onClick={() => {
                  onStatusChange(statusOption);
                  setIsOpen(false);
                }}
                className={cn(
                  'w-full px-2.5 py-1.5 rounded-lg text-[13px] font-normal flex items-center justify-between text-left transition-colors cursor-pointer',
                  isCurrent
                    ? 'bg-active-chip-bg text-accent font-medium'
                    : 'text-ink hover:bg-surface-inset'
                )}
              >
                <span>{statusOption}</span>
                {isCurrent && <Check className="w-3.5 h-3.5" aria-hidden="true" />}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

export function OrderThreadHeader({
  order,
  participants,
  onBackToList,
  onStatusChange,
  onShareLink,
  onRemoveParticipant,
  onSignOut,
}: OrderThreadHeaderProps) {
  const [isPopoverOpen, setIsPopoverOpen] = useState(false);
  const [linkResetConfirmed, setLinkResetConfirmed] = useState(false);

  const popoverRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!isPopoverOpen) return;
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        setIsPopoverOpen(false);
      }
    }
    function handleClickOutside(event: MouseEvent) {
      if (popoverRef.current && !popoverRef.current.contains(event.target as Node)) {
        setIsPopoverOpen(false);
      }
    }
    document.addEventListener('keydown', handleKeyDown);
    document.addEventListener('mousedown', handleClickOutside);
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [isPopoverOpen]);

  function handleResetLink() {
    setLinkResetConfirmed(true);
    window.setTimeout(() => setLinkResetConfirmed(false), 2500);
  }

  return (
    <header className="h-[56px] sm:h-[60px] bg-surface border-b border-outline px-2.5 sm:px-5 flex items-center justify-between gap-2 sm:gap-3 shrink-0 font-body">
      {/* Left: Back (mobile) + Avatar + Title/Subtitle */}
      <div className="flex items-center gap-2 sm:gap-3 min-w-0 flex-1">
        <Button
          variant="icon"
          onClick={onBackToList}
          aria-label="Back to orders list"
          className="md:hidden w-8 h-8 shrink-0"
        >
          <ArrowLeft className="w-[18px] h-[18px]" aria-hidden="true" />
        </Button>

        <span
          className={cn(
            'w-[34px] h-[34px] sm:w-9 sm:h-9 rounded-full flex items-center justify-center shrink-0 text-[11.5px] font-medium',
            AVATAR_TONE_CLASSES[order.avatarTone]
          )}
        >
          {order.initials}
        </span>

        <div className="min-w-0 flex-1">
          <h1 className="text-[15px] leading-[20px] font-medium text-ink truncate">
            {order.title}
          </h1>
          <p className="text-[12.5px] leading-[16px] font-normal text-ink-muted truncate">
            <span className="sm:hidden">{order.vendor}</span>
            <span className="hidden sm:inline">
              {order.vendor} · {order.items.length} items · Due {order.dueDate}
            </span>
          </p>
        </div>
      </div>

      {/* Right: Status pill (sm+), Share icon, PK avatar */}
      <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
        <div className="hidden sm:flex items-center">
          <OrderStatusMenu status={order.status} onStatusChange={onStatusChange} />
        </div>

        <Button
          variant="icon"
          onClick={onShareLink}
          aria-label="Share order link"
          className="w-8 h-8 sm:w-9 sm:h-9"
        >
          <Share2 className="w-[17px] h-[17px]" aria-hidden="true" />
        </Button>

        <div className="relative" ref={popoverRef}>
          <button
            type="button"
            aria-label="Account and viewed list"
            aria-haspopup="dialog"
            aria-expanded={isPopoverOpen}
            onClick={() => setIsPopoverOpen((open) => !open)}
            className="w-[34px] h-[34px] sm:w-9 sm:h-9 rounded-full bg-accent-soft text-accent ring-1 ring-accent-border hover:ring-accent/50 flex items-center justify-center text-[11.5px] font-medium transition-shadow cursor-pointer"
          >
            {MOCK_OWNER.initials}
          </button>

          {isPopoverOpen && (
            <ViewedByPopover
              participants={participants}
              onRemoveParticipant={onRemoveParticipant}
              onResetLink={handleResetLink}
              onSignOut={onSignOut}
              linkResetConfirmed={linkResetConfirmed}
            />
          )}
        </div>
      </div>
    </header>
  );
}
