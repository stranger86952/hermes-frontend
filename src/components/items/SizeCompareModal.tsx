// File: src/components/items/SizeCompareModal.tsx
import { useEffect, useId, useMemo, useState } from "react";
import {
  COMPARE_OBJECT_OPTIONS,
  resolveCompareReferenceObject,
} from "../../lib/phase4Api";
import type { CompareReferenceObject } from "../../types/api";
import { CloseIcon, ImageIcon } from "../ui/Icons";
import "./SizeCompareModal.css";

export interface SizeCompareTarget {
  itemId?: string;
  title?: string;
  imageUrl: string | null;
  widthMm: number | null;
  depthMm: number | null;
  heightMm: number | null;
  referenceObject?: CompareReferenceObject | string | null;
}

export interface SizeCompareModalProps {
  target: SizeCompareTarget | null;
  defaultReferenceObject: CompareReferenceObject;
  onClose: () => void;
}

type CompareViewMode = "side" | "overlay";

function ReferenceObjectSvg({
  preset,
  widthPx,
  heightPx,
  overlay,
}: {
  preset: CompareReferenceObject;
  widthPx: number;
  heightPx: number;
  overlay: boolean;
}) {
  const safeW = Math.max(widthPx, 18);
  const safeH = Math.max(heightPx, 18);
  const fillClass = overlay
    ? "size-compare-ref-fill--overlay"
    : "size-compare-ref-fill";
  const strokeClass = overlay
    ? "size-compare-ref-stroke--dashed"
    : "size-compare-ref-stroke";

  if (preset === "ruler_15cm") {
    const ticks: Array<{ y: number; major: boolean; cmLabel?: number }> = [];
    for (let mm = 0; mm <= 150; mm += 5) {
      const y = (mm / 150) * safeH;
      const major = mm % 10 === 0;
      ticks.push({
        y,
        major,
        cmLabel: major && mm % 50 === 0 ? mm / 10 : undefined,
      });
    }

    return (
      <svg
        width={safeW}
        height={safeH}
        viewBox={`0 0 ${safeW} ${safeH}`}
        className={`size-compare-ref-svg ${
          overlay
            ? "size-compare-ref-svg--overlay"
            : "size-compare-ref-svg--solid"
        }`}
        aria-label="15cm定規の実寸シルエット"
      >
        <rect
          x={0.75}
          y={0.75}
          width={Math.max(safeW - 1.5, 1)}
          height={Math.max(safeH - 1.5, 1)}
          rx={2}
          className={fillClass}
        />
        <rect
          x={0.75}
          y={0.75}
          width={Math.max(safeW - 1.5, 1)}
          height={Math.max(safeH - 1.5, 1)}
          rx={2}
          className={strokeClass}
        />
        {ticks.map((tick, index) => (
          <g key={index}>
            <line
              x1={1}
              y1={tick.y}
              x2={tick.major ? Math.min(safeW * 0.48, 12) : Math.min(safeW * 0.28, 7)}
              y2={tick.y}
              className="size-compare-ref-tick"
            />
            {tick.cmLabel !== undefined && safeW >= 22 ? (
              <text
                x={safeW - 3}
                y={Math.min(Math.max(tick.y + 3, 9), safeH - 3)}
                textAnchor="end"
                className="size-compare-ref-text"
              >
                {tick.cmLabel}
              </text>
            ) : null}
          </g>
        ))}
      </svg>
    );
  }

  if (preset === "pet_bottle_500ml") {
    const capW = safeW * 0.42;
    const capH = safeH * 0.08;
    const capX = (safeW - capW) / 2;
    const shoulderY = safeH * 0.22;
    const bodyPath = [
      `M ${capX} ${capH}`,
      `L ${capX} 1`,
      `L ${capX + capW} 1`,
      `L ${capX + capW} ${capH}`,
      `Q ${safeW - 1} ${shoulderY * 0.72} ${safeW - 1} ${shoulderY}`,
      `L ${safeW - 1} ${safeH - 6}`,
      `Q ${safeW - 1} ${safeH - 1} ${safeW - 6} ${safeH - 1}`,
      `L 6 ${safeH - 1}`,
      `Q 1 ${safeH - 1} 1 ${safeH - 6}`,
      `L 1 ${shoulderY}`,
      `Q 1 ${shoulderY * 0.72} ${capX} ${capH}`,
      "Z",
    ].join(" ");

    return (
      <svg
        width={safeW}
        height={safeH}
        viewBox={`0 0 ${safeW} ${safeH}`}
        className={`size-compare-ref-svg ${
          overlay
            ? "size-compare-ref-svg--overlay"
            : "size-compare-ref-svg--solid"
        }`}
        aria-label="500mlペットボトルの実寸シルエット"
      >
        <path d={bodyPath} className={fillClass} />
        <path d={bodyPath} className={strokeClass} />
        <line
          x1={capX}
          y1={capH}
          x2={capX + capW}
          y2={capH}
          className="size-compare-ref-tick"
        />
        <line
          x1={2}
          y1={safeH * 0.44}
          x2={safeW - 2}
          y2={safeH * 0.44}
          className="size-compare-ref-tick"
        />
        <line
          x1={2}
          y1={safeH * 0.72}
          x2={safeW - 2}
          y2={safeH * 0.72}
          className="size-compare-ref-tick"
        />
      </svg>
    );
  }

  if (preset === "smartphone") {
    return (
      <svg
        width={safeW}
        height={safeH}
        viewBox={`0 0 ${safeW} ${safeH}`}
        className={`size-compare-ref-svg ${
          overlay
            ? "size-compare-ref-svg--overlay"
            : "size-compare-ref-svg--solid"
        }`}
        aria-label="スマートフォンの実寸シルエット"
      >
        <rect
          x={0.75}
          y={0.75}
          width={Math.max(safeW - 1.5, 1)}
          height={Math.max(safeH - 1.5, 1)}
          rx={Math.min(10, safeW * 0.16)}
          className={fillClass}
        />
        <rect
          x={0.75}
          y={0.75}
          width={Math.max(safeW - 1.5, 1)}
          height={Math.max(safeH - 1.5, 1)}
          rx={Math.min(10, safeW * 0.16)}
          className={strokeClass}
        />
        <line
          x1={safeW * 0.36}
          y1={Math.max(safeH * 0.055, 6)}
          x2={safeW * 0.64}
          y2={Math.max(safeH * 0.055, 6)}
          className="size-compare-ref-tick"
        />
      </svg>
    );
  }

  if (preset === "credit_card") {
    return (
      <svg
        width={safeW}
        height={safeH}
        viewBox={`0 0 ${safeW} ${safeH}`}
        className={`size-compare-ref-svg ${
          overlay
            ? "size-compare-ref-svg--overlay"
            : "size-compare-ref-svg--solid"
        }`}
        aria-label="クレジットカードの実寸シルエット"
      >
        <rect
          x={0.75}
          y={0.75}
          width={Math.max(safeW - 1.5, 1)}
          height={Math.max(safeH - 1.5, 1)}
          rx={Math.min(6, safeH * 0.12)}
          className={fillClass}
        />
        <rect
          x={0.75}
          y={0.75}
          width={Math.max(safeW - 1.5, 1)}
          height={Math.max(safeH - 1.5, 1)}
          rx={Math.min(6, safeH * 0.12)}
          className={strokeClass}
        />
        <rect
          x={safeW * 0.14}
          y={safeH * 0.36}
          width={Math.max(safeW * 0.16, 6)}
          height={Math.max(safeH * 0.22, 5)}
          rx={1.5}
          className="size-compare-ref-stroke"
        />
      </svg>
    );
  }

  // a4_paper / clear_file
  const isClearFile = preset === "clear_file";
  const notchR = Math.min(safeW * 0.07, 10);

  return (
    <svg
      width={safeW}
      height={safeH}
      viewBox={`0 0 ${safeW} ${safeH}`}
      className={`size-compare-ref-svg ${
        overlay
          ? "size-compare-ref-svg--overlay"
          : "size-compare-ref-svg--solid"
      }`}
      aria-label={`${isClearFile ? "A4クリアファイル" : "A4用紙"}の実寸シルエット`}
    >
      <rect
        x={0.75}
        y={0.75}
        width={Math.max(safeW - 1.5, 1)}
        height={Math.max(safeH - 1.5, 1)}
        rx={isClearFile ? 4 : 1.5}
        className={fillClass}
      />
      <rect
        x={0.75}
        y={0.75}
        width={Math.max(safeW - 1.5, 1)}
        height={Math.max(safeH - 1.5, 1)}
        rx={isClearFile ? 4 : 1.5}
        className={strokeClass}
      />
      {isClearFile ? (
        <path
          d={`M ${safeW - 1} ${safeH * 0.44 - notchR} A ${notchR} ${notchR} 0 0 0 ${safeW - 1} ${safeH * 0.44 + notchR}`}
          className="size-compare-ref-stroke"
        />
      ) : (
        <line
          x1={safeW * 0.14}
          y1={safeH * 0.18}
          x2={safeW * 0.62}
          y2={safeH * 0.18}
          className="size-compare-ref-tick"
        />
      )}
    </svg>
  );
}

export function SizeCompareModal({
  target,
  defaultReferenceObject,
  onClose,
}: SizeCompareModalProps) {
  const titleId = useId();
  const [selectedPreset, setSelectedPreset] = useState<CompareReferenceObject>(
    defaultReferenceObject,
  );
  const [viewMode, setViewMode] = useState<CompareViewMode>("side");

  useEffect(() => {
    if (!target) {
      return;
    }
    setSelectedPreset(
      resolveCompareReferenceObject(
        target.referenceObject,
        defaultReferenceObject,
      ),
    );
  }, [target, defaultReferenceObject]);

  useEffect(() => {
    if (!target) {
      return;
    }
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        onClose();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [target, onClose]);

  const refSpec = useMemo(
    () =>
      COMPARE_OBJECT_OPTIONS.find((opt) => opt.value === selectedPreset) ??
      COMPARE_OBJECT_OPTIONS[0],
    [selectedPreset],
  );

  if (!target) {
    return null;
  }

  const itemWidthMm =
    target.widthMm && target.widthMm > 0
      ? target.widthMm
      : target.depthMm && target.depthMm > 0
        ? target.depthMm
        : null;
  const itemHeightMm =
    target.heightMm && target.heightMm > 0
      ? target.heightMm
      : target.depthMm && target.depthMm > 0 && target.widthMm
        ? target.depthMm
        : null;

  const hasValidDimensions = Boolean(itemWidthMm && itemHeightMm);

  const sideMaxW = 540;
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
  }

  const widthRatio =
    hasValidDimensions && itemWidthMm ? itemWidthMm / refSpec.widthMm : null;
  const heightRatio =
    hasValidDimensions && itemHeightMm ? itemHeightMm / refSpec.heightMm : null;
  const areaRatio =
    widthRatio !== null && heightRatio !== null
      ? widthRatio * heightRatio
      : null;

  const dimSummaryParts = [
    target.widthMm ? `幅 ${target.widthMm}` : null,
    target.heightMm ? `高さ ${target.heightMm}` : null,
    target.depthMm ? `厚み ${target.depthMm}` : null,
  ].filter(Boolean);

  return (
    <div
      className="size-compare-backdrop"
      role="presentation"
      onClick={(event) => {
        if (event.target === event.currentTarget) {
          onClose();
        }
      }}
    >
      <div
        className="size-compare-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
      >
        <div className="size-compare-head">
          <div>
            <h2 id={titleId} className="size-compare-head__title">
              実寸サイズ比較
            </h2>
            {target.title ? (
              <p className="size-compare-head__sub">{target.title}</p>
            ) : null}
          </div>
          <button
            type="button"
            className="size-compare-close"
            onClick={onClose}
            aria-label="サイズ比較を閉じる"
          >
            <CloseIcon size={16} />
          </button>
        </div>

        <div className="size-compare-body">
          <div className="size-compare-toolbar">
            <div
              className="size-compare-presets"
              role="group"
              aria-label="比較対象の選択"
            >
              {COMPARE_OBJECT_OPTIONS.map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  className={`size-compare-chip ${
                    selectedPreset === opt.value
                      ? "size-compare-chip--active"
                      : ""
                  }`.trim()}
                  onClick={() => setSelectedPreset(opt.value)}
                >
                  {opt.shortLabel}
                </button>
              ))}
            </div>

            <div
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
          </div>

          {!hasValidDimensions || !itemWidthMm || !itemHeightMm ? (
            <div className="size-compare-stage">
              <p className="size-compare-empty">
                この商品には幅・高さの寸法が登録されていないため、実寸比較を表示できません。
              </p>
            </div>
          ) : (
            <>
              <div className="size-compare-stage">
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
              </div>

              <div className="size-compare-specs">
                <div className="size-compare-stat">
                  <div className="size-compare-stat__label">商品サイズ</div>
                  <div className="size-compare-stat__value tabular-nums">
                    {dimSummaryParts.join(" × ")} mm
                  </div>
                </div>
                <div className="size-compare-stat">
                  <div className="size-compare-stat__label">
                    縦横比（対 {refSpec.shortLabel}）
                  </div>
                  <div className="size-compare-stat__value tabular-nums">
                    幅 {widthRatio?.toFixed(2)}倍 / 高さ{" "}
                    {heightRatio?.toFixed(2)}倍
                  </div>
                </div>
                <div className="size-compare-stat">
                  <div className="size-compare-stat__label">
                    面積比（対 {refSpec.shortLabel}）
                  </div>
                  <div className="size-compare-stat__value tabular-nums">
                    約 {areaRatio?.toFixed(2)}倍（
                    {areaRatio ? Math.round(areaRatio * 100) : 0}%）
                  </div>
                </div>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}