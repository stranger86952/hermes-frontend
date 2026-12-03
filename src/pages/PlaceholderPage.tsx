// File: src/pages/PlaceholderPage.tsx
import { Link } from "react-router-dom";
import "./PlaceholderPage.css";

interface PlaceholderPageProps {
  title: string;
  phaseLabel: string;
  description: string;
}

export function PlaceholderPage({
  title,
  phaseLabel,
  description,
}: PlaceholderPageProps) {
  return (
    <section className="placeholder-page">
      <div className="placeholder-page__eyebrow">{phaseLabel}</div>
      <h1 className="placeholder-page__title">{title}</h1>
      <p className="placeholder-page__desc">{description}</p>
      <Link to="/" className="placeholder-page__back">
        トップへ戻る
      </Link>
    </section>
  );
}