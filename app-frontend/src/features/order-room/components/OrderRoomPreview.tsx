'use client';

import { useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { useMockAuth } from '@/providers/MockAuthProvider';
import type { OrderPreviewState } from '../types/order.types';
import { parseOrderPreviewState } from '../utils/parse-order-state';
import { LoginGateDialog } from './LoginGateDialog';
import { OrderInvalidState } from './OrderInvalidState';
import { OrderRemovedState } from './OrderRemovedState';
import { OrderRoomReadyView } from './OrderRoomReadyView';

/**
 * Renders the Order Room UI preview driven by `?state=` query param
 * (`login`, `ready`, `invalid`, `removed`) and synced with shared mock auth.
 */
export function OrderRoomPreview() {
  const searchParams = useSearchParams();
  const { signIn, signOut } = useMockAuth();
  const queryState = parseOrderPreviewState(searchParams.get('state'));
  const [overrideState, setOverrideState] = useState<{
    source: OrderPreviewState;
    current: OrderPreviewState;
  } | null>(null);

  const activeState =
    overrideState && overrideState.source === queryState
      ? overrideState.current
      : queryState;

  function setPreviewState(next: OrderPreviewState) {
    setOverrideState({ source: queryState, current: next });
  }

  function handleContinueMock() {
    signIn();
    setPreviewState('ready');
  }

  function handleSignOut() {
    signOut();
    setPreviewState('login');
  }

  if (activeState === 'ready') {
    return <OrderRoomReadyView onSignOut={handleSignOut} />;
  }

  if (activeState === 'invalid') {
    return <OrderInvalidState />;
  }

  if (activeState === 'removed') {
    return (
      <OrderRemovedState
        onSwitchAccount={() => {
          signOut();
          setPreviewState('login');
        }}
      />
    );
  }

  return <LoginGateDialog onContinueMock={handleContinueMock} />;
}
