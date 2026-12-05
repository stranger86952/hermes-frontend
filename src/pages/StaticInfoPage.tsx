// File: src/pages/StaticInfoPage.tsx
import { Link } from "react-router-dom";
import { ArrowLeftIcon } from "../components/ui/Icons";
import "./StaticInfoPage.css";

export type StaticPageType = "about" | "help" | "terms" | "privacy";

interface StaticSection {
  title: string;
  body: string;
}

const PAGE_CONTENT: Record<
  StaticPageType,
  {
    title: string;
    updatedAt: string;
    sections: StaticSection[];
  }
> = {
  about: {
    title: "運営会社について",
    updatedAt: "2026年12月 改定",
    sections: [
      {
        title: "Hermes が目指す体験",
        body: "Hermes は、出品写真の魅力を損なわない静かなデザインと、自然言語で条件検索・サイズ確認・出品準備を完結できるアシスタントを組み合わせた次世代の個人間マーケットプレイス（デモ版）です。",
      },
      {
        title: "架空の運営情報",
        body: "本ページに記載の会社情報はハッカソン・デモ用途の架空情報です。",
      },
    ],
  },
  help: {
    title: "ヘルプ・よくある質問",
    updatedAt: "2026年12月 更新",
    sections: [
      {
        title: "決済・残高について",
        body: "本アプリでは実際のクレジットカード決済は行いません。新規登録時に付与される仮想残高とポイント、または検証用のモックカードを使用して取引フローを体験できます。",
      },
      {
        title: "値下げ交渉の仕組み",
        body: "商品詳細ページの「出品者に交渉する」またはアシスタントから価格オファーを送信できます。出品者がオファーを承認すると合意価格での購入ボタンが表示されます。決済が完了するまでは販売中として公開が継続されます。",
      },
      {
        title: "実寸サイズ比較について",
        body: "寸法が登録された商品の詳細ページから「身の回りのものとサイズを比較する」を開くと、A4用紙・クリアファイル・15cm定規・スマートフォン等と実寸比率で並べて比較・重ねて比較ができます。",
      },
      {
        title: "アシスタントの使い方",
        body: "画面右下の「アシスタント」や上部検索バーの「相談」から、予算や用途での絞り込み、添付写真からの出品下書き作成、値下げオファー案の作成などを自然な文章で依頼できます。",
      },
    ],
  },
  terms: {
    title: "利用規約",
    updatedAt: "2026年12月 施行",
    sections: [
      {
        title: "第1条（適用）",
        body: "本規約は、株式会社Hermes（以下「当社」、架空法人）が提供するデモサービス「Hermes」の利用条件を定めるものです。利用者は本規約に同意の上、本サービスを利用するものとします。",
      },
      {
        title: "第2条（仮想取引の性質）",
        body: "本サービス上の残高・ポイントおよび売買取引はすべてデモ・検証目的の仮想取引であり、実際の金銭的価値、物品の発送義務、法的売買契約は発生しません。",
      },
      {
        title: "第3条（禁止事項）",
        body: "法令または公序良俗に違反する投稿、他者の権利を侵害する画像のアップロード、実在する個人情報・クレジットカード番号の登録、およびシステムへの過度な負荷を与える行為を禁止します。",
      },
      {
        title: "第4条（免責事項）",
        body: "当社はデモ環境の仕様変更・データリセット・一時停止により生じた損害について一切の責任を負いません。",
      },
    ],
  },
  privacy: {
    title: "プライバシーポリシー",
    updatedAt: "2026年12月 改定",
    sections: [
      {
        title: "1. 取り扱う情報",
        body: "本サービスでは、ログイン用のメールアドレス・表示名・プロフィール情報のほか、任意で入力された配送先住所・AIカスタマイズ設定・出品画像・会話履歴を保存します。デモ環境のため、実在の機密情報や本物のカード番号は入力しないでください。",
      },
      {
        title: "2. 公開情報と非公開情報の分離",
        body: "表示名・自己紹介・出品情報・公開コメントは他ユーザーから閲覧できます。メールアドレス・配送先住所・残高・AI設定・二者間交渉のやり取りは当事者以外の第三者には公開されません。",
      },
      {
        title: "3. Cookie の利用",
        body: "認証状態の維持のために HttpOnly 属性付きのセッション Cookie のみを使用します。広告トラッキング目的のサードパーティ Cookie は使用しません。",
      },
    ],
  },
};

export interface StaticInfoPageProps {
  page: StaticPageType;
}

export function StaticInfoPage({ page }: StaticInfoPageProps) {
  const content = PAGE_CONTENT[page];

  return (
    <div className="static-page">
      <Link to="/" className="static-page__back">
        <ArrowLeftIcon size={15} />
        <span>トップへ戻る</span>
      </Link>

      <header className="static-page__head">
        <h1 className="static-page__title">{content.title}</h1>
        <p className="static-page__updated tabular-nums">{content.updatedAt}</p>
      </header>

      <div className="static-page__sections">
        {page === "about" ? (
          <section className="static-card">
            <h2 className="static-card__title">会社概要（架空）</h2>
            <dl className="static-dl">
              <dt>社名</dt>
              <dd>株式会社Hermes（Hermes Inc.）</dd>
              <dt>所在地</dt>
              <dd>東京都渋谷区神南 1-0-0 ハーメススタジオ 4F</dd>
              <dt>設立</dt>
              <dd className="tabular-nums">2026年4月</dd>
              <dt>事業内容</dt>
              <dd>対話型C2Cマーケットプレイスおよび画像サイズ推定基盤の研究開発</dd>
            </dl>
          </section>
        ) : null}

        {content.sections.map((section) => (
          <section key={section.title} className="static-card">
            <h2 className="static-card__title">{section.title}</h2>
            <p className="static-card__body">{section.body}</p>
          </section>
        ))}
      </div>
    </div>
  );
}