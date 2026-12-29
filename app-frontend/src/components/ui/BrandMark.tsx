import { cn } from '@/utils/cn';

interface BrandMarkProps {
  size?: 'xs' | 'sm' | 'md' | 'lg';
  showWordmark?: boolean;
  wordmarkText?: string;
  className?: string;
}

const SIZE_STYLES = {
  xs: {
    circle: 'w-7 h-7 text-[11px]',
    wordmark: 'text-[15px] leading-[20px] font-semibold tracking-[-0.015em]',
    gap: 'gap-2',
  },
  sm: {
    circle: 'w-6 h-6 text-[10.5px]',
    wordmark: 'text-[14px] leading-[20px] font-semibold tracking-[-0.01em]',
    gap: 'gap-2',
  },
  md: {
    circle: 'w-8 h-8 text-[12.5px]',
    wordmark: 'text-[15.5px] leading-[22px] font-semibold tracking-[-0.015em]',
    gap: 'gap-2.5',
  },
  lg: {
    circle: 'w-10 h-10 text-[15px]',
    wordmark: 'text-[18px] leading-[24px] font-semibold tracking-[-0.02em]',
    gap: 'gap-2.5',
  },
} as const;

export function BrandMark({
  size = 'md',
  showWordmark = true,
  wordmarkText = 'Plamani',
  className,
}: BrandMarkProps) {
  const styles = SIZE_STYLES[size];

  return (
    <span className={cn('inline-flex items-center', styles.gap, className)}>
      <span
        aria-hidden="true"
        className={cn(
          'rounded-full bg-accent text-on-primary flex items-center justify-center shrink-0 font-headline font-semibold tracking-tight',
          styles.circle
        )}
      >
        Pi
      </span>
      {showWordmark && (
        <span className={cn('font-headline text-ink', styles.wordmark)}>
          {wordmarkText}
        </span>
      )}
    </span>
  );
}
