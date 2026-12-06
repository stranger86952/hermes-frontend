// File: src/pages/SignupPage.tsx
import { useState } from "react";
import type { FormEvent } from "react";
import { Link, Navigate, useNavigate } from "react-router-dom";
import { Button } from "../components/ui/Button";
import { Input } from "../components/ui/Input";
import { useAuth } from "../contexts/AuthContext";
import { useUiActions } from "../contexts/UiActionContext";
import { isApiClientError } from "../lib/apiClient";
import "./AuthPages.css";

export function SignupPage() {
  const { user, isLoading, signup } = useAuth();
  const { showToast } = useUiActions();
  const navigate = useNavigate();

  const [displayName, setDisplayName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [inviteCode, setInviteCode] = useState("");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [isSubmitting, setIsSubmitting] = useState(false);

  if (!isLoading && user) {
    return <Navigate to="/mypage" replace />;
  }

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setErrorMessage(null);
    setFieldErrors({});

    // すべての入力エラーを集めて項目別に表示する
    const errors: Record<string, string> = {};
    if (!displayName.trim()) {
      errors.displayName = "表示名を入力してください。";
    }
    if (!email.trim()) {
      errors.email = "メールアドレスを入力してください。";
    }
    if (!password) {
      errors.password = "パスワードを入力してください。";
    } else if (password.length < 8) {
      errors.password = "パスワードは8文字以上で入力してください。";
    }
    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      setErrorMessage("入力内容を確認してください。");
      return;
    }

    setIsSubmitting(true);
    try {
      await signup({
        displayName: displayName.trim(),
        email: email.trim(),
        password,
        inviteCode: inviteCode.trim() || undefined,
      });
      showToast("アカウントを作成しました。", "success");
      navigate("/mypage", { replace: true });
    } catch (err) {
      // APIが返した項目別エラー (details) を各フィールドへ展開する
      if (isApiClientError(err) && err.details) {
        const serverErrors: Record<string, string> = {};
        for (const [key, value] of Object.entries(err.details)) {
          if (typeof value === "string") {
            serverErrors[key] = value;
          }
        }
        if (Object.keys(serverErrors).length > 0) {
          setFieldErrors(serverErrors);
        }
      }
      setErrorMessage(
        isApiClientError(err)
          ? err.message
          : "新規登録に失敗しました。入力内容を確認してください。",
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <section className="auth-page">
      <div className="auth-card">
        <h1 className="auth-card__title">新規登録</h1>
        <p className="auth-card__subtitle">
          Hermes のアカウントを作成します。
        </p>

        <form className="auth-form" onSubmit={handleSubmit} noValidate>
          {errorMessage ? (
            <div className="auth-alert" role="alert">
              {errorMessage}
            </div>
          ) : null}

          <Input
            label="表示名"
            type="text"
            name="displayName"
            autoComplete="nickname"
            value={displayName}
            onChange={(event) => setDisplayName(event.target.value)}
            placeholder="例: 田中 太郎"
            error={fieldErrors.displayName}
            required
          />

          <Input
            label="メールアドレス"
            type="email"
            name="email"
            autoComplete="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            placeholder="you@example.com"
            error={fieldErrors.email}
            required
          />

          <Input
            label="パスワード"
            type="password"
            name="password"
            autoComplete="new-password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            hint="8文字以上で設定してください。"
            error={fieldErrors.password}
            required
          />

          <Input
            label="招待コード"
            optionalLabel="任意"
            type="text"
            name="inviteCode"
            value={inviteCode}
            onChange={(event) => setInviteCode(event.target.value)}
            placeholder="お持ちの場合のみ入力"
            error={fieldErrors.inviteCode}
          />

          <Button
            type="submit"
            variant="primary"
            size="lg"
            fullWidth
            isLoading={isSubmitting}
          >
            アカウントを作成
          </Button>
        </form>

        <div className="auth-card__footer">
          すでにアカウントをお持ちの方は
          <Link to="/login" className="auth-card__link">
            ログイン
          </Link>
        </div>
      </div>
    </section>
  );
}