import type { StatusBadgeTone } from '@/components/ui/StatusBadge';
import type { AvatarTone, OrderStatus } from './types/order.types';

export const ORDER_STATUS_OPTIONS: ReadonlyArray<OrderStatus> = [
  'Confirmed',
  'Packed',
  'Dispatched',
  'Delivered',
];

export const ORDER_STATUS_TONE: Record<OrderStatus, StatusBadgeTone> = {
  Confirmed: 'accent',
  Packed: 'success',
  Dispatched: 'accent',
  Delivered: 'neutral',
};

export const AVATAR_TONE_CLASSES: Record<AvatarTone, string> = {
  primary: 'bg-accent text-on-primary',
  success: 'bg-success-container text-on-success-container',
  soft: 'bg-accent-soft text-accent',
  tint: 'bg-accent-tint text-accent',
  neutral: 'bg-pill-track text-ink-secondary',
};

export const MOCK_OWNER = {
  name: 'Pawan Kumar',
  initials: 'PK',
  role: 'Order Owner',
} as const;

export const MOCK_REMOVED_EMAIL = 'other@gmail.com';
