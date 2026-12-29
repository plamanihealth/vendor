'use client';

import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useSyncExternalStore,
  type ReactNode,
} from 'react';
import { LoginDialog } from '@/components/auth/LoginDialog';

// TODO: Replace with real auth session (e.g., HttpOnly session cookie + backend OAuth endpoint).

export interface MockAuthUser {
  name: string;
  email: string;
  initials: string;
  role: string;
}

export const MOCK_AUTH_USER: MockAuthUser = {
  name: 'Pawan Kumar',
  email: 'pawan@plamani.com',
  initials: 'PK',
  role: 'Order Owner',
};

const STORAGE_KEY = 'plamani_mock_auth_signed_in';

let memorySignedIn = false;
let memoryDialogOpen = false;
const listeners = new Set<() => void>();

function emitChange() {
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function readSignedInSnapshot(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return window.sessionStorage.getItem(STORAGE_KEY) === '1' || memorySignedIn;
  } catch {
    return memorySignedIn;
  }
}

function readServerSnapshot(): boolean {
  return false;
}

function readDialogSnapshot(): boolean {
  return memoryDialogOpen;
}

function setSignedIn(next: boolean) {
  memorySignedIn = next;
  if (typeof window !== 'undefined') {
    try {
      if (next) {
        window.sessionStorage.setItem(STORAGE_KEY, '1');
      } else {
        window.sessionStorage.removeItem(STORAGE_KEY);
      }
    } catch {
      // Fallback to in-memory state if sessionStorage is unavailable.
    }
  }
  emitChange();
}

function setDialogOpen(next: boolean) {
  memoryDialogOpen = next;
  emitChange();
}

interface MockAuthContextValue {
  isAuthenticated: boolean;
  user: MockAuthUser | null;
  signIn: () => void;
  signOut: () => void;
  openLoginDialog: () => void;
  closeLoginDialog: () => void;
}

const MockAuthContext = createContext<MockAuthContextValue | null>(null);

interface MockAuthProviderProps {
  children: ReactNode;
}

export function MockAuthProvider({ children }: MockAuthProviderProps) {
  const isAuthenticated = useSyncExternalStore(
    subscribe,
    readSignedInSnapshot,
    readServerSnapshot
  );
  const isLoginDialogOpen = useSyncExternalStore(
    subscribe,
    readDialogSnapshot,
    readServerSnapshot
  );

  const signIn = useCallback(() => {
    setSignedIn(true);
    setDialogOpen(false);
  }, []);

  const signOut = useCallback(() => {
    setSignedIn(false);
  }, []);

  const openLoginDialog = useCallback(() => {
    setDialogOpen(true);
  }, []);

  const closeLoginDialog = useCallback(() => {
    setDialogOpen(false);
  }, []);

  const value = useMemo<MockAuthContextValue>(
    () => ({
      isAuthenticated,
      user: isAuthenticated ? MOCK_AUTH_USER : null,
      signIn,
      signOut,
      openLoginDialog,
      closeLoginDialog,
    }),
    [isAuthenticated, signIn, signOut, openLoginDialog, closeLoginDialog]
  );

  return (
    <MockAuthContext.Provider value={value}>
      {children}
      {isLoginDialogOpen && (
        <div
          className="fixed inset-0 z-50 bg-ink/35 backdrop-blur-[2px] flex items-center justify-center p-4"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) {
              closeLoginDialog();
            }
          }}
        >
          <LoginDialog onContinue={signIn} onClose={closeLoginDialog} />
        </div>
      )}
    </MockAuthContext.Provider>
  );
}

export function useMockAuth(): MockAuthContextValue {
  const ctx = useContext(MockAuthContext);
  if (!ctx) {
    throw new Error('useMockAuth must be used within MockAuthProvider');
  }
  return ctx;
}
