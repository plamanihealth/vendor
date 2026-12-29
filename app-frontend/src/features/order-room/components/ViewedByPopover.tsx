'use client';

import { RefreshCw } from 'lucide-react';
import { cn } from '@/utils/cn';
import { AVATAR_TONE_CLASSES, MOCK_OWNER } from '../constants';
import type { OrderParticipant } from '../types/order.types';

interface ViewedByPopoverProps {
  participants: ReadonlyArray<OrderParticipant>;
  onRemoveParticipant: (participantId: string) => void;
  onResetLink: () => void;
  onSignOut: () => void;
  linkResetConfirmed: boolean;
}

/**
 * Clamped within viewport on mobile (`right-2 max-w-[calc(100vw-24px)]`)
 * with always-visible touch-friendly Remove buttons on small screens.
 */
export function ViewedByPopover({
  participants,
  onRemoveParticipant,
  onResetLink,
  onSignOut,
  linkResetConfirmed,
}: ViewedByPopoverProps) {
  return (
    <section
      role="dialog"
      aria-label="Account and viewed list"
      className="fixed right-2 top-[64px] sm:absolute sm:right-0 sm:top-11 z-50 w-[min(310px,calc(100vw-24px))] max-w-[calc(100vw-24px)] rounded-2xl bg-surface border border-outline shadow-xl overflow-hidden"
    >
      {/* Signed-in owner row */}
      <div className="p-3.5 sm:p-4 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <span className="w-8 h-8 rounded-full bg-accent-soft text-accent ring-1 ring-accent-border flex items-center justify-center shrink-0 text-[11.5px] font-semibold">
            {MOCK_OWNER.initials}
          </span>
          <div className="min-w-0">
            <p className="text-[13.5px] leading-[18px] font-medium text-ink truncate">
              {MOCK_OWNER.name}
            </p>
            <p className="text-[12px] leading-[16px] text-ink-muted">{MOCK_OWNER.role}</p>
          </div>
        </div>
        <button
          type="button"
          onClick={onSignOut}
          className="text-[12px] font-medium text-ink-muted hover:text-ink shrink-0 cursor-pointer"
        >
          Sign out
        </button>
      </div>

      <hr className="border-outline" />

      {/* Participants list */}
      <div className="p-3.5 sm:p-4 flex flex-col gap-3">
        <p className="text-[11px] font-medium tracking-[0.04em] text-ink-muted uppercase">
          People with access ({participants.length})
        </p>

        {participants.length === 0 ? (
          <p className="text-[13px] text-ink-muted py-1">
            Only you have access to this order.
          </p>
        ) : (
          <div className="flex flex-col gap-2.5">
            {participants.map((person) => (
              <div
                key={person.id}
                className="group flex items-center justify-between gap-2.5 py-0.5"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <span
                    className={cn(
                      'w-8 h-8 rounded-full flex items-center justify-center shrink-0 text-[11px] font-semibold',
                      AVATAR_TONE_CLASSES[person.avatarTone]
                    )}
                  >
                    {person.initials}
                  </span>
                  <div className="min-w-0">
                    <p className="text-[13px] font-medium text-ink truncate">{person.name}</p>
                    <p className="text-[12px] text-ink-muted">{person.meta}</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => onRemoveParticipant(person.id)}
                  className="px-2 py-1 rounded-md text-[12px] text-ink-muted hover:text-ink hover:bg-surface-inset opacity-100 sm:opacity-0 sm:group-hover:opacity-100 focus-visible:opacity-100 transition-opacity shrink-0 cursor-pointer"
                >
                  Remove
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      <hr className="border-outline" />

      <div className="px-3.5 sm:px-4 py-2.5 bg-surface-inset flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={onResetLink}
          className="inline-flex items-center gap-1.5 text-[12px] font-medium text-accent hover:underline cursor-pointer"
        >
          <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Reset share link</span>
        </button>
        {linkResetConfirmed && (
          <span className="text-[12px] font-medium text-on-success-container">
            Link reset (mock)
          </span>
        )}
      </div>
    </section>
  );
}
