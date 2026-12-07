// File: src/pages/ItemFormPage.tsx
import { useEffect, useMemo, useState } from "react";
import type { CSSProperties, ChangeEvent, FormEvent } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { Button } from "../components/ui/Button";
import {
  ChevronLeftIcon,
  ChevronRightIcon,
  RulerIcon,
  TrashIcon,
  UploadIcon,
} from "../components/ui/Icons";
import { Input, Textarea } from "../components/ui/Input";
import { ImageCropModal } from "../components/items/ImageCropModal";
import { LoadingState, Spinner } from "../components/ui/Spinner";
import { useAuth } from "../contexts/AuthContext";
import { useListingDraft } from "../contexts/ListingDraftContext";
import { useUiActions } from "../contexts/UiActionContext";
import { apiClient, isApiClientError } from "../lib/apiClient";
import { useStagedStatus } from "../hooks/useStagedStatus";
import { ITEM_CONDITION_OPTIONS } from "../lib/formatters";
import { compressImageForUpload } from "../lib/imageCompressor";
import {
  createItem,
  fetchCategories,
  fetchItemDetail,
  updateItem,
} from "../lib/phase2Api";
import { estimateItemSize } from "../lib/phase4Api";
import type {
  Category,
  CreateItemRequest,
  ItemVisibility,
  ObjectBBox,
} from "../types/api";
import "./ItemFormPage.css";
import "./ItemFormPageAi.css";

const MAX_IMAGES = 10;

interface UploadedImageDraft {
  key: string;
  imageUrl: string;
  widthPx: number | null;
  heightPx: number | null;
  objectBbox?: ObjectBBox | null;
  // その場でアップロードした画像は元ファイルを保持し、トリミング編集に使う
  file?: File;
}

// AI推定範囲 (0-1000) を画像タイル上の絶対配置スタイルへ変換する。
// タイルは aspect-ratio 4/5 + object-fit: cover で表示されるため、
// まず画像の可視範囲 (cover で切り取られる分) を求めてから対応付ける。
function bboxOverlayStyle(img: UploadedImageDraft): CSSProperties {
  const bb = img.objectBbox;
  if (!bb) {
    return { display: "none" };
  }
  let visX = 0;
  let visY = 0;
  let visW = 1;
  let visH = 1;
  if (img.widthPx && img.heightPx) {
    const imgAspect = img.widthPx / img.heightPx;
    const frameAspect = 4 / 5;
    if (imgAspect > frameAspect) {
      visW = frameAspect / imgAspect;
      visX = (1 - visW) / 2;
    } else if (imgAspect < frameAspect) {
      visH = imgAspect / frameAspect;
      visY = (1 - visH) / 2;
    }
  }
  const toX = (v: number) => ((v / 1000 - visX) / visW) * 100;
  const toY = (v: number) => ((v / 1000 - visY) / visH) * 100;
  const left = toX(bb.xMin);
  const top = toY(bb.yMin);
  return {
    left: `${left}%`,
    top: `${top}%`,
    width: `${toX(bb.xMax) - left}%`,
    height: `${toY(bb.yMax) - top}%`,
  };
}

interface ItemFormState {
  title: string;
  description: string;
  categoryId: string;
  itemCondition: string;
  basePrice: string;
  visibility: Exclude<ItemVisibility, "deleted">;
  widthMm: string;
  depthMm: string;
  heightMm: string;
  weightG: string;
  sizeLabel: string;
  sizeSource: string | null;
}

const INITIAL_FORM: ItemFormState = {
  title: "",
  description: "",
  categoryId: "",
  itemCondition: "",
  basePrice: "",
  visibility: "public",
  widthMm: "",
  depthMm: "",
  heightMm: "",
  weightG: "",
  sizeLabel: "",
  sizeSource: null,
};

function parseOptionalInt(value: string): number | null {
  const trimmed = value.trim();
  if (!trimmed) {
    return null;
  }
  const num = Number(trimmed);
  return Number.isFinite(num) && num >= 0 ? Math.round(num) : null;
}

export interface ItemFormPageProps {
  mode: "create" | "edit";
}

export function ItemFormPage({ mode }: ItemFormPageProps) {
  const { itemId } = useParams<{ itemId: string }>();
  const { user } = useAuth();
  const { showToast } = useUiActions();
  const { draft, clearListingDraft } = useListingDraft();
  const navigate = useNavigate();

  const [categories, setCategories] = useState<Category[]>([]);
  const [form, setForm] = useState<ItemFormState>(INITIAL_FORM);
  const [images, setImages] = useState<UploadedImageDraft[]>([]);
  const [isLoadingPage, setIsLoadingPage] = useState(mode === "edit");
  const [forbiddenMessage, setForbiddenMessage] = useState<string | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState<{
    done: number;
    total: number;
  } | null>(null);
  const [isEstimatingSize, setIsEstimatingSize] = useState(false);
  const estimateStatus = useStagedStatus(isEstimatingSize, [
    "写真を読み取っています...",
    "寸法と重量を推定しています...",
    "結果をフォームへ入力しています...",
  ]);
  const [sizeReasoning, setSizeReasoning] = useState<string | null>(null);
  const [draftAppliedNotice, setDraftAppliedNotice] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [cropIndex, setCropIndex] = useState<number | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  const showFormError = (message: string) => {
    setErrorMessage(message);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  useEffect(() => {
    const controller = new AbortController();
    fetchCategories(controller.signal)
      .then((list) => {
        setCategories(list);
      })
      .catch(() => {});
    return () => controller.abort();
  }, [mode]);

  useEffect(() => {
    if (mode !== "edit") {
      setForbiddenMessage(null);
      setIsLoadingPage(false);
      return;
    }

    if (!itemId) {
      setForbiddenMessage("編集対象の商品IDが見つかりません。");
      setIsLoadingPage(false);
      return;
    }

    const controller = new AbortController();

    const loadItem = async () => {
      setIsLoadingPage(true);
      setErrorMessage(null);
      setForbiddenMessage(null);
      setSizeReasoning(null);
      try {
        const detail = await fetchItemDetail(itemId, controller.signal);
        if (user && detail.sellerId !== user.id) {
          setForbiddenMessage("この商品を編集する権限がありません。");
          return;
        }
        setForm({
          title: detail.title,
          description: detail.description,
          categoryId: String(detail.categoryId),
          itemCondition: detail.itemCondition || "",
          basePrice: String(detail.basePrice),
          visibility:
            detail.visibility === "deleted" ? "private" : detail.visibility,
          widthMm: detail.widthMm ? String(detail.widthMm) : "",
          depthMm: detail.depthMm ? String(detail.depthMm) : "",
          heightMm: detail.heightMm ? String(detail.heightMm) : "",
          weightG: detail.weightG ? String(detail.weightG) : "",
          sizeLabel: detail.sizeLabel ?? "",
          sizeSource: detail.sizeSource ?? null,
        });
        const sorted = [...(detail.images ?? [])].sort(
          (a, b) => a.displayOrder - b.displayOrder,
        );
        setImages(
          sorted.map((img, index) => ({
            key: img.id || `img_${index}_${img.imageUrl}`,
            imageUrl: img.imageUrl,
            widthPx: img.widthPx,
            heightPx: img.heightPx,
            objectBbox: img.objectBbox ?? null,
          })),
        );
      } catch (err) {
        if (err instanceof DOMException && err.name === "AbortError") {
          return;
        }
        setForbiddenMessage(
          isApiClientError(err)
            ? err.message
            : "商品情報の読み込みに失敗しました。",
        );
      } finally {
        if (!controller.signal.aborted) {
          setIsLoadingPage(false);
        }
      }
    };

    void loadItem();
    return () => controller.abort();
  }, [itemId, mode, user]);

  // AI窓口（FILL_LISTING_FORM）からの下書きデータを自動反映してクリア
  useEffect(() => {
    if (mode !== "create" || !draft) {
      return;
    }

    setForm((prev) => ({
      ...prev,
      title: draft.title ?? prev.title,
      description: draft.description ?? prev.description,
      categoryId:
        draft.categoryId !== undefined && draft.categoryId !== null
          ? String(draft.categoryId)
          : prev.categoryId,
      itemCondition: draft.itemCondition ?? prev.itemCondition,
      basePrice:
        draft.basePrice !== undefined && draft.basePrice !== null
          ? String(draft.basePrice)
          : prev.basePrice,
      widthMm:
        draft.widthMm !== undefined && draft.widthMm !== null
          ? String(draft.widthMm)
          : prev.widthMm,
      depthMm:
        draft.depthMm !== undefined && draft.depthMm !== null
          ? String(draft.depthMm)
          : prev.depthMm,
      heightMm:
        draft.heightMm !== undefined && draft.heightMm !== null
          ? String(draft.heightMm)
          : prev.heightMm,
      weightG:
        draft.weightG !== undefined && draft.weightG !== null
          ? String(draft.weightG)
          : prev.weightG,
      sizeLabel: draft.sizeLabel ?? prev.sizeLabel,
      sizeSource:
        draft.sizeSource ??
        (draft.widthMm || draft.depthMm || draft.heightMm
          ? "ai_estimated"
          : prev.sizeSource),
    }));

    if (Array.isArray(draft.imageUrls) && draft.imageUrls.length > 0) {
      setImages(
        draft.imageUrls.slice(0, MAX_IMAGES).map((url, idx) => ({
          key: `draft_${Date.now()}_${idx}`,
          imageUrl: url,
          widthPx: null,
          heightPx: null,
        })),
      );
    }

    setDraftAppliedNotice(true);
    clearListingDraft();
  }, [mode, draft, clearListingDraft]);

  const categoryGroups = useMemo(() => {
    const sorted = [...categories].sort(
      (a, b) => a.displayOrder - b.displayOrder || a.id - b.id,
    );
    const parents = sorted.filter((cat) => cat.parentId === null);
    const parentIds = new Set(parents.map((p) => p.id));
    return {
      groups: parents.map((parent) => ({
        parent,
        children: sorted.filter((cat) => cat.parentId === parent.id),
      })),
      orphans: sorted.filter(
        (cat) => cat.parentId !== null && !parentIds.has(cat.parentId),
      ),
    };
  }, [categories]);

  const handleSelectFiles = async (event: ChangeEvent<HTMLInputElement>) => {
    const selectedFiles = Array.from(event.target.files ?? []);
    event.target.value = "";
    if (selectedFiles.length === 0) {
      return;
    }

    const remaining = MAX_IMAGES - images.length;
    if (remaining <= 0) {
      showFormError(`画像は最大${MAX_IMAGES}枚まで登録できます。`);
      return;
    }

    const files = selectedFiles.slice(0, remaining);
    if (selectedFiles.length > remaining) {
      showToast(`上限（${MAX_IMAGES}枚）までの画像を取り込みます。`);
    }

    setErrorMessage(null);
    setIsUploading(true);
    setUploadProgress({ done: 0, total: files.length });
    try {
      const uploadedList: UploadedImageDraft[] = [];
      for (const file of files) {
        const compressed = await compressImageForUpload(file);
        const uploaded = await apiClient.uploadImage(compressed);
        uploadedList.push({
          key: `img_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
          imageUrl: uploaded.imageUrl,
          widthPx: uploaded.widthPx,
          heightPx: uploaded.heightPx,
          file: compressed,
        });
        setUploadProgress({
          done: uploadedList.length,
          total: files.length,
        });
      }
      setImages((prev) => [...prev, ...uploadedList]);
    } catch (err) {
      showFormError(
        isApiClientError(err)
          ? err.message
          : "画像のアップロードに失敗しました。",
      );
    } finally {
      setIsUploading(false);
      setUploadProgress(null);
    }
  };

  const handleEstimateSize = async () => {
    if (images.length === 0 || isEstimatingSize) {
      return;
    }

    setErrorMessage(null);
    setIsEstimatingSize(true);
    try {
      const parsedCategoryId = Number(form.categoryId);
      const res = await estimateItemSize({
        imageUrls: images.map((img) => img.imageUrl),
        title: form.title.trim() || undefined,
        description: form.description.trim() || undefined,
        categoryId:
          Number.isInteger(parsedCategoryId) && parsedCategoryId > 0
            ? parsedCategoryId
            : undefined,
      });

      setForm((prev) => ({
        ...prev,
        title:
          prev.title.trim() === "" && res.suggestedTitle
            ? res.suggestedTitle
            : prev.title,
        description:
          prev.description.trim() === "" && res.suggestedDescription
            ? res.suggestedDescription
            : prev.description,
        categoryId:
          prev.categoryId === "" && res.suggestedCategoryId
            ? String(res.suggestedCategoryId)
            : prev.categoryId,
        basePrice:
          prev.basePrice.trim() === "" && res.suggestedBasePrice
            ? String(res.suggestedBasePrice)
            : prev.basePrice,
        widthMm:
          res.widthMm !== null && res.widthMm !== undefined
            ? String(res.widthMm)
            : prev.widthMm,
        depthMm:
          res.depthMm !== null && res.depthMm !== undefined
            ? String(res.depthMm)
            : prev.depthMm,
        heightMm:
          res.heightMm !== null && res.heightMm !== undefined
            ? String(res.heightMm)
            : prev.heightMm,
        weightG:
          res.weightG !== null && res.weightG !== undefined
            ? String(res.weightG)
            : prev.weightG,
        sizeLabel: res.sizeLabel ?? prev.sizeLabel,
        sizeSource: "ai_estimated",
      }));

      setSizeReasoning(res.reasoning ?? null);
      // 推定が返した商品本体の範囲を、対応する画像に紐付けて保持する。
      // 以後の出品・更新で object_bbox として保存され、推定範囲の
      // 表示に使われる。imageIndex は送信した画像の並び順に対応する。
      if (res.objectBboxes && res.objectBboxes.length > 0) {
        const byIndex = new Map(
          res.objectBboxes.map((bb) => [bb.imageIndex, bb] as const),
        );
        setImages((prev) =>
          prev.map((img, idx) => {
            const bb = byIndex.get(idx);
            return bb
              ? {
                  ...img,
                  objectBbox: {
                    xMin: bb.xMin,
                    yMin: bb.yMin,
                    xMax: bb.xMax,
                    yMax: bb.yMax,
                  },
                }
              : img;
          }),
        );
      }
      showToast("写真からサイズ情報を推定して反映しました。", "success");
    } catch (err) {
      showFormError(
        isApiClientError(err)
          ? err.message
          : "サイズの推定に失敗しました。時間をおいてお試しください。",
      );
    } finally {
      setIsEstimatingSize(false);
    }
  };

  const handleMoveImage = (index: number, delta: -1 | 1) => {
    setImages((prev) => {
      const targetIndex = index + delta;
      if (targetIndex < 0 || targetIndex >= prev.length) {
        return prev;
      }
      const next = [...prev];
      const [moved] = next.splice(index, 1);
      next.splice(targetIndex, 0, moved);
      return next;
    });
  };

  const handleRemoveImage = (index: number) => {
    setImages((prev) => prev.filter((_, idx) => idx !== index));
  };

  const handleCropApply = async (file: File) => {
    if (cropIndex === null) {
      return;
    }
    const targetIndex = cropIndex;
    try {
      const uploaded = await apiClient.uploadImage(file);
      setImages((prev) =>
        prev.map((img, idx) =>
          idx === targetIndex
            ? {
                ...img,
                imageUrl: uploaded.imageUrl,
                widthPx: uploaded.widthPx,
                heightPx: uploaded.heightPx,
                // 切り抜きで画像が変わると範囲の座標が対応しなくなるため破棄する
                objectBbox: null,
                file,
              }
            : img,
        ),
      );
      setCropIndex(null);
      showToast("画像を切り抜いて差し替えました。", "success");
    } catch (err) {
      showToast(
        isApiClientError(err)
          ? err.message
          : "切り抜いた画像のアップロードに失敗しました。",
        "danger",
      );
    }
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setErrorMessage(null);
    setFieldErrors({});

    const parsedCategoryId = Number(form.categoryId);
    const parsedPrice = Number(form.basePrice);

    // すべての入力エラーを集めて項目別に表示する (1件ずつ止めない)
    const errors: Record<string, string> = {};
    if (form.visibility === "public" && images.length === 0) {
      errors.images =
        "公開して出品する場合は、商品画像を1枚以上登録してください。";
    }
    if (!form.title.trim()) {
      errors.title = "商品名を入力してください。";
    }
    if (!form.description.trim()) {
      errors.description = "商品の説明を入力してください。";
    }
    if (!Number.isInteger(parsedCategoryId) || parsedCategoryId <= 0) {
      errors.categoryId = "カテゴリを選択してください。";
    }
    if (!form.itemCondition) {
      errors.itemCondition = "商品の状態を選択してください。";
    }
    if (!Number.isFinite(parsedPrice) || parsedPrice < 100) {
      errors.basePrice = "価格は100円以上の整数で入力してください。";
    }
    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      showFormError("入力内容を確認してください。");
      return;
    }

    const payload: CreateItemRequest = {
      title: form.title.trim(),
      description: form.description.trim(),
      categoryId: parsedCategoryId,
      itemCondition: form.itemCondition,
      basePrice: Math.round(parsedPrice),
      visibility: form.visibility,
      widthMm: parseOptionalInt(form.widthMm),
      depthMm: parseOptionalInt(form.depthMm),
      heightMm: parseOptionalInt(form.heightMm),
      weightG: parseOptionalInt(form.weightG),
      sizeLabel: form.sizeLabel.trim() || null,
      sizeSource: form.sizeSource,
      images: images.map((img, idx) => ({
        imageUrl: img.imageUrl,
        displayOrder: idx,
        widthPx: img.widthPx,
        heightPx: img.heightPx,
        objectBbox: img.objectBbox ?? null,
      })),
    };

    setIsSubmitting(true);
    try {
      const saved =
        mode === "create"
          ? await createItem(payload)
          : await updateItem(itemId!, payload);

      showToast(
        mode === "create" ? "商品を出品しました。" : "商品情報を更新しました。",
        "success",
      );
      navigate(`/items/${saved.id}`, { replace: true });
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
      showFormError(
        isApiClientError(err) ? err.message : "商品の保存に失敗しました。",
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  if (isLoadingPage) {
    return <LoadingState message="商品情報を読み込んでいます..." />;
  }

  if (forbiddenMessage) {
    return (
      <section className="item-detail-error">
        <h1 className="item-detail-error__title">編集画面を開けません</h1>
        <p className="item-detail-error__desc">{forbiddenMessage}</p>
        <Link to="/items">
          <Button variant="secondary" size="sm">
            商品一覧へ戻る
          </Button>
        </Link>
      </section>
    );
  }

  return (
    <div className="item-form-page">
      <header>
        <h1 className="item-form-header__title">
          {mode === "create" ? "商品を出品する" : "商品を編集する"}
        </h1>
        <p className="item-form-header__desc">
          「必須」の項目を入力して登録します。下書き・非公開で保存する場合は画像を後から追加できます。
        </p>
      </header>

      <form className="item-form" onSubmit={handleSubmit} noValidate>
        {draftAppliedNotice ? (
          <div className="item-form-draft-notice" role="status">
            アシスタントが作成した下書きをフォームへ反映しました。内容を確認・調整して登録してください。
          </div>
        ) : null}

        {errorMessage ? (
          <div className="item-form-error" role="alert">
            <p className="item-form-error__title">{errorMessage}</p>
            {Object.keys(fieldErrors).length > 0 ? (
              <ul className="item-form-error__list">
                {Object.entries(fieldErrors).map(([key, message]) => (
                  <li key={key}>{message}</li>
                ))}
              </ul>
            ) : null}
          </div>
        ) : null}

        <section className="item-form-section">
          <div className="item-form-section__head">
            <div>
              <h2 className="item-form-section__title">
                <span>
                  商品画像（
                  <span className="tabular-nums">
                    {images.length}/{MAX_IMAGES}
                  </span>
                  枚）
                </span>
                {form.visibility === "public" ? (
                  <span className="ui-field__required">必須</span>
                ) : (
                  <span className="ui-field__optional">下書き時は任意</span>
                )}
              </h2>
              <p className="item-form-section__desc">
                1枚目の画像が一覧の表紙になります。JPEG・PNG・WebPに対応しています。
              </p>
            </div>
          </div>

          <div className="item-upload-zone">
            <span className="item-upload-zone__text">
              長辺1600px以内・3MB以下へ自動圧縮してアップロードします。
            </span>
            <label className="item-upload-trigger">
              {isUploading ? (
                <>
                  <Spinner size="sm" label="アップロード中" />
                  <span>アップロード中...</span>
                </>
              ) : (
                <>
                  <UploadIcon size={14} />
                  <span>画像を追加</span>
                </>
              )}
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                multiple
                className="sr-only"
                disabled={isUploading || images.length >= MAX_IMAGES}
                onChange={(event) => void handleSelectFiles(event)}
              />
            </label>
          </div>

          {uploadProgress ? (
            <p className="item-upload-progress" role="status">
              画像をアップロードしています（
              <span className="tabular-nums">
                {uploadProgress.done}/{uploadProgress.total}
              </span>{" "}
              枚完了）
            </p>
          ) : null}
          {fieldErrors.images ? (
            <span className="ui-field__error" role="alert">
              {fieldErrors.images}
            </span>
          ) : null}

          {images.length > 0 ? (
            <div className="item-image-grid">
              {images.map((img, index) => (
                <div key={img.key} className="item-image-tile">
                  <div
                    className="item-image-tile__frame item-image-tile__frame--button"
                    onClick={() => setCropIndex(index)}
                    title="クリックして切り抜き"
                  >
                    <img src={img.imageUrl} alt={`商品画像 ${index + 1}`} />
                    {img.objectBbox ? (
                      <span
                        className="item-image-tile__bbox"
                        style={bboxOverlayStyle(img)}
                        aria-hidden="true"
                      >
                        <span className="item-image-tile__bbox-label">
                          AI推定範囲
                        </span>
                      </span>
                    ) : null}
                    {index === 0 ? (
                      <span className="item-image-tile__badge">表紙</span>
                    ) : null}
                  </div>
                  <div className="item-image-tile__controls">
                    <button
                      type="button"
                      className="item-image-tile__btn"
                      disabled={index === 0}
                      onClick={() => handleMoveImage(index, -1)}
                      aria-label="前へ移動"
                    >
                      <ChevronLeftIcon size={13} />
                    </button>
                    <button
                      type="button"
                      className="item-image-tile__btn"
                      disabled={index === images.length - 1}
                      onClick={() => handleMoveImage(index, 1)}
                      aria-label="後ろへ移動"
                    >
                      <ChevronRightIcon size={13} />
                    </button>
                    <button
                      type="button"
                      className="item-image-tile__btn item-image-tile__btn--danger"
                      onClick={() => handleRemoveImage(index)}
                      aria-label="画像を削除"
                    >
                      <TrashIcon size={13} />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          ) : null}

        </section>

        <section className="item-form-section">
          <div className="item-form-section__head">
            <div>
              <h2 className="item-form-section__title">基本情報</h2>
              <p className="item-form-section__desc">
                商品名・カテゴリ・状態・詳しい説明を入力してください。
              </p>
            </div>
          </div>

          <Input
            label="商品名"
            type="text"
            value={form.title}
            onChange={(event) =>
              setForm({ ...form, title: event.target.value })
            }
            placeholder="例: チャート式 基礎からの数学I+A 解答編付き"
            error={fieldErrors.title}
            required
          />

          <div className="item-form-grid-2">
            <div className="item-form-select-field">
              <label
                htmlFor="item-category"
                className="item-form-select-field__label"
              >
                <span>カテゴリ</span>
                <span className="ui-field__required">必須</span>
              </label>
              <select
                id="item-category"
                className="item-form-select"
                value={form.categoryId}
                onChange={(event) =>
                  setForm({ ...form, categoryId: event.target.value })
                }
                required
              >
                <option value="">選択してください</option>
                {categoryGroups.groups.map(({ parent, children }) =>
                  children.length > 0 ? (
                    <optgroup key={parent.id} label={parent.name}>
                      <option value={String(parent.id)}>
                        {parent.name}（全般）
                      </option>
                      {children.map((child) => (
                        <option key={child.id} value={String(child.id)}>
                          {child.name}
                        </option>
                      ))}
                    </optgroup>
                  ) : (
                    <option key={parent.id} value={String(parent.id)}>
                      {parent.name}
                    </option>
                  ),
                )}
                {categoryGroups.orphans.map((cat) => (
                  <option key={cat.id} value={String(cat.id)}>
                    {cat.name}
                  </option>
                ))}
              </select>
              {fieldErrors.categoryId ? (
                <span className="ui-field__error" role="alert">
                  {fieldErrors.categoryId}
                </span>
              ) : null}
            </div>

            <div className="item-form-select-field">
              <label
                htmlFor="item-condition"
                className="item-form-select-field__label"
              >
                <span>商品の状態</span>
                <span className="ui-field__required">必須</span>
              </label>
              <select
                id="item-condition"
                className="item-form-select"
                value={form.itemCondition}
                onChange={(event) =>
                  setForm({ ...form, itemCondition: event.target.value })
                }
                required
              >
                <option value="">選択してください</option>
                {ITEM_CONDITION_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
              {fieldErrors.itemCondition ? (
                <span className="ui-field__error" role="alert">
                  {fieldErrors.itemCondition}
                </span>
              ) : null}
            </div>
          </div>

          <Textarea
            label="商品の説明"
            value={form.description}
            onChange={(event) =>
              setForm({ ...form, description: event.target.value })
            }
            placeholder="使用感、付属品、購入時期などを記載してください。"
            error={fieldErrors.description}
            required
          />
        </section>

        <section className="item-form-section">
          <div className="item-form-section__head">
            <div>
              <h2 className="item-form-section__title">
                <span>サイズ・重量情報</span>
                <span className="ui-field__optional">任意</span>
                {form.sizeSource === "ai_estimated" ? (
                  <span className="item-form-ai-badge">写真から自動推定</span>
                ) : null}
              </h2>
              <p className="item-form-section__desc">
                寸法（mm）や重量を入力すると購入者が実寸比較で確認しやすくなります。
              </p>
            </div>
          </div>

          <div className="item-form-ai-bar">
            <span className="item-form-ai-badge">AI推定</span>
            <span className="item-form-ai-bar__text">
              写真からこのセクションの寸法・重量と、説明文の候補を自動入力します。
            </span>
            <Button
              variant="secondary"
              size="sm"
              isLoading={isEstimatingSize}
              loadingLabel="サイズを推定中..."
              disabled={images.length === 0 || isUploading}
              onClick={() => void handleEstimateSize()}
            >
              <RulerIcon size={14} />
              <span>写真からサイズを推定する</span>
            </Button>
          </div>

          <div className="item-form-grid-3">
            <Input
              label="幅 (mm)"
              optionalLabel="任意"
              type="number"
              min={0}
              tabularNums
              value={form.widthMm}
              onChange={(event) =>
                setForm({
                  ...form,
                  widthMm: event.target.value,
                  sizeSource: "manual",
                })
              }
              placeholder="148"
            />
            <Input
              label="奥行・厚み (mm)"
              optionalLabel="任意"
              type="number"
              min={0}
              tabularNums
              value={form.depthMm}
              onChange={(event) =>
                setForm({
                  ...form,
                  depthMm: event.target.value,
                  sizeSource: "manual",
                })
              }
              placeholder="28"
            />
            <Input
              label="高さ (mm)"
              optionalLabel="任意"
              type="number"
              min={0}
              tabularNums
              value={form.heightMm}
              onChange={(event) =>
                setForm({
                  ...form,
                  heightMm: event.target.value,
                  sizeSource: "manual",
                })
              }
              placeholder="210"
            />
          </div>

          <div className="item-form-grid-2">
            <Input
              label="重量 (g)"
              optionalLabel="任意"
              type="number"
              min={0}
              tabularNums
              value={form.weightG}
              onChange={(event) =>
                setForm({ ...form, weightG: event.target.value })
              }
              placeholder="450"
            />
            <Input
              label="サイズ表記"
              optionalLabel="任意"
              type="text"
              value={form.sizeLabel}
              onChange={(event) =>
                setForm({ ...form, sizeLabel: event.target.value })
              }
              placeholder="例: A5判 / Mサイズ"
            />
          </div>

          {isEstimatingSize ? (
            <p className="item-form-ai-status" role="status">
              {estimateStatus.stage}
              {estimateStatus.elapsedSec >= 10
                ? `（${estimateStatus.elapsedSec}秒経過）`
                : ""}
            </p>
          ) : null}
          {sizeReasoning ? (
            <p className="item-form-ai-reasoning" role="status">
              推定の根拠: {sizeReasoning}
            </p>
          ) : null}
        </section>

        <section className="item-form-section">
          <div className="item-form-section__head">
            <div>
              <h2 className="item-form-section__title">価格・公開設定</h2>
            </div>
          </div>

          <div className="item-form-grid-2">
            <Input
              label="販売価格（円）"
              type="number"
              min={100}
              step={1}
              tabularNums
              value={form.basePrice}
              onChange={(event) =>
                setForm({ ...form, basePrice: event.target.value })
              }
              placeholder="1500"
              error={fieldErrors.basePrice}
              required
            />

            <div className="item-form-select-field">
              <label
                htmlFor="item-visibility"
                className="item-form-select-field__label"
              >
                <span>公開設定</span>
                <span className="ui-field__required">必須</span>
              </label>
              <select
                id="item-visibility"
                className="item-form-select"
                value={form.visibility}
                onChange={(event) =>
                  setForm({
                    ...form,
                    visibility: event.target.value as Exclude<
                      ItemVisibility,
                      "deleted"
                    >,
                  })
                }
                required
              >
                <option value="public">公開</option>
                <option value="draft">下書き</option>
                <option value="private">非公開</option>
              </select>
            </div>
          </div>
        </section>

      {cropIndex !== null && images[cropIndex] ? (
        <ImageCropModal
          isOpen
          sourceUrl={images[cropIndex].imageUrl}
          sourceFile={images[cropIndex].file ?? null}
          onClose={() => setCropIndex(null)}
          onApply={handleCropApply}
        />
      ) : null}

        <div className="item-form-actions">
          <Button
            variant="secondary"
            onClick={() =>
              navigate(mode === "edit" && itemId ? `/items/${itemId}` : "/")
            }
          >
            キャンセル
          </Button>
          <Button
            type="submit"
            variant={mode === "create" ? "accent" : "primary"}
            isLoading={isSubmitting}
            disabled={isUploading || isEstimatingSize}
          >
            {mode === "create" ? "出品を登録する" : "変更を保存する"}
          </Button>
        </div>
      </form>
    </div>
  );
}