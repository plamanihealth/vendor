import { Suspense } from 'react';
import type { Metadata } from 'next';
import { ROUTES } from '@/config/routes';
import { buildPageMetadata } from '@/config/seo.config';
import { OrderRoomPreview } from '@/features/order-room/components/OrderRoomPreview';

export const metadata: Metadata = {
  ...buildPageMetadata({
    title: 'Order Room',
    description: 'Shared order updates, status timeline, and vendor messages in Plamani.',
    path: ROUTES.order,
    noIndex: true,
  }),
  referrer: 'no-referrer',
};

function OrderRoomLoadingFallback() {
  return (
    <main
      id="main-content"
      className="min-h-screen bg-surface-tint flex items-center justify-center p-6"
    >
      <p className="text-[14px] text-ink-muted">Loading order room...</p>
    </main>
  );
}

export default function OrderPage() {
  return (
    <Suspense fallback={<OrderRoomLoadingFallback />}>
      <OrderRoomPreview />
    </Suspense>
  );
}
