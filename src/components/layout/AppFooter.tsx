// File: src/components/layout/AppFooter.tsx
import { Link } from "react-router-dom";
import hermesLogo from "../../assets/hermes-logo.svg";
import "./AppFooter.css";

export function AppFooter() {
  return (
    <footer className="app-footer">
      <div className="app-footer__inner">
        <div className="app-footer__grid">
          <div className="app-footer__brand">
            <Link to="/" className="app-footer__logo" aria-label="Hermes ホーム">
              <img src={hermesLogo} alt="Hermes" className="app-footer__logo-img" />
            </Link>
            <p className="app-footer__tagline">
              写真と対話から、サイズ感や条件に合う一品が見つかるフリママーケット。
            </p>
          </div>

          <div className="app-footer__col">
            <h2 className="app-footer__heading">サービス</h2>
            <nav className="app-footer__links" aria-label="サービスリンク">
              <Link to="/items" className="app-footer__link">
                商品を探す
              </Link>
              <Link to="/sell" className="app-footer__link">
                出品する
              </Link>
              <Link to="/events" className="app-footer__link">
                イベント・キャンペーン
              </Link>
              <Link to="/points" className="app-footer__link">
                ポイント・友達招待
              </Link>
              <Link to="/negotiations" className="app-footer__link">
                交渉・メッセージ
              </Link>
              <Link to="/wishlists" className="app-footer__link">
                ほしい物リスト
              </Link>
            </nav>
          </div>

          <div className="app-footer__col">
            <h2 className="app-footer__heading">サポート・規約</h2>
            <nav className="app-footer__links" aria-label="サポートと規約">
              <Link to="/help" className="app-footer__link">
                ヘルプ・よくある質問
              </Link>
              <Link to="/support" className="app-footer__link">
                お問い合わせ・運営連絡
              </Link>
              <Link to="/about" className="app-footer__link">
                運営会社について
              </Link>
              <Link to="/terms" className="app-footer__link">
                利用規約
              </Link>
              <Link to="/privacy" className="app-footer__link">
                プライバシーポリシー
              </Link>
            </nav>
          </div>
        </div>

        <div className="app-footer__bottom">
          <span className="tabular-nums">
            © 2026 Hermes Inc. All rights reserved.
          </span>
          <span>本サービスは仮想残高・ポイントによるデモ環境です。</span>
        </div>
      </div>
    </footer>
  );
}