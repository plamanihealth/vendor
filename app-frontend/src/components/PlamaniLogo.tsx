import { APP_NAME } from '@/config/site';

interface PlamaniLogoProps {
  size?: number;
  className?: string;
}

export function PlamaniLogo({ size = 36, className = '' }: PlamaniLogoProps) {
  return (
    <img
      src="/logo-pi.png"
      alt={`${APP_NAME} logo`}
      width={size}
      height={size}
      className={`shrink-0 rounded-full object-contain ${className}`.trim()}
    />
  );
}
