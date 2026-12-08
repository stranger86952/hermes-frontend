// File: src/pages/HomePage.tsx
import { useEffect, useMemo, useState } from "react";
import type { FormEvent } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { ItemCard } from "../components/items/ItemCard";
import { Button } from "../components/ui/Button";
import { LoadingState } from "../components/ui/Spinner";
import { isApiClientError } from "../lib/apiClient";
import { fetchCategories, fetchItems } from "../lib/commerceApi";
import type { Category, ItemSummary } from "../types/api";
import "./HomePage.css";

interface CategoryOptionGroup {
  parent: Category;
  children: Category[];
}

function buildCategoryGroups(categories: Category[]): {
  groups: CategoryOptionGroup[];
  orphans: Category[];
} {
  const sorted = [...categories].sort(
    (a, b) => a.displayOrder - b.displayOrder || a.id - b.id,
  );
  const parents = sorted.filter((cat) => cat.parentId === null);
  const parentIds = new Set(parents.map((p) => p.id));

  const groups: CategoryOptionGroup[] = parents.map((parent) => ({
    parent,
    children: sorted.filter((cat) => cat.parentId === parent.id),
  }));

  const orphans = sorted.filter(
    (cat) => cat.parentId !== null && !parentIds.has(cat.parentId),
  );

  return { groups, orphans };
}

export function HomePage() {
  const [searchParams, setSearchParams] = useSearchParams();

  const [categories, setCategories] = useState<Category[]>([]);
  const [items, setItems] = useState<ItemSummary[]>([]);
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [isLoadingItems, setIsLoadingItems] = useState(true);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const q = searchParams.get("q") ?? "";
  const categoryId = searchParams.get("categoryId") ?? "";
  const minPrice = searchParams.get("minPrice") ?? "";
  const maxPrice = searchParams.get("maxPrice") ?? "";
  const saleStatus = searchParams.get("saleStatus") ?? "";
  const sort = searchParams.get("sort") ?? "";
  const sellerId = searchParams.get("sellerId") ?? "";

  const hasSearchQuery = q.trim().length > 0;
  const effectiveSearchMode = hasSearchQuery ? ("hybrid" as const) : undefined;
  const effectiveSort =
    !hasSearchQuery && (sort === "relevance" || sort === "newest")
      ? ""
      : sort;

  const [minPriceDraft, setMinPriceDraft] = useState(minPrice);
  const [maxPriceDraft, setMaxPriceDraft] = useState(maxPrice);

  useEffect(() => {
    setMinPriceDraft(minPrice);
    setMaxPriceDraft(maxPrice);
  }, [minPrice, maxPrice]);

  useEffect(() => {
    const controller = new AbortController();
    fetchCategories(controller.signal)
      .then((list) => setCategories(list))
      .catch(() => {});
    return () => controller.abort();
  }, []);

  useEffect(() => {
    const controller = new AbortController();

    const loadInitialItems = async () => {
      setIsLoadingItems(true);
      setErrorMessage(null);
      try {
        const res = await fetchItems(
          {
            q: q.trim() || undefined,
            categoryId: categoryId || undefined,
            minPrice: minPrice || undefined,
            maxPrice: maxPrice || undefined,
            saleStatus: saleStatus || undefined,
            searchMode: effectiveSearchMode,
            sort: effectiveSort || undefined,
            sellerId: sellerId || undefined,
          },
          controller.signal,
        );
        setItems(res.items);
        setNextCursor(res.nextCursor);
      } catch (err) {
        if (err instanceof DOMException && err.name === "AbortError") {
          return;
        }
        setErrorMessage(
          isApiClientError(err)
            ? err.message
            : "商品の読み込みに失敗しました。",
        );
      } finally {
        if (!controller.signal.aborted) {
          setIsLoadingItems(false);
        }
      }
    };

    void loadInitialItems();
    return () => controller.abort();
  }, [
    q,
    categoryId,
    minPrice,
    maxPrice,
    saleStatus,
    effectiveSearchMode,
    effectiveSort,
    sellerId,
  ]);

  const { groups: categoryGroups, orphans: orphanCategories } = useMemo(
    () => buildCategoryGroups(categories),
    [categories],
  );

  const selectedCategoryName = useMemo(() => {
    if (!categoryId) {
      return null;
    }
    const found = categories.find((cat) => String(cat.id) === categoryId);
    return found ? found.name : null;
  }, [categories, categoryId]);

  const updateParams = (updates: Record<string, string | null>) => {
    const next = new URLSearchParams(searchParams);
    for (const [key, value] of Object.entries(updates)) {
      if (value === null || value === "") {
        next.delete(key);
      } else {
        next.set(key, value);
      }
    }
    setSearchParams(next);
  };

  const handlePriceSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    updateParams({
      minPrice: minPriceDraft.trim() || null,
      maxPrice: maxPriceDraft.trim() || null,
    });
  };

  const handleLoadMore = async () => {
    if (!nextCursor || isLoadingMore) {
      return;
    }

    setIsLoadingMore(true);
    setErrorMessage(null);
    try {
      const res = await fetchItems({
        q: q.trim() || undefined,
        categoryId: categoryId || undefined,
        minPrice: minPrice || undefined,
        maxPrice: maxPrice || undefined,
        saleStatus: saleStatus || undefined,
        searchMode: effectiveSearchMode,
        sort: effectiveSort || undefined,
        sellerId: sellerId || undefined,
        cursor: nextCursor,
      });
      setItems((prev) => {
        const seen = new Set(prev.map((item) => item.id));
        const appended = res.items.filter((item) => !seen.has(item.id));
        return [...prev, ...appended];
      });
      setNextCursor(res.nextCursor);
    } catch (err) {
      setErrorMessage(
        isApiClientError(err)
          ? err.message
          : "追加の商品を読み込めませんでした。",
      );
    } finally {
      setIsLoadingMore(false);
    }
  };

  const hasFilters = Boolean(
    q || categoryId || minPrice || maxPrice || saleStatus || sort || sellerId,
  );

  const headingTitle =
    sellerId === "me"
      ? "出品管理"
      : q
        ? `「${q}」の検索結果`
        : selectedCategoryName ?? "すべての商品";

  return (
    <div>
      <section className="home-toolbar">
        <div className="home-heading">
          <h1 className="home-heading__title">{headingTitle}</h1>
          {!isLoadingItems ? (
            <span className="home-heading__count tabular-nums">
              {items.length}件{nextCursor ? "+" : ""}
            </span>
          ) : null}
        </div>

        <select
          className="home-select"
          aria-label="並び替え"
          value={effectiveSort}
          onChange={(event) =>
            updateParams({ sort: event.target.value || null })
          }
        >
          {hasSearchQuery ? (
            <>
              <option value="">並び替え：関連度順</option>
              <option value="newest">新着順</option>
              <option value="price_asc">価格が安い順</option>
              <option value="price_desc">価格が高い順</option>
            </>
          ) : (
            <>
              <option value="">並び替え：新着順</option>
              <option value="price_asc">価格が安い順</option>
              <option value="price_desc">価格が高い順</option>
            </>
          )}
        </select>
      </section>

      <section className="home-filter-bar" aria-label="絞り込み条件">
        <select
          className="home-select"
          aria-label="カテゴリ"
          value={categoryId}
          onChange={(event) =>
            updateParams({ categoryId: event.target.value || null })
          }
        >
          <option value="">すべてのカテゴリ</option>
          {categoryGroups.map(({ parent, children }) =>
            children.length > 0 ? (
              <optgroup key={parent.id} label={parent.name}>
                <option value={String(parent.id)}>{parent.name}（すべて）</option>
                {children.map((child) => (
                  <option key={child.id} value={String(child.id)}>
                    {child.name}
                  </option>
                ))}
              </optgroup>
            ) : (
              <option key={parent.id} value={String(parent.id)}>
                {parent.name}
              </option>
            ),
          )}
          {orphanCategories.map((cat) => (
            <option key={cat.id} value={String(cat.id)}>
              {cat.name}
            </option>
          ))}
        </select>

        <form className="home-price-group" onSubmit={handlePriceSubmit}>
          <input
            type="number"
            min={0}
            inputMode="numeric"
            className="home-price-input tabular-nums"
            placeholder="下限 ¥"
            aria-label="価格下限"
            value={minPriceDraft}
            onChange={(event) => setMinPriceDraft(event.target.value)}
            onBlur={() =>
              updateParams({
                minPrice: minPriceDraft.trim() || null,
                maxPrice: maxPriceDraft.trim() || null,
              })
            }
          />
          <span className="home-price-sep">〜</span>
          <input
            type="number"
            min={0}
            inputMode="numeric"
            className="home-price-input tabular-nums"
            placeholder="上限 ¥"
            aria-label="価格上限"
            value={maxPriceDraft}
            onChange={(event) => setMaxPriceDraft(event.target.value)}
            onBlur={() =>
              updateParams({
                minPrice: minPriceDraft.trim() || null,
                maxPrice: maxPriceDraft.trim() || null,
              })
            }
          />
          <button type="submit" className="sr-only">
            価格帯を適用
          </button>
        </form>

        {sellerId === "me" ? (
          <>
            <button
              type="button"
              className={`filter-chip ${
                saleStatus === "" ? "filter-chip--active" : ""
              }`}
              onClick={() => updateParams({ saleStatus: null })}
            >
              すべて
            </button>
            <button
              type="button"
              className={`filter-chip ${
                saleStatus === "on_sale" ? "filter-chip--active" : ""
              }`}
              onClick={() => updateParams({ saleStatus: "on_sale" })}
            >
              販売中
            </button>
            <button
              type="button"
              className={`filter-chip ${
                saleStatus === "sold" ? "filter-chip--active" : ""
              }`}
              onClick={() => updateParams({ saleStatus: "sold" })}
            >
              売り切れ
            </button>
          </>
        ) : (
          <button
            type="button"
            className={`filter-chip ${
              saleStatus === "on_sale" ? "filter-chip--active" : ""
            }`}
            onClick={() =>
              updateParams({
                saleStatus: saleStatus === "on_sale" ? null : "on_sale",
              })
            }
          >
            販売中のみ
          </button>
        )}

        {hasFilters ? (
          <Button
            variant="ghost"
            size="sm"
            pill
            onClick={() => setSearchParams(new URLSearchParams())}
          >
            条件をクリア
          </Button>
        ) : null}
      </section>

      {sellerId === "me" ? (
        <div className="home-active-banner">
          <span>
            あなたが出品した商品（販売済み・下書き・非公開を含む）を表示しています。
          </span>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => updateParams({ sellerId: null, saleStatus: null })}
          >
            すべての出品に戻る
          </Button>
        </div>
      ) : null}

      {errorMessage ? (
        <div className="home-error" role="alert">
          {errorMessage}
        </div>
      ) : null}

      {isLoadingItems ? (
        <LoadingState message="商品を読み込んでいます..." />
      ) : items.length === 0 ? (
        <section className="home-empty">
          <h2 className="home-empty__title">条件に合う商品が見つかりませんでした</h2>
          <p className="home-empty__desc">
            キーワードや価格帯、カテゴリの条件を変更して再度お試しください。
          </p>
          <div className="home-empty__actions">
            {hasFilters ? (
              <Button
                variant="secondary"
                size="sm"
                onClick={() => setSearchParams(new URLSearchParams())}
              >
                条件をリセット
              </Button>
            ) : null}
            <Link to="/sell">
              <Button variant="accent" size="sm">
                商品を出品する
              </Button>
            </Link>
          </div>
        </section>
      ) : (
        <>
          <section className="product-grid" aria-label="商品一覧">
            {items.map((item) => (
              <ItemCard key={item.id} item={item} />
            ))}
          </section>

          {nextCursor ? (
            <div className="home-pagination">
              <Button
                variant="secondary"
                pill
                isLoading={isLoadingMore}
                loadingLabel="読み込み中..."
                onClick={() => void handleLoadMore()}
              >
                もっと見る
              </Button>
            </div>
          ) : null}
        </>
      )}
    </div>
  );
}