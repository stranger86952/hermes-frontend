// File: src/pages/HomePage.tsx
import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { Button } from "../components/ui/Button";
import { useUiActions } from "../contexts/UiActionContext";
import { apiClient, isApiClientError } from "../lib/apiClient";
import type { Category, ListResponse } from "../types/api";
import "./HomePage.css";

export function HomePage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const { openAssistant } = useUiActions();

  const [categories, setCategories] = useState<Category[]>([]);
  const [isLoadingCategories, setIsLoadingCategories] = useState(true);
  const [categoriesError, setCategoriesError] = useState<string | null>(null);

  const q = searchParams.get("q") ?? "";
  const categoryId = searchParams.get("categoryId") ?? "";
  const minPrice = searchParams.get("minPrice") ?? "";
  const maxPrice = searchParams.get("maxPrice") ?? "";
  const saleStatus = searchParams.get("saleStatus") ?? "";
  const sort = searchParams.get("sort") ?? "";

  useEffect(() => {
    const controller = new AbortController();

    const loadCategories = async () => {
      setIsLoadingCategories(true);
      setCategoriesError(null);
      try {
        const res = await apiClient.get<ListResponse<Category> | Category[]>(
          "/categories",
          undefined,
          controller.signal,
        );
        const list = Array.isArray(res)
          ? res
          : Array.isArray(res?.items)
            ? res.items
            : [];
        setCategories(list);
      } catch (err) {
        if (err instanceof DOMException && err.name === "AbortError") {
          return;
        }
        setCategoriesError(
          isApiClientError(err)
            ? err.message
            : "カテゴリの読み込みに失敗しました。",
        );
      } finally {
        if (!controller.signal.aborted) {
          setIsLoadingCategories(false);
        }
      }
    };

    void loadCategories();
    return () => controller.abort();
  }, []);

  const selectedCategoryName = useMemo(() => {
    if (!categoryId) {
      return null;
    }
    const found = categories.find((cat) => String(cat.id) === categoryId);
    return found ? found.name : `カテゴリ #${categoryId}`;
  }, [categories, categoryId]);

  const updateQueryParam = (key: string, value: string | null) => {
    const next = new URLSearchParams(searchParams);
    if (value === null || value === "") {
      next.delete(key);
    } else {
      next.set(key, value);
    }
    setSearchParams(next);
  };

  const handleToggleMaxPrice = (limit: string) => {
    updateQueryParam("maxPrice", maxPrice === limit ? null : limit);
  };

  const handleToggleOnSale = () => {
    updateQueryParam("saleStatus", saleStatus === "on_sale" ? null : "on_sale");
  };

  const handleResetFilters = () => {
    setSearchParams(new URLSearchParams());
  };

  const hasAnyFilter = Boolean(
    q || categoryId || minPrice || maxPrice || saleStatus || sort,
  );

  return (
    <div>
      <section className="home-toolbar">
        <div className="home-heading">
          <h1 className="home-heading__title">
            {q ? `「${q}」の検索結果` : selectedCategoryName ?? "すべての商品"}
          </h1>
          <span className="home-heading__meta tabular-nums">
            カテゴリ {categories.length}件
          </span>
        </div>

        <div className="home-filters" role="group" aria-label="クイック絞り込み">
          <button
            type="button"
            className={`filter-chip tabular-nums ${
              maxPrice === "3000" ? "filter-chip--active" : ""
            }`}
            onClick={() => handleToggleMaxPrice("3000")}
          >
            ¥3,000以下
          </button>
          <button
            type="button"
            className={`filter-chip tabular-nums ${
              maxPrice === "10000" ? "filter-chip--active" : ""
            }`}
            onClick={() => handleToggleMaxPrice("10000")}
          >
            ¥10,000以下
          </button>
          <button
            type="button"
            className={`filter-chip ${
              saleStatus === "on_sale" ? "filter-chip--active" : ""
            }`}
            onClick={handleToggleOnSale}
          >
            販売中のみ
          </button>
        </div>
      </section>

      <section className="home-categories" aria-label="カテゴリ">
        <div className="home-categories__label">カテゴリ</div>
        {isLoadingCategories ? (
          <p className="home-categories__status">カテゴリを読み込んでいます...</p>
        ) : categoriesError ? (
          <p className="home-categories__error" role="alert">
            {categoriesError}
          </p>
        ) : categories.length === 0 ? (
          <p className="home-categories__status">
            登録されているカテゴリはありません。
          </p>
        ) : (
          <div className="home-categories__list">
            <button
              type="button"
              className={`filter-chip ${
                categoryId === "" ? "filter-chip--active" : ""
              }`}
              onClick={() => updateQueryParam("categoryId", null)}
            >
              すべて
            </button>
            {categories.map((category) => (
              <button
                key={category.id}
                type="button"
                className={`filter-chip ${
                  categoryId === String(category.id) ? "filter-chip--active" : ""
                }`}
                onClick={() =>
                  updateQueryParam(
                    "categoryId",
                    categoryId === String(category.id)
                      ? null
                      : String(category.id),
                  )
                }
              >
                {category.name}
              </button>
            ))}
          </div>
        )}
      </section>

      {hasAnyFilter ? (
        <section className="home-query-summary" aria-label="適用中の条件">
          <div className="home-query-summary__tags">
            {q ? <span className="home-query-tag">キーワード: {q}</span> : null}
            {selectedCategoryName ? (
              <span className="home-query-tag">
                カテゴリ: {selectedCategoryName}
              </span>
            ) : null}
            {minPrice ? (
              <span className="home-query-tag tabular-nums">
                下限: ¥{Number(minPrice).toLocaleString("ja-JP")}
              </span>
            ) : null}
            {maxPrice ? (
              <span className="home-query-tag tabular-nums">
                上限: ¥{Number(maxPrice).toLocaleString("ja-JP")}
              </span>
            ) : null}
            {saleStatus ? (
              <span className="home-query-tag">
                状態: {saleStatus === "on_sale" ? "販売中" : saleStatus}
              </span>
            ) : null}
            {sort ? <span className="home-query-tag">並び順: {sort}</span> : null}
          </div>
          <Button variant="ghost" size="sm" onClick={handleResetFilters}>
            条件をクリア
          </Button>
        </section>
      ) : null}

      <section className="home-catalog-placeholder">
        <h2 className="home-catalog-placeholder__title">
          商品一覧の受け皿ページです
        </h2>
        <p className="home-catalog-placeholder__desc">
          URLクエリ（検索語・価格上限・カテゴリ・販売状態）の同期基盤は準備済みです。商品カード一覧と詳細表示は次のフェーズで接続します。
        </p>
        <div className="home-catalog-placeholder__actions">
          <Button variant="secondary" size="sm" onClick={openAssistant}>
            アシスタントを開く
          </Button>
        </div>
      </section>
    </div>
  );
}