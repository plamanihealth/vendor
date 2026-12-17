import type { AvatarTone } from '../theme/theme';
import type { DateGroup } from '../models/Vendor';

const AVATAR_TONE_CYCLE: readonly AvatarTone[] = ['secondary', 'tertiary', 'primary'];

/**
 * Generates up to 2 uppercase initials from a vendor or user name.
 */
export function getInitials(name: string): string {
  const parts = name
    .trim()
    .split(/\s+/)
    .filter((part) => part.length > 0);

  if (parts.length === 0) {
    return 'PL';
  }
  if (parts.length === 1) {
    return parts[0].slice(0, 2).toUpperCase();
  }
  return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
}

/**
 * Cycles through the Stitch avatar fixed color tones deterministically.
 */
export function getAvatarToneForIndex(index: number): AvatarTone {
  return AVATAR_TONE_CYCLE[Math.abs(index) % AVATAR_TONE_CYCLE.length];
}

/**
 * Formats the current local time as e.g. "10:45 AM".
 */
export function formatCurrentTimeLabel(date: Date = new Date()): string {
  return date.toLocaleTimeString('en-US', {
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  });
}

/**
 * Derives TODAY / YESTERDAY / EARLIER from an ISO timestamp.
 */
export function formatDateGroupFromIso(isoString: string): DateGroup {
  const target = new Date(isoString);
  if (Number.isNaN(target.getTime())) {
    return 'TODAY';
  }

  const now = new Date();
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const startOfTarget = new Date(
    target.getFullYear(),
    target.getMonth(),
    target.getDate()
  ).getTime();

  const dayDiff = Math.round((startOfToday - startOfTarget) / 86_400_000);
  if (dayDiff <= 0) {
    return 'TODAY';
  }
  if (dayDiff === 1) {
    return 'YESTERDAY';
  }
  return 'EARLIER';
}

/**
 * Formats an ISO timestamp for timeline & recents display.
 */
export function formatTimeLabelFromIso(isoString: string): string {
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) {
    return formatCurrentTimeLabel();
  }
  const group = formatDateGroupFromIso(isoString);
  if (group === 'YESTERDAY') {
    return 'Yesterday';
  }
  if (group === 'EARLIER') {
    return date.toLocaleDateString('en-IN', {
      day: 'numeric',
      month: 'short',
    });
  }
  return formatCurrentTimeLabel(date);
}

/**
 * Formats an ISO timestamp strictly as clock time (e.g. "8:42 AM"),
 * used under grouped date headers so rows don't repeat "Yesterday".
 */
export function formatExactTimeLabel(isoString?: string, fallback?: string): string {
  if (!isoString) {
    return fallback ?? formatCurrentTimeLabel();
  }
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) {
    return fallback ?? formatCurrentTimeLabel();
  }
  return formatCurrentTimeLabel(date);
}

/**
 * Formats a call duration in seconds to e.g. "2m 15s" or "45s".
 */
export function formatDurationLabel(
  durationSeconds: number,
  direction: 'incoming' | 'outgoing' | 'missed' | 'manual'
): string {
  if (direction === 'manual') {
    return '';
  }
  if (direction === 'missed' && durationSeconds <= 0) {
    return 'Missed';
  }
  if (durationSeconds <= 0) {
    return 'Connected';
  }
  const mins = Math.floor(durationSeconds / 60);
  const secs = durationSeconds % 60;
  if (mins === 0) {
    return `${secs}s`;
  }
  return `${mins}m ${secs}s`;
}

/**
 * Formats a follow-up ISO timestamp cleanly as e.g. "Today, 4:30 PM",
 * "Tomorrow, 10:00 AM", or "19 Dec, 10:00 AM".
 */
export function formatFollowUpDateTime(isoString: string): string {
  const target = new Date(isoString);
  if (Number.isNaN(target.getTime())) {
    return '';
  }

  const now = new Date();
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const startOfTarget = new Date(
    target.getFullYear(),
    target.getMonth(),
    target.getDate()
  ).getTime();
  const dayDiff = Math.round((startOfTarget - startOfToday) / 86_400_000);
  const timePart = formatCurrentTimeLabel(target);

  if (dayDiff === 0) {
    return `Today, ${timePart}`;
  }
  if (dayDiff === 1) {
    return `Tomorrow, ${timePart}`;
  }
  if (dayDiff === -1) {
    return `Yesterday, ${timePart}`;
  }

  const datePart = target.toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
  });
  return `${datePart}, ${timePart}`;
}

export function isFollowUpOverdue(isoString: string): boolean {
  const ts = new Date(isoString).getTime();
  if (Number.isNaN(ts)) {
    return false;
  }
  return ts < Date.now();
}
