// File: src/pages/SettingsPage.tsx
import { useEffect, useState } from "react";
import type { ChangeEvent, FormEvent } from "react";
import { Link } from "react-router-dom";
import { Button } from "../components/ui/Button";
import { ArrowLeftIcon, UploadIcon } from "../components/ui/Icons";
import { Input, Textarea } from "../components/ui/Input";
import { Spinner } from "../components/ui/Spinner";
import { useAuth } from "../contexts/AuthContext";
import { useUiActions } from "../contexts/UiActionContext";
import { apiClient, isApiClientError } from "../lib/apiClient";
import { compressImageForUpload } from "../lib/imageCompressor";
import type {
  MeResponse,
  NotificationSettings,
  UpdateProfileRequest,
} from "../types/api";
import "./SettingsPage.css";

interface SettingsFormState {
  displayName: string;
  avatarUrl: string;
  bio: string;
  postalCode: string;
  address: string;
  notificationSettings: NotificationSettings;
  paymentBrand: string;
  paymentLast4: string;
  paymentHolderName: string;
  paymentExpiry: string;
}

function createFormState(me: MeResponse): SettingsFormState {
  return {
    displayName: me.displayName,
    avatarUrl: me.avatarUrl ?? "",
    bio: me.bio ?? "",
    postalCode: me.privateProfile.postalCode ?? "",
    address: me.privateProfile.address ?? "",
    notificationSettings: {
      orderUpdates: me.privateProfile.notificationSettings?.orderUpdates ?? true,
      negotiationMessages:
        me.privateProfile.notificationSettings?.negotiationMessages ?? true,
      agentAlerts: me.privateProfile.notificationSettings?.agentAlerts ?? true,
      promotions: me.privateProfile.notificationSettings?.promotions ?? false,
    },
    paymentBrand: me.privateProfile.paymentMethodInfo?.brand ?? "",
    paymentLast4: me.privateProfile.paymentMethodInfo?.last4 ?? "",
    paymentHolderName: me.privateProfile.paymentMethodInfo?.holderName ?? "",
    paymentExpiry: me.privateProfile.paymentMethodInfo?.expiry ?? "",
  };
}

export function SettingsPage() {
  const { user, refreshMe } = useAuth();
  const { showToast } = useUiActions();

  const [form, setForm] = useState<SettingsFormState | null>(
    user ? createFormState(user) : null,
  );
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [isUploadingAvatar, setIsUploadingAvatar] = useState(false);

  useEffect(() => {
    if (user) {
      setForm(createFormState(user));
    }
  }, [user]);

  if (!user || !form) {
    return null;
  }

  const handleAvatarUpload = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) {
      return;
    }

    setErrorMessage(null);
    setIsUploadingAvatar(true);
    try {
      const compressed = await compressImageForUpload(file);
      const uploaded = await apiClient.uploadImage(compressed);
      setForm((prev) =>
        prev ? { ...prev, avatarUrl: uploaded.imageUrl } : prev,
      );
      showToast("プロフィール画像をアップロードしました。", "success");
    } catch (err) {
      setErrorMessage(
        isApiClientError(err)
          ? err.message
          : "画像のアップロードに失敗しました。",
      );
    } finally {
      setIsUploadingAvatar(false);
    }
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setErrorMessage(null);

    if (!form.displayName.trim()) {
      setErrorMessage("表示名を入力してください。");
      return;
    }

    const hasPaymentInfo = Boolean(
      form.paymentBrand.trim() ||
        form.paymentLast4.trim() ||
        form.paymentHolderName.trim() ||
        form.paymentExpiry.trim(),
    );

    const payload: UpdateProfileRequest = {
      displayName: form.displayName.trim(),
      avatarUrl: form.avatarUrl.trim() || null,
      bio: form.bio.trim() || null,
      postalCode: form.postalCode.trim() || null,
      address: form.address.trim() || null,
      notificationSettings: form.notificationSettings,
      paymentMethodInfo: hasPaymentInfo
        ? {
            brand: form.paymentBrand.trim(),
            last4: form.paymentLast4.trim(),
            holderName: form.paymentHolderName.trim(),
            expiry: form.paymentExpiry.trim(),
          }
        : null,
    };

    setIsSaving(true);
    try {
      await apiClient.patch<unknown>("/me/profile", payload);
      await refreshMe();
      showToast("設定を保存しました。", "success");
    } catch (err) {
      setErrorMessage(
        isApiClientError(err) ? err.message : "設定の保存に失敗しました。",
      );
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="settings-page">
      <Link to="/mypage" className="settings-back">
        <ArrowLeftIcon size={15} />
        <span>マイページへ戻る</span>
      </Link>

      <header>
        <h1 className="settings-header__title">設定</h1>
        <p className="settings-header__desc">
          公開プロフィール、配送先住所、通知、デモ決済情報を管理します。
        </p>
      </header>

      <form className="settings-form" onSubmit={handleSubmit} noValidate>
        {errorMessage ? (
          <div className="settings-error" role="alert">
            {errorMessage}
          </div>
        ) : null}

        <section className="settings-section">
          <div className="settings-section__head">
            <h2 className="settings-section__title">公開プロフィール</h2>
            <p className="settings-section__desc">
              商品詳細やマイページに表示される情報です。
            </p>
          </div>

          <div className="settings-avatar-row">
            <div className="settings-avatar-preview">
              {form.avatarUrl ? (
                <img src={form.avatarUrl} alt={form.displayName} />
              ) : (
                <span>
                  {(form.displayName.trim() || user.email)
                    .charAt(0)
                    .toUpperCase()}
                </span>
              )}
            </div>
            <label className="settings-avatar-upload">
              {isUploadingAvatar ? (
                <>
                  <Spinner size="sm" label="アップロード中" />
                  <span>アップロード中...</span>
                </>
              ) : (
                <>
                  <UploadIcon size={14} />
                  <span>画像をアップロード</span>
                </>
              )}
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                className="sr-only"
                onChange={(event) => void handleAvatarUpload(event)}
                disabled={isUploadingAvatar}
              />
            </label>
          </div>

          <Input
            label="表示名"
            type="text"
            value={form.displayName}
            onChange={(event) =>
              setForm({ ...form, displayName: event.target.value })
            }
            required
          />

          <Input
            label="アイコン画像URL"
            optionalLabel="任意"
            type="url"
            value={form.avatarUrl}
            onChange={(event) =>
              setForm({ ...form, avatarUrl: event.target.value })
            }
            placeholder="https://..."
          />

          <Textarea
            label="自己紹介"
            optionalLabel="任意"
            value={form.bio}
            onChange={(event) => setForm({ ...form, bio: event.target.value })}
            placeholder="取引の方針やよく出品するジャンルなど"
          />
        </section>

        <section className="settings-section">
          <div className="settings-section__head">
            <h2 className="settings-section__title">配送先住所</h2>
            <p className="settings-section__desc">
              非公開で保存され、購入手続き時の初期値として利用されます。
            </p>
          </div>

          <div className="settings-field-grid">
            <Input
              label="郵便番号"
              optionalLabel="任意"
              type="text"
              tabularNums
              value={form.postalCode}
              onChange={(event) =>
                setForm({ ...form, postalCode: event.target.value })
              }
              placeholder="150-0001"
            />
          </div>

          <Input
            label="住所"
            optionalLabel="任意"
            type="text"
            value={form.address}
            onChange={(event) =>
              setForm({ ...form, address: event.target.value })
            }
            placeholder="東京都渋谷区..."
          />
        </section>

        <section className="settings-section">
          <div className="settings-section__head">
            <h2 className="settings-section__title">通知設定</h2>
            <p className="settings-section__desc">
              受け取りたい通知の種類を選択します。
            </p>
          </div>

          <div className="settings-toggle-list">
            <label className="settings-toggle-item">
              <span>
                <span className="settings-toggle-item__title">取引の進行通知</span>
                <span className="settings-toggle-item__desc">
                  購入・発送・受取完了に関するお知らせ
                </span>
              </span>
              <input
                type="checkbox"
                className="settings-toggle-item__checkbox"
                checked={form.notificationSettings.orderUpdates}
                onChange={(event) =>
                  setForm({
                    ...form,
                    notificationSettings: {
                      ...form.notificationSettings,
                      orderUpdates: event.target.checked,
                    },
                  })
                }
              />
            </label>

            <label className="settings-toggle-item">
              <span>
                <span className="settings-toggle-item__title">
                  交渉メッセージ通知
                </span>
                <span className="settings-toggle-item__desc">
                  価格オファーやコメントが届いたときの通知
                </span>
              </span>
              <input
                type="checkbox"
                className="settings-toggle-item__checkbox"
                checked={form.notificationSettings.negotiationMessages}
                onChange={(event) =>
                  setForm({
                    ...form,
                    notificationSettings: {
                      ...form.notificationSettings,
                      negotiationMessages: event.target.checked,
                    },
                  })
                }
              />
            </label>

            <label className="settings-toggle-item">
              <span>
                <span className="settings-toggle-item__title">自動探索の通知</span>
                <span className="settings-toggle-item__desc">
                  登録条件に合う商品が見つかったときの通知
                </span>
              </span>
              <input
                type="checkbox"
                className="settings-toggle-item__checkbox"
                checked={form.notificationSettings.agentAlerts}
                onChange={(event) =>
                  setForm({
                    ...form,
                    notificationSettings: {
                      ...form.notificationSettings,
                      agentAlerts: event.target.checked,
                    },
                  })
                }
              />
            </label>

            <label className="settings-toggle-item">
              <span>
                <span className="settings-toggle-item__title">
                  キャンペーン・お知らせ
                </span>
                <span className="settings-toggle-item__desc">
                  開催中のイベントやポイント付与に関する案内
                </span>
              </span>
              <input
                type="checkbox"
                className="settings-toggle-item__checkbox"
                checked={form.notificationSettings.promotions}
                onChange={(event) =>
                  setForm({
                    ...form,
                    notificationSettings: {
                      ...form.notificationSettings,
                      promotions: event.target.checked,
                    },
                  })
                }
              />
            </label>
          </div>
        </section>

        <section className="settings-section">
          <div className="settings-section__head">
            <h2 className="settings-section__title">お支払い情報（デモ設定）</h2>
            <p className="settings-section__desc">
              本アプリでは実決済を行わず、仮想残高とポイントのみで取引を完結します。任意のモック情報を保存できます。
            </p>
          </div>

          <div className="settings-field-grid">
            <Input
              label="カードブランド"
              optionalLabel="任意"
              type="text"
              value={form.paymentBrand}
              onChange={(event) =>
                setForm({ ...form, paymentBrand: event.target.value })
              }
              placeholder="例: VISA"
            />
            <Input
              label="下4桁"
              optionalLabel="任意"
              type="text"
              tabularNums
              maxLength={4}
              value={form.paymentLast4}
              onChange={(event) =>
                setForm({ ...form, paymentLast4: event.target.value })
              }
              placeholder="4242"
            />
            <Input
              label="名義人"
              optionalLabel="任意"
              type="text"
              value={form.paymentHolderName}
              onChange={(event) =>
                setForm({ ...form, paymentHolderName: event.target.value })
              }
              placeholder="TARO TANAKA"
            />
            <Input
              label="有効期限"
              optionalLabel="任意"
              type="text"
              tabularNums
              value={form.paymentExpiry}
              onChange={(event) =>
                setForm({ ...form, paymentExpiry: event.target.value })
              }
              placeholder="12/29"
            />
          </div>
        </section>

        <div className="settings-actions">
          <Button
            variant="secondary"
            onClick={() => {
              setForm(createFormState(user));
              setErrorMessage(null);
            }}
          >
            入力を戻す
          </Button>
          <Button type="submit" variant="primary" isLoading={isSaving}>
            変更を保存
          </Button>
        </div>
      </form>
    </div>
  );
}