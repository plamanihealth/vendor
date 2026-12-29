'use client';

import { useEffect, useRef, useState } from 'react';
import { cn } from '@/utils/cn';
import { MOCK_OWNER } from '../constants';
import { MOCK_ORDERS, MOCK_PARTICIPANTS } from '../order-room.mock';
import type {
  OrderFilterTab,
  OrderMessage,
  OrderParticipant,
  OrderRecord,
  OrderStatus,
} from '../types/order.types';
import { OrderChatFeed } from './OrderChatFeed';
import { OrderComposer } from './OrderComposer';
import { OrderItemsDialog } from './OrderItemsDialog';
import { OrderItemsStrip } from './OrderItemsStrip';
import { OrderListSidebar } from './OrderListSidebar';
import { OrderThreadHeader } from './OrderThreadHeader';

interface OrderRoomReadyViewProps {
  onSignOut: () => void;
}

export function OrderRoomReadyView({ onSignOut }: OrderRoomReadyViewProps) {
  const [orders, setOrders] = useState<ReadonlyArray<OrderRecord>>(MOCK_ORDERS);
  const [activeOrderId, setActiveOrderId] = useState<string>(MOCK_ORDERS[0].id);
  const [isMobileThreadOpen, setIsMobileThreadOpen] = useState(true);
  const [isItemsDialogOpen, setIsItemsDialogOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [filterTab, setFilterTab] = useState<OrderFilterTab>('all');
  const [draft, setDraft] = useState('');
  const [participants, setParticipants] =
    useState<ReadonlyArray<OrderParticipant>>(MOCK_PARTICIPANTS);
  const [notice, setNotice] = useState<string | null>(null);
  const viewItemsButtonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!notice) return;
    const timer = window.setTimeout(() => setNotice(null), 2600);
    return () => window.clearTimeout(timer);
  }, [notice]);

  const filteredOrders = orders.filter((order) => {
    if (filterTab === 'open' && !order.isOpen) return false;
    if (filterTab === 'closed' && order.isOpen) return false;
    const query = searchQuery.trim().toLowerCase();
    if (!query) return true;
    return (
      order.title.toLowerCase().includes(query) ||
      order.vendor.toLowerCase().includes(query)
    );
  });

  const activeOrder = orders.find((o) => o.id === activeOrderId) ?? orders[0];

  function handleSelectOrder(orderId: string) {
    setActiveOrderId(orderId);
    setIsMobileThreadOpen(true);
    setIsItemsDialogOpen(false);
  }

  function handleStatusChange(nextStatus: OrderStatus) {
    const newMsg: OrderMessage = {
      id: `status-${Date.now()}`,
      kind: 'status',
      text: `${MOCK_OWNER.name} changed status to ${nextStatus} · Just now`,
    };
    setOrders((prev) =>
      prev.map((order) =>
        order.id === activeOrder.id
          ? {
              ...order,
              status: nextStatus,
              isOpen: nextStatus !== 'Delivered',
              messages: [...order.messages, newMsg],
            }
          : order
      )
    );
  }

  function handleSendMessage() {
    const text = draft.trim();
    if (!text) return;
    const newMsg: OrderMessage = {
      id: `out-${Date.now()}`,
      kind: 'outgoing',
      text,
      timestamp: 'Just now',
    };
    setOrders((prev) =>
      prev.map((order) =>
        order.id === activeOrder.id
          ? {
              ...order,
              updatedAt: 'Just now',
              messages: [...order.messages, newMsg],
            }
          : order
      )
    );
    setDraft('');
  }

  function handleShareLink() {
    setNotice('Link copied');
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      void navigator.clipboard.writeText(window.location.href).catch(() => undefined);
    }
  }

  function handleRemoveParticipant(participantId: string) {
    setParticipants((prev) => prev.filter((person) => person.id !== participantId));
  }

  return (
    <div className="h-[100dvh] w-full overflow-hidden bg-surface text-ink flex font-body">
      {/* Left pane (Orders list): full width on mobile list view, fixed rail on md+ */}
      <div
        className={cn(
          'w-full md:w-auto h-full min-h-0',
          isMobileThreadOpen ? 'hidden md:flex' : 'flex'
        )}
      >
        <OrderListSidebar
          orders={filteredOrders}
          activeOrderId={activeOrder.id}
          searchQuery={searchQuery}
          filterTab={filterTab}
          onSearchChange={setSearchQuery}
          onFilterChange={setFilterTab}
          onSelectOrder={handleSelectOrder}
        />
      </div>

      {/* Right pane (Active chat): full width on mobile chat view, flexible on md+ */}
      <main
        id="main-content"
        className={cn(
          'flex-1 flex-col min-w-0 min-h-0 h-full overflow-hidden',
          isMobileThreadOpen ? 'flex' : 'hidden md:flex'
        )}
      >
        <OrderThreadHeader
          order={activeOrder}
          participants={participants}
          onBackToList={() => setIsMobileThreadOpen(false)}
          onStatusChange={handleStatusChange}
          onShareLink={handleShareLink}
          onRemoveParticipant={handleRemoveParticipant}
          onSignOut={onSignOut}
        />

        <OrderItemsStrip
          items={activeOrder.items}
          status={activeOrder.status}
          onStatusChange={handleStatusChange}
          onOpenDialog={() => setIsItemsDialogOpen(true)}
          triggerRef={viewItemsButtonRef}
        />

        {notice && (
          <div
            role="status"
            aria-live="polite"
            className="bg-active-chip-bg border-b border-accent-border px-4 sm:px-5 py-1.5 text-[12px] font-medium text-accent shrink-0"
          >
            {notice}
          </div>
        )}

        <OrderChatFeed
          messages={activeOrder.messages}
          onAttachmentNotice={(fileName) =>
            setNotice(`Preview mode: ${fileName} download is mocked.`)
          }
        />

        <OrderComposer
          value={draft}
          onChange={setDraft}
          onSubmit={handleSendMessage}
          onAttachClick={() =>
            setNotice('Preview mode: file attachments are disabled in UI mock.')
          }
        />
      </main>

      {isItemsDialogOpen && (
        <OrderItemsDialog
          key={activeOrder.id}
          orderTitle={activeOrder.title}
          vendorName={activeOrder.vendor}
          items={activeOrder.items}
          onClose={() => setIsItemsDialogOpen(false)}
          restoreFocusRef={viewItemsButtonRef}
        />
      )}
    </div>
  );
}
