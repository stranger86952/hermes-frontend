#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
Hermes frontend 追加修正スクリプト第5弾 (K1〜K3)

使い方:
    hermes-frontend リポジトリのルートで実行してください。
        python3 fix_frontend5.py

対象:
    K1  商品画像を大きく見られるライトボックスを追加
        (メイン画像クリックで全画面表示。ホイール/ボタン/ダブルクリックで拡大、
         ドラッグで移動、矢印キー・ボタンで前後の画像へ)
    K2  サイズ比較モーダルで、商品画像と比較対象の両方をドラッグで
        自由に動かせるようにする
        (「並べて比較 / 重ねて比較」の2択モードは廃止し、初期配置は並んだ状態。
         重ねたければドラッグで重ねる。位置リセットボタン付き)
    K3  ヘッダーのアバターメニュー上部 (名前・メール表示) をクリックで
        自分の公開プロフィール (/users/:自分のID) へ飛べるようにする

- すでに適用済みのパッチは自動でスキップします (再実行しても安全)。
- commit は行いません。
"""

import shutil
import subprocess
import sys
from pathlib import Path

ROOT = Path.cwd()
failures = []


def patch(rel_path: str, old: str, new: str, label: str) -> None:
    path = ROOT / rel_path
    if not path.exists():
        failures.append(f"{label}: ファイルがありません: {rel_path}")
        print(f"[NG] {label}: ファイルがありません: {rel_path}")
        return
    text = path.read_text(encoding="utf-8")
    if new != "" and new in text:
        print(f"[skip] {label}: 適用済み")
        return
    if old not in text:
        if new == "":
            print(f"[skip] {label}: 適用済み")
            return
        failures.append(f"{label}: アンカーが見つかりません: {rel_path}")
        print(f"[NG] {label}: アンカーが見つかりません: {rel_path}")
        return
    path.write_text(text.replace(old, new, 1), encoding="utf-8")
    print(f"[ok] {label}")


def write_new_file(rel_path: str, content: str, label: str) -> None:
    path = ROOT / rel_path
    if path.exists():
        print(f"[skip] {label}: 既に存在します: {rel_path}")
        return
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(content, encoding="utf-8")
    print(f"[ok] {label}: {rel_path} を作成")


def append_once(rel_path: str, marker: str, block: str, label: str) -> None:
    path = ROOT / rel_path
    if not path.exists():
        failures.append(f"{label}: ファイルがありません: {rel_path}")
        print(f"[NG] {label}: ファイルがありません: {rel_path}")
        return
    text = path.read_text(encoding="utf-8")
    if marker in text:
        print(f"[skip] {label}: 適用済み")
        return
    path.write_text(text.rstrip("\n") + "\n" + block, encoding="utf-8")
    print(f"[ok] {label}")


LIGHTBOX_TSX = r'''// File: src/components/items/ImageLightbox.tsx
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
'''

LIGHTBOX_CSS = """/* File: src/components/items/ImageLightbox.css */
.lightbox {
  position: fixed;
  inset: 0;
  z-index: 90;
  background-color: rgba(12, 12, 14, 0.93);
  display: flex;
  align-items: center;
  justify-content: center;
}

.lightbox__stage {
  width: 100%;
  height: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
  overflow: hidden;
  touch-action: none;
}

.lightbox__img {
  max-width: 92vw;
  max-height: 86vh;
  object-fit: contain;
  user-select: none;
  -webkit-user-drag: none;
}

.lightbox__toolbar {
  position: absolute;
  top: var(--space-4);
  right: var(--space-4);
  z-index: 2;
  display: inline-flex;
  align-items: center;
  gap: var(--space-2);
  padding: 6px 10px;
  border-radius: var(--radius-pill);
  background-color: rgba(20, 20, 24, 0.72);
  border: 1px solid rgba(255, 255, 255, 0.22);
}

.lightbox__btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 30px;
  height: 30px;
  padding: 0 6px;
  border: none;
  border-radius: var(--radius-pill);
  background: none;
  color: #fff;
  font-size: 16px;
  cursor: pointer;
}

.lightbox__btn:hover:not(:disabled) {
  background-color: rgba(255, 255, 255, 0.16);
}

.lightbox__btn:disabled {
  opacity: 0.4;
  cursor: default;
}

.lightbox__btn--text {
  font-size: 12px;
  font-weight: 600;
}

.lightbox__scale {
  min-width: 44px;
  text-align: center;
  font-size: 12.5px;
  color: #fff;
}

.lightbox__nav {
  position: absolute;
  top: 50%;
  transform: translateY(-50%);
  z-index: 2;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 42px;
  height: 42px;
  border-radius: var(--radius-pill);
  border: 1px solid rgba(255, 255, 255, 0.22);
  background-color: rgba(20, 20, 24, 0.72);
  color: #fff;
  cursor: pointer;
}

.lightbox__nav:hover {
  background-color: rgba(255, 255, 255, 0.16);
}

.lightbox__nav--prev {
  left: var(--space-4);
}

.lightbox__nav--next {
  right: var(--space-4);
}

.lightbox__counter {
  position: absolute;
  bottom: var(--space-5);
  left: 50%;
  transform: translateX(-50%);
  z-index: 2;
  padding: 4px 12px;
  border-radius: var(--radius-pill);
  background-color: rgba(20, 20, 24, 0.72);
  border: 1px solid rgba(255, 255, 255, 0.22);
  color: #fff;
  font-size: 12.5px;
}
"""


def main() -> int:
    if not (ROOT / "package.json").exists() or not (ROOT / "src").exists():
        print("エラー: hermes-frontend のルートディレクトリで実行してください。")
        return 1

    # ------------------------------------------------------------------
    # K1: ライトボックス
    # ------------------------------------------------------------------
    write_new_file("src/components/items/ImageLightbox.tsx", LIGHTBOX_TSX, "K1 ImageLightbox を作成")
    write_new_file("src/components/items/ImageLightbox.css", LIGHTBOX_CSS, "K1 ImageLightbox の CSS を作成")
    patch(
        "src/pages/ItemDetailPage.tsx",
        'import "./ItemDetailPage.css";',
        'import { ImageLightbox } from "../components/items/ImageLightbox";\nimport "./ItemDetailPage.css";',
        "K1 ItemDetailPage に ImageLightbox を import",
    )
    patch(
        "src/pages/ItemDetailPage.tsx",
        "  const [selectedImageIndex, setSelectedImageIndex] = useState(0);",
        """  const [selectedImageIndex, setSelectedImageIndex] = useState(0);
  const [isLightboxOpen, setIsLightboxOpen] = useState(false);""",
        "K1 ライトボックス開閉 state を追加",
    )
    patch(
        "src/pages/ItemDetailPage.tsx",
        '              <img src={activeImage.imageUrl} alt={item.title} />',
        """              <img
                src={activeImage.imageUrl}
                alt={item.title}
                className="item-gallery__main-img"
                onClick={() => setIsLightboxOpen(true)}
                title="クリックで拡大表示"
              />""",
        "K1 メイン画像クリックでライトボックスを開く",
    )
    patch(
        "src/pages/ItemDetailPage.tsx",
        """        </section>

        <section className="item-info">""",
        """        </section>

        {isLightboxOpen && sortedImages.length > 0 ? (
          <ImageLightbox
            images={sortedImages}
            initialIndex={selectedImageIndex}
            onClose={() => setIsLightboxOpen(false)}
          />
        ) : null}

        <section className="item-info">""",
        "K1 ライトボックスを描画",
    )
    append_once(
        "src/pages/ItemDetailPage.css",
        ".item-gallery__main-img",
        """
.item-gallery__main-img {
  cursor: zoom-in;
}
""",
        "K1 メイン画像のカーソル CSS を追加",
    )

    # ------------------------------------------------------------------
    # K2: サイズ比較をドラッグ可能に
    # ------------------------------------------------------------------
    patch(
        "src/components/items/SizeCompareModal.tsx",
        'import { useEffect, useId, useMemo, useState } from "react";',
        '''import { useEffect, useId, useMemo, useRef, useState } from "react";
import type { PointerEvent as ReactPointerEvent } from "react";''',
        "K2 SizeCompareModal の import を拡張",
    )
    patch(
        "src/components/items/SizeCompareModal.tsx",
        'type CompareViewMode = "side" | "overlay";\n',
        "",
        "K2 表示モード型を削除",
    )
    patch(
        "src/components/items/SizeCompareModal.tsx",
        '  const [viewMode, setViewMode] = useState<CompareViewMode>("side");',
        """  const [offsets, setOffsets] = useState<{
    item: { x: number; y: number };
    ref: { x: number; y: number };
  }>({ item: { x: 0, y: 0 }, ref: { x: 0, y: 0 } });
  const dragRef = useRef<{
    key: "item" | "ref";
    startX: number;
    startY: number;
    baseX: number;
    baseY: number;
  } | null>(null);

  useEffect(() => {
    setOffsets({ item: { x: 0, y: 0 }, ref: { x: 0, y: 0 } });
  }, [target, selectedPreset]);

  const makeDragHandlers = (key: "item" | "ref") => ({
    onPointerDown: (event: ReactPointerEvent<HTMLElement>) => {
      dragRef.current = {
        key,
        startX: event.clientX,
        startY: event.clientY,
        baseX: offsets[key].x,
        baseY: offsets[key].y,
      };
      event.currentTarget.setPointerCapture(event.pointerId);
    },
    onPointerMove: (event: ReactPointerEvent<HTMLElement>) => {
      const drag = dragRef.current;
      if (!drag || drag.key !== key) {
        return;
      }
      const dx = event.clientX - drag.startX;
      const dy = event.clientY - drag.startY;
      setOffsets((prev) => ({
        ...prev,
        [key]: { x: drag.baseX + dx, y: drag.baseY + dy },
      }));
    },
    onPointerUp: () => {
      dragRef.current = null;
    },
  });""",
        "K2 ドラッグ用の state とハンドラを追加",
    )
    patch(
        "src/components/items/SizeCompareModal.tsx",
        """            <div
              className="size-compare-modes"
              role="group"
              aria-label="表示モードの切替"
            >
              <button
                type="button"
                className={`size-compare-mode-btn ${
                  viewMode === "side" ? "size-compare-mode-btn--active" : ""
                }`.trim()}
                onClick={() => setViewMode("side")}
              >
                並べて比較
              </button>
              <button
                type="button"
                className={`size-compare-mode-btn ${
                  viewMode === "overlay" ? "size-compare-mode-btn--active" : ""
                }`.trim()}
                onClick={() => setViewMode("overlay")}
              >
                重ねて比較
              </button>
            </div>
""",
        "",
        "K2 表示モード切替ボタンを削除",
    )
    patch(
        "src/components/items/SizeCompareModal.tsx",
        """  const sideMaxW = 540;
  const sideMaxH = 260;
  const sideGap = 28;
  const overlayMaxW = 460;
  const overlayMaxH = 280;

  let itemW = 0;
  let itemH = 0;
  let refW = 0;
  let refH = 0;
  let overlayW = 0;
  let overlayH = 0;

  if (hasValidDimensions && itemWidthMm && itemHeightMm) {
    if (viewMode === "side") {
      const scale = Math.min(
        (sideMaxW - sideGap) / (itemWidthMm + refSpec.widthMm),
        sideMaxH / Math.max(itemHeightMm, refSpec.heightMm),
      );
      itemW = Math.max(itemWidthMm * scale, 24);
      itemH = Math.max(itemHeightMm * scale, 24);
      refW = Math.max(refSpec.widthMm * scale, 18);
      refH = Math.max(refSpec.heightMm * scale, 18);
    } else {
      const scale = Math.min(
        overlayMaxW / Math.max(itemWidthMm, refSpec.widthMm),
        overlayMaxH / Math.max(itemHeightMm, refSpec.heightMm),
      );
      itemW = Math.max(itemWidthMm * scale, 24);
      itemH = Math.max(itemHeightMm * scale, 24);
      refW = Math.max(refSpec.widthMm * scale, 18);
      refH = Math.max(refSpec.heightMm * scale, 18);
      overlayW = Math.max(itemW, refW);
      overlayH = Math.max(itemH, refH);
    }
  }""",
        """  const sideMaxW = 540;
  const sideMaxH = 240;
  const sideGap = 28;
  const CANVAS_H = 320;

  let itemW = 0;
  let itemH = 0;
  let refW = 0;
  let refH = 0;

  if (hasValidDimensions && itemWidthMm && itemHeightMm) {
    const scale = Math.min(
      (sideMaxW - sideGap) / (itemWidthMm + refSpec.widthMm),
      sideMaxH / Math.max(itemHeightMm, refSpec.heightMm),
    );
    itemW = Math.max(itemWidthMm * scale, 24);
    itemH = Math.max(itemHeightMm * scale, 24);
    refW = Math.max(refSpec.widthMm * scale, 18);
    refH = Math.max(refSpec.heightMm * scale, 18);
  }""",
        "K2 サイズ計算を単一レイアウトに統一",
    )

    old_stage = """              <div className="size-compare-stage">
                {viewMode === "side" ? (
                  <div className="size-compare-side">
                    <figure className="size-compare-figure">
                      <div
                        className="size-compare-item-box"
                        style={{ width: `${itemW}px`, height: `${itemH}px` }}
                      >
                        {target.imageUrl ? (
                          <img
                            src={target.imageUrl}
                            alt={target.title ?? "対象商品"}
                          />
                        ) : (
                          <div className="size-compare-item-placeholder">
                            <ImageIcon size={18} />
                            <span>商品</span>
                          </div>
                        )}
                      </div>
                      <figcaption className="size-compare-caption">
                        <span className="size-compare-caption__name">
                          対象商品
                        </span>
                        <span className="size-compare-caption__dim tabular-nums">
                          {itemWidthMm} × {itemHeightMm} mm
                        </span>
                      </figcaption>
                    </figure>

                    <figure className="size-compare-figure">
                      <ReferenceObjectSvg
                        preset={selectedPreset}
                        widthPx={refW}
                        heightPx={refH}
                        overlay={false}
                      />
                      <figcaption className="size-compare-caption">
                        <span className="size-compare-caption__name">
                          {refSpec.label}
                        </span>
                        <span className="size-compare-caption__dim tabular-nums">
                          {refSpec.widthMm} × {refSpec.heightMm} mm
                        </span>
                      </figcaption>
                    </figure>
                  </div>
                ) : (
                  <div
                    className="size-compare-overlay-wrap"
                    style={{
                      width: `${overlayW}px`,
                      height: `${overlayH}px`,
                    }}
                  >
                    <div
                      className="size-compare-item-box size-compare-overlay-item"
                      style={{ width: `${itemW}px`, height: `${itemH}px` }}
                    >
                      {target.imageUrl ? (
                        <img
                          src={target.imageUrl}
                          alt={target.title ?? "対象商品"}
                        />
                      ) : (
                        <div className="size-compare-item-placeholder">
                          <ImageIcon size={18} />
                          <span>商品</span>
                        </div>
                      )}
                    </div>

                    <div className="size-compare-overlay-ref">
                      <ReferenceObjectSvg
                        preset={selectedPreset}
                        widthPx={refW}
                        heightPx={refH}
                        overlay
                      />
                    </div>
                  </div>
                )}

                <div className="size-compare-legend tabular-nums">
                  <span>
                    実寸比率 1:1（
                    {viewMode === "side"
                      ? "同一ベースライン配置"
                      : "左下角を基準に重ね合わせ"}
                    ）
                  </span>
                  <span>
                    比較対象: {refSpec.label}（{refSpec.widthMm} ×{" "}
                    {refSpec.heightMm} mm）
                  </span>
                </div>
              </div>"""

    new_stage = """              <div className="size-compare-stage">
                <div className="size-compare-canvas">
                  <figure
                    className="size-compare-draggable"
                    style={{
                      left: `${16 + offsets.item.x}px`,
                      top: `${CANVAS_H - itemH - 48 + offsets.item.y}px`,
                      width: `${itemW}px`,
                    }}
                    {...makeDragHandlers("item")}
                  >
                    <div
                      className="size-compare-item-box"
                      style={{ width: `${itemW}px`, height: `${itemH}px` }}
                    >
                      {target.imageUrl ? (
                        <img
                          src={target.imageUrl}
                          alt={target.title ?? "対象商品"}
                          draggable={false}
                        />
                      ) : (
                        <div className="size-compare-item-placeholder">
                          <ImageIcon size={18} />
                          <span>商品</span>
                        </div>
                      )}
                    </div>
                    <figcaption className="size-compare-caption">
                      <span className="size-compare-caption__name">
                        対象商品
                      </span>
                      <span className="size-compare-caption__dim tabular-nums">
                        {itemWidthMm} × {itemHeightMm} mm
                      </span>
                    </figcaption>
                  </figure>

                  <figure
                    className="size-compare-draggable"
                    style={{
                      left: `${16 + itemW + sideGap + offsets.ref.x}px`,
                      top: `${CANVAS_H - refH - 48 + offsets.ref.y}px`,
                      width: `${refW}px`,
                    }}
                    {...makeDragHandlers("ref")}
                  >
                    <ReferenceObjectSvg
                      preset={selectedPreset}
                      widthPx={refW}
                      heightPx={refH}
                      overlay={false}
                    />
                    <figcaption className="size-compare-caption">
                      <span className="size-compare-caption__name">
                        {refSpec.label}
                      </span>
                      <span className="size-compare-caption__dim tabular-nums">
                        {refSpec.widthMm} × {refSpec.heightMm} mm
                      </span>
                    </figcaption>
                  </figure>
                </div>

                <div className="size-compare-legend tabular-nums">
                  <span>
                    実寸比率 1:1（ドラッグで移動できます。重ねて大きさを比べられます）
                  </span>
                  <span>
                    比較対象: {refSpec.label}（{refSpec.widthMm} ×{" "}
                    {refSpec.heightMm} mm）
                  </span>
                  <button
                    type="button"
                    className="size-compare-reset"
                    onClick={() =>
                      setOffsets({
                        item: { x: 0, y: 0 },
                        ref: { x: 0, y: 0 },
                      })
                    }
                  >
                    位置をリセット
                  </button>
                </div>
              </div>"""

    patch(
        "src/components/items/SizeCompareModal.tsx",
        old_stage,
        new_stage,
        "K2 ステージをドラッグ可能なキャンバスに差し替え",
    )
    append_once(
        "src/components/items/SizeCompareModal.css",
        ".size-compare-canvas",
        """
.size-compare-canvas {
  position: relative;
  height: 320px;
}

.size-compare-draggable {
  position: absolute;
  margin: 0;
  cursor: grab;
  touch-action: none;
  user-select: none;
}

.size-compare-draggable:active {
  cursor: grabbing;
}

.size-compare-draggable img {
  -webkit-user-drag: none;
}

.size-compare-reset {
  border: none;
  background: none;
  padding: 2px 4px;
  font-size: 12px;
  font-weight: 600;
  color: var(--text-secondary);
  cursor: pointer;
  text-decoration: underline;
  text-underline-offset: 3px;
}

.size-compare-reset:hover {
  color: var(--text-primary);
}
""",
        "K2 ドラッグ用 CSS を追加",
    )

    # ------------------------------------------------------------------
    # K3: 自分のプロフィールへのリンク
    # ------------------------------------------------------------------
    patch(
        "src/components/layout/RootLayout.tsx",
        """                      <div className="header-dropdown__profile">
                        <div className="header-dropdown__name">
                          {user.displayName}
                        </div>
                        <div className="header-dropdown__email">
                          {user.email}
                        </div>
                      </div>""",
        """                      <Link
                        to={`/users/${user.id}`}
                        className="header-dropdown__profile header-dropdown__profile-link"
                        role="menuitem"
                        onClick={() => setOpenMenu(null)}
                      >
                        <div className="header-dropdown__name">
                          {user.displayName}
                        </div>
                        <div className="header-dropdown__email">
                          {user.email}
                        </div>
                      </Link>""",
        "K3 名前・メール欄を自分のプロフィールへのリンクに",
    )
    append_once(
        "src/components/layout/RootLayout.css",
        ".header-dropdown__profile-link",
        """
.header-dropdown__profile-link {
  display: block;
  text-decoration: none;
  color: inherit;
  border-radius: var(--radius-sm);
}

.header-dropdown__profile-link:hover {
  background-color: var(--surface-hover);
}
""",
        "K3 プロフィールリンクの CSS を追加",
    )

    # ------------------------------------------------------------------
    # 検証 (任意): 型チェック + ビルド
    # ------------------------------------------------------------------
    if (ROOT / "node_modules").exists() and shutil.which("npm"):
        print("\n--- npm run build ---")
        build = subprocess.run(["npm", "run", "build"], cwd=ROOT)
        if build.returncode != 0:
            print("注意: npm run build が失敗しました。出力内容を確認してください。")
    else:
        print("\n注意: node_modules が無いため build をスキップしました。")
        print("      適用後に `npm install && npm run build` で確認してください。")

    print()
    if failures:
        print("失敗した項目:")
        for f in failures:
            print(f"  - {f}")
        print("コードの版が想定と変わっている可能性があります。")
        return 1
    print("追加修正をすべて適用しました (K1〜K3)。commit はしていません。")
    return 0


if __name__ == "__main__":
    sys.exit(main())
