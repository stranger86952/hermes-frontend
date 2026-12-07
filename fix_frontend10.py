#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
Hermes frontend 追加修正スクリプト第10弾 (P1〜P2)
fix_frontend9.py の適用後に実行してください。CSSのみの修正です。

スマホ対応の不足を直します。

問題 (2026-12-07 にユーザーが指摘):
  ヘッダーは横一列 (ロゴ | 検索バー | アクション) のグリッドで、
  1024px 以下の括りしかなく、スマホ幅では未ログイン時の
  「ログイン + 新規登録」だけでも幅を取り、検索バーが数十pxまで
  潰れて omni-bar の中身 (アイコン・相談ボタン・送信ボタン) が
  はみ出していた。

対象:
    P1  ヘッダー (RootLayout.css): 640px 以下で2段組みにする。
        1段目 = ロゴ + アクション、2段目 = 検索バーをフル幅。
        あわせてロゴとボタンをモバイル向けに少し小さくする。
    P2  実寸比較モーダル (SizeCompareModal.css): 640px 以下で
        比較ステージを横スクロール可能にし、キャンバスに最小幅を
        持たせる (JS 側の配置計算は最大 540px 幅前提のため、
        潰れる代わりにスクロールで見られるようにする)。
        凡例も折り返し可能にする。

- すでに適用済みのパッチは自動でスキップします (再実行しても安全)。
- commit は行いません。
"""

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
        failures.append(f"{label}: アンカーが見つかりません: {rel_path}")
        print(f"[NG] {label}: アンカーが見つかりません: {rel_path}")
        return
    path.write_text(text.replace(old, new, 1), encoding="utf-8")
    print(f"[ok] {label}")


ROOT_CSS = "src/components/layout/RootLayout.css"
COMPARE_CSS = "src/components/items/SizeCompareModal.css"


def main() -> int:
    if not (ROOT / "package.json").exists() or not (ROOT / "src").exists():
        print("エラー: hermes-frontend のルートディレクトリで実行してください。")
        return 1

    # ------------------------------------------------------------------
    # P1: ヘッダーを 640px 以下で2段組みにする
    # ------------------------------------------------------------------
    patch(
        ROOT_CSS,
        """.header-dropdown__profile-link:hover {
  background-color: var(--surface-hover);
}""",
        """.header-dropdown__profile-link:hover {
  background-color: var(--surface-hover);
}

/* スマホ (640px 以下): ヘッダーを2段組みにする。
   1段目 = ロゴ + アクション、2段目 = 検索バー (フル幅)。
   横一列のままだと未ログイン時のログイン/新規登録に幅を取られ、
   検索バーが潰れて中身がはみ出すため。 */
@media (max-width: 640px) {
  .app-header__inner {
    grid-template-columns: auto 1fr;
    grid-template-areas:
      "logo actions"
      "search search";
    row-gap: var(--space-2);
    min-height: 0;
    padding: var(--space-3) var(--space-4);
  }

  .app-logo {
    grid-area: logo;
  }

  .app-logo__img {
    height: 22px;
  }

  .omni-bar {
    grid-area: search;
    height: 40px;
  }

  .app-header__actions {
    grid-area: actions;
    justify-self: end;
  }

  .app-signup-link,
  .app-sell-link {
    height: 32px;
    padding: 0 var(--space-3);
    font-size: 12px;
  }

  .app-nav__link {
    font-size: 13px;
  }
}""",
        "P1 ヘッダーのモバイル2段組み",
    )

    # ------------------------------------------------------------------
    # P2: 実寸比較モーダルのステージをモバイルで横スクロール可能にする
    # ------------------------------------------------------------------
    patch(
        COMPARE_CSS,
        """@media (max-width: 640px) {
  .size-compare-specs {
    grid-template-columns: 1fr;
  }

  .size-compare-stage {
    padding: var(--space-4) var(--space-3);
    min-height: 280px;
  }
}""",
        """@media (max-width: 640px) {
  .size-compare-specs {
    grid-template-columns: 1fr;
  }

  .size-compare-stage {
    padding: var(--space-4) var(--space-3);
    min-height: 280px;
    /* キャンバスの配置計算は最大 540px 幅前提なので、スマホでは
       潰さず横スクロールで全体を見られるようにする */
    overflow-x: auto;
  }

  .size-compare-canvas {
    min-width: 540px;
  }

  .size-compare-legend {
    flex-wrap: wrap;
    row-gap: var(--space-1);
  }
}""",
        "P2 比較ステージのモバイル横スクロール",
    )

    if failures:
        print("\n一部のパッチを適用できませんでした:")
        for f in failures:
            print(f"  - {f}")
        return 1
    print("\n第10弾の修正をすべて適用しました。")
    return 0


if __name__ == "__main__":
    sys.exit(main())
