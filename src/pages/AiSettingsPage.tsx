// File: src/pages/AiSettingsPage.tsx
import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import { Button } from "../components/ui/Button";
import { Input, Textarea } from "../components/ui/Input";
import { LoadingState } from "../components/ui/Spinner";
import { useUiActions } from "../contexts/UiActionContext";
import { isApiClientError } from "../lib/apiClient";
import {
  COMPARE_OBJECT_OPTIONS,
  fetchAiSettings,
  resolveCompareReferenceObject,
  updateAiSettings,
} from "../lib/phase4Api";
import type { CompareReferenceObject } from "../types/api";
import "./SettingsPage.css";
import "./AiSettingsPage.css";

export function AiSettingsPage() {
  const { showToast, refreshAiSettings } = useUiActions();

  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const [customInstructions, setCustomInstructions] = useState("");
  const [defaultCompareObject, setDefaultCompareObject] =
    useState<CompareReferenceObject>("a4_paper");
  const [allowAutoWishlist, setAllowAutoWishlist] = useState(false);
  const [allowAutoNegotiation, setAllowAutoNegotiation] = useState(false);
  const [allowAutoPurchase, setAllowAutoPurchase] = useState(false);
  const [maxAutoPurchasePriceInput, setMaxAutoPurchasePriceInput] =
    useState("");

  useEffect(() => {
    const controller = new AbortController();

    const load = async () => {
      setIsLoading(true);
      setErrorMessage(null);
      try {
        const data = await fetchAiSettings(controller.signal);
        setCustomInstructions(data.customInstructions ?? "");
        setDefaultCompareObject(
          resolveCompareReferenceObject(data.defaultCompareObject, "a4_paper"),
        );
        setAllowAutoWishlist(Boolean(data.allowAutoWishlist));
        setAllowAutoNegotiation(Boolean(data.allowAutoNegotiation));
        setAllowAutoPurchase(Boolean(data.allowAutoPurchase));
        setMaxAutoPurchasePriceInput(
          data.maxAutoPurchasePrice !== null &&
            data.maxAutoPurchasePrice !== undefined
            ? String(data.maxAutoPurchasePrice)
            : "",
        );
      } catch (err) {
        if (err instanceof DOMException && err.name === "AbortError") {
          return;
        }
        setErrorMessage(
          isApiClientError(err)
            ? err.message
            : "AI設定の読み込みに失敗しました。",
        );
      } finally {
        if (!controller.signal.aborted) {
          setIsLoading(false);
        }
      }
    };

    void load();
    return () => controller.abort();
  }, []);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setErrorMessage(null);

    let maxAutoPurchasePrice: number | null = null;
    if (maxAutoPurchasePriceInput.trim() !== "") {
      const parsed = Number(maxAutoPurchasePriceInput);
      if (!Number.isInteger(parsed) || parsed < 0) {
        setErrorMessage("自動購入の上限金額は0以上の整数で入力してください。");
        return;
      }
      maxAutoPurchasePrice = parsed;
    }

    setIsSaving(true);
    try {
      await updateAiSettings({
        customInstructions: customInstructions.trim() || null,
        defaultCompareObject,
        allowAutoWishlist,
        allowAutoNegotiation,
        allowAutoPurchase,
        maxAutoPurchasePrice,
      });
      await refreshAiSettings();
      showToast("AI設定を保存しました。", "success");
    } catch (err) {
      setErrorMessage(
        isApiClientError(err) ? err.message : "AI設定の保存に失敗しました。",
      );
    } finally {
      setIsSaving(false);
    }
  };

  if (isLoading) {
    return <LoadingState message="AI設定を読み込んでいます..." />;
  }

  return (
    <div className="settings-page">
      <p className="settings-header__desc">
        アシスタントの応答方針、実寸サイズ比較の既定対象、自動探索の実行権限を管理します。
      </p>

      <form className="settings-form" onSubmit={handleSubmit} noValidate>
        {errorMessage ? (
          <div className="settings-error" role="alert">
            {errorMessage}
          </div>
        ) : null}

        <section className="settings-section">
          <div className="settings-section__head">
            <h2 className="settings-section__title">アシスタントの応答と表示</h2>
            <p className="settings-section__desc">
              会話時の好みや、サイズ比較モーダルを開いたときに最初に選ぶ基準物を指定できます。
            </p>
          </div>

          <Textarea
            label="カスタム指示"
            optionalLabel="任意"
            value={customInstructions}
            onChange={(event) => setCustomInstructions(event.target.value)}
            placeholder="例: できるだけ簡潔に答えてください。商品の状態が悪いものは避けたいです。"
          />

          <div className="ai-settings-select-field">
            <label
              htmlFor="default-compare-object"
              className="ai-settings-select-field__label"
            >
              サイズ比較のデフォルト比較対象
            </label>
            <select
              id="default-compare-object"
              className="ai-settings-select"
              value={defaultCompareObject}
              onChange={(event) =>
                setDefaultCompareObject(
                  resolveCompareReferenceObject(event.target.value),
                )
              }
            >
              {COMPARE_OBJECT_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}（{opt.widthMm} × {opt.heightMm} mm）
                </option>
              ))}
            </select>
          </div>
        </section>

        <section className="settings-section">
          <div className="settings-section__head">
            <h2 className="settings-section__title">自動探索の実行権限</h2>
            <p className="settings-section__desc">
              定期実行される自動探索が、条件に合う商品を見つけた際に許可する操作範囲を設定します。
            </p>
          </div>

          <div className="settings-toggle-list">
            <label className="settings-toggle-item">
              <span>
                <span className="settings-toggle-item__title">
                  ほしい物リストへの自動追加を許可
                </span>
                <span className="settings-toggle-item__desc">
                  条件に合う新着出品を見つけたとき、自動でほしい物リストに保存します。
                </span>
              </span>
              <input
                type="checkbox"
                className="settings-toggle-item__checkbox"
                checked={allowAutoWishlist}
                onChange={(event) => setAllowAutoWishlist(event.target.checked)}
              />
            </label>

            <label className="settings-toggle-item">
              <span>
                <span className="settings-toggle-item__title">
                  値下げ交渉の自動送信を許可
                </span>
                <span className="settings-toggle-item__desc">
                  設定した希望価格で出品者へ自動で値下げオファーを送信します。
                </span>
              </span>
              <input
                type="checkbox"
                className="settings-toggle-item__checkbox"
                checked={allowAutoNegotiation}
                onChange={(event) =>
                  setAllowAutoNegotiation(event.target.checked)
                }
              />
            </label>

            <label className="settings-toggle-item">
              <span>
                <span className="settings-toggle-item__title">
                  自動購入を許可
                </span>
                <span className="settings-toggle-item__desc">
                  上限金額以内で条件を満たす商品が見つかった場合、仮想残高から自動購入します。
                </span>
              </span>
              <input
                type="checkbox"
                className="settings-toggle-item__checkbox"
                checked={allowAutoPurchase}
                onChange={(event) => setAllowAutoPurchase(event.target.checked)}
              />
            </label>
          </div>

          <Input
            label="自動購入の上限金額（円）"
            optionalLabel="任意"
            type="number"
            min={0}
            step={1}
            tabularNums
            value={maxAutoPurchasePriceInput}
            onChange={(event) =>
              setMaxAutoPurchasePriceInput(event.target.value)
            }
            placeholder="例: 5000"
            hint={
              allowAutoPurchase
                ? "この金額を超える商品は自動購入されません。"
                : "自動購入を許可した場合に適用される上限額です。"
            }
          />
        </section>

        <div className="settings-actions">
          <Button type="submit" variant="primary" isLoading={isSaving}>
            変更を保存
          </Button>
        </div>
      </form>
    </div>
  );
}