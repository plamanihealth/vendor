import Image from 'next/image';
import { cn } from '@/utils/cn';

interface BrandMarkProps {
  size?: 'xs' | 'sm' | 'md' | 'lg';
  showWordmark?: boolean;
  wordmarkText?: string;
  className?: string;
}

const SIZE_STYLES = {
  xs: {
    px: 28,
    icon: 'w-7 h-7',
    wordmark: 'text-[15px] leading-[20px] font-semibold tracking-[-0.015em]',
    gap: 'gap-2',
  },
  sm: {
    px: 24,
    icon: 'w-6 h-6',
    wordmark: 'text-[14px] leading-[20px] font-semibold tracking-[-0.01em]',
    gap: 'gap-2',
  },
  md: {
    px: 32,
    icon: 'w-8 h-8',
    wordmark: 'text-[15.5px] leading-[22px] font-semibold tracking-[-0.015em]',
    gap: 'gap-2.5',
  },
  lg: {
    px: 40,
    icon: 'w-10 h-10',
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
      <Image
        src="/icon-192.png"
        alt=""
        aria-hidden="true"
        width={styles.px}
        height={styles.px}
        className={cn('rounded-full object-cover shrink-0', styles.icon)}
      />
      {showWordmark && (
        <span className={cn('font-headline text-ink', styles.wordmark)}>
          {wordmarkText}
        </span>
      )}
    </span>
  );
}
