// File: src/App.tsx
import { BrowserRouter, Route, Routes } from "react-router-dom";
import { RequireAuth } from "./components/auth/RequireAuth";
import { RootLayout } from "./components/layout/RootLayout";
import { SettingsLayout } from "./components/settings/SettingsLayout";
import { AuthProvider } from "./contexts/AuthContext";
import { ListingDraftProvider } from "./contexts/ListingDraftContext";
import { UiActionProvider } from "./contexts/UiActionContext";
import { AgentsPage } from "./pages/AgentsPage";
import { AiSettingsPage } from "./pages/AiSettingsPage";
import { CheckoutPage } from "./pages/CheckoutPage";
import { EventDetailPage } from "./pages/EventDetailPage";
import { EventsPage } from "./pages/EventsPage";
import { HomePage } from "./pages/HomePage";
import { ItemDetailPage } from "./pages/ItemDetailPage";
import { ItemFormPage } from "./pages/ItemFormPage";
import { LoginPage } from "./pages/LoginPage";
import { MyPage } from "./pages/MyPage";
import { NegotiationsPage } from "./pages/NegotiationsPage";
import { OrderDetailPage } from "./pages/OrderDetailPage";
import { OrdersPage } from "./pages/OrdersPage";
import { PlaceholderPage } from "./pages/PlaceholderPage";
import { PointsPage } from "./pages/PointsPage";
import { SellerProfilePage } from "./pages/SellerProfilePage";
import { SettingsPage } from "./pages/SettingsPage";
import { SignupPage } from "./pages/SignupPage";
import { StaticInfoPage } from "./pages/StaticInfoPage";
import { SupportPage } from "./pages/SupportPage";
import { WishlistsPage } from "./pages/WishlistsPage";

export function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <ListingDraftProvider>
          <UiActionProvider>
            <Routes>
              <Route element={<RootLayout />}>
                <Route path="/" element={<HomePage />} />
                <Route path="/items" element={<HomePage />} />
                <Route path="/items/:itemId" element={<ItemDetailPage />} />
                <Route path="/users/:userId" element={<SellerProfilePage />} />
                <Route path="/events" element={<EventsPage />} />
                <Route path="/events/:eventId" element={<EventDetailPage />} />
                <Route
                  path="/points"
                  element={
                    <RequireAuth>
                      <PointsPage />
                    </RequireAuth>
                  }
                />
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
                  element={
                    <RequireAuth>
                      <SettingsLayout />
                    </RequireAuth>
                  }
                >
                  <Route path="/settings" element={<SettingsPage />} />
                  <Route path="/settings/ai" element={<AiSettingsPage />} />
                </Route>
                <Route
                  path="/agents"
                  element={
                    <RequireAuth>
                      <AgentsPage />
                    </RequireAuth>
                  }
                />
                <Route
                  path="/support"
                  element={
                    <RequireAuth>
                      <SupportPage />
                    </RequireAuth>
                  }
                />
                <Route
                  path="/about"
                  element={<StaticInfoPage page="about" />}
                />
                <Route
                  path="/help"
                  element={<StaticInfoPage page="help" />}
                />
                <Route
                  path="/terms"
                  element={<StaticInfoPage page="terms" />}
                />
                <Route
                  path="/privacy"
                  element={<StaticInfoPage page="privacy" />}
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
        </ListingDraftProvider>
      </AuthProvider>
    </BrowserRouter>
  );
}

export default App;