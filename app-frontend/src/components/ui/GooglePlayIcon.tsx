import { cn } from '@/utils/cn';

export function GooglePlayIcon({ className }: { className?: string }) {
  return (
    <svg
      className={cn('w-5 h-5 shrink-0', className)}
      viewBox="0 0 24 24"
      aria-hidden="true"
      fill="none"
    >
      <path
        d="M3.61 1.814L13.793 12 3.61 22.186a1.48 1.48 0 0 1-.41-1.03V2.844c0-.392.15-.76.41-1.03z"
        className="fill-play-blue"
      />
      <path
        d="M17.22 8.573L13.793 12l3.427 3.427 3.87-2.203c.72-.41.72-1.438 0-1.848l-3.87-2.203z"
        className="fill-play-yellow"
      />
      <path
        d="M17.22 15.427L13.793 12 3.61 22.186c.353.353.89.437 1.38.158l12.23-6.917z"
        className="fill-play-red"
      />
      <path
        d="M3.61 1.814L13.793 12l3.427-3.427L4.99 1.656a1.29 1.29 0 0 0-1.38.158z"
        className="fill-play-green"
      />
    </svg>
  );
}
