// File: src/components/items/ImageCropModal.tsx
import { useCallback, useEffect, useRef, useState } from "react";
import type { PointerEvent as ReactPointerEvent } from "react";
import { Button } from "../ui/Button";
import { Modal } from "../ui/Modal";
import "./ImageCropModal.css";

const VIEW_W = 480;
const VIEW_H = 360;
const MAX_OUTPUT_EDGE = 1600;

const ASPECTS = [
  { key: "1:1", label: "1:1", value: 1 },
  { key: "4:5", label: "4:5", value: 4 / 5 },
  { key: "3:2", label: "3:2", value: 3 / 2 },
] as const;

export interface ImageCropModalProps {
  isOpen: boolean;
  sourceUrl: string;
  sourceFile?: File | null;
  onClose: () => void;
  onApply: (file: File) => Promise<void>;
}

export function ImageCropModal({
  isOpen,
  sourceUrl,
  sourceFile,
  onClose,
  onApply,
}: ImageCropModalProps) {
  const [objectUrl, setObjectUrl] = useState<string | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [natural, setNatural] = useState<{ w: number; h: number } | null>(null);
  const [aspect, setAspect] = useState<number>(4 / 5);
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [isApplying, setIsApplying] = useState(false);
  const dragRef = useRef<{ startX: number; startY: number; baseX: number; baseY: number } | null>(null);

  // 編集元 (File があればそれを、なければ URL を fetch) を object URL 化する
  useEffect(() => {
    if (!isOpen) {
      return;
    }
    let cancelled = false;
    let createdUrl: string | null = null;
    setLoadError(null);
    setNatural(null);
    setZoom(1);
    setPan({ x: 0, y: 0 });

    const prepare = async () => {
      try {
        let blob: Blob;
        if (sourceFile) {
          blob = sourceFile;
        } else {
          const res = await fetch(sourceUrl);
          if (!res.ok) {
            throw new Error("fetch failed");
          }
          blob = await res.blob();
        }
        createdUrl = URL.createObjectURL(blob);
        if (!cancelled) {
          setObjectUrl(createdUrl);
        }
      } catch {
        if (!cancelled) {
          setLoadError(
            "この画像を読み込めなかったため、切り抜きできませんでした。(保存済み画像は配信設定によって編集できない場合があります)",
          );
        }
      }
    };
    void prepare();
    return () => {
      cancelled = true;
      if (createdUrl) {
        URL.revokeObjectURL(createdUrl);
      }
    };
  }, [isOpen, sourceUrl, sourceFile]);

  // 切り抜き枠 (中央固定) のサイズ
  const cropW = Math.min(VIEW_W * 0.92, VIEW_H * 0.92 * aspect);
  const cropH = cropW / aspect;

  const baseScale = natural
    ? Math.max(cropW / natural.w, cropH / natural.h)
    : 1;
  const scale = baseScale * zoom;
  const dispW = natural ? natural.w * scale : 0;
  const dispH = natural ? natural.h * scale : 0;

  const clampPan = useCallback(
    (x: number, y: number) => {
      if (!natural) {
        return { x, y };
      }
      const maxX = Math.max(0, (dispW - cropW) / 2);
      const maxY = Math.max(0, (dispH - cropH) / 2);
      return {
        x: Math.min(maxX, Math.max(-maxX, x)),
        y: Math.min(maxY, Math.max(-maxY, y)),
      };
    },
    [natural, dispW, dispH, cropW, cropH],
  );

  useEffect(() => {
    setPan((prev) => clampPan(prev.x, prev.y));
  }, [clampPan]);

  const handlePointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    dragRef.current = {
      startX: event.clientX,
      startY: event.clientY,
      baseX: pan.x,
      baseY: pan.y,
    };
    event.currentTarget.setPointerCapture(event.pointerId);
  };

  const handlePointerMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    if (!drag) {
      return;
    }
    setPan(
      clampPan(
        drag.baseX + (event.clientX - drag.startX),
        drag.baseY + (event.clientY - drag.startY),
      ),
    );
  };

  const handlePointerUp = () => {
    dragRef.current = null;
  };

  const handleApply = async () => {
    if (!objectUrl || !natural || isApplying) {
      return;
    }
    setIsApplying(true);
    try {
      const img = new Image();
      img.src = objectUrl;
      await img.decode();

      // 表示座標 → 元画像座標への変換
      const left = VIEW_W / 2 + pan.x - dispW / 2;
      const top = VIEW_H / 2 + pan.y - dispH / 2;
      const sx = (VIEW_W / 2 - cropW / 2 - left) / scale;
      const sy = (VIEW_H / 2 - cropH / 2 - top) / scale;
      const sw = cropW / scale;
      const sh = cropH / scale;

      const outScale = Math.min(1, MAX_OUTPUT_EDGE / Math.max(sw, sh));
      const canvas = document.createElement("canvas");
      canvas.width = Math.max(1, Math.round(sw * outScale));
      canvas.height = Math.max(1, Math.round(sh * outScale));
      const ctx = canvas.getContext("2d");
      if (!ctx) {
        throw new Error("canvas unavailable");
      }
      ctx.drawImage(img, sx, sy, sw, sh, 0, 0, canvas.width, canvas.height);

      const blob = await new Promise<Blob | null>((resolve) =>
        canvas.toBlob(resolve, "image/jpeg", 0.92),
      );
      if (!blob) {
        throw new Error("encode failed");
      }
      const file = new File([blob], `cropped-${Date.now()}.jpg`, {
        type: "image/jpeg",
      });
      await onApply(file);
    } catch {
      setLoadError(
        "切り抜いた画像の作成に失敗しました。もう一度お試しください。",
      );
    } finally {
      setIsApplying(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      title="画像を切り抜く"
      onClose={onClose}
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={isApplying}>
            キャンセル
          </Button>
          <Button
            variant="primary"
            onClick={() => void handleApply()}
            isLoading={isApplying}
            disabled={!natural || !!loadError}
          >
            切り抜いて差し替える
          </Button>
        </>
      }
    >
      <div className="crop-modal">
        <div
          className="crop-modal__viewport"
          style={{ width: VIEW_W, height: VIEW_H }}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerLeave={handlePointerUp}
        >
          {objectUrl && !loadError ? (
            <>
              <img
                src={objectUrl}
                alt="切り抜き対象の画像"
                draggable={false}
                onLoad={(event) => {
                  const el = event.currentTarget;
                  setNatural({ w: el.naturalWidth, h: el.naturalHeight });
                }}
                style={{
                  width: dispW || undefined,
                  height: dispH || undefined,
                  transform: `translate(-50%, -50%) translate(${pan.x}px, ${pan.y}px)`,
                }}
              />
              <div
                className="crop-modal__frame"
                style={{ width: cropW, height: cropH }}
                aria-hidden="true"
              />
            </>
          ) : (
            <p className="crop-modal__status">
              {loadError ?? "画像を読み込んでいます..."}
            </p>
          )}
        </div>

        <div className="crop-modal__controls">
          <div className="crop-modal__aspects" role="group" aria-label="切り抜き比率">
            {ASPECTS.map((opt) => (
              <button
                key={opt.key}
                type="button"
                className={`crop-modal__aspect ${
                  aspect === opt.value ? "crop-modal__aspect--active" : ""
                }`.trim()}
                onClick={() => setAspect(opt.value)}
              >
                {opt.label}
              </button>
            ))}
          </div>
          <label className="crop-modal__zoom">
            <span>ズーム</span>
            <input
              type="range"
              min={1}
              max={3}
              step={0.01}
              value={zoom}
              onChange={(event) => setZoom(Number(event.target.value))}
            />
          </label>
        </div>
        <p className="crop-modal__hint">
          画像をドラッグして位置を調整できます。枠の部分が新しい画像になります。
        </p>
        {loadError ? (
          <p className="crop-modal__error" role="alert">
            {loadError}
          </p>
        ) : null}
      </div>
    </Modal>
  );
}
