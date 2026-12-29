export type OrderPreviewState = 'login' | 'ready' | 'invalid' | 'removed';

export type OrderStatus = 'Confirmed' | 'Packed' | 'Dispatched' | 'Delivered';

export type OrderFilterTab = 'all' | 'open' | 'closed';

export type AvatarTone = 'primary' | 'success' | 'soft' | 'neutral' | 'tint';

export interface OrderItemSummary {
  name: string;
  quantity: number;
  unit: string;
  sku?: string;
  spec?: string;
}

export interface OrderMessage {
  id: string;
  kind: 'date' | 'system' | 'status' | 'incoming' | 'outgoing' | 'attachment';
  text?: string;
  sender?: string;
  senderSide?: 'incoming' | 'outgoing';
  timestamp?: string;
  fileName?: string;
  fileMeta?: string;
}

export interface OrderRecord {
  id: string;
  title: string;
  vendor: string;
  initials: string;
  avatarTone: AvatarTone;
  status: OrderStatus;
  updatedAt: string;
  dueDate: string;
  isOpen: boolean;
  items: ReadonlyArray<OrderItemSummary>;
  messages: ReadonlyArray<OrderMessage>;
}

export interface OrderParticipant {
  id: string;
  name: string;
  initials: string;
  meta: string;
  avatarTone: AvatarTone;
}
