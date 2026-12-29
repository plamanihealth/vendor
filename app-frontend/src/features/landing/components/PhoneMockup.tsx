import {
  BatteryFull,
  Package,
  Phone,
  PhoneCall,
  Search,
  Signal,
  Users,
} from 'lucide-react';
import { cn } from '@/utils/cn';
import { MOCK_RECENT_VENDORS } from '../constants';

const AVATAR_TONES = {
  tint: 'bg-accent-tint text-accent',
  success: 'bg-success-container text-on-success-container',
  soft: 'bg-accent-soft text-accent',
} as const;

export function PhoneMockup() {
  return (
    <div className="relative flex items-center justify-center">
      <div
        className="hero-phone-glow absolute -inset-12 pointer-events-none"
        aria-hidden="true"
      />

      <div
        aria-label="Preview of the Plamani Android app showing a live incoming vendor call"
        role="img"
        className="relative z-10 w-[268px] sm:w-[276px] rounded-[var(--radius-phone)] bg-titanium-bezel p-[3px] shadow-[var(--shadow-phone)]"
      >
        <div className="rounded-[var(--radius-phone-inner)] bg-surface-tint border-[2.5px] border-device-bezel overflow-hidden flex flex-col">
          {/* Status bar */}
          <div className="relative bg-surface px-4 pt-2 pb-1 flex items-center justify-between">
            <span className="text-[11px] leading-[14px] font-semibold tracking-[0.02em] text-ink tabular-nums">
              9:41
            </span>
            <span
              className="w-2 h-2 rounded-full bg-device-bezel absolute left-1/2 -translate-x-1/2 top-2.5"
              aria-hidden="true"
            />
            <div className="flex items-center gap-1 text-ink-secondary" aria-hidden="true">
              <Signal className="w-3 h-3" strokeWidth={2} />
              <BatteryFull className="w-3.5 h-3.5" strokeWidth={2} />
            </div>
          </div>

          {/* App header */}
          <div className="bg-surface px-3.5 pt-1 pb-2.5 border-b border-outline flex items-center justify-between">
            <span className="font-headline text-[15px] leading-[20px] font-semibold tracking-[-0.015em] text-ink">
              Plamani
            </span>
            <div className="flex items-center gap-1.5">
              <span className="w-6 h-6 rounded-full bg-surface-inset border border-outline flex items-center justify-center text-ink-secondary">
                <Search className="w-3 h-3" aria-hidden="true" />
              </span>
              <span className="px-2 py-0.5 rounded-full bg-accent-tint border border-accent-border text-accent text-[11px] leading-[14px] font-medium">
                All
              </span>
            </div>
          </div>

          {/* Body */}
          <div className="p-3 flex flex-col gap-2.5">
            {/* Incoming call card */}
            <div className="rounded-xl bg-surface border border-outline shadow-[var(--shadow-floating-card)] p-3 flex flex-col gap-2">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-1.5">
                  <span className="w-1.5 h-1.5 rounded-full bg-success shrink-0" aria-hidden="true" />
                  <span className="text-[10px] leading-[13px] font-semibold tracking-[0.04em] text-on-success-container uppercase">
                    Live Call
                  </span>
                </div>
                <PhoneCall className="w-3 h-3 text-accent" aria-hidden="true" />
              </div>

              <div className="flex items-center gap-2">
                <span className="w-8 h-8 rounded-full bg-accent-soft text-accent flex items-center justify-center shrink-0 text-[11px] font-semibold">
                  RK
                </span>
                <div className="min-w-0">
                  <p className="text-[13px] leading-[17px] font-semibold text-ink truncate">
                    Rahul Kumar
                  </p>
                  <p className="text-[11.5px] leading-[15px] text-ink-secondary truncate">
                    Apex Enterprises
                  </p>
                </div>
              </div>

              <div className="rounded-lg bg-surface-inset border border-outline px-2.5 py-1.5">
                <p className="text-[11px] leading-[15px] text-ink-body">
                  Quote #1042 approved — confirm delivery
                </p>
              </div>
            </div>

            {/* Recent vendors */}
            <div className="flex flex-col gap-1.5">
              <span className="px-0.5 text-[10px] leading-[14px] font-semibold tracking-[0.04em] text-ink-secondary uppercase">
                Recent Vendors
              </span>

              {MOCK_RECENT_VENDORS.map((vendor) => (
                <div
                  key={vendor.name}
                  className="rounded-lg bg-surface border border-outline px-2.5 py-2 flex items-center gap-2"
                >
                  <span
                    className={cn(
                      'w-7 h-7 rounded-full flex items-center justify-center shrink-0 text-[10px] font-semibold',
                      AVATAR_TONES[vendor.tone]
                    )}
                  >
                    {vendor.initials}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="text-[12px] leading-[16px] font-medium text-ink truncate">
                      {vendor.name}
                    </p>
                    <p className="text-[11px] leading-[14px] text-ink-muted truncate">
                      {vendor.category}
                    </p>
                  </div>
                  <div className="flex flex-col items-end gap-0.5 shrink-0">
                    <span className="text-[10px] leading-[12px] text-ink-muted tabular-nums">
                      {vendor.timeAgo}
                    </span>
                    <Phone className="w-3 h-3 text-accent" aria-hidden="true" />
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Bottom tab bar */}
          <div className="bg-surface border-t border-outline px-5 py-2 flex items-center justify-between">
            <div className="flex flex-col items-center gap-0.5 text-accent">
              <Users className="w-3.5 h-3.5" aria-hidden="true" />
              <span className="text-[10px] leading-[13px] font-semibold">Vendors</span>
            </div>
            <div className="flex flex-col items-center gap-0.5 text-ink-muted">
              <Phone className="w-3.5 h-3.5" aria-hidden="true" />
              <span className="text-[10px] leading-[13px] font-medium">Calls</span>
            </div>
            <div className="flex flex-col items-center gap-0.5 text-ink-muted">
              <Package className="w-3.5 h-3.5" aria-hidden="true" />
              <span className="text-[10px] leading-[13px] font-medium">Orders</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
