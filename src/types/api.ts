// File: src/types/api.ts

export interface ApiError {
  code: string;
  message: string;
  details?: Record<string, unknown>;
}

export interface ApiErrorResponse {
  error: ApiError;
}

export interface ListResponse<T> {
  items: T[];
  nextCursor: string | null;
}

export interface Category {
  id: number;
  parentId: number | null;
  name: string;
  slug: string;
  displayOrder: number;
}

export interface PublicUser {
  id: string;
  displayName: string;
  avatarUrl: string | null;
  bio: string | null;
  ratingAvg: number;
  ratingCount: number;
}

export interface NotificationSettings {
  orderUpdates: boolean;
  negotiationMessages: boolean;
  agentAlerts: boolean;
  promotions: boolean;
}

export interface PaymentMethodInfo {
  brand: string;
  last4: string;
  holderName: string;
  expiry: string;
}

export interface PrivateProfile {
  postalCode: string | null;
  address: string | null;
  notificationSettings: NotificationSettings | null;
  paymentMethodInfo: PaymentMethodInfo | null;
}

export interface UserWallet {
  balance: number;
  points: number;
}

export interface MeResponse {
  id: string;
  email: string;
  role: string;
  displayName: string;
  avatarUrl: string | null;
  bio: string | null;
  inviteCode: string | null;
  ratingAvg: number;
  ratingCount: number;
  lastLoginAt: string | null;
  privateProfile: PrivateProfile;
  wallet: UserWallet;
}

export interface SignupRequest {
  displayName: string;
  email: string;
  password: string;
  inviteCode?: string;
}

export interface LoginRequest {
  email: string;
  password: string;
}

export interface UpdateProfileRequest {
  displayName?: string;
  avatarUrl?: string | null;
  bio?: string | null;
  postalCode?: string | null;
  address?: string | null;
  notificationSettings?: NotificationSettings;
  paymentMethodInfo?: PaymentMethodInfo | null;
}

export interface UploadImageResponse {
  imageUrl: string;
  widthPx: number;
  heightPx: number;
}

export interface NotificationItem {
  id: string;
  userId: string;
  notificationType: string;
  title: string;
  body: string;
  linkUrl: string | null;
  isRead: boolean;
  createdAt: string;
}

export interface ItemSummary {
  id: string;
  title: string;
  basePrice: number;
  salePrice: number | null;
  saleStatus: "on_sale" | "reserved" | "sold";
  thumbnailUrl: string | null;
  itemCondition?: string;
  sizeLabel?: string | null;
}

export type UiActionExecutionMode = "auto" | "confirm";

export interface NavigateUiAction {
  type: "NAVIGATE";
  executionMode: UiActionExecutionMode;
  announcement?: string;
  payload: {
    path: string;
    query?: Record<string, string | number | boolean | undefined>;
  };
}

export interface ShowItemCardsUiAction {
  type: "SHOW_ITEM_CARDS";
  executionMode: UiActionExecutionMode;
  announcement?: string;
  payload: {
    items: ItemSummary[];
  };
}

export interface OpenSizeCompareUiAction {
  type: "OPEN_SIZE_COMPARE";
  executionMode: UiActionExecutionMode;
  announcement?: string;
  payload: {
    itemId: string;
    imageUrl: string | null;
    widthMm: number | null;
    depthMm: number | null;
    heightMm: number | null;
    referenceObject?: string;
  };
}

export interface FillListingFormUiAction {
  type: "FILL_LISTING_FORM";
  executionMode: UiActionExecutionMode;
  announcement?: string;
  payload: {
    title?: string;
    description?: string;
    categoryId?: number;
    basePrice?: number;
    widthMm?: number;
    depthMm?: number;
    heightMm?: number;
    imageUrls?: string[];
  };
}

export interface ConfirmActionUiAction {
  type: "CONFIRM_ACTION";
  executionMode: UiActionExecutionMode;
  announcement?: string;
  payload: {
    actionType: string;
    title: string;
    description: string;
    apiEndpoint: string;
    apiMethod: "POST" | "PATCH" | "PUT" | "DELETE";
    apiBody?: Record<string, unknown>;
  };
}

export interface ShowToastUiAction {
  type: "SHOW_TOAST";
  executionMode: UiActionExecutionMode;
  announcement?: string;
  payload: {
    message: string;
  };
}

export type UiAction =
  | NavigateUiAction
  | ShowItemCardsUiAction
  | OpenSizeCompareUiAction
  | FillListingFormUiAction
  | ConfirmActionUiAction
  | ShowToastUiAction;

export interface AiChatRequest {
  sessionId: string | null;
  message: string;
  imageUrls: string[];
  currentPath: string;
}

export interface AiChatResponse {
  sessionId: string;
  message: string;
  uiActions: UiAction[];
}