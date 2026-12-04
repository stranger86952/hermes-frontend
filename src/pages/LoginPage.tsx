// File: src/pages/LoginPage.tsx
import { useState } from "react";
import type { FormEvent } from "react";
import { Link, Navigate, useLocation, useNavigate } from "react-router-dom";
import { Button } from "../components/ui/Button";
import { Input } from "../components/ui/Input";
import { useAuth } from "../contexts/AuthContext";
import { useUiActions } from "../contexts/UiActionContext";
import { isApiClientError } from "../lib/apiClient";
import "./AuthPages.css";

interface LocationState {
  from?: string;
}

export function LoginPage() {
  const { user, isLoading, login } = useAuth();
  const { showToast } = useUiActions();
  const navigate = useNavigate();
  const location = useLocation();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const redirectTo =
    (location.state as LocationState | null)?.from || "/mypage";

  if (!isLoading && user) {
    return <Navigate to={redirectTo} replace />;
  }

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setErrorMessage(null);

    if (!email.trim() || !password) {
      setErrorMessage("メールアドレスとパスワードを入力してください。");
      return;
    }

    setIsSubmitting(true);
    try {
      await login({ email: email.trim(), password });
      showToast("ログインしました。", "success");
      navigate(redirectTo, { replace: true });
    } catch (err) {
      setErrorMessage(
        isApiClientError(err)
          ? err.message
          : "ログインに失敗しました。入力内容を確認してください。",
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <section className="auth-page">
      <div className="auth-card">
        <h1 className="auth-card__title">ログイン</h1>
        <p className="auth-card__subtitle">
          登録済みのメールアドレスとパスワードでサインインします。
        </p>

        <form className="auth-form" onSubmit={handleSubmit} noValidate>
          {errorMessage ? (
            <div className="auth-alert" role="alert">
              {errorMessage}
            </div>
          ) : null}

          <Input
            label="メールアドレス"
            type="email"
            name="email"
            autoComplete="email"
            hideRequiredLabel
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            placeholder="you@example.com"
            required
          />

          <Input
            label="パスワード"
            type="password"
            name="password"
            autoComplete="current-password"
            hideRequiredLabel
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            required
          />

          <Button
            type="submit"
            variant="primary"
            size="lg"
            fullWidth
            isLoading={isSubmitting}
          >
            ログイン
          </Button>
        </form>

        <div className="auth-card__footer">
          アカウントをお持ちでない方は
          <Link to="/signup" className="auth-card__link">
            新規登録
          </Link>
        </div>
      </div>
    </section>
  );
}