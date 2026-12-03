// File: src/components/layout/AssistantSheet.tsx
import { useEffect, useRef, useState } from "react";
import type { FormEvent } from "react";
import { useUiActions } from "../../contexts/UiActionContext";
import { Button } from "../ui/Button";
import { ArrowUpIcon, CloseIcon, MessageIcon } from "../ui/Icons";
import "./AssistantSheet.css";

export function AssistantSheet() {
  const {
    isAssistantOpen,
    openAssistant,
    closeAssistant,
    assistantMessages,
    pendingConfirmations,
    isAssistantSending,
    sendAssistantMessage,
    confirmPendingAction,
    dismissPendingAction,
  } = useUiActions();

  const [draft, setDraft] = useState("");
  const bodyRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (isAssistantOpen && bodyRef.current) {
      bodyRef.current.scrollTop = bodyRef.current.scrollHeight;
    }
  }, [assistantMessages, pendingConfirmations, isAssistantOpen]);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!draft.trim() || isAssistantSending) {
      return;
    }
    const text = draft;
    setDraft("");
    await sendAssistantMessage(text);
  };

  if (!isAssistantOpen) {
    return (
      <button
        type="button"
        className="assistant-launcher"
        onClick={openAssistant}
        aria-label="アシスタントを開く"
      >
        <MessageIcon size={15} />
        <span>アシスタント</span>
      </button>
    );
  }

  return (
    <aside className="assistant-sheet" aria-label="アシスタント">
      <div className="assistant-sheet__head">
        <span className="assistant-sheet__title">アシスタント</span>
        <button
          type="button"
          className="assistant-sheet__close"
          onClick={closeAssistant}
          aria-label="アシスタントを閉じる"
        >
          <CloseIcon size={16} />
        </button>
      </div>

      <div className="assistant-sheet__body" ref={bodyRef}>
        {assistantMessages.length === 0 && pendingConfirmations.length === 0 ? (
          <p className="assistant-sheet__empty">
            商品の絞り込み、サイズ確認、出品の下書き作成などを自然な言葉で相談できます。
          </p>
        ) : null}

        {assistantMessages.map((msg) => (
          <div
            key={msg.id}
            className={
              msg.role === "user"
                ? "assistant-turn--user"
                : "assistant-turn--assistant"
            }
          >
            {msg.content}
          </div>
        ))}

        {pendingConfirmations.map((item) => (
          <div key={item.id} className="assistant-confirm-card">
            <div className="assistant-confirm-card__meta">
              <strong className="assistant-confirm-card__title">
                {item.action.title}
              </strong>
              <span>{item.action.description}</span>
            </div>
            <div className="assistant-confirm-card__actions">
              <Button
                size="sm"
                variant="primary"
                className="assistant-confirm-card__primary"
                onClick={() => void confirmPendingAction(item.id)}
              >
                実行する
              </Button>
              <Button
                size="sm"
                variant="secondary"
                onClick={() => dismissPendingAction(item.id)}
              >
                やめる
              </Button>
            </div>
          </div>
        ))}
      </div>

      <form className="assistant-sheet__form" onSubmit={handleSubmit}>
        <input
          type="text"
          className="assistant-sheet__input"
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
          placeholder="条件の絞り込みや出品を相談..."
          aria-label="アシスタントへのメッセージ"
          disabled={isAssistantSending}
        />
        <button
          type="submit"
          className="assistant-sheet__send"
          disabled={!draft.trim() || isAssistantSending}
          aria-label="送信"
        >
          <ArrowUpIcon size={14} />
        </button>
      </form>
    </aside>
  );
}