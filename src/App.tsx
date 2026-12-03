// File: src/App.tsx
import { BrowserRouter, Route, Routes } from "react-router-dom";
import { RequireAuth } from "./components/auth/RequireAuth";
import { RootLayout } from "./components/layout/RootLayout";
import { AuthProvider } from "./contexts/AuthContext";
import { UiActionProvider } from "./contexts/UiActionContext";
import { HomePage } from "./pages/HomePage";
import { LoginPage } from "./pages/LoginPage";
import { MyPage } from "./pages/MyPage";
import { PlaceholderPage } from "./pages/PlaceholderPage";
import { SignupPage } from "./pages/SignupPage";

export function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <UiActionProvider>
          <Routes>
            <Route element={<RootLayout />}>
              <Route path="/" element={<HomePage />} />
              <Route path="/items" element={<HomePage />} />
              <Route path="/login" element={<LoginPage />} />
              <Route path="/signup" element={<SignupPage />} />
              <Route
                path="/mypage"
                element={
                  <RequireAuth>
                    <MyPage />
                  </RequireAuth>
                }
              />
              <Route
                path="/sell"
                element={
                  <PlaceholderPage
                    title="商品の出品"
                    phaseLabel="準備中の機能"
                    description="写真のアップロード、サイズ情報の登録、価格設定を行って出品できる画面です。"
                  />
                }
              />
              <Route
                path="/negotiations"
                element={
                  <PlaceholderPage
                    title="交渉・メッセージ"
                    phaseLabel="準備中の機能"
                    description="出品者・購入者間での価格相談や取引メッセージを一覧で確認できる画面です。"
                  />
                }
              />
              <Route
                path="/wishlists"
                element={
                  <PlaceholderPage
                    title="ほしい物リスト"
                    phaseLabel="準備中の機能"
                    description="気になる商品や検討中のアイテムをまとめて管理できる画面です。"
                  />
                }
              />
              <Route
                path="/agents"
                element={
                  <PlaceholderPage
                    title="自動探索"
                    phaseLabel="準備中の機能"
                    description="希望条件を登録して、一致する出品を定期的に見つける設定画面です。"
                  />
                }
              />
              <Route
                path="*"
                element={
                  <PlaceholderPage
                    title="ページが見つかりません"
                    phaseLabel="404"
                    description="指定されたURLに対応するページは存在しません。"
                  />
                }
              />
            </Route>
          </Routes>
        </UiActionProvider>
      </AuthProvider>
    </BrowserRouter>
  );
}

export default App;