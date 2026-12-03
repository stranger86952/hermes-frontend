// File: src/contexts/AuthContext.tsx
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import type { ReactNode } from "react";
import {
  ApiClientError,
  apiClient,
  isApiClientError,
} from "../lib/apiClient";
import type {
  LoginRequest,
  MeResponse,
  NotificationSettings,
  PaymentMethodInfo,
  SignupRequest,
} from "../types/api";

interface AuthContextValue {
  user: MeResponse | null;
  isLoading: boolean;
  login: (payload: LoginRequest) => Promise<MeResponse>;
  signup: (payload: SignupRequest) => Promise<MeResponse>;
  logout: () => Promise<void>;
  refreshMe: () => Promise<MeResponse | null>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

function asRecord(value: unknown): Record<string, unknown> {
  return typeof value === "object" && value !== null
    ? (value as Record<string, unknown>)
    : {};
}

function asString(value: unknown, fallback = ""): string {
  return typeof value === "string" ? value : fallback;
}

function asNullableString(value: unknown): string | null {
  return typeof value === "string" ? value : null;
}

function asNumber(value: unknown, fallback = 0): number {
  return typeof value === "number" && Number.isFinite(value) ? value : fallback;
}

function normalizeNotificationSettings(
  raw: unknown,
): NotificationSettings | null {
  if (typeof raw !== "object" || raw === null) {
    return null;
  }
  const obj = raw as Record<string, unknown>;
  return {
    orderUpdates: Boolean(obj.orderUpdates ?? true),
    negotiationMessages: Boolean(obj.negotiationMessages ?? true),
    agentAlerts: Boolean(obj.agentAlerts ?? true),
    promotions: Boolean(obj.promotions ?? false),
  };
}

function normalizePaymentMethodInfo(raw: unknown): PaymentMethodInfo | null {
  if (typeof raw !== "object" || raw === null) {
    return null;
  }
  const obj = raw as Record<string, unknown>;
  const brand = asString(obj.brand);
  const last4 = asString(obj.last4);
  const holderName = asString(obj.holderName);
  const expiry = asString(obj.expiry);
  if (!brand && !last4 && !holderName && !expiry) {
    return null;
  }
  return { brand, last4, holderName, expiry };
}

/**
 * Backend のレスポンスがネスト形式（privateProfile / wallet / user）でも
 * フラット形式でも単一の MeResponse 型へ正規化する。
 */
function normalizeMeResponse(raw: unknown): MeResponse {
  const root = asRecord(raw);
  const nestedUser = asRecord(root.user);
  const privateProfile = asRecord(root.privateProfile);
  const wallet = asRecord(root.wallet);

  return {
    id: asString(root.id ?? nestedUser.id),
    email: asString(root.email ?? nestedUser.email),
    role: asString(root.role ?? nestedUser.role, "user"),
    displayName: asString(root.displayName ?? nestedUser.displayName),
    avatarUrl: asNullableString(root.avatarUrl ?? nestedUser.avatarUrl),
    bio: asNullableString(root.bio ?? nestedUser.bio),
    inviteCode: asNullableString(root.inviteCode ?? nestedUser.inviteCode),
    ratingAvg: asNumber(root.ratingAvg ?? nestedUser.ratingAvg, 0),
    ratingCount: asNumber(root.ratingCount ?? nestedUser.ratingCount, 0),
    lastLoginAt: asNullableString(root.lastLoginAt ?? nestedUser.lastLoginAt),
    privateProfile: {
      postalCode: asNullableString(
        privateProfile.postalCode ?? root.postalCode,
      ),
      address: asNullableString(privateProfile.address ?? root.address),
      notificationSettings: normalizeNotificationSettings(
        privateProfile.notificationSettings ?? root.notificationSettings,
      ),
      paymentMethodInfo: normalizePaymentMethodInfo(
        privateProfile.paymentMethodInfo ?? root.paymentMethodInfo,
      ),
    },
    wallet: {
      balance: asNumber(wallet.balance ?? root.balance, 0),
      points: asNumber(wallet.points ?? root.points, 0),
    },
  };
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<MeResponse | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  const refreshMe = useCallback(async (): Promise<MeResponse | null> => {
    try {
      const raw = await apiClient.get<unknown>("/me");
      const normalized = normalizeMeResponse(raw);
      setUser(normalized);
      return normalized;
    } catch (err) {
      if (isApiClientError(err) && err.status === 401) {
        setUser(null);
        return null;
      }
      throw err;
    }
  }, []);

  useEffect(() => {
    let isActive = true;

    const initializeAuth = async () => {
      try {
        const raw = await apiClient.get<unknown>("/me");
        if (isActive) {
          setUser(normalizeMeResponse(raw));
        }
      } catch (err) {
        if (isActive) {
          if (isApiClientError(err) && err.status === 401) {
            setUser(null);
          } else {
            setUser(null);
          }
        }
      } finally {
        if (isActive) {
          setIsLoading(false);
        }
      }
    };

    void initializeAuth();

    return () => {
      isActive = false;
    };
  }, []);

  const login = useCallback(
    async (payload: LoginRequest): Promise<MeResponse> => {
      await apiClient.post<unknown>("/auth/login", payload);
      const me = await refreshMe();
      if (!me) {
        throw new ApiClientError(
          401,
          "SESSION_RESTORE_FAILED",
          "ログイン後のセッション復元に失敗しました。Cookieまたはプロキシ設定を確認してください。",
        );
      }
      return me;
    },
    [refreshMe],
  );

  const signup = useCallback(
    async (payload: SignupRequest): Promise<MeResponse> => {
      const requestBody: SignupRequest = {
        displayName: payload.displayName.trim(),
        email: payload.email.trim(),
        password: payload.password,
        ...(payload.inviteCode?.trim()
          ? { inviteCode: payload.inviteCode.trim() }
          : {}),
      };
      await apiClient.post<unknown>("/auth/signup", requestBody);
      const me = await refreshMe();
      if (!me) {
        throw new ApiClientError(
          401,
          "SESSION_RESTORE_FAILED",
          "アカウント作成後のセッション復元に失敗しました。",
        );
      }
      return me;
    },
    [refreshMe],
  );

  const logout = useCallback(async (): Promise<void> => {
    try {
      await apiClient.post<void>("/auth/logout");
    } catch (err) {
      if (!(isApiClientError(err) && err.status === 401)) {
        throw err;
      }
    } finally {
      setUser(null);
    }
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      isLoading,
      login,
      signup,
      logout,
      refreshMe,
    }),
    [user, isLoading, login, signup, logout, refreshMe],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth must be used within AuthProvider");
  }
  return ctx;
}