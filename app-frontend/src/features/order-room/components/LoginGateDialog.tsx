import { LoginDialog } from '@/components/auth/LoginDialog';
import { OrderRoomSkeletonBg } from './OrderRoomSkeletonBg';

interface LoginGateDialogProps {
  onContinueMock: () => void;
}

export function LoginGateDialog({ onContinueMock }: LoginGateDialogProps) {
  return (
    <div className="relative min-h-[100dvh] w-full bg-surface-tint overflow-hidden flex items-center justify-center p-4">
      <OrderRoomSkeletonBg />
      <div className="absolute inset-0 bg-surface/60 backdrop-blur-[2px]" aria-hidden="true" />

      <main id="main-content" className="relative z-10 w-full flex items-center justify-center">
        <LoginDialog onContinue={onContinueMock} showBackHome />
      </main>
    </div>
  );
}
