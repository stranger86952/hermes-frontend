// File: src/pages/NegotiationsPage.tsx
import { useEffect, useRef, useState } from "react";
import type { FormEvent } from "react";
import { Link, useParams } from "react-router-dom";
import { Button } from "../components/ui/Button";
import {
  ArrowLeftIcon,
  ImageIcon,
  MessageIcon,
} from "../components/ui/Icons";
import { LoadingState } from "../components/ui/Spinner";
import { useAuth } from "../contexts/AuthContext";
import { useUiActions } from "../contexts/UiActionContext";
import { isApiClientError } from "../lib/apiClient";
import {
  formatDateTime,
  formatPrice,
  formatSaleStatusLabel,
} from "../lib/formatters";
import {
  fetchNegotiationMessages,
  fetchNegotiationThreads,
  respondNegotiationOffer,
  sendNegotiationMessage,
} from "../lib/socialApi";
import type {
  NegotiationMessage,
  NegotiationThreadDetail,
  NegotiationThreadStatus,
  NegotiationThreadSummary,
  OfferDecision,
} from "../types/api";
import "./NegotiationsPage.css";

const CHAT_POLL_INTERVAL_MS = 3_000;

function formatThreadStatus(status: NegotiationThreadStatus): string {
  switch (status) {
    case "open":
      return "交渉中";
    case "agreed":
      return "合意済み";
    case "closed":
      return "終了";
    case "cancelled":
      return "キャンセル";
    default:
      return status;
  }
}

function mergeMessages(
  existing: NegotiationMessage[],
  incoming: NegotiationMessage[],
): NegotiationMessage[] {
  if (incoming.length === 0) {
    return existing;
  }
  const map = new Map<string, NegotiationMessage>();
  for (const msg of existing) {
    map.set(msg.id, msg);
  }
  for (const msg of incoming) {
    map.set(msg.id, msg);
  }
  return Array.from(map.values()).sort(
    (a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime(),
  );
}

export function NegotiationsPage() {
  const { threadId } = useParams<{ threadId?: string }>();
  const { user } = useAuth();
  const { showToast } = useUiActions();

  const [threads, setThreads] = useState<NegotiationThreadSummary[]>([]);
  const [isLoadingThreads, setIsLoadingThreads] = useState(true);
  const [threadsError, setThreadsError] = useState<string | null>(null);

  const [activeThread, setActiveThread] =
    useState<NegotiationThreadDetail | null>(null);
  const [messages, setMessages] = useState<NegotiationMessage[]>([]);
  const [isLoadingChat, setIsLoadingChat] = useState(false);
  const [chatError, setChatError] = useState<string | null>(null);

  const [draftBody, setDraftBody] = useState("");
  const [attachOffer, setAttachOffer] = useState(false);
  const [proposedPriceInput, setProposedPriceInput] = useState("");
  const [isSending, setIsSending] = useState(false);
  const [respondingMessageId, setRespondingMessageId] = useState<string | null>(
    null,
  );

  const lastCreatedAtRef = useRef<string | undefined>(undefined);
  const messagesEndRef = useRef<HTMLDivElement | null>(null);

  // スレッド一覧取得
  useEffect(() => {
    const controller = new AbortController();
    const loadThreads = async () => {
      setIsLoadingThreads(true);
      setThreadsError(null);
      try {
        const list = await fetchNegotiationThreads(controller.signal);
        setThreads(list);
      } catch (err) {
        if (err instanceof DOMException && err.name === "AbortError") {
          return;
        }
        setThreadsError(
          isApiClientError(err)
            ? err.message
            : "交渉スレッド一覧の読み込みに失敗しました。",
        );
      } finally {
        if (!controller.signal.aborted) {
          setIsLoadingThreads(false);
        }
      }
    };

    void loadThreads();
    return () => controller.abort();
  }, [threadId]);

  // 選択中スレッドの初期取得 + 3秒間隔の差分ポーリング
  useEffect(() => {
    if (!threadId) {
      setActiveThread(null);
      setMessages([]);
      setChatError(null);
      lastCreatedAtRef.current = undefined;
      return;
    }

    let isMounted = true;
    const initialController = new AbortController();
    let pollController: AbortController | null = null;
    let intervalId: ReturnType<typeof window.setInterval> | null = null;

    const pollDelta = async () => {
      if (!isMounted || document.visibilityState !== "visible") {
        return;
      }
      pollController?.abort();
      const controller = new AbortController();
      pollController = controller;

      try {
        const res = await fetchNegotiationMessages(
          threadId,
          lastCreatedAtRef.current,
          controller.signal,
        );
        if (!isMounted || controller.signal.aborted) {
          return;
        }
        setActiveThread(res.thread);
        if (res.items.length > 0) {
          setMessages((prev) => {
            const merged = mergeMessages(prev, res.items);
            const newest = merged[merged.length - 1];
            if (newest) {
              lastCreatedAtRef.current = newest.createdAt;
            }
            return merged;
          });
        }
        setThreads((prev) =>
          prev.map((t) =>
            t.id === res.thread.id
              ? {
                  ...t,
                  status: res.thread.status,
                  agreedPrice: res.thread.agreedPrice,
                  item: {
                    ...t.item,
                    saleStatus: res.thread?.item?.saleStatus ?? t.item.saleStatus,
                  },
                }
              : t,
          ),
        );
      } catch {
        // ポーリング時の一時エラーはUIを崩さず次回再試行する
      }
    };

    const loadInitial = async () => {
      setIsLoadingChat(true);
      setChatError(null);
      setDraftBody("");
      setAttachOffer(false);
      setProposedPriceInput("");
      lastCreatedAtRef.current = undefined;

      try {
        const res = await fetchNegotiationMessages(
          threadId,
          undefined,
          initialController.signal,
        );
        if (!isMounted || initialController.signal.aborted) {
          return;
        }
        const sorted = mergeMessages([], res.items);
        setActiveThread(res.thread);
        setMessages(sorted);
        lastCreatedAtRef.current = sorted[sorted.length - 1]?.createdAt;

        intervalId = window.setInterval(() => {
          void pollDelta();
        }, CHAT_POLL_INTERVAL_MS);
      } catch (err) {
        if (err instanceof DOMException && err.name === "AbortError") {
          return;
        }
        if (isMounted) {
          setChatError(
            isApiClientError(err)
              ? err.message
              : "メッセージの読み込みに失敗しました。",
          );
        }
      } finally {
        if (isMounted && !initialController.signal.aborted) {
          setIsLoadingChat(false);
        }
      }
    };

    const handleVisibilityChange = () => {
      if (document.visibilityState === "visible") {
        void pollDelta();
      }
    };

    void loadInitial();
    document.addEventListener("visibilitychange", handleVisibilityChange);

    return () => {
      isMounted = false;
      initialController.abort();
      pollController?.abort();
      if (intervalId !== null) {
        window.clearInterval(intervalId);
      }
      document.removeEventListener("visibilitychange", handleVisibilityChange);
    };
  }, [threadId]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages.length, threadId]);

  const handleSendMessage = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!threadId || !activeThread || isSending) {
      return;
    }

    const trimmed = draftBody.trim();
    if (!trimmed) {
      return;
    }

    let proposedPrice: number | undefined;
    if (attachOffer) {
      const parsed = Number(proposedPriceInput);
      if (!Number.isInteger(parsed) || parsed < 100) {
        showToast("希望価格は100円以上の整数で入力してください。", "danger");
        return;
      }
      proposedPrice = parsed;
    }

    setIsSending(true);
    try {
      const created = await sendNegotiationMessage(threadId, {
        body: trimmed,
        ...(proposedPrice !== undefined ? { proposedPrice } : {}),
      });
      setMessages((prev) => {
        const merged = mergeMessages(prev, [created]);
        const newest = merged[merged.length - 1];
        if (newest) {
          lastCreatedAtRef.current = newest.createdAt;
        }
        return merged;
      });
      setThreads((prev) =>
        prev.map((t) =>
          t.id === threadId ? { ...t, latestMessage: created } : t,
        ),
      );
      setDraftBody("");
      setAttachOffer(false);
      setProposedPriceInput("");
    } catch (err) {
      showToast(
        isApiClientError(err) ? err.message : "メッセージの送信に失敗しました。",
        "danger",
      );
    } finally {
      setIsSending(false);
    }
  };

  const handleRespondOffer = async (
    messageId: string,
    decision: OfferDecision,
  ) => {
    if (!threadId || respondingMessageId) {
      return;
    }

    setRespondingMessageId(messageId);
    try {
      const res = await respondNegotiationOffer(threadId, messageId, decision);
      setActiveThread(res.thread);
      setMessages((prev) => mergeMessages(prev, [res.message]));
      setThreads((prev) =>
        prev.map((t) =>
          t.id === res.thread.id
            ? {
                ...t,
                status: res.thread.status,
                agreedPrice: res.thread.agreedPrice,
                latestMessage: res.message,
              }
            : t,
        ),
      );
      showToast(
        decision === "accepted"
          ? "価格オファーを承認しました。"
          : "価格オファーを断りました。",
        "success",
      );
    } catch (err) {
      showToast(
        isApiClientError(err) ? err.message : "オファーへの回答に失敗しました。",
        "danger",
      );
    } finally {
      setRespondingMessageId(null);
    }
  };

  const isBuyerInActive = Boolean(
    user && activeThread && user.id === activeThread.buyerId,
  );
  const canCheckoutAtAgreedPrice = Boolean(
    activeThread &&
      isBuyerInActive &&
      activeThread.status === "agreed" &&
      typeof activeThread.agreedPrice === "number" &&
      activeThread.item.saleStatus === "on_sale",
  );
  const canSendMessage = Boolean(
    activeThread &&
      activeThread.status !== "closed" &&
      activeThread.status !== "cancelled" &&
      activeThread.item.saleStatus === "on_sale",
  );
  const canAttachOffer = Boolean(
    canSendMessage && activeThread?.status === "open",
  );

  const currentListedPrice = activeThread
    ? (activeThread.item.salePrice ?? activeThread.item.basePrice)
    : 0;
  const parsedProposedPrice = Number(proposedPriceInput);
  const isOfferNotDiscounted = Boolean(
    attachOffer &&
      proposedPriceInput.trim() !== "" &&
      Number.isFinite(parsedProposedPrice) &&
      parsedProposedPrice >= currentListedPrice &&
      currentListedPrice > 0,
  );

  const counterpartName =
    activeThread?.counterparty?.displayName ??
    (user && activeThread
      ? user.id === activeThread.buyerId
        ? activeThread.seller?.displayName
        : activeThread.buyer?.displayName
      : undefined) ??
    "取引相手";

  return (
    <div
      className={`negotiations-layout ${
        threadId
          ? "negotiations-layout--has-thread"
          : "negotiations-layout--no-thread"
      }`}
    >
      <aside className="neg-list-pane" aria-label="交渉スレッド一覧">
        <div className="neg-list-pane__head">
          <h1 className="neg-list-pane__title">交渉・メッセージ</h1>
          {!isLoadingThreads ? (
            <span className="neg-list-pane__count tabular-nums">
              {threads.length}件
            </span>
          ) : null}
        </div>

        {threadsError ? (
          <div className="neg-list-empty">{threadsError}</div>
        ) : isLoadingThreads ? (
          <LoadingState message="一覧を読み込んでいます..." inline />
        ) : threads.length === 0 ? (
          <div className="neg-list-empty">
            交渉中のスレッドはまだありません。商品詳細から出品者に相談できます。
          </div>
        ) : (
          <div className="neg-list">
            {threads.map((thread) => (
              <Link
                key={thread.id}
                to={`/negotiations/${thread.id}`}
                className={`neg-thread-row ${
                  thread.id === threadId ? "neg-thread-row--active" : ""
                }`.trim()}
              >
                <div className="neg-thread-row__thumb">
                  {thread.item.thumbnailUrl ? (
                    <img
                      src={thread.item.thumbnailUrl}
                      alt={thread.item.title}
                    />
                  ) : (
                    <ImageIcon size={16} />
                  )}
                </div>
                <div className="neg-thread-row__body">
                  <div className="neg-thread-row__top">
                    <span className="neg-thread-row__name">
                      {thread.counterparty.displayName}
                    </span>
                    <span
                      className={`neg-status-badge ${
                        thread.status === "agreed"
                          ? "neg-status-badge--agreed"
                          : ""
                      }`.trim()}
                    >
                      {formatThreadStatus(thread.status)}
                    </span>
                  </div>
                  <div className="neg-thread-row__item">
                    {thread.item.title}
                  </div>
                  <div className="neg-thread-row__preview tabular-nums">
                    {typeof thread.agreedPrice === "number"
                      ? `合意価格 ${formatPrice(thread.agreedPrice)}`
                      : thread.latestMessage?.body || "メッセージはありません"}
                  </div>
                </div>
              </Link>
            ))}
          </div>
        )}
      </aside>

      <section className="neg-chat-pane" aria-label="交渉チャット">
        {!threadId ? (
          <div className="neg-chat-empty">
            <MessageIcon size={24} />
            <span>左のスレッド一覧から交渉を選択してください。</span>
          </div>
        ) : isLoadingChat ? (
          <LoadingState message="メッセージを読み込んでいます..." />
        ) : chatError || !activeThread ? (
          <div className="neg-chat-empty">
            <span>{chatError ?? "スレッドを表示できませんでした。"}</span>
            <Link to="/negotiations">
              <Button variant="secondary" size="sm">
                一覧へ戻る
              </Button>
            </Link>
          </div>
        ) : (
          <>
            <Link to="/negotiations" className="neg-chat-mobile-back">
              <ArrowLeftIcon size={14} />
              <span>スレッド一覧に戻る</span>
            </Link>

            <header className="neg-chat-head">
              <div className="neg-chat-head__item">
                <div className="neg-chat-head__thumb">
                  {activeThread.item.thumbnailUrl ? (
                    <img
                      src={activeThread.item.thumbnailUrl}
                      alt={activeThread.item.title}
                    />
                  ) : (
                    <ImageIcon size={16} />
                  )}
                </div>
                <div style={{ minWidth: 0 }}>
                  <Link
                    to={`/items/${activeThread.item.id}`}
                    className="neg-chat-head__title"
                  >
                    {activeThread.item.title}
                  </Link>
                  <div className="neg-chat-head__meta tabular-nums">
                    {counterpartName} ・ 通常価格{" "}
                    {formatPrice(activeThread.item.basePrice)} ・{" "}
                    {formatSaleStatusLabel(activeThread.item.saleStatus)}
                  </div>
                </div>
              </div>

              <span
                className={`neg-status-badge ${
                  activeThread.status === "agreed"
                    ? "neg-status-badge--agreed"
                    : ""
                }`.trim()}
              >
                {formatThreadStatus(activeThread.status)}
              </span>
            </header>

            {canCheckoutAtAgreedPrice && typeof activeThread.agreedPrice === "number" ? (
              <div className="neg-agreed-banner">
                <span className="tabular-nums">
                  合意価格{" "}
                  <strong>{formatPrice(activeThread.agreedPrice)}</strong>{" "}
                  で購入できます。
                </span>
                <Link
                  to={`/items/${activeThread.itemId}/checkout?negotiationThreadId=${activeThread.id}`}
                >
                  <Button variant="primary" size="sm">
                    合意価格 {formatPrice(activeThread.agreedPrice)} で購入手続きへ進む
                  </Button>
                </Link>
              </div>
            ) : null}

            <div className="neg-messages">
              {messages.length === 0 ? (
                <div className="neg-chat-empty">
                  まだメッセージはありません。最初のメッセージや希望価格を送信してください。
                </div>
              ) : (
                messages.map((msg) => {
                  const isMine = Boolean(user && msg.senderId === user.id);
                  const canRespondOffer = Boolean(
                    !isMine &&
                      typeof msg.proposedPrice === "number" &&
                      msg.offerStatus === "pending" &&
                      activeThread.status === "open" &&
                      activeThread.item.saleStatus === "on_sale",
                  );

                  return (
                    <div
                      key={msg.id}
                      className={`neg-msg ${
                        isMine ? "neg-msg--mine" : "neg-msg--theirs"
                      }`}
                    >
                      <div className="neg-msg__meta">
                        <span>{isMine ? "あなた" : counterpartName}</span>
                        {msg.senderType === "agent" ? (
                          <span className="neg-msg__agent-tag">自動交渉</span>
                        ) : null}
                        <span className="tabular-nums">
                          {formatDateTime(msg.createdAt)}
                        </span>
                      </div>

                      {msg.body ? (
                        <div className="neg-msg__bubble">{msg.body}</div>
                      ) : null}

                      {typeof msg.proposedPrice === "number" ? (
                        <div className="neg-offer-card">
                          <div className="neg-offer-card__top">
                            <div>
                              <div className="neg-offer-card__label">
                                価格オファー
                              </div>
                              <div className="neg-offer-card__price tabular-nums">
                                {formatPrice(msg.proposedPrice)}
                              </div>
                            </div>
                            <span
                              className={`neg-offer-card__status ${
                                msg.offerStatus === "accepted"
                                  ? "neg-offer-card__status--accepted"
                                  : msg.offerStatus === "rejected"
                                    ? "neg-offer-card__status--rejected"
                                    : ""
                              }`.trim()}
                            >
                              {msg.offerStatus === "accepted"
                                ? "承認済み"
                                : msg.offerStatus === "rejected"
                                  ? "見送り"
                                  : "回答待ち"}
                            </span>
                          </div>

                          {canRespondOffer ? (
                            <div className="neg-offer-card__actions">
                              <Button
                                size="sm"
                                variant="primary"
                                isLoading={respondingMessageId === msg.id}
                                disabled={respondingMessageId !== null}
                                onClick={() =>
                                  void handleRespondOffer(msg.id, "accepted")
                                }
                              >
                                承認する
                              </Button>
                              <Button
                                size="sm"
                                variant="secondary"
                                disabled={respondingMessageId !== null}
                                onClick={() =>
                                  void handleRespondOffer(msg.id, "rejected")
                                }
                              >
                                断る
                              </Button>
                            </div>
                          ) : null}
                        </div>
                      ) : null}
                    </div>
                  );
                })
              )}
              <div ref={messagesEndRef} />
            </div>

            {canSendMessage ? (
              <form className="neg-composer" onSubmit={handleSendMessage}>
                {canAttachOffer ? (
                  <>
                    <div className="neg-composer__offer-row">
                      <label className="neg-composer__toggle">
                        <input
                          type="checkbox"
                          checked={attachOffer}
                          onChange={(event) => {
                            setAttachOffer(event.target.checked);
                            if (!event.target.checked) {
                              setProposedPriceInput("");
                            }
                          }}
                        />
                        <span>値下げ希望額を添える（任意）</span>
                      </label>
                      {attachOffer ? (
                        <input
                          type="number"
                          min={100}
                          step={1}
                          inputMode="numeric"
                          className="neg-composer__price-input tabular-nums"
                          placeholder="希望価格（円）"
                          aria-label="値下げ希望額"
                          value={proposedPriceInput}
                          onChange={(event) =>
                            setProposedPriceInput(event.target.value)
                          }
                          required
                        />
                      ) : null}
                    </div>
                    {isOfferNotDiscounted ? (
                      <p
                        className="neg-composer__price-warn tabular-nums"
                        role="status"
                      >
                        現在の販売価格（{formatPrice(currentListedPrice)}
                        ）以上の金額が入力されています。金額に間違いがないかご確認ください。
                      </p>
                    ) : null}
                  </>
                ) : null}

                <div className="neg-composer__input-row">
                  <textarea
                    className="neg-composer__textarea"
                    rows={1}
                    value={draftBody}
                    onChange={(event) => setDraftBody(event.target.value)}
                    placeholder="メッセージを入力..."
                    aria-label="交渉メッセージ"
                    disabled={isSending}
                  />
                  <Button
                    type="submit"
                    variant="primary"
                    size="md"
                    isLoading={isSending}
                    disabled={!draftBody.trim()}
                  >
                    送信
                  </Button>
                </div>
              </form>
            ) : (
              <div className="neg-composer__closed">
                この商品の交渉受付は終了しています。
              </div>
            )}
          </>
        )}
      </section>
    </div>
  );
}