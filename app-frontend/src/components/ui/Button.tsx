import type { ButtonHTMLAttributes, ReactNode } from 'react';
import { cn } from '@/utils/cn';

export type ButtonVariant = 'primary' | 'secondary' | 'icon';

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  children: ReactNode;
}

const VARIANT_CLASSES: Record<ButtonVariant, string> = {
  primary:
    'inline-flex items-center justify-center gap-2 h-10 px-4 rounded-lg bg-primary text-on-primary shadow-[var(--shadow-cta)] hover:bg-primary-hover text-[13.5px] leading-[20px] font-medium transition-colors duration-150 ease-out disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer',
  secondary:
    'inline-flex items-center justify-center gap-2 h-9 px-3.5 rounded-lg bg-surface text-ink border border-outline-strong hover:bg-surface-inset text-[13px] leading-[20px] font-medium transition-colors duration-150 ease-out disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer',
  icon:
    'inline-flex items-center justify-center w-9 h-9 rounded-lg text-ink-secondary hover:bg-surface-inset hover:text-ink transition-colors duration-150 ease-out disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer',
};

export function buttonClasses(variant: ButtonVariant, className?: string): string {
  return cn(VARIANT_CLASSES[variant], className);
}

export function Button({
  variant = 'primary',
  type = 'button',
  className,
  children,
  ...rest
}: ButtonProps) {
  return (
    <button
      type={type}
      className={buttonClasses(variant, className)}
      {...rest}
    >
      {children}
    </button>
  );
}
