import { Fragment, useEffect, useRef, useState, type ReactNode } from 'react';
import type { ChatMessageData } from '../../src/sdk';
import { CHAT_MAX_LENGTH, CHAT_PLACEHOLDER, chatKeys } from '../helpers/chat';
import { TyIcon, type TyIconName } from './TyIcon';
import { UiIconButton } from './Ui';

export interface ChatAction {
  icon: TyIconName;
  label: string;
  onPick: () => void;
}

interface ChatLogProps {
  messages: ChatMessageData[];
  className: string;
  empty: ReactNode;
  renderLine: (msg: ChatMessageData) => ReactNode;
  actionsFor?: (msg: ChatMessageData) => ChatAction[];
}

export function ChatLog({ messages, className, empty, renderLine, actionsFor }: ChatLogProps) {
  const logRef = useRef<HTMLDivElement>(null);
  const keys = chatKeys(messages);

  useEffect(() => {
    logRef.current?.scrollTo({ top: logRef.current.scrollHeight });
  }, [messages]);

  return (
    <div ref={logRef} className={className} aria-live="polite">
      {messages.length === 0 ? empty : null}
      {messages.map((msg, index) => {
        const actions = actionsFor?.(msg) ?? [];
        if (actions.length === 0) return <Fragment key={keys[index]}>{renderLine(msg)}</Fragment>;
        return (
          <div key={keys[index]} className="ty-chat-row">
            {renderLine(msg)}
            <span className="ty-chat-tools">
              {actions.map((action) => (
                <button key={action.label} type="button" className="ty-chat-tool" aria-label={action.label} title={action.label} onClick={action.onPick}>
                  <TyIcon name={action.icon} size={16} />
                </button>
              ))}
            </span>
          </div>
        );
      })}
    </div>
  );
}

export function ChatInput({ className, onSend, placeholder = CHAT_PLACEHOLDER }: { className: string; onSend: (text: string) => void; placeholder?: string }) {
  const [draft, setDraft] = useState('');

  const send = () => {
    if (!draft.trim()) return;
    onSend(draft);
    setDraft('');
  };

  return (
    <div className={className}>
      <input
        value={draft}
        maxLength={CHAT_MAX_LENGTH}
        placeholder={placeholder}
        aria-label="Tin nhắn"
        onChange={(event) => setDraft(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === 'Enter' && !event.nativeEvent.isComposing) send();
        }}
      />
      <UiIconButton icon="send" tone="gold" size="sm" label="Gửi" disabled={!draft.trim()} onClick={send} />
    </div>
  );
}
