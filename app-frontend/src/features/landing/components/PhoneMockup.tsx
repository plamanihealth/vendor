'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import Image from 'next/image';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { cn } from '@/utils/cn';
import {
  APP_SCREENSHOTS,
  CAROUSEL_AUTO_ADVANCE_MS,
  CAROUSEL_SWIPE_THRESHOLD_PX,
} from '../constants';

const SLIDE_COUNT = APP_SCREENSHOTS.length;

export function PhoneMockup() {
  const [activeIndex, setActiveIndex] = useState(0);
  const [isPaused, setIsPaused] = useState(false);
  const [prefersReducedMotion, setPrefersReducedMotion] = useState(false);
  const pointerStartXRef = useRef<number | null>(null);

  useEffect(() => {
    const mediaQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    const syncPreference = () => setPrefersReducedMotion(mediaQuery.matches);
    syncPreference();
    mediaQuery.addEventListener('change', syncPreference);
    return () => mediaQuery.removeEventListener('change', syncPreference);
  }, []);

  const goToIndex = useCallback((nextIndex: number) => {
    setActiveIndex((nextIndex + SLIDE_COUNT) % SLIDE_COUNT);
  }, []);

  const goPrev = useCallback(() => {
    setActiveIndex((prev) => (prev - 1 + SLIDE_COUNT) % SLIDE_COUNT);
  }, []);

  const goNext = useCallback(() => {
    setActiveIndex((prev) => (prev + 1) % SLIDE_COUNT);
  }, []);

  useEffect(() => {
    if (isPaused || prefersReducedMotion || SLIDE_COUNT <= 1) return;

    const timer = window.setInterval(goNext, CAROUSEL_AUTO_ADVANCE_MS);
    return () => window.clearInterval(timer);
  }, [isPaused, prefersReducedMotion, activeIndex, goNext]);

  function handlePointerDown(event: React.PointerEvent<HTMLDivElement>) {
    pointerStartXRef.current = event.clientX;
    setIsPaused(true);
  }

  function handlePointerUp(event: React.PointerEvent<HTMLDivElement>) {
    const startX = pointerStartXRef.current;
    pointerStartXRef.current = null;
    setIsPaused(false);

    if (startX === null) return;
    const deltaX = event.clientX - startX;
    if (Math.abs(deltaX) < CAROUSEL_SWIPE_THRESHOLD_PX) return;

    if (deltaX < 0) {
      goNext();
    } else {
      goPrev();
    }
  }

  function handlePointerCancel() {
    pointerStartXRef.current = null;
    setIsPaused(false);
  }

  function handleKeyDown(event: React.KeyboardEvent<HTMLDivElement>) {
    if (event.key === 'ArrowLeft') {
      event.preventDefault();
      goPrev();
    } else if (event.key === 'ArrowRight') {
      event.preventDefault();
      goNext();
    }
  }

  return (
    <div
      className="relative flex flex-col items-center justify-center gap-2"
      role="region"
      aria-roledescription="carousel"
      aria-label="Plamani Android app screenshots"
      onMouseEnter={() => setIsPaused(true)}
      onMouseLeave={() => setIsPaused(false)}
      onFocusCapture={() => setIsPaused(true)}
      onBlurCapture={() => setIsPaused(false)}
      onKeyDown={handleKeyDown}
    >
      {/* Soft radial highlight behind the phone frame */}
      <div
        className="hero-phone-glow absolute -inset-x-20 -inset-y-10 pointer-events-none"
        aria-hidden="true"
      />

      {/* Realistic phone chassis: compact on mobile, crisper/larger on desktop */}
      <div className="relative z-10 w-[232px] sm:w-[244px] lg:w-[252px] xl:w-[264px]">
        {/* Side hardware buttons */}
        <span
          aria-hidden="true"
          className="absolute -left-[2.5px] top-[84px] w-[3px] h-7 rounded-l-sm bg-titanium-bezel"
        />
        <span
          aria-hidden="true"
          className="absolute -left-[2.5px] top-[120px] w-[3px] h-7 rounded-l-sm bg-titanium-bezel"
        />
        <span
          aria-hidden="true"
          className="absolute -right-[2.5px] top-[104px] w-[3px] h-11 rounded-r-sm bg-titanium-bezel"
        />

        {/* Metallic outer edge + slim dark bezel */}
        <div className="rounded-[var(--radius-phone)] bg-titanium-bezel p-[2px] shadow-[var(--shadow-phone)]">
          <div className="rounded-[calc(var(--radius-phone)-2px)] bg-device-bezel px-[5px] pt-[6px] pb-[5px] flex flex-col items-center gap-[4px]">
            {/* Slim top earpiece slot */}
            <span
              aria-hidden="true"
              className="w-9 h-[2.5px] rounded-full bg-ink-body/70"
            />

            {/* Fixed-aspect screen container to prevent layout shift */}
            <div
              className="relative w-full aspect-[1080/2412] rounded-[var(--radius-phone-inner)] bg-surface overflow-hidden select-none touch-pan-y cursor-grab active:cursor-grabbing"
              onPointerDown={handlePointerDown}
              onPointerUp={handlePointerUp}
              onPointerCancel={handlePointerCancel}
              onTouchStart={() => setIsPaused(true)}
              onTouchEnd={() => setIsPaused(false)}
              onTouchCancel={() => setIsPaused(false)}
            >
              <div
                className="flex w-full h-full transition-transform duration-500 ease-out will-change-transform"
                style={{ transform: `translate3d(-${activeIndex * 100}%, 0, 0)` }}
              >
                {APP_SCREENSHOTS.map((shot, index) => (
                  <div
                    key={shot.src}
                    className="relative w-full h-full shrink-0"
                    aria-hidden={index !== activeIndex}
                  >
                    <Image
                      src={shot.src}
                      alt={shot.alt}
                      fill
                      sizes="(max-width: 640px) 232px, (max-width: 1024px) 244px, (max-width: 1280px) 252px, 264px"
                      priority={index === 0}
                      loading="eager"
                      draggable={false}
                      className="object-cover object-top pointer-events-none"
                    />
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Fixed-height 1-line caption synced to the active slide */}
      <p
        aria-live="polite"
        className="relative z-10 h-5 max-w-[264px] text-[12px] leading-5 font-medium text-ink-secondary text-center truncate"
      >
        {APP_SCREENSHOTS[activeIndex].label}
      </p>

      {/* Minimal carousel controls & dot indicators */}
      <div className="relative z-10 flex items-center gap-2">
        <button
          type="button"
          onClick={goPrev}
          aria-label="Previous screenshot"
          className="w-6 h-6 rounded-full border border-outline bg-surface text-ink-secondary hover:text-ink hover:bg-surface-inset flex items-center justify-center transition-colors cursor-pointer"
        >
          <ChevronLeft className="w-3.5 h-3.5" aria-hidden="true" />
        </button>

        <div className="flex items-center gap-1.5 px-1" aria-label="Choose screenshot">
          {APP_SCREENSHOTS.map((shot, index) => {
            const isActive = index === activeIndex;
            return (
              <button
                key={shot.src}
                type="button"
                onClick={() => goToIndex(index)}
                aria-label={`Show screenshot ${index + 1}: ${shot.label}`}
                aria-current={isActive ? 'true' : undefined}
                className={cn(
                  'h-1.5 rounded-full transition-all duration-300 cursor-pointer',
                  isActive
                    ? 'w-5 bg-accent'
                    : 'w-1.5 bg-outline-strong hover:bg-ink-muted'
                )}
              />
            );
          })}
        </div>

        <button
          type="button"
          onClick={goNext}
          aria-label="Next screenshot"
          className="w-6 h-6 rounded-full border border-outline bg-surface text-ink-secondary hover:text-ink hover:bg-surface-inset flex items-center justify-center transition-colors cursor-pointer"
        >
          <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}
