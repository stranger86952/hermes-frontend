// File: src/components/items/SizeCompareModal.tsx
import { useEffect, useId, useMemo, useRef, useState } from "react";
import type { PointerEvent as ReactPointerEvent } from "react";
import {
  COMPARE_OBJECT_OPTIONS,
  resolveCompareReferenceObject,
} from "../../lib/phase4Api";
import type { CompareReferenceObject, ObjectBBox } from "../../types/api";
import { CloseIcon } from "../ui/Icons";
import "./SizeCompareModal.css";

export interface SizeCompareTarget {
  itemId?: string;
  title?: string;
  imageUrl: string | null;
  widthMm: number | null;
  depthMm: number | null;
  heightMm: number | null;
  objectBbox?: ObjectBBox | null;
  referenceObject?: CompareReferenceObject | string | null;
}

export interface SizeCompareModalProps {
  target: SizeCompareTarget | null;
  defaultReferenceObject: CompareReferenceObject;
  onClose: () => void;
}


function ReferenceObjectSvg({
  preset,
  widthPx,
  heightPx,
  overlay,
  rotated = false,
}: {
  preset: CompareReferenceObject;
  widthPx: number;
  heightPx: number;
  overlay: boolean;
  rotated?: boolean;
}) {
  const safeW = Math.max(widthPx, 18);
  const safeH = Math.max(heightPx, 18);
  const fillClass = overlay
    ? "size-compare-ref-fill--overlay"
    : "size-compare-ref-fill";
  const strokeClass = overlay
    ? "size-compare-ref-stroke--dashed"
    : "size-compare-ref-stroke";

  if (preset === "ruler_15cm" && rotated) {
    const ticks: Array<{ x: number; major: boolean; cmLabel?: number }> = [];
    for (let mm = 0; mm <= 150; mm += 5) {
      const x = (mm / 150) * safeW;
      const major = mm % 10 === 0;
      ticks.push({
        x,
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
        aria-label="15cm定規の実寸シルエット（横向き）"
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
              x1={tick.x}
              y1={1}
              x2={tick.x}
              y2={
                tick.major
                  ? Math.min(safeH * 0.48, 12)
                  : Math.min(safeH * 0.28, 7)
              }
              className="size-compare-ref-tick"
            />
            {tick.cmLabel !== undefined && safeH >= 22 ? (
              <text
                x={Math.min(Math.max(tick.x, 9), safeW - 9)}
                y={safeH - 3}
                textAnchor="middle"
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
  const [offsets, setOffsets] = useState<{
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
  });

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

  // N1: サイズは「画像」ではなく「写っている商品」の寸法で比べる。
  // 描く面は 正面 (幅×高さ) / 上面 (幅×奥行) / 側面 (奥行×高さ) のうち
  // 最大面積の面にする。平たい物は上面、背の高い物は正面が選ばれる。
  type CompareFace = {
    name: string;
    hLabel: string;
    vLabel: string;
    hMm: number;
    vMm: number;
  };
  const dimW = target.widthMm && target.widthMm > 0 ? target.widthMm : null;
  const dimD = target.depthMm && target.depthMm > 0 ? target.depthMm : null;
  const dimH = target.heightMm && target.heightMm > 0 ? target.heightMm : null;
  const faceCandidates: CompareFace[] = [];
  if (dimW && dimH) {
    faceCandidates.push({
      name: "正面",
      hLabel: "幅",
      vLabel: "高さ",
      hMm: dimW,
      vMm: dimH,
    });
  }
  if (dimW && dimD) {
    faceCandidates.push({
      name: "上面",
      hLabel: "幅",
      vLabel: "奥行",
      hMm: dimW,
      vMm: dimD,
    });
  }
  if (dimD && dimH) {
    faceCandidates.push({
      name: "側面",
      hLabel: "奥行",
      vLabel: "高さ",
      hMm: dimD,
      vMm: dimH,
    });
  }
  const face =
    faceCandidates.length > 0
      ? faceCandidates.reduce((a, b) =>
          b.hMm * b.vMm > a.hMm * a.vMm ? b : a,
        )
      : null;

  const itemWidthMm = face ? face.hMm : null;
  const itemHeightMm = face ? face.vMm : null;

  const hasValidDimensions = Boolean(face);

  // N3: シート状の比較対象 (用紙・ファイル・定規・カード) は商品の面の
  // 向きに合わせて回転して描く。スマホとペットボトルは物体として
  // 向きが決まっているので回転しない。
  const ROTATABLE_PRESETS: CompareReferenceObject[] = [
    "a4_paper",
    "clear_file",
    "ruler_15cm",
    "credit_card",
  ];
  const refRotated = Boolean(
    face &&
      ROTATABLE_PRESETS.includes(selectedPreset) &&
      face.hMm >= face.vMm !== refSpec.widthMm >= refSpec.heightMm,
  );
  const refDrawWidthMm = refRotated ? refSpec.heightMm : refSpec.widthMm;
  const refDrawHeightMm = refRotated ? refSpec.widthMm : refSpec.heightMm;

  const sideMaxW = 540;
  const sideMaxH = 240;
  const sideGap = 28;
  const CANVAS_H = 320;

  let itemW = 0;
  let itemH = 0;
  let refW = 0;
  let refH = 0;

  if (hasValidDimensions && itemWidthMm && itemHeightMm) {
    const scale = Math.min(
      (sideMaxW - sideGap) / (itemWidthMm + refDrawWidthMm),
      sideMaxH / Math.max(itemHeightMm, refDrawHeightMm),
    );
    itemW = Math.max(itemWidthMm * scale, 24);
    itemH = Math.max(itemHeightMm * scale, 24);
    refW = Math.max(refDrawWidthMm * scale, 18);
    refH = Math.max(refDrawHeightMm * scale, 18);
  }

  const widthRatio =
    hasValidDimensions && itemWidthMm ? itemWidthMm / refDrawWidthMm : null;
  const heightRatio =
    hasValidDimensions && itemHeightMm
      ? itemHeightMm / refDrawHeightMm
      : null;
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

          </div>

          {!hasValidDimensions || !itemWidthMm || !itemHeightMm ? (
            <div className="size-compare-stage">
              <p className="size-compare-empty">
                この商品には寸法が2つ以上登録されていないため、実寸比較を表示できません。
              </p>
            </div>
          ) : (
            <>
              <div className="size-compare-stage">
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
                      <span className="size-compare-item-face-label">
                        {face ? face.name : "商品"}
                      </span>
                    </div>
                    <figcaption className="size-compare-caption">
                      <span className="size-compare-caption__name size-compare-caption__row">
                        {target.imageUrl ? (
                          <img
                            className="size-compare-thumb"
                            src={target.imageUrl}
                            alt=""
                            draggable={false}
                            style={
                              target.objectBbox
                                ? {
                                    // サムネイルの中心を、写真全体ではなく
                                    // 商品本体の範囲の中心に寄せる
                                    objectPosition: `${(target.objectBbox.xMin + target.objectBbox.xMax) / 20}% ${(target.objectBbox.yMin + target.objectBbox.yMax) / 20}%`,
                                  }
                                : undefined
                            }
                          />
                        ) : null}
                        対象商品{face ? `（${face.name}）` : ""}
                      </span>
                      <span className="size-compare-caption__dim tabular-nums">
                        {face ? face.hLabel : "幅"} {itemWidthMm} ×{" "}
                        {face ? face.vLabel : "高さ"} {itemHeightMm} mm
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
                      rotated={refRotated}
                    />
                    <figcaption className="size-compare-caption">
                      <span className="size-compare-caption__name">
                        {refSpec.label}
                      </span>
                      <span className="size-compare-caption__dim tabular-nums">
                        {refDrawWidthMm} × {refDrawHeightMm} mm
                      </span>
                    </figcaption>
                  </figure>
                </div>

                <div className="size-compare-legend tabular-nums">
                  <span>
                    実寸比率 1:1（ドラッグで移動できます。重ねて大きさを比べられます）
                  </span>
                  <span>
                    比較対象: {refSpec.label}（{refDrawWidthMm} ×{" "}
                    {refDrawHeightMm} mm）
                    {refRotated ? "・商品の面の向きに合わせて回転" : ""}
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
                    {face ? face.hLabel : "幅"} {widthRatio?.toFixed(2)}
                    倍 / {face ? face.vLabel : "高さ"}{" "}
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