// File: src/contexts/ListingDraftContext.tsx
import { createContext, useCallback, useContext, useMemo, useState } from "react";
import type { ReactNode } from "react";
import type { FillListingFormUiAction } from "../types/api";

export type ListingDraftPayload = FillListingFormUiAction["payload"];

interface ListingDraftContextValue {
  draft: ListingDraftPayload | null;
  setListingDraft: (payload: ListingDraftPayload) => void;
  clearListingDraft: () => void;
}

const ListingDraftContext = createContext<ListingDraftContextValue | null>(
  null,
);

export function ListingDraftProvider({ children }: { children: ReactNode }) {
  const [draft, setDraft] = useState<ListingDraftPayload | null>(null);

  const setListingDraft = useCallback((payload: ListingDraftPayload) => {
    setDraft(payload);
  }, []);

  const clearListingDraft = useCallback(() => {
    setDraft(null);
  }, []);

  const value = useMemo<ListingDraftContextValue>(
    () => ({
      draft,
      setListingDraft,
      clearListingDraft,
    }),
    [draft, setListingDraft, clearListingDraft],
  );

  return (
    <ListingDraftContext.Provider value={value}>
      {children}
    </ListingDraftContext.Provider>
  );
}

export function useListingDraft(): ListingDraftContextValue {
  const ctx = useContext(ListingDraftContext);
  if (!ctx) {
    throw new Error("useListingDraft must be used within ListingDraftProvider");
  }
  return ctx;
}