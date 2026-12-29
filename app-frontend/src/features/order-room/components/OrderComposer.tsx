'use client';

import type { FormEvent } from 'react';
import { Paperclip, Send } from 'lucide-react';
import { Button } from '@/components/ui/Button';

interface OrderComposerProps {
  value: string;
  onChange: (value: string) => void;
  onSubmit: () => void;
  onAttachClick: () => void;
}

export function OrderComposer({
  value,
  onChange,
  onSubmit,
  onAttachClick,
}: OrderComposerProps) {
  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!value.trim()) return;
    onSubmit();
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="bg-surface border-t border-outline px-3 sm:px-5 py-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] flex items-center gap-2 shrink-0 font-body"
    >
      <Button
        variant="icon"
        aria-label="Attach file"
        onClick={onAttachClick}
        className="w-9 h-9 rounded-lg shrink-0"
      >
        <Paperclip className="w-[18px] h-[18px]" aria-hidden="true" />
      </Button>

      <input
        type="text"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder="Type a message..."
        aria-label="Type a message"
        className="min-w-0 flex-1 h-9 sm:h-10 px-3.5 rounded-lg bg-surface-inset border border-outline text-[15px] sm:text-[14px] font-normal leading-[20px] text-ink placeholder:text-ink-muted focus:border-accent focus:outline-none"
      />

      <Button
        type="submit"
        variant="primary"
        disabled={!value.trim()}
        aria-label="Send message"
        className="h-9 sm:h-10 px-3 sm:px-4 rounded-lg text-[13.5px] font-medium shadow-none shrink-0"
      >
        <span className="hidden sm:inline">Send</span>
        <Send className="w-4 h-4" aria-hidden="true" />
      </Button>
    </form>
  );
}
