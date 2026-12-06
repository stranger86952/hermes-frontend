// File: src/components/items/ImageLightbox.tsx
import { useCallback, useEffect, useRef, useState } from "react";
import type {
  PointerEvent as ReactPointerEvent,
  WheelEvent as ReactWheelEvent,
} from "react";
import { ArrowLeftIcon, ArrowRightIcon, CloseIcon } from "../ui/Icons";
import "./ImageLightbox.css";

export interface LightboxImage {
  id?: string;
  imageUrl: string;
}

export interface ImageLightboxProps {
  images: LightboxImage[];
  initialIndex: number;
  onClose: () => void;
}

const MIN_SCALE = 1;
const MAX_SCALE = 5;

export function ImageLightbox({
  images,
  initialIndex,
  onClose,
}: ImageLightboxProps) {
  const [index, setIndex] = useState(initialIndex);
  const [scale, setScale] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const dragRef = useRef<{
    startX: number;
    startY: number;
    baseX: number;
    baseY: number;
  } | null>(null);

  const resetView = useCallback(() => {
    setScale(1);
    setPan({ x: 0, y: 0 });
  }, []);

  const goTo = useCallback(
    (next: number) => {
      if (images.length === 0) {
        return;
      }
      setIndex(((next % images.length) + images.length) % images.length);
      resetView();
    },
    [images.length, resetView],
  );

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        onClose();
      } else if (event.key === "ArrowLeft") {
        goTo(index - 1);
      } else if (event.key === "ArrowRight") {
        goTo(index + 1);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [goTo, index, onClose]);

  if (images.length === 0) {
    return null;
  }
  const current = images[Math.min(index, images.length - 1)];

  const applyScale = (next: number) => {
    const clamped = Math.min(MAX_SCALE, Math.max(MIN_SCALE, next));
    setScale(clamped);
    if (clamped === 1) {
      setPan({ x: 0, y: 0 });
    }
  };

  const handleWheel = (event: ReactWheelEvent<HTMLDivElement>) => {
    applyScale(scale * (event.deltaY < 0 ? 1.15 : 0.87));
  };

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
    if (!drag || scale <= 1) {
      return;
    }
    setPan({
      x: drag.baseX + (event.clientX - drag.startX),
      y: drag.baseY + (event.clientY - drag.startY),
    });
  };

  const handlePointerUp = () => {
    dragRef.current = null;
  };

  return (
    <div
      className="lightbox"
      role="dialog"
      aria-modal="true"
      aria-label="画像ビューア"
      onClick={(event) => {
        if (event.target === event.currentTarget) {
          onClose();
        }
      }}
    >
      <div className="lightbox__toolbar">
        <button
          type="button"
          className="lightbox__btn"
          onClick={() => applyScale(scale * 0.8)}
          disabled={scale <= MIN_SCALE}
          aria-label="縮小"
        >
          −
        </button>
        <span className="lightbox__scale tabular-nums">
          {Math.round(scale * 100)}%
        </span>
        <button
          type="button"
          className="lightbox__btn"
          onClick={() => applyScale(scale * 1.25)}
          disabled={scale >= MAX_SCALE}
          aria-label="拡大"
        >
          +
        </button>
        <button
          type="button"
          className="lightbox__btn lightbox__btn--text"
          onClick={resetView}
        >
          リセット
        </button>
        <button
          type="button"
          className="lightbox__btn"
          onClick={onClose}
          aria-label="閉じる"
        >
          <CloseIcon size={16} />
        </button>
      </div>

      <div
        className="lightbox__stage"
        onWheel={handleWheel}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerLeave={handlePointerUp}
        onDoubleClick={() => applyScale(scale > 1 ? 1 : 2.5)}
      >
        <img
          src={current.imageUrl}
          alt={`商品画像 ${index + 1}`}
          className="lightbox__img"
          draggable={false}
          style={{
            transform: `translate(${pan.x}px, ${pan.y}px) scale(${scale})`,
            cursor: scale > 1 ? "grab" : "zoom-in",
          }}
        />
      </div>

      {images.length > 1 ? (
        <>
          <button
            type="button"
            className="lightbox__nav lightbox__nav--prev"
            onClick={() => goTo(index - 1)}
            aria-label="前の画像"
          >
            <ArrowLeftIcon size={18} />
          </button>
          <button
            type="button"
            className="lightbox__nav lightbox__nav--next"
            onClick={() => goTo(index + 1)}
            aria-label="次の画像"
          >
            <ArrowRightIcon size={18} />
          </button>
          <div className="lightbox__counter tabular-nums">
            {index + 1} / {images.length}
          </div>
        </>
      ) : null}
    </div>
  );
}
