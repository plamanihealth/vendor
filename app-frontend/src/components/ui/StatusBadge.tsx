import type { ReactNode } from 'react';
import { cn } from '@/utils/cn';

export type StatusBadgeTone = 'success' | 'accent' | 'neutral';

interface StatusBadgeProps {
  tone: StatusBadgeTone;
  withDot?: boolean;
  className?: string;
  children: ReactNode;
}

const TONE_CLASSES: Record<StatusBadgeTone, { container: string; dot: string }> = {
  success: {
    container: 'bg-success-container border-success-border text-on-success-container',
    dot: 'bg-success',
  },
  accent: {
    container: 'bg-accent-tint border-accent-border text-accent',
    dot: 'bg-accent',
  },
  neutral: {
    container: 'bg-pill-track border-outline text-ink-secondary',
    dot: 'bg-ink-muted',
  },
};

export function StatusBadge({
  tone,
  withDot = false,
  className,
  children,
}: StatusBadgeProps) {
  const styles = TONE_CLASSES[tone];

  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full border text-[12px] leading-[16px] font-semibold tracking-[0.02em] shrink-0',
        styles.container,
        className
      )}
    >
      {withDot && (
        <span
          aria-hidden="true"
          className={cn('w-1.5 h-1.5 rounded-full shrink-0', styles.dot)}
        />
      )}
      {children}
    </span>
  );
}
