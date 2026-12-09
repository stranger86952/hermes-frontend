// File: src/pages/NotFoundPage.tsx
import { Link } from "react-router-dom";
import "./NotFoundPage.css";

export interface NotFoundPageProps {
  title: string;
  description: string;
}

export function NotFoundPage({ title, description }: NotFoundPageProps) {
  return (
    <section className="placeholder-page">
      <div className="placeholder-page__eyebrow">404</div>
      <h1 className="placeholder-page__title">{title}</h1>
      <p className="placeholder-page__desc">{description}</p>
      <Link to="/" className="placeholder-page__back">
        トップへ戻る
      </Link>
    </section>
  );
}
