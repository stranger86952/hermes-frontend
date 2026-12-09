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

/* 商品・取引・評価 */

export type ItemVisibility = "draft" | "public" | "private" | "deleted";
export type SaleStatus = "on_sale" | "reserved" | "sold";

export interface ItemImage {
  id: string;
  itemId?: string;
  imageUrl: string;
  displayOrder: number;
  widthPx: number | null;
  heightPx: number | null;
  objectBbox?: ObjectBBox | null;
}

export interface ItemImageInput {
  imageUrl: string;
  displayOrder: number;
  widthPx?: number | null;
  heightPx?: number | null;
  objectBbox?: ObjectBBox | null;
}

/** 画像内の商品本体の範囲 (0-1000 正規化座標、左上が原点) */
export interface ObjectBBox {
  xMin: number;
  yMin: number;
  xMax: number;
  yMax: number;
}

/** サイズ推定が返した、画像ごとの商品本体の範囲 */
export interface EstimateObjectBBox extends ObjectBBox {
  imageIndex: number;
}

export interface ItemSummary {
  id: string;
  sellerId?: string;
  categoryId?: number;
  categoryName?: string | null;
  title: string;
  itemCondition?: string;
  basePrice: number;
  salePrice: number | null;
  saleStartsAt?: string | null;
  saleEndsAt?: string | null;
  visibility?: ItemVisibility;
  saleStatus: SaleStatus;
  displayStatus?: string;
  widthMm?: number | null;
  depthMm?: number | null;
  heightMm?: number | null;
  weightG?: number | null;
  sizeLabel?: string | null;
  sizeSource?: string | null;
  likeCount?: number;
  isLiked?: boolean;
  isWishlisted?: boolean;
  thumbnailUrl: string | null;
  images?: ItemImage[];
  createdAt?: string;
  updatedAt?: string;
}

export interface ItemDetail extends ItemSummary {
  sellerId: string;
  categoryId: number;
  description: string;
  itemCondition: string;
  costPrice?: number | null;
  visibility: ItemVisibility;
  sizeSource?: string | null;
  likeCount: number;
  isLiked: boolean;
  isWishlisted: boolean;
  images: ItemImage[];
  seller?: PublicUser | null;
}

export type ItemSearchMode = "sql" | "hybrid";

export interface ItemsQueryParams {
  q?: string;
  categoryId?: string | number;
  minPrice?: string | number;
  maxPrice?: string | number;
  saleStatus?: string;
  sellerId?: string;
  searchMode?: ItemSearchMode;
  sort?: string;
  cursor?: string;
}

export interface CreateItemRequest {
  title: string;
  description: string;
  categoryId: number;
  itemCondition: string;
  basePrice: number;
  visibility: Exclude<ItemVisibility, "deleted">;
  widthMm?: number | null;
  depthMm?: number | null;
  heightMm?: number | null;
  weightG?: number | null;
  sizeLabel?: string | null;
  sizeSource?: string | null;
  images: ItemImageInput[];
}

export interface UpdateItemRequest {
  title?: string;
  description?: string;
  categoryId?: number;
  itemCondition?: string;
  basePrice?: number;
  visibility?: Exclude<ItemVisibility, "deleted">;
  widthMm?: number | null;
  depthMm?: number | null;
  heightMm?: number | null;
  weightG?: number | null;
  sizeLabel?: string | null;
  sizeSource?: string | null;
  images?: ItemImageInput[];
}

export type PaymentMethod = "wallet_balance" | "mock_card";
export type ShippingStatus =
  | "pending_shipment"
  | "shipped"
  | "delivered"
  | "completed"
  | "cancelled";

export interface ShippingAddressSnapshot {
  postalCode?: string | null;
  address?: string | null;
  recipientName?: string | null;
}

export interface CreateOrderRequest {
  itemId: string;
  paymentMethod: PaymentMethod;
  pointsToUse: number;
  shippingAddress?: { postalCode: string; address: string };
  negotiationThreadId?: string;
  eventId?: string;
}

export interface OrderSummary {
  id: string;
  itemId: string;
  itemTitle?: string;
  itemThumbnailUrl?: string | null;
  buyerId: string;
  sellerId: string;
  paymentMethod: PaymentMethod;
  itemPrice: number;
  discountAmount: number;
  pointsUsed: number;
  totalPaidAmount: number;
  platformFeeRate: number;
  platformFeeAmount: number;
  sellerPayoutAmount: number;
  shippingStatus: ShippingStatus;
  shippingAddressSnapshot: ShippingAddressSnapshot | null;
  purchasedBy?: string;
  shippedAt: string | null;
  completedAt: string | null;
  createdAt: string;
  updatedAt?: string;
  item?: Partial<ItemSummary> | null;
}

export interface Review {
  id: string;
  orderId: string;
  reviewerId: string;
  revieweeId: string;
  rating: number;
  comment: string | null;
  createdAt: string;
}

export interface OrderDetail extends OrderSummary {
  buyer?: PublicUser | null;
  seller?: PublicUser | null;
  reviews?: Review[];
  hasReviewed?: boolean;
}

export interface UpdateOrderStatusRequest {
  status: "shipped" | "completed" | "cancelled";
}

export interface CreateReviewRequest {
  rating: number;
  comment?: string;
}

/* 公開コメント・いいね・ウィッシュリスト・二者間交渉・通知 */

export interface LikeResponse {
  itemId: string;
  likeCount: number;
  isLiked: boolean;
}

export interface LikeListResponse {
  items: ItemSummary[];
}

export interface ItemCommentUser {
  id: string;
  displayName: string;
  avatarUrl?: string | null;
}

export interface ItemComment {
  id: string;
  itemId: string;
  userId: string;
  author?: ItemCommentUser | null;
  user?: ItemCommentUser | null;
  displayName?: string;
  body: string;
  isDeleted?: boolean;
  createdAt: string;
}

export interface CreateCommentRequest {
  body: string;
}

export interface WishlistItem {
  id: string;
  itemId: string;
  addedBy: "user" | "agent" | string;
  agentTaskId: string | null;
  note: string | null;
  createdAt: string;
  item: ItemSummary;
}

export interface WishlistListResponse {
  items: WishlistItem[];
}

export interface AddWishlistRequest {
  itemId: string;
  note?: string;
}

export type NegotiationThreadStatus =
  | "open"
  | "agreed"
  | "closed"
  | "cancelled"
  | string;

export type NegotiationOfferStatus =
  | "none"
  | "pending"
  | "accepted"
  | "rejected"
  | null;

export type OfferDecision = "accepted" | "rejected";

export interface NegotiationItemRef {
  id: string;
  title: string;
  thumbnailUrl: string | null;
  basePrice: number;
  salePrice?: number | null;
  saleStatus: SaleStatus;
}

export interface NegotiationUserRef {
  id: string;
  displayName: string;
  avatarUrl: string | null;
}

export interface NegotiationMessage {
  id: string;
  threadId: string;
  senderId: string;
  senderType: "user" | "agent" | string;
  body: string;
  proposedPrice: number | null;
  offerStatus: NegotiationOfferStatus;
  createdAt: string;
}

export interface NegotiationThreadSummary {
  id: string;
  itemId: string;
  buyerId: string;
  sellerId: string;
  agreedPrice: number | null;
  status: NegotiationThreadStatus;
  item: NegotiationItemRef;
  counterparty: NegotiationUserRef;
  latestMessage: NegotiationMessage | null;
  createdAt?: string;
  updatedAt?: string;
}

export interface NegotiationThreadListResponse {
  items: NegotiationThreadSummary[];
}

export interface NegotiationThreadDetail {
  id: string;
  itemId: string;
  buyerId: string;
  sellerId: string;
  agreedPrice: number | null;
  status: NegotiationThreadStatus;
  item: NegotiationItemRef;
  buyer?: NegotiationUserRef | null;
  seller?: NegotiationUserRef | null;
  counterparty?: NegotiationUserRef | null;
  createdAt?: string;
  updatedAt?: string;
}

export interface NegotiationMessagesResponse {
  thread: NegotiationThreadDetail;
  items: NegotiationMessage[];
}

export interface SendNegotiationMessageRequest {
  body: string;
  proposedPrice?: number;
}

export interface RespondOfferRequest {
  decision: OfferDecision;
}

export interface RespondOfferResponse {
  thread: NegotiationThreadDetail;
  message: NegotiationMessage;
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

export interface NotificationListResponse {
  items: NotificationItem[];
  unreadCount: number;
}

export interface MarkNotificationReadResponse {
  ok: boolean;
  notification: NotificationItem;
  unreadCount: number;
}

/* AI単一窓口・サイズ推定・サイズ比較・AI設定 */

export type CompareReferenceObject =
  | "a4_paper"
  | "clear_file"
  | "ruler_15cm"
  | "smartphone"
  | "pet_bottle_500ml"
  | "credit_card";

export interface AiSettings {
  customInstructions: string | null;
  defaultCompareObject: CompareReferenceObject | string;
  allowAutoWishlist: boolean;
  allowAutoNegotiation: boolean;
  allowAutoPurchase: boolean;
  maxAutoPurchasePrice: number | null;
}

export interface UpdateAiSettingsRequest {
  customInstructions?: string | null;
  defaultCompareObject?: CompareReferenceObject;
  allowAutoWishlist?: boolean;
  allowAutoNegotiation?: boolean;
  allowAutoPurchase?: boolean;
  maxAutoPurchasePrice?: number | null;
}

export interface AiSession {
  id: string;
  userId?: string;
  title: string | null;
  createdAt: string;
  updatedAt?: string;
}

export interface AiMessage {
  id: string;
  sessionId?: string;
  role: "user" | "assistant" | string;
  content: string;
  attachedImageUrls?: string[] | null;
  uiAction?: UiAction | UiAction[] | null;
  uiActions?: UiAction[] | null;
  createdAt: string;
}

export interface EstimateSizeRequest {
  imageUrls: string[];
  title?: string;
  description?: string;
  categoryId?: number;
}

export interface EstimateSizeResponse {
  widthMm: number | null;
  depthMm: number | null;
  heightMm: number | null;
  weightG: number | null;
  sizeLabel: string | null;
  sizeSource?: string | null;
  suggestedTitle?: string | null;
  suggestedDescription?: string | null;
  suggestedCategoryId?: number | null;
  suggestedBasePrice?: number | null;
  reasoning?: string | null;
  objectBboxes?: EstimateObjectBBox[] | null;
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
    itemId?: string;
    title?: string;
    imageUrl: string | null;
    widthMm: number | null;
    depthMm: number | null;
    heightMm: number | null;
    referenceObject?: CompareReferenceObject | string | null;
  };
}

export interface FillListingFormUiAction {
  type: "FILL_LISTING_FORM";
  executionMode: UiActionExecutionMode;
  announcement?: string;
  payload: {
    title?: string;
    description?: string;
    categoryId?: number | null;
    itemCondition?: string;
    basePrice?: number | null;
    widthMm?: number | null;
    depthMm?: number | null;
    heightMm?: number | null;
    weightG?: number | null;
    sizeLabel?: string | null;
    sizeSource?: string | null;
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
    apiEndpoint?: string;
    apiMethod?: "POST" | "PATCH" | "PUT" | "DELETE";
    apiBody?: Record<string, unknown>;
    itemId?: string;
    proposedPrice?: number;
    body?: string;
    message?: string;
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

export interface SetAssistantDisplayUiAction {
  type: "SET_ASSISTANT_DISPLAY";
  executionMode: UiActionExecutionMode;
  announcement?: string;
  payload: {
    mode: "full" | "panel";
  };
}

export type UiAction =
  | NavigateUiAction
  | ShowItemCardsUiAction
  | OpenSizeCompareUiAction
  | FillListingFormUiAction
  | ConfirmActionUiAction
  | ShowToastUiAction
  | SetAssistantDisplayUiAction;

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

/* 自律エージェントタスク・実行履歴 */

export type AgentActionMode =
  | "notify"
  | "wishlist"
  | "negotiate"
  | "auto_purchase"
  | "purchase"
  | string;

export interface AgentFilterConditions {
  categoryId?: number | null;
  minPrice?: number | null;
  maxPrice?: number | null;
  maxWidthMm?: number | null;
  maxDepthMm?: number | null;
  maxHeightMm?: number | null;
  itemConditions?: string[] | null;
}

export interface AgentActionTakenDetail {
  type?: string;
  action?: string;
  itemId?: string;
  itemTitle?: string;
  title?: string;
  message?: string;
  detail?: string;
  summary?: string;
  status?: string;
  proposedPrice?: number | null;
  price?: number | null;
}

export type AgentActionTaken = string | AgentActionTakenDetail;

export interface AgentExecutionLog {
  id: string;
  agentTaskId: string;
  status: string;
  matchedItemIds: string[] | null;
  actionsTaken: AgentActionTaken[] | null;
  summary: string | null;
  executedAt: string;
}

export interface AgentTask {
  id: string;
  userId?: string;
  name: string;
  searchQuery: string;
  filterConditions: AgentFilterConditions | null;
  actionMode: AgentActionMode;
  targetNegotiationPrice: number | null;
  intervalMinutes: number;
  isActive: boolean;
  lastRunAt: string | null;
  nextRunAt: string | null;
  lastSummary?: string | null;
  latestLog?: AgentExecutionLog | null;
  createdAt?: string;
  updatedAt?: string;
}

export interface CreateAgentTaskRequest {
  name: string;
  searchQuery: string;
  filterConditions?: AgentFilterConditions | null;
  actionMode: AgentActionMode;
  targetNegotiationPrice?: number | null;
  intervalMinutes: number;
  isActive?: boolean;
}

export interface UpdateAgentTaskRequest {
  name?: string;
  searchQuery?: string;
  filterConditions?: AgentFilterConditions | null;
  actionMode?: AgentActionMode;
  targetNegotiationPrice?: number | null;
  intervalMinutes?: number;
  isActive?: boolean;
}

/* イベント・ポイント・友達招待・購入プレビュー */

export interface EventParsedConditions {
  pointMultiplier?: number | null;
  minItemPrice?: number | null;
  categoryId?: number | null;
  [key: string]: unknown;
}

export interface Event {
  id: string;
  title: string;
  eventType: string;
  description: string | null;
  discountRate: number | null;
  bonusPoints: number | null;
  pointMultiplier?: number | null;
  conditions?: Record<string, unknown> | null;
  parsedConditions?: EventParsedConditions | null;
  startsAt: string;
  endsAt: string;
  isActive: boolean;
  isCurrentlyActive: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export interface EventListResponse {
  items: Event[];
  nextCursor?: string | null;
}

export interface WalletTransaction {
  id: string;
  userId?: string;
  currencyType: "points" | "balance" | string;
  amountDelta: number;
  reason: string;
  reasonLabel?: string | null;
  orderId: string | null;
  eventId: string | null;
  eventTitle?: string | null;
  createdAt: string;
}

export interface WalletTransactionListResponse {
  items: WalletTransaction[];
  nextCursor: string | null;
}

export interface PointsSummaryResponse {
  points: number;
  balance: number;
  rewardRatePercent: number;
  activePointMultiplier: number;
  items: WalletTransaction[];
  nextCursor: string | null;
}

export interface ReferralItem {
  id: string;
  inviteeId?: string;
  inviteeDisplayName: string;
  rewardGranted: boolean;
  rewardPoints: number;
  createdAt: string;
}

export interface ReferralSummaryResponse {
  inviteCode: string;
  inviterRewardPoints: number;
  inviteeRewardPoints: number;
  invitedCount: number;
  totalEarnedPoints: number;
  referrals: ReferralItem[];
}

export interface OrderPreviewRequest {
  itemId: string;
  pointsToUse?: number;
  negotiationThreadId?: string;
  eventId?: string;
}

export interface OrderPreviewResponse {
  itemPrice: number;
  discountAmount: number;
  pointsUsed: number;
  totalPaidAmount: number;
  estimatedRewardPoints?: number;
  appliedEvent?: Event | null;
  appliedEventId?: string | null;
  priceSource?: "negotiation" | "seller_sale" | "base";
  isSellerSaleApplied?: boolean;
  salePrice?: number | null;
  saleEndsAt?: string | null;
}

/* 出品者セール・運営問い合わせ */

export interface SetItemSalePayload {
  salePrice?: number;
  discountPercent?: number;
  startsAt?: string;
  endsAt: string;
}

export type SupportTicketCategory =
  | "bug"
  | "transaction"
  | "report_item"
  | "other";

export type SupportTicketStatus =
  | "open"
  | "in_progress"
  | "resolved"
  | "closed";

export interface SupportMessage {
  id: string;
  ticketId: string;
  senderId: string;
  senderRole: "user" | "admin" | "system";
  senderDisplayName: string;
  body: string;
  createdAt: string;
}

export interface SupportTicketSummary {
  id: string;
  userId: string;
  category: SupportTicketCategory;
  subject: string;
  status: SupportTicketStatus;
  relatedItemId: string | null;
  relatedItemTitle: string | null;
  relatedOrderId: string | null;
  messageCount: number;
  latestMessagePreview: string;
  createdAt: string;
  updatedAt: string;
}

export interface SupportTicketDetail {
  id: string;
  userId: string;
  category: SupportTicketCategory;
  subject: string;
  status: SupportTicketStatus;
  relatedItemId: string | null;
  relatedItemTitle: string | null;
  relatedOrderId: string | null;
  messages: SupportMessage[];
  createdAt: string;
  updatedAt: string;
}

export interface SupportTicketListResponse {
  items: SupportTicketSummary[];
  nextCursor: string | null;
}

export interface CreateSupportTicketPayload {
  category?: SupportTicketCategory;
  subject: string;
  body: string;
  relatedItemId?: string;
  relatedOrderId?: string;
}

export interface CreateSupportMessagePayload {
  body: string;
}