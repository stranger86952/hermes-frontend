// File: src/pages/PointsPage.tsx
import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { Button } from "../components/ui/Button";
import {
  ArrowLeftIcon,
  CheckIcon,
  CopyIcon,
  GiftIcon,
  TagIcon,
  UsersIcon,
} from "../components/ui/Icons";
import { LoadingState } from "../components/ui/Spinner";
import { useAuth } from "../contexts/AuthContext";
import { useUiActions } from "../contexts/UiActionContext";
import { isApiClientError } from "../lib/apiClient";
import { formatDateTime, formatPrice } from "../lib/formatters";
import {
  fetchPointsSummary,
  fetchReferrals,
  fetchWalletTransactions,
} from "../lib/phase6Api";
import type {
  PointsSummaryResponse,
  ReferralSummaryResponse,
  WalletTransaction,
} from "../types/api";
import "./PointsPage.css";

export function PointsPage() {
  const { user } = useAuth();
  const { showToast } = useUiActions();

  const [summary, setSummary] = useState<PointsSummaryResponse | null>(null);
  const [transactions, setTransactions] = useState<WalletTransaction[]>([]);
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [referrals, setReferrals] = useState<ReferralSummaryResponse | null>(
    null,
  );
  const [isLoading, setIsLoading] = useState(true);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [copiedTarget, setCopiedTarget] = useState<"code" | "url" | null>(null);
  const copyTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (!user) {
      return;
    }

    const controller = new AbortController();

    const load = async () => {
      setIsLoading(true);
      setErrorMessage(null);
      try {
        const [pointsRes, referralRes] = await Promise.all([
          fetchPointsSummary({ limit: 20 }, controller.signal),
          fetchReferrals(controller.signal),
        ]);
        if (controller.signal.aborted) {
          return;
        }
        setSummary(pointsRes);
        setTransactions(
          pointsRes.items.filter((item) => item.currencyType === "points"),
        );
        setNextCursor(pointsRes.nextCursor);
        setReferrals(referralRes);
      } catch (err) {
        if (err instanceof DOMException && err.name === "AbortError") {
          return;
        }
        setErrorMessage(
          isApiClientError(err)
            ? err.message
            : "ポイント・招待情報の読み込みに失敗しました。",
        );
      } finally {
        if (!controller.signal.aborted) {
          setIsLoading(false);
        }
      }
    };

    void load();
    return () => controller.abort();
  }, [user]);

  if (!user) {
    return null;
  }

  const currentPoints = summary?.points ?? user.wallet.points;
  const currentBalance = summary?.balance ?? user.wallet.balance;
  const rewardRatePercent = summary?.rewardRatePercent ?? 1;
  const activeMultiplier = summary?.activePointMultiplier ?? 1;
  const inviteCode = referrals?.inviteCode || user.inviteCode || "";
  const inviteUrl = inviteCode
    ? `${window.location.origin}/signup?invite=${encodeURIComponent(inviteCode)}`
    : "";

  const triggerCopyFeedback = (target: "code" | "url") => {
    setCopiedTarget(target);
    if (copyTimerRef.current !== null) {
      window.clearTimeout(copyTimerRef.current);
    }
    copyTimerRef.current = window.setTimeout(() => {
      setCopiedTarget(null);
      copyTimerRef.current = null;
    }, 2200);
  };

  const handleCopyText = async (
    value: string,
    target: "code" | "url",
    successMessage: string,
  ) => {
    if (!value) {
      return;
    }
    try {
      await navigator.clipboard.writeText(value);
      triggerCopyFeedback(target);
      showToast(successMessage, "success");
    } catch {
      showToast("クリップボードへのコピーに失敗しました。", "danger");
    }
  };

  const handleLoadMore = async () => {
    if (!nextCursor || isLoadingMore) {
      return;
    }
    setIsLoadingMore(true);
    try {
      const res = await fetchWalletTransactions({
        currencyType: "points",
        limit: 20,
        cursor: nextCursor,
      });
      setTransactions((prev) => {
        const seen = new Set(prev.map((item) => item.id));
        const appended = res.items.filter(
          (item) => item.currencyType === "points" && !seen.has(item.id),
        );
        return [...prev, ...appended];
      });
      setNextCursor(res.nextCursor);
    } catch (err) {
      showToast(
        isApiClientError(err)
          ? err.message
          : "追加の履歴を読み込めませんでした。",
        "danger",
      );
    } finally {
      setIsLoadingMore(false);
    }
  };

  return (
    <div className="points-page">
      <Link to="/mypage" className="points-back">
        <ArrowLeftIcon size={15} />
        <span>マイページへ戻る</span>
      </Link>

      <header className="points-header">
        <div>
          <h1 className="points-header__title">ポイント・友達招待</h1>
          <p className="points-header__subtitle">
            獲得したポイントは 1 pt = ¥1 として購入時の支払いに利用できます。
          </p>
        </div>
        <Link to="/events" className="points-header__event-link">
          <TagIcon size={14} />
          <span>開催中のイベントを見る</span>
        </Link>
      </header>

      {errorMessage ? (
        <div className="points-error" role="alert">
          {errorMessage}
        </div>
      ) : null}

      {isLoading ? (
        <LoadingState message="ポイント・招待情報を読み込んでいます..." />
      ) : (
        <>
          <section className="points-overview" aria-label="保有ポイント概要">
            <div className="points-balance-card">
              <div className="points-balance-card__top">
                <span className="points-balance-card__label">保有ポイント</span>
                {activeMultiplier > 1 ? (
                  <span className="points-multiplier-badge tabular-nums">
                    現在ポイント {activeMultiplier}倍キャンペーン中
                  </span>
                ) : null}
              </div>
              <div className="points-balance-card__value tabular-nums">
                {currentPoints.toLocaleString("ja-JP")}
                <span className="points-balance-card__unit">pt</span>
              </div>
              <div className="points-balance-card__meta tabular-nums">
                <span>基本還元率: {rewardRatePercent}%</span>
                <span>・</span>
                <span>ウォレット残高: {formatPrice(currentBalance)}</span>
              </div>
            </div>

            <div className="points-invite-card" aria-label="新規ユーザー招待">
              <div className="points-invite-card__head">
                <div className="points-invite-card__title-row">
                  <GiftIcon size={16} />
                  <h2 className="points-invite-card__title">
                    友達招待プログラム
                  </h2>
                </div>
                {referrals ? (
                  <p className="points-invite-card__desc tabular-nums">
                    招待コードを使って新規登録が完了すると、あなたに{" "}
                    <strong>
                      {referrals.inviterRewardPoints.toLocaleString("ja-JP")} pt
                    </strong>
                    、招待された方に{" "}
                    <strong>
                      {referrals.inviteeRewardPoints.toLocaleString("ja-JP")} pt
                    </strong>{" "}
                    が付与されます。
                  </p>
                ) : (
                  <p className="points-invite-card__desc">
                    あなたの招待コードを入力して新規登録すると、双方に特典ポイントが付与されます。
                  </p>
                )}
              </div>

              <div className="points-invite-code-box">
                <div className="points-invite-code-box__main">
                  <span className="points-invite-code-box__caption">
                    あなたの招待コード
                  </span>
                  <span className="points-invite-code-box__code tabular-nums">
                    {inviteCode || "未発行"}
                  </span>
                </div>

                {inviteCode ? (
                  <div className="points-invite-code-box__actions">
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() =>
                        void handleCopyText(
                          inviteCode,
                          "code",
                          "招待コードをコピーしました。",
                        )
                      }
                    >
                      {copiedTarget === "code" ? (
                        <>
                          <CheckIcon size={13} />
                          <span>コピーしました</span>
                        </>
                      ) : (
                        <>
                          <CopyIcon size={13} />
                          <span>コードをコピー</span>
                        </>
                      )}
                    </Button>
                    <Button
                      variant="primary"
                      size="sm"
                      onClick={() =>
                        void handleCopyText(
                          inviteUrl,
                          "url",
                          "招待URLをコピーしました。",
                        )
                      }
                    >
                      {copiedTarget === "url" ? (
                        <>
                          <CheckIcon size={13} />
                          <span>コピーしました</span>
                        </>
                      ) : (
                        <>
                          <CopyIcon size={13} />
                          <span>招待URLをコピー</span>
                        </>
                      )}
                    </Button>
                  </div>
                ) : null}
              </div>

              {inviteUrl ? (
                <div className="points-invite-url tabular-nums">{inviteUrl}</div>
              ) : null}

              <div className="points-invite-stats">
                <div className="points-invite-stat">
                  <span className="points-invite-stat__label">招待成功人数</span>
                  <span className="points-invite-stat__value tabular-nums">
                    {(referrals?.invitedCount ?? 0).toLocaleString("ja-JP")} 人
                  </span>
                </div>
                <div className="points-invite-stat">
                  <span className="points-invite-stat__label">
                    招待による累計獲得
                  </span>
                  <span className="points-invite-stat__value tabular-nums">
                    {(referrals?.totalEarnedPoints ?? 0).toLocaleString("ja-JP")}{" "}
                    pt
                  </span>
                </div>
              </div>
            </div>
          </section>

          {referrals && referrals.referrals.length > 0 ? (
            <section className="points-section" aria-label="招待実績一覧">
              <div className="points-section__head">
                <div className="points-section__title-row">
                  <UsersIcon size={15} />
                  <h2 className="points-section__title">招待実績</h2>
                </div>
                <span className="points-section__count tabular-nums">
                  {referrals.referrals.length}件
                </span>
              </div>

              <div className="points-list">
                {referrals.referrals.map((refItem) => (
                  <div key={refItem.id} className="points-row">
                    <div className="points-row__main">
                      <span className="points-row__title">
                        {refItem.inviteeDisplayName}
                      </span>
                      <span className="points-row__meta tabular-nums">
                        {formatDateTime(refItem.createdAt)}
                        {refItem.rewardGranted ? " ・ 特典付与済み" : " ・ 処理中"}
                      </span>
                    </div>
                    <div className="points-row__delta points-row__delta--plus tabular-nums">
                      +{refItem.rewardPoints.toLocaleString("ja-JP")} pt
                    </div>
                  </div>
                ))}
              </div>
            </section>
          ) : null}

          <section className="points-section" aria-label="ポイント増減履歴">
            <div className="points-section__head">
              <h2 className="points-section__title">ポイント履歴</h2>
              <span className="points-section__count tabular-nums">
                {transactions.length}件{nextCursor ? "+" : ""}
              </span>
            </div>

            {transactions.length === 0 ? (
              <div className="points-empty">
                ポイントの獲得・利用履歴はまだありません。
              </div>
            ) : (
              <>
                <div className="points-list">
                  {transactions.map((tx) => {
                    const isPositive = tx.amountDelta > 0;
                    const formattedDelta = `${isPositive ? "+" : ""}${tx.amountDelta.toLocaleString("ja-JP")} pt`;

                    return (
                      <div key={tx.id} className="points-row">
                        <div className="points-row__main">
                          <div className="points-row__title-row">
                            <span className="points-row__title">
                              {tx.reasonLabel || tx.reason}
                            </span>
                            {tx.eventTitle ? (
                              <span className="points-row__tag">
                                {tx.eventTitle}
                              </span>
                            ) : null}
                          </div>
                          <div className="points-row__meta tabular-nums">
                            <span>{formatDateTime(tx.createdAt)}</span>
                            {tx.orderId ? (
                              <>
                                <span>・</span>
                                <Link
                                  to={`/orders/${tx.orderId}`}
                                  className="points-row__link"
                                >
                                  取引詳細を見る
                                </Link>
                              </>
                            ) : null}
                          </div>
                        </div>
                        <div
                          className={`points-row__delta tabular-nums ${
                            isPositive ? "points-row__delta--plus" : ""
                          }`.trim()}
                        >
                          {formattedDelta}
                        </div>
                      </div>
                    );
                  })}
                </div>

                {nextCursor ? (
                  <div className="points-pagination">
                    <Button
                      variant="secondary"
                      pill
                      isLoading={isLoadingMore}
                      loadingLabel="読み込み中..."
                      onClick={() => void handleLoadMore()}
                    >
                      過去の履歴をもっと見る
                    </Button>
                  </div>
                ) : null}
              </>
            )}
          </section>
        </>
      )}
    </div>
  );
}