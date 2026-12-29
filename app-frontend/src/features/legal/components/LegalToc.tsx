'use client';

import { useEffect, useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { cn } from '@/utils/cn';
import type { LegalTocItem } from '../types/legal.types';

interface LegalTocProps {
  items: ReadonlyArray<LegalTocItem>;
  ariaLabel: string;
}

export function LegalToc({ items, ariaLabel }: LegalTocProps) {
  const [activeId, setActiveId] = useState<string>(items[0]?.id ?? '');
  const [isMobileOpen, setIsMobileOpen] = useState(false);

  useEffect(() => {
    const sections = items
      .map((item) => document.getElementById(item.id))
      .filter((el): el is HTMLElement => el !== null);

    if (sections.length === 0) return;

    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((entry) => entry.isIntersecting)
          .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
        if (visible[0]?.target.id) {
          setActiveId(visible[0].target.id);
        }
      },
      { rootMargin: '-88px 0px -65% 0px', threshold: 0 }
    );

    sections.forEach((section) => observer.observe(section));
    return () => observer.disconnect();
  }, [items]);

  const activeLabel = items.find((item) => item.id === activeId)?.label ?? items[0]?.label;

  return (
    <aside className="md:sticky md:top-20 flex flex-col">
      {/* Compact collapsible jump menu on mobile (< md) */}
      <div className="md:hidden">
        <button
          type="button"
          aria-expanded={isMobileOpen}
          onClick={() => setIsMobileOpen((open) => !open)}
          className="w-full h-9 px-3.5 rounded-lg bg-surface-tint border border-outline flex items-center justify-between gap-2 text-[13px] font-medium text-ink"
        >
          <span className="truncate">On this page: {activeLabel}</span>
          <ChevronDown
            className={cn(
              'w-4 h-4 text-ink-muted shrink-0 transition-transform duration-150',
              isMobileOpen && 'rotate-180'
            )}
            aria-hidden="true"
          />
        </button>

        {isMobileOpen && (
          <nav
            aria-label={ariaLabel}
            className="mt-2 rounded-lg bg-surface border border-outline p-2 flex flex-col gap-0.5 shadow-sm"
          >
            {items.map((item) => {
              const isActive = item.id === activeId;
              return (
                <a
                  key={item.id}
                  href={`#${item.id}`}
                  onClick={() => {
                    setActiveId(item.id);
                    setIsMobileOpen(false);
                  }}
                  aria-current={isActive ? 'location' : undefined}
                  className={cn(
                    'px-3 py-1.5 rounded-md text-[13px] leading-[18px] transition-colors',
                    isActive
                      ? 'bg-accent-tint text-accent font-medium'
                      : 'text-ink-secondary hover:bg-surface-tint hover:text-ink'
                  )}
                >
                  {item.label}
                </a>
              );
            })}
          </nav>
        )}
      </div>

      {/* Sticky left rail on tablet/desktop (md+) */}
      <nav aria-label={ariaLabel} className="hidden md:flex flex-col gap-1">
        {items.map((item) => {
          const isActive = item.id === activeId;
          return (
            <a
              key={item.id}
              href={`#${item.id}`}
              onClick={() => setActiveId(item.id)}
              aria-current={isActive ? 'location' : undefined}
              className={cn(
                'border-l-2 pl-3 py-1 text-[13px] leading-[19px] font-medium transition-colors duration-150',
                isActive
                  ? 'border-accent text-ink'
                  : 'border-transparent text-ink-muted hover:text-ink'
              )}
            >
              {item.label}
            </a>
          );
        })}
      </nav>
    </aside>
  );
}
