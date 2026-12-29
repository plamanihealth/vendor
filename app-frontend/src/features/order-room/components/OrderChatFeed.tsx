import { Download, FileText } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { cn } from '@/utils/cn';
import type { OrderMessage } from '../types/order.types';

interface OrderChatFeedProps {
  messages: ReadonlyArray<OrderMessage>;
  onAttachmentNotice: (fileName: string) => void;
}

function getBubbleSide(msg: OrderMessage): 'incoming' | 'outgoing' | 'center' {
  if (msg.kind === 'incoming') return 'incoming';
  if (msg.kind === 'outgoing') return 'outgoing';
  if (msg.kind === 'attachment') return msg.senderSide ?? 'incoming';
  return 'center';
}

/**
 * Full-width WhatsApp-style message feed.
 * Incoming bubbles hug the left edge; outgoing bubbles hug the right edge.
 * Only date and system/status pills are centered.
 */
export function OrderChatFeed({ messages, onAttachmentNotice }: OrderChatFeedProps) {
  return (
    <div className="w-full flex-1 min-h-0 overflow-y-auto chat-dot-bg px-3 sm:px-6 lg:px-10 py-4 flex flex-col gap-1 font-body">
      {messages.map((msg, idx) => {
        const prev = idx > 0 ? messages[idx - 1] : null;
        const side = getBubbleSide(msg);
        const prevSide = prev ? getBubbleSide(prev) : null;
        const prevSender = prev?.sender ?? '';
        const currSender = msg.sender ?? '';

        const isDifferentSender =
          prev !== null &&
          side !== 'center' &&
          prevSide !== 'center' &&
          (prevSide !== side || prevSender !== currSender);

        const spacingClass = isDifferentSender ? 'mt-2.5' : undefined;

        if (msg.kind === 'date') {
          return (
            <div
              key={msg.id}
              className="self-center my-2 px-3 py-1 rounded-full bg-surface/95 border border-outline shadow-[var(--shadow-bubble)] text-[11.5px] leading-[15px] font-normal text-ink-muted"
            >
              {msg.text}
            </div>
          );
        }

        if (msg.kind === 'system') {
          return (
            <div
              key={msg.id}
              className="self-center my-2 px-3 py-1 rounded-full bg-surface/85 border border-outline/80 text-[11.5px] leading-[15px] font-normal text-ink-muted text-center max-w-[92%]"
            >
              {msg.text}
            </div>
          );
        }

        if (msg.kind === 'status') {
          return (
            <div
              key={msg.id}
              className="self-center my-2 px-3 py-1 rounded-full bg-success-container border border-success-border text-[11.5px] leading-[15px] font-medium text-on-success-container text-center max-w-[92%]"
            >
              {msg.text}
            </div>
          );
        }

        if (msg.kind === 'attachment') {
          const isOutgoing = side === 'outgoing';
          const fileName = msg.fileName ?? 'Attachment.pdf';
          const showSender = !isOutgoing && msg.sender && (prevSide !== 'incoming' || prevSender !== currSender);

          return (
            <div
              key={msg.id}
              className={cn(
                'w-[260px] sm:w-[300px] max-w-[85%] rounded-xl p-2 flex flex-col gap-1.5',
                isOutgoing
                  ? 'self-end rounded-tr-[4px] bg-outgoing-bg border border-outgoing-border'
                  : 'self-start rounded-tl-[4px] bg-surface border border-outline shadow-[var(--shadow-bubble)]',
                spacingClass
              )}
            >
              {showSender && (
                <span className="px-1 pt-0.5 text-[12px] leading-[15px] font-medium text-accent truncate">
                  {msg.sender}
                </span>
              )}

              <div className="flex items-center gap-2.5 rounded-lg bg-surface-inset/70 px-2.5 py-2">
                <div className="w-9 h-9 rounded-lg bg-accent-tint border border-accent-border/70 text-accent flex items-center justify-center shrink-0">
                  <FileText className="w-4 h-4" aria-hidden="true" />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-[13.5px] leading-[18px] font-normal text-msg-ink truncate">
                    {fileName}
                  </p>
                  <p className="text-[11.5px] leading-[15px] font-normal text-ink-muted">
                    {msg.fileMeta}
                  </p>
                </div>
                <Button
                  variant="icon"
                  aria-label={`Download ${fileName}`}
                  onClick={() => onAttachmentNotice(fileName)}
                  className="w-8 h-8 shrink-0"
                >
                  <Download className="w-4 h-4" aria-hidden="true" />
                </Button>
              </div>

              {msg.timestamp && (
                <span className="self-end px-1 text-[11px] leading-[14px] font-normal text-ink-muted/90 tabular-nums">
                  {msg.timestamp}
                </span>
              )}
            </div>
          );
        }

        if (msg.kind === 'incoming') {
          const showSender =
            msg.sender && (prevSide !== 'incoming' || prevSender !== currSender);

          return (
            <div
              key={msg.id}
              className={cn(
                'self-start w-fit max-w-[85%] sm:max-w-[70%] lg:max-w-[60%] rounded-xl rounded-tl-[4px] bg-surface border border-outline shadow-[var(--shadow-bubble)] px-3 py-1.5',
                spacingClass
              )}
            >
              {showSender && (
                <p className="text-[12px] leading-[16px] font-medium text-accent mb-0.5">
                  {msg.sender}
                </p>
              )}
              <div className="flow-root text-[14px] font-normal leading-[1.42] text-msg-ink break-words">
                <span>{msg.text}</span>
                {msg.timestamp && (
                  <span className="float-right ml-3 mt-1.5 text-[11px] leading-[14px] font-normal text-ink-muted/90 tabular-nums whitespace-nowrap">
                    {msg.timestamp}
                  </span>
                )}
              </div>
            </div>
          );
        }

        return (
          <div
            key={msg.id}
            className={cn(
              'self-end w-fit max-w-[85%] sm:max-w-[70%] lg:max-w-[60%] rounded-xl rounded-tr-[4px] bg-outgoing-bg border border-outgoing-border px-3 py-1.5',
              spacingClass
            )}
          >
            <div className="flow-root text-[14px] font-normal leading-[1.42] text-msg-ink break-words">
              <span>{msg.text}</span>
              {msg.timestamp && (
                <span className="float-right ml-3 mt-1.5 text-[11px] leading-[14px] font-normal text-ink-muted/90 tabular-nums whitespace-nowrap">
                  {msg.timestamp}
                </span>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}
