// File: src/components/layout/AssistantSheet.tsx
import { useEffect, useRef, useState } from "react";
import { useStagedStatus } from "../../hooks/useStagedStatus";
import type { ChangeEvent, FormEvent } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../../contexts/AuthContext";
import { useUiActions } from "../../contexts/UiActionContext";
import { apiClient, isApiClientError } from "../../lib/apiClient";
import {
  formatConditionLabel,
  formatPrice,
  getEffectivePrice,
  getPrimaryThumbnailUrl,
} from "../../lib/formatters";
import { compressImageForUpload } from "../../lib/imageCompressor";
import { Button } from "../ui/Button";
import {
  ArrowUpIcon,
  ClockIcon,
  CloseIcon,
  CollapseIcon,
  ExpandIcon,
  ImageIcon,
  MessageIcon,
  PlusIcon,
  SlidersIcon,
  TrashIcon,
} from "../ui/Icons";
import { LoadingState, Spinner } from "../ui/Spinner";
import ReactMarkdown from "react-markdown";
import "./AssistantSheet.css";

const MAX_CHAT_IMAGES = 4;

export function AssistantSheet() {
  const { user } = useAuth();
  const {
    isAssistantOpen,
    openAssistant,
    closeAssistant,
    isAssistantExpanded,
    setAssistantExpanded,
    deleteSession,
    deleteAssistantMessage,
    sessions,
    activeSessionId,
    isLoadingSessions,
    isLoadingHistory,
    assistantMessages,
    isAssistantSending,
    selectSession,
    startNewSession,
    sendAssistantMessage,
    executeActionCard,
    dismissActionCard,
    showToast,
  } = useUiActions();

  const [draft, setDraft] = useState("");
  const [attachedImageUrls, setAttachedImageUrls] = useState<string[]>([]);
  const [isUploadingImage, setIsUploadingImage] = useState(false);
  const [isSessionsOpen, setIsSessionsOpen] = useState(false);
  const [confirmingDeleteId, setConfirmingDeleteId] = useState<string | null>(
    null,
  );
  const [confirmingDeleteMsgId, setConfirmingDeleteMsgId] = useState<
    string | null
  >(null);
  const sendingStatus = useStagedStatus(
    isAssistantSending,
    [
      "関連する商品を検索しながら考えています...",
      "候補を比べて回答をまとめています...",
    ],
    10000,
  );
  // 応答後にフロント側で実行される UI アクションの実フェーズ
  const isExecutingActions = assistantMessages.some((msg) =>
    msg.actionCards?.some((card) => card.status === "executing"),
  );
  const bodyRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (isAssistantOpen && bodyRef.current) {
      bodyRef.current.scrollTop = bodyRef.current.scrollHeight;
    }
  }, [assistantMessages, isAssistantSending, isAssistantOpen]);

  const handleAttachImages = async (event: ChangeEvent<HTMLInputElement>) => {
    const selectedFiles = Array.from(event.target.files ?? []);
    event.target.value = "";
    if (selectedFiles.length === 0) {
      return;
    }

    if (!user) {
      showToast("画像を添付するにはログインが必要です。", "danger");
      return;
    }

    const remaining = MAX_CHAT_IMAGES - attachedImageUrls.length;
    if (remaining <= 0) {
      showToast(`画像は最大${MAX_CHAT_IMAGES}枚まで添付できます。`);
      return;
    }

    setIsUploadingImage(true);
    try {
      const uploadedUrls: string[] = [];
      for (const file of selectedFiles.slice(0, remaining)) {
        const compressed = await compressImageForUpload(file);
        const uploaded = await apiClient.uploadImage(compressed);
        uploadedUrls.push(uploaded.imageUrl);
      }
      setAttachedImageUrls((prev) => [...prev, ...uploadedUrls]);
    } catch (err) {
      showToast(
        isApiClientError(err)
          ? err.message
          : "画像のアップロードに失敗しました。",
        "danger",
      );
    } finally {
      setIsUploadingImage(false);
    }
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (
      (!draft.trim() && attachedImageUrls.length === 0) ||
      isAssistantSending ||
      isUploadingImage
    ) {
      return;
    }

    const text = draft;
    const urls = [...attachedImageUrls];
    setDraft("");
    setAttachedImageUrls([]);
    setIsSessionsOpen(false);
    await sendAssistantMessage(text, urls);
  };

  if (!isAssistantOpen) {
    return (
      <button
        type="button"
        className="assistant-launcher"
        onClick={openAssistant}
        aria-label="アシスタントを開く"
      >
        <span className="assistant-launcher__icon">
          <MessageIcon size={15} />
        </span>
        <span>アシスタント</span>
      </button>
    );
  }

  return (
    <>
      {isAssistantExpanded ? (
        <div
          className="assistant-backdrop"
          aria-hidden="true"
          onClick={() => setAssistantExpanded(false)}
        />
      ) : null}
      <aside
        className={`assistant-sheet ${
          isAssistantExpanded ? "assistant-sheet--expanded" : ""
        } ${isSessionsOpen ? "assistant-sheet--sessions-open" : ""}`.trim()}
        aria-label="アシスタント"
      >
      <div className="assistant-sheet__head">
        <span className="assistant-sheet__title">
          <span className="assistant-sheet__dot" aria-hidden="true" />
          <span>アシスタント</span>
        </span>
        <div className="assistant-sheet__head-actions">
          {user ? (
            <>
              <button
                type="button"
                className={`assistant-sheet__pill-btn ${
                  isSessionsOpen ? "assistant-sheet__pill-btn--active" : ""
                }`.trim()}
                onClick={() => setIsSessionsOpen((prev) => !prev)}
                aria-label="会話履歴を開く"
                aria-expanded={isSessionsOpen}
              >
                <ClockIcon size={13} />
                <span className="tabular-nums">
                  履歴{sessions.length > 0 ? ` ${sessions.length}` : ""}
                </span>
              </button>
              <button
                type="button"
                className="assistant-sheet__pill-btn"
                onClick={() => {
                  startNewSession();
                  setIsSessionsOpen(false);
                }}
                aria-label="新しい会話を始める"
              >
                <PlusIcon size={13} />
                <span>新規</span>
              </button>
              <Link
                to="/settings/ai"
                className="assistant-sheet__icon-btn"
                aria-label="AI設定を開く"
                title="AI設定"
              >
                <SlidersIcon size={15} />
              </Link>
            </>
          ) : null}
          <button
            type="button"
            className="assistant-sheet__icon-btn"
            onClick={() => setAssistantExpanded(!isAssistantExpanded)}
            aria-label={
              isAssistantExpanded ? "通常表示に戻す" : "全画面表示にする"
            }
            title={isAssistantExpanded ? "通常表示に戻す" : "全画面表示にする"}
          >
            {isAssistantExpanded ? (
              <CollapseIcon size={15} />
            ) : (
              <ExpandIcon size={15} />
            )}
          </button>
          <button
            type="button"
            className="assistant-sheet__icon-btn"
            onClick={closeAssistant}
            aria-label="アシスタントを閉じる"
          >
            <CloseIcon size={16} />
          </button>
        </div>
      </div>

      {isSessionsOpen && user ? (
        <div
          className={`assistant-sessions-panel ${
            isAssistantExpanded ? "" : "assistant-sessions-panel--replace"
          }`.trim()}
          aria-label="会話履歴一覧"
        >
          <div className="assistant-sessions-panel__label">過去の会話</div>
          {isLoadingSessions ? (
            <LoadingState message="履歴を読み込んでいます..." inline />
          ) : sessions.length === 0 ? (
            <div className="assistant-sessions-panel__empty">
              保存された会話履歴はまだありません。
            </div>
          ) : (
            sessions.map((session) => (
              <div
                key={session.id}
                className={`assistant-session-item ${
                  session.id === activeSessionId
                    ? "assistant-session-item--active"
                    : ""
                }`.trim()}
              >
                <button
                  type="button"
                  className="assistant-session-item__main"
                  onClick={() => {
                    setIsSessionsOpen(false);
                    setConfirmingDeleteId(null);
                    void selectSession(session.id);
                  }}
                >
                  <span className="assistant-session-item__title">
                    {session.title || "無題の会話"}
                  </span>
                </button>
                {confirmingDeleteId === session.id ? (
                  <button
                    type="button"
                    className="assistant-session-item__delete assistant-session-item__delete--confirm"
                    onClick={() => {
                      void (async () => {
                        try {
                          await deleteSession(session.id);
                          setConfirmingDeleteId(null);
                        } catch {
                          showToast("会話の削除に失敗しました。", "danger");
                        }
                      })();
                    }}
                  >
                    本当に削除
                  </button>
                ) : (
                  <button
                    type="button"
                    className="assistant-session-item__delete"
                    aria-label={`「${
                      session.title || "無題の会話"
                    }」を削除`}
                    onClick={() => setConfirmingDeleteId(session.id)}
                  >
                    <CloseIcon size={11} />
                  </button>
                )}
              </div>
            ))
          )}
        </div>
      ) : null}

      {!isSessionsOpen || isAssistantExpanded ? (
        <div className="assistant-sheet__body" ref={bodyRef}>
        {isLoadingHistory ? (
          <LoadingState message="会話を復元しています..." inline />
        ) : assistantMessages.length === 0 ? (
          <div className="assistant-sheet__empty-wrap">
            <p className="assistant-sheet__empty">
              商品の絞り込み、実寸サイズの確認、写真からの出品下書き作成、値下げ交渉の相談まで自然な言葉で依頼できます。
            </p>
            {user && sessions.length > 0 ? (
              <div className="assistant-recent">
                <div className="assistant-recent__label">最近の会話から再開</div>
                {sessions.slice(0, 3).map((session) => (
                  <button
                    key={session.id}
                    type="button"
                    className="assistant-recent__item"
                    onClick={() => void selectSession(session.id)}
                  >
                    {session.title || "無題の会話"}
                  </button>
                ))}
              </div>
            ) : null}
          </div>
        ) : (
          assistantMessages.map((msg) => (
            <div key={msg.id} className="assistant-turn-group">
              {confirmingDeleteMsgId === msg.id ? (
                <button
                  type="button"
                  className="assistant-turn__delete assistant-turn__delete--confirm"
                  onClick={() => {
                    void (async () => {
                      try {
                        await deleteAssistantMessage(msg.id);
                        setConfirmingDeleteMsgId(null);
                      } catch {
                        showToast(
                          "メッセージの削除に失敗しました。",
                          "danger",
                        );
                      }
                    })();
                  }}
                >
                  本当に削除
                </button>
              ) : (
                <button
                  type="button"
                  className="assistant-turn__delete"
                  aria-label="このメッセージを削除"
                  onClick={() => setConfirmingDeleteMsgId(msg.id)}
                >
                  <TrashIcon size={12} />
                </button>
              )}
              <div
                className={
                  msg.role === "user"
                    ? "assistant-turn--user"
                    : "assistant-turn--assistant"
                }
              >
                {msg.imageUrls && msg.imageUrls.length > 0 ? (
                  <div className="assistant-turn__images">
                    {msg.imageUrls.map((url) => (
                      <img
                        key={url}
                        src={url}
                        alt="添付画像"
                        className="assistant-turn__thumb"
                      />
                    ))}
                  </div>
                ) : null}
                {msg.role === "assistant" ? (
                  <div className="assistant-markdown">
                    <ReactMarkdown>{msg.content}</ReactMarkdown>
                  </div>
                ) : (
                  <span>{msg.content}</span>
                )}
              </div>

              {msg.itemCards && msg.itemCards.length > 0 ? (
                <div className="assistant-inline-items">
                  {msg.itemCards.map((item) => {
                    const thumb = getPrimaryThumbnailUrl(item);
                    const { currentPrice } = getEffectivePrice(item);
                    return (
                      <Link
                        key={item.id}
                        to={`/items/${item.id}`}
                        className="assistant-mini-card"
                      >
                        <div className="assistant-mini-card__thumb">
                          {thumb ? (
                            <img src={thumb} alt={item.title} />
                          ) : (
                            <ImageIcon size={16} />
                          )}
                        </div>
                        <div className="assistant-mini-card__meta">
                          <span className="assistant-mini-card__title">
                            {item.title}
                          </span>
                          <span className="assistant-mini-card__sub">
                            {formatConditionLabel(item.itemCondition)}
                          </span>
                          <span className="assistant-mini-card__price tabular-nums">
                            {formatPrice(currentPrice)}
                          </span>
                        </div>
                      </Link>
                    );
                  })}
                </div>
              ) : null}

              {msg.navLinks && msg.navLinks.length > 0 ? (
                <div className="assistant-nav-links">
                  {msg.navLinks.map((link) => (
                    <Link
                      key={link.id}
                      to={link.path}
                      className="assistant-nav-link"
                    >
                      {link.label}
                    </Link>
                  ))}
                </div>
              ) : null}

              {msg.actionCards?.map((card) => (
                <div key={card.id} className="assistant-confirm-card">
                  <div className="assistant-confirm-card__meta">
                    <strong className="assistant-confirm-card__title">
                      {card.kind === "fill_listing_form"
                        ? "出品フォームへの下書き反映"
                        : card.payload.title}
                    </strong>
                    <span>
                      {card.kind === "fill_listing_form"
                        ? `${card.payload.title ? `「${card.payload.title}」` : "推定された商品情報"}を出品画面の入力欄にセットします。`
                        : card.payload.description}
                    </span>
                  </div>

                  {card.kind === "confirm_action" && card.errorMessage ? (
                    <div className="assistant-confirm-card__error" role="alert">
                      {card.errorMessage}
                    </div>
                  ) : null}

                  {card.status === "done" ? (
                    <div className="assistant-confirm-card__done">
                      <span>
                        {card.kind === "fill_listing_form"
                          ? "出品フォームへ反映済み"
                          : "送信済み"}
                      </span>
                      {card.kind === "confirm_action" && card.resultLinkPath ? (
                        <Link
                          to={card.resultLinkPath}
                          className="assistant-confirm-card__link"
                        >
                          {card.resultLinkLabel ?? "詳細を開く"}
                        </Link>
                      ) : null}
                    </div>
                  ) : card.status === "dismissed" ? (
                    <div className="assistant-confirm-card__dismissed">
                      キャンセルしました
                    </div>
                  ) : (
                    <div className="assistant-confirm-card__actions">
                      <Button
                        size="sm"
                        variant="primary"
                        className="assistant-confirm-card__primary"
                        isLoading={card.status === "executing"}
                        onClick={() => void executeActionCard(msg.id, card.id)}
                      >
                        {card.kind === "fill_listing_form"
                          ? "出品フォームに反映して移動する"
                          : "送信する"}
                      </Button>
                      <Button
                        size="sm"
                        variant="secondary"
                        disabled={card.status === "executing"}
                        onClick={() => dismissActionCard(msg.id, card.id)}
                      >
                        やめる
                      </Button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          ))
        )}

        {isAssistantSending ? (
          <div className="assistant-typing">
            <Spinner size="sm" label="応答を作成中" />
            <span>{sendingStatus.stage}</span>
            {sendingStatus.elapsedSec >= 10 ? (
              <span className="tabular-nums">
                （{sendingStatus.elapsedSec}秒経過・少し時間がかかっています）
              </span>
            ) : null}
          </div>
        ) : null}

        {!isAssistantSending && isExecutingActions ? (
          <div className="assistant-typing">
            <Spinner size="sm" label="操作を実行中" />
            <span>提案した操作を実行しています...</span>
          </div>
          ) : null}
        </div>
      ) : null}

      {attachedImageUrls.length > 0 && (!isSessionsOpen || isAssistantExpanded) ? (
        <div className="assistant-attachments" aria-label="添付画像プレビュー">
          {attachedImageUrls.map((url) => (
            <div key={url} className="assistant-attachment-chip">
              <img src={url} alt="添付予定の画像" />
              <button
                type="button"
                className="assistant-attachment-chip__remove"
                aria-label="添付画像を削除"
                onClick={() =>
                  setAttachedImageUrls((prev) =>
                    prev.filter((item) => item !== url),
                  )
                }
              >
                <CloseIcon size={11} />
              </button>
            </div>
          ))}
        </div>
      ) : null}

      {!isSessionsOpen || isAssistantExpanded ? (
        <form className="assistant-sheet__form" onSubmit={handleSubmit}>
        <label
          className="assistant-sheet__attach-btn"
          title="画像を添付"
          aria-label="画像を添付"
        >
          {isUploadingImage ? (
            <Spinner size="sm" label="画像アップロード中" />
          ) : (
            <ImageIcon size={16} />
          )}
          <input
            type="file"
            accept="image/jpeg,image/png,image/webp"
            multiple
            className="sr-only"
            disabled={
              isUploadingImage ||
              isAssistantSending ||
              attachedImageUrls.length >= MAX_CHAT_IMAGES
            }
            onChange={(event) => void handleAttachImages(event)}
          />
        </label>

        <input
          type="text"
          className="assistant-sheet__input"
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
          placeholder="条件の絞り込みやサイズ比較、出品を相談..."
          aria-label="アシスタントへのメッセージ"
          disabled={isAssistantSending}
        />

        <button
          type="submit"
          className="assistant-sheet__send"
          disabled={
            (!draft.trim() && attachedImageUrls.length === 0) ||
            isAssistantSending ||
            isUploadingImage
          }
          aria-label="送信"
        >
          {isAssistantSending ? (
            <Spinner size="sm" label="送信中" />
          ) : (
            <ArrowUpIcon size={14} />
          )}
          </button>
        </form>
      ) : null}
      </aside>
    </>
  );
}