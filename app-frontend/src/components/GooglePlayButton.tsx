import { APP_NAME, PLAY_STORE_URL } from '@/config/site';

interface GooglePlayButtonProps {
  size?: 'sm' | 'md';
  className?: string;
  onClick?: () => void;
}

export function GooglePlayButton({
  size = 'md',
  className = '',
  onClick,
}: GooglePlayButtonProps) {
  const paddingClass = size === 'sm' ? 'px-3.5 py-2' : 'px-5 py-3';
  const iconSizeClass = size === 'sm' ? 'h-5 w-5' : 'h-6 w-6';
  const titleSizeClass = size === 'sm' ? 'text-sm' : 'text-base';

  return (
    <a
      href={PLAY_STORE_URL}
      target="_blank"
      rel="noopener noreferrer"
      onClick={onClick}
      aria-label={`Get ${APP_NAME} on Google Play`}
      className={`inline-flex items-center gap-3 rounded-xl border border-white/20 bg-[#0F172A] text-left text-white shadow-md transition-colors hover:bg-slate-800 ${paddingClass} ${className}`.trim()}
    >
      <svg
        viewBox="0 0 24 24"
        aria-hidden="true"
        className={`shrink-0 ${iconSizeClass}`}
      >
        <path
          fill="#4285F4"
          d="M3.61 1.814L13.793 12 3.61 22.186a1.75 1.75 0 0 1-.61-1.335V3.149c0-.52.228-.992.61-1.335z"
        />
        <path
          fill="#34A853"
          d="M17.207 8.586L13.793 12l3.414 3.414 3.854-2.195c.936-.533.936-1.905 0-2.438l-3.854-2.195z"
        />
        <path
          fill="#FBBC05"
          d="M3.61 22.186L13.793 12l3.414 3.414-12.163 6.927c-.51.29-1.083.175-1.434-.155z"
        />
        <path
          fill="#EA4335"
          d="M17.207 8.586L13.793 12 3.61 1.814c.351-.33.924-.445 1.434-.155l12.163 6.927z"
        />
      </svg>
      <span className="flex flex-col leading-none">
        <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-300">
          Get it on
        </span>
        <span className={`mt-0.5 font-bold tracking-tight text-white ${titleSizeClass}`}>
          Google Play
        </span>
      </span>
    </a>
  );
}
