// File: src/pages/SupportPage.tsx
import { useCallback, useEffect, useState } from "react";
import type { FormEvent } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { Button } from "../components/ui/Button";
import {
  ArrowLeftIcon,
  MessageIcon,
  PlusIcon,
} from "../components/ui/Icons";
import { Input, Textarea } from "../components/ui/Input";
import { LoadingState } from "../components/ui/Spinner";
import { useUiActions } from "../contexts/UiActionContext";
import { isApiClientError } from "../lib/apiClient";
import { formatDateTime } from "../lib/formatters";
import {
  createSupportTicket,
  createSupportTicketMessage,
  fetchSupportTicketDetail,
  fetchSupportTickets,
} from "../lib/supportApi";
import type {
  SupportTicketCategory,
  SupportTicketDetail,
  SupportTicketStatus,
  SupportTicketSummary,
} from "../types/api";
import "./SupportPage.css";

const CATEGORY_OPTIONS: { value: SupportTicketCategory; label: string }[] = [
  { value: "transaction", label: "取引・発送・支払いについて" },
  { value: "report_item", label: "出品商品の通報・違反報告" },
  { value: "bug", label: "不具合・システム障害の報告" },
  { value: "other", label: "その他のお問い合わせ" },
];

const STATUS_FILTER_OPTIONS: {
  value: SupportTicketStatus | "all";
  label: string;
}[] = [
  { value: "all", label: "すべて" },
  { value: "open", label: "受付中" },
  { value: "in_progress", label: "対応中" },
  { value: "resolved", label: "解決済み" },
  { value: "closed", label: "クローズ" },
];

function formatCategoryLabel(category: SupportTicketCategory): string {
  switch (category) {
    case "transaction":
      return "取引・発送";
    case "report_item":
      return "商品の通報";
    case "bug":
      return "不具合報告";
    default:
      return "その他";
  }
}

function formatTicketStatusLabel(status: SupportTicketStatus): string {
  switch (status) {
    case "open":
      return "受付中";
    case "in_progress":
      return "対応中";
    case "resolved":
      return "解決済み";
    case "closed":
      return "クローズ";
    default:
      return status;
  }
}

function parseCategoryParam(raw: string | null): SupportTicketCategory {
  if (
    raw === "bug" ||
    raw === "transaction" ||
    raw === "report_item" ||
    raw === "other"
  ) {
    return raw;
  }
  return "other";
}

export function SupportPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const { showToast } = useUiActions();

  const presetItemId = searchParams.get("itemId") ?? "";
  const presetOrderId = searchParams.get("orderId") ?? "";
  const presetCategory = searchParams.get("category");

  // 新規作成フォーム状態
  const [isFormOpen, setIsFormOpen] = useState(() =>
    Boolean(presetItemId || presetOrderId || presetCategory),
  );
  const [category, setCategory] = useState<SupportTicketCategory>(() =>
    parseCategoryParam(presetCategory),
  );
  const [subject, setSubject] = useState("");
  const [body, setBody] = useState("");
  const [relatedItemId, setRelatedItemId] = useState(presetItemId);
  const [relatedOrderId, setRelatedOrderId] = useState(presetOrderId);
  const [formError, setFormError] = useState<string | null>(null);
  const [isSubmittingTicket, setIsSubmittingTicket] = useState(false);

  // 一覧・フィルタ・詳細状態
  const [statusFilter, setStatusFilter] = useState<
    SupportTicketStatus | "all"
  >("all");
  const [tickets, setTickets] = useState<SupportTicketSummary[]>([]);
  const [isLoadingTickets, setIsLoadingTickets] = useState(true);
  const [listError, setListError] = useState<string | null>(null);

  const [selectedTicketId, setSelectedTicketId] = useState<string | null>(null);
  const [ticketDetail, setTicketDetail] = useState<SupportTicketDetail | null>(
    null,
  );
  const [isLoadingDetail, setIsLoadingDetail] = useState(false);

  // 追記メッセージ状態
  const [replyBody, setReplyBody] = useState("");
  const [isSendingReply, setIsSendingReply] = useState(false);

  // URL クエリからのプリセット同期
  useEffect(() => {
    if (presetItemId || presetOrderId || presetCategory) {
      setIsFormOpen(true);
      if (presetCategory) {
        setCategory(parseCategoryParam(presetCategory));
      }
      if (presetItemId) {
        setRelatedItemId(presetItemId);
      }
      if (presetOrderId) {
        setRelatedOrderId(presetOrderId);
      }
    }
  }, [presetCategory, presetItemId, presetOrderId]);

  const loadTickets = useCallback(
    async (signal?: AbortSignal) => {
      setIsLoadingTickets(true);
      setListError(null);
      try {
        const res = await fetchSupportTickets(
          { status: statusFilter, limit: 50 },
          signal,
        );
        if (!signal?.aborted) {
          setTickets(res.items);
        }
      } catch (err) {
        if (err instanceof DOMException && err.name === "AbortError") {
          return;
        }
        if (!signal?.aborted) {
          setListError(
            isApiClientError(err)
              ? err.message
              : "お問い合わせ履歴の読み込みに失敗しました。",
          );
        }
      } finally {
        if (!signal?.aborted) {
          setIsLoadingTickets(false);
        }
      }
    },
    [statusFilter],
  );

  useEffect(() => {
    const controller = new AbortController();
    void loadTickets(controller.signal);
    return () => controller.abort();
  }, [loadTickets]);

  const handleSelectTicket = async (ticketId: string) => {
    setSelectedTicketId(ticketId);
    setReplyBody("");
    setIsLoadingDetail(true);
    try {
      const detail = await fetchSupportTicketDetail(ticketId);
      setTicketDetail(detail);
    } catch (err) {
      showToast(
        isApiClientError(err)
          ? err.message
          : "お問い合わせ詳細の取得に失敗しました。",
        "danger",
      );
      setSelectedTicketId(null);
      setTicketDetail(null);
    } finally {
      setIsLoadingDetail(false);
    }
  };

  const handleCreateTicket = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setFormError(null);

    const trimmedSubject = subject.trim();
    const trimmedBody = body.trim();
    const trimmedItemId = relatedItemId.trim();
    const trimmedOrderId = relatedOrderId.trim();

    if (!trimmedSubject) {
      setFormError("件名を入力してください。");
      return;
    }
    if (trimmedSubject.length > 200) {
      setFormError("件名は200文字以内で入力してください。");
      return;
    }
    if (!trimmedBody) {
      setFormError("お問い合わせ内容を入力してください。");
      return;
    }
    if (trimmedBody.length > 4000) {
      setFormError("本文は4000文字以内で入力してください。");
      return;
    }

    setIsSubmittingTicket(true);
    try {
      const created = await createSupportTicket({
        category,
        subject: trimmedSubject,
        body: trimmedBody,
        ...(trimmedItemId ? { relatedItemId: trimmedItemId } : {}),
        ...(trimmedOrderId ? { relatedOrderId: trimmedOrderId } : {}),
      });

      setSubject("");
      setBody("");
      setRelatedItemId("");
      setRelatedOrderId("");
      setIsFormOpen(false);
      if (searchParams.toString()) {
        setSearchParams({}, { replace: true });
      }

      setSelectedTicketId(created.id);
      setTicketDetail(created);
      showToast("運営へのお問い合わせを送信しました。", "success");
      await loadTickets();
    } catch (err) {
      setFormError(
        isApiClientError(err)
          ? err.message
          : "お問い合わせの送信に失敗しました。",
      );
    } finally {
      setIsSubmittingTicket(false);
    }
  };

  const handleSendReply = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!ticketDetail || isSendingReply) {
      return;
    }
    const trimmed = replyBody.trim();
    if (!trimmed) {
      return;
    }

    setIsSendingReply(true);
    try {
      const sent = await createSupportTicketMessage(ticketDetail.id, {
        body: trimmed,
      });
      setTicketDetail((prev) =>
        prev
          ? {
              ...prev,
              updatedAt: sent.createdAt,
              messages: [...prev.messages, sent],
            }
          : prev,
      );
      setReplyBody("");
      showToast("追記メッセージを送信しました。", "success");
      await loadTickets();
    } catch (err) {
      showToast(
        isApiClientError(err) ? err.message : "メッセージの送信に失敗しました。",
        "danger",
      );
    } finally {
      setIsSendingReply(false);
    }
  };

  return (
    <div className="support-page">
      <header className="support-header">
        <div>
          <h1 className="support-header__title">運営への連絡・お問い合わせ</h1>
          <p className="support-header__desc">
            取引トラブル・商品の違反報告・不具合のご連絡と、過去の問い合わせ履歴を確認できます。
          </p>
        </div>
        <Button
          variant={isFormOpen ? "secondary" : "primary"}
          size="sm"
          onClick={() => {
            setFormError(null);
            setIsFormOpen((prev) => !prev);
          }}
        >
          <PlusIcon size={14} />
          <span>{isFormOpen ? "フォームを閉じる" : "新規お問い合わせ"}</span>
        </Button>
      </header>

      {isFormOpen ? (
        <section
          className="support-form-card"
          aria-label="新規お問い合わせフォーム"
        >
          <h2 className="support-section-title">新しいお問い合わせを作成</h2>
          <form
            className="support-form"
            onSubmit={handleCreateTicket}
            noValidate
          >
            <div className="ui-field">
              <label className="ui-field__label" htmlFor="support-category">
                <span>お問い合わせ種別</span>
                <span className="ui-field__required">必須</span>
              </label>
              <select
                id="support-category"
                className="ui-field__control"
                value={category}
                onChange={(e) =>
                  setCategory(e.target.value as SupportTicketCategory)
                }
              >
                {CATEGORY_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>

            <Input
              label="件名"
              type="text"
              maxLength={200}
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              placeholder="例: 商品説明と異なる状態の商品が届いた / 出品内容の報告"
              required
            />

            <Textarea
              label="お問い合わせ内容"
              maxLength={4000}
              value={body}
              onChange={(e) => setBody(e.target.value)}
              placeholder="状況や確認したい内容を具体的にご記入ください（最大4,000文字）"
              required
            />

            <div className="support-form__optional-grid">
              <Input
                label="関連商品ID"
                optionalLabel="任意"
                type="text"
                tabularNums
                value={relatedItemId}
                onChange={(e) => setRelatedItemId(e.target.value)}
                placeholder="商品詳細からの通報時は自動入力されます"
              />
              <Input
                label="関連取引ID"
                optionalLabel="任意"
                type="text"
                tabularNums
                value={relatedOrderId}
                onChange={(e) => setRelatedOrderId(e.target.value)}
                placeholder="ご自身が当事者の取引IDのみ指定可能"
              />
            </div>

            {formError ? (
              <div className="support-alert" role="alert">
                {formError}
              </div>
            ) : null}

            <div className="support-form__actions">
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={() => setIsFormOpen(false)}
              >
                キャンセル
              </Button>
              <Button
                type="submit"
                variant="primary"
                size="sm"
                isLoading={isSubmittingTicket}
              >
                お問い合わせを送信
              </Button>
            </div>
          </form>
        </section>
      ) : null}

      <div className="support-workspace">
        <section className="support-list-pane" aria-label="お問い合わせ履歴">
          <div className="support-list-head">
            <h2 className="support-section-title">お問い合わせ履歴</h2>
            <div className="support-filter-row" role="tablist">
              {STATUS_FILTER_OPTIONS.map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  role="tab"
                  aria-selected={statusFilter === opt.value}
                  className={`support-filter-chip ${
                    statusFilter === opt.value
                      ? "support-filter-chip--active"
                      : ""
                  }`}
                  onClick={() => setStatusFilter(opt.value)}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          {isLoadingTickets ? (
            <LoadingState message="履歴を読み込んでいます..." inline />
          ) : listError ? (
            <div className="support-alert" role="alert">
              {listError}
            </div>
          ) : tickets.length === 0 ? (
            <div className="support-empty">
              <p>該当するお問い合わせ履歴はありません。</p>
              {!isFormOpen ? (
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => setIsFormOpen(true)}
                >
                  お問い合わせを作成する
                </Button>
              ) : null}
            </div>
          ) : (
            <div className="support-ticket-list">
              {tickets.map((ticket) => {
                const isSelected = ticket.id === selectedTicketId;
                return (
                  <button
                    key={ticket.id}
                    type="button"
                    className={`support-ticket-card ${
                      isSelected ? "support-ticket-card--selected" : ""
                    }`}
                    onClick={() => void handleSelectTicket(ticket.id)}
                  >
                    <div className="support-ticket-card__top">
                      <span className="support-badge">
                        {formatCategoryLabel(ticket.category)}
                      </span>
                      <span
                        className={`support-badge ${
                          ticket.status === "open" ||
                          ticket.status === "in_progress"
                            ? "support-badge--ink"
                            : ""
                        }`}
                      >
                        {formatTicketStatusLabel(ticket.status)}
                      </span>
                    </div>
                    <div className="support-ticket-card__subject">
                      {ticket.subject}
                    </div>
                    <p className="support-ticket-card__preview">
                      {ticket.latestMessagePreview}
                    </p>
                    <div className="support-ticket-card__meta tabular-nums">
                      <span>メッセージ {ticket.messageCount}件</span>
                      <span>{formatDateTime(ticket.updatedAt)}</span>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </section>

        <section className="support-detail-pane" aria-label="お問い合わせ詳細">
          {!selectedTicketId ? (
            <div className="support-detail-placeholder">
              <MessageIcon size={22} />
              <p>左の一覧からお問い合わせを選択すると詳細とやり取りを確認できます。</p>
            </div>
          ) : isLoadingDetail || !ticketDetail ? (
            <LoadingState message="詳細を読み込んでいます..." inline />
          ) : (
            <div className="support-detail">
              <div className="support-detail__head">
                <button
                  type="button"
                  className="support-detail__mobile-back"
                  onClick={() => {
                    setSelectedTicketId(null);
                    setTicketDetail(null);
                  }}
                >
                  <ArrowLeftIcon size={14} />
                  <span>一覧へ戻る</span>
                </button>

                <div className="support-ticket-card__top">
                  <span className="support-badge">
                    {formatCategoryLabel(ticketDetail.category)}
                  </span>
                  <span
                    className={`support-badge ${
                      ticketDetail.status === "open" ||
                      ticketDetail.status === "in_progress"
                        ? "support-badge--ink"
                        : ""
                    }`}
                  >
                    {formatTicketStatusLabel(ticketDetail.status)}
                  </span>
                </div>

                <h2 className="support-detail__subject">
                  {ticketDetail.subject}
                </h2>
                <div className="support-detail__meta tabular-nums">
                  <span>受付日時: {formatDateTime(ticketDetail.createdAt)}</span>
                  {ticketDetail.relatedItemId ? (
                    <Link
                      to={`/items/${ticketDetail.relatedItemId}`}
                      className="support-detail__ref-link"
                    >
                      対象商品:{" "}
                      {ticketDetail.relatedItemTitle ||
                        ticketDetail.relatedItemId}
                    </Link>
                  ) : null}
                  {ticketDetail.relatedOrderId ? (
                    <Link
                      to={`/orders/${ticketDetail.relatedOrderId}`}
                      className="support-detail__ref-link"
                    >
                      対象取引: {ticketDetail.relatedOrderId}
                    </Link>
                  ) : null}
                </div>
              </div>

              <div className="support-messages">
                {ticketDetail.messages.map((msg) => {
                  const isStaff = msg.senderRole !== "user";
                  return (
                    <article
                      key={msg.id}
                      className={`support-msg ${
                        isStaff ? "support-msg--staff" : ""
                      }`}
                    >
                      <div className="support-msg__meta">
                        <span className="support-msg__sender">
                          {msg.senderDisplayName ||
                            (isStaff ? "Hermes サポート" : "あなた")}
                          {isStaff ? (
                            <span className="support-badge">運営</span>
                          ) : null}
                        </span>
                        <span className="support-msg__time tabular-nums">
                          {formatDateTime(msg.createdAt)}
                        </span>
                      </div>
                      <p className="support-msg__body">{msg.body}</p>
                    </article>
                  );
                })}
              </div>

              {ticketDetail.status === "closed" ? (
                <p className="support-closed-note">
                  このお問い合わせはクローズ済みのため、新規メッセージの追記はできません。
                </p>
              ) : (
                <form
                  className="support-reply-form"
                  onSubmit={handleSendReply}
                  noValidate
                >
                  <Textarea
                    label="追記メッセージを送る"
                    hideRequiredLabel
                    maxLength={4000}
                    value={replyBody}
                    onChange={(e) => setReplyBody(e.target.value)}
                    placeholder="追加の情報や返信内容を入力してください"
                    required
                  />
                  <div className="support-form__actions">
                    <Button
                      type="submit"
                      variant="primary"
                      size="sm"
                      isLoading={isSendingReply}
                      disabled={!replyBody.trim()}
                    >
                      追記を送信
                    </Button>
                  </div>
                </form>
              )}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}