// File: src/App.tsx
import { BrowserRouter, Route, Routes } from "react-router-dom";
import { RequireAuth } from "./components/auth/RequireAuth";
import { RootLayout } from "./components/layout/RootLayout";
import { AuthProvider } from "./contexts/AuthContext";
import { UiActionProvider } from "./contexts/UiActionContext";
import { CheckoutPage } from "./pages/CheckoutPage";
import { HomePage } from "./pages/HomePage";
import { ItemDetailPage } from "./pages/ItemDetailPage";
import { ItemFormPage } from "./pages/ItemFormPage";
import { LoginPage } from "./pages/LoginPage";
import { MyPage } from "./pages/MyPage";
import { NegotiationsPage } from "./pages/NegotiationsPage";
import { OrderDetailPage } from "./pages/OrderDetailPage";
import { OrdersPage } from "./pages/OrdersPage";
import { PlaceholderPage } from "./pages/PlaceholderPage";
import { SettingsPage } from "./pages/SettingsPage";
import { SignupPage } from "./pages/SignupPage";
import { WishlistsPage } from "./pages/WishlistsPage";

export function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <UiActionProvider>
          <Routes>
            <Route element={<RootLayout />}>
              <Route path="/" element={<HomePage />} />
              <Route path="/items" element={<HomePage />} />
              <Route path="/items/:itemId" element={<ItemDetailPage />} />
              <Route
                path="/sell"
                element={
                  <RequireAuth>
                    <ItemFormPage mode="create" />
                  </RequireAuth>
                }
              />
              <Route
                path="/items/:itemId/edit"
                element={
                  <RequireAuth>
                    <ItemFormPage mode="edit" />
                  </RequireAuth>
                }
              />
              <Route
                path="/items/:itemId/checkout"
                element={
                  <RequireAuth>
                    <CheckoutPage />
                  </RequireAuth>
                }
              />
              <Route
                path="/orders"
                element={
                  <RequireAuth>
                    <OrdersPage />
                  </RequireAuth>
                }
              />
              <Route
                path="/orders/:orderId"
                element={
                  <RequireAuth>
                    <OrderDetailPage />
                  </RequireAuth>
                }
              />
              <Route
                path="/negotiations"
                element={
                  <RequireAuth>
                    <NegotiationsPage />
                  </RequireAuth>
                }
              />
              <Route
                path="/negotiations/:threadId"
                element={
                  <RequireAuth>
                    <NegotiationsPage />
                  </RequireAuth>
                }
              />
              <Route
                path="/wishlists"
                element={
                  <RequireAuth>
                    <WishlistsPage />
                  </RequireAuth>
                }
              />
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
                path="/settings"
                element={
                  <RequireAuth>
                    <SettingsPage />
                  </RequireAuth>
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