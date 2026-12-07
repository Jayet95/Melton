import { createContext, useCallback, useContext, useEffect, useMemo, useReducer, useState, type ReactNode } from "react";

import type { Product } from "@/types/catalog";
import type { FulfilmentMethod } from "@/types/delivery";
import { cartTotals } from "@/lib/cart-math";
import { localName, t } from "@/lib/i18n";

const STORAGE_KEY = "melton-cart-v2";
/** Order sent to the payment page; the success page empties the cart when it returns. */
export const PENDING_ORDER_KEY = "melton-pending-order";
export const MAX_QTY = 9999;

/**
 * A cart line keeps a snapshot of the product for display. The server re-prices every
 * line from the catalog when the order is created, so a stale snapshot can't change the price.
 */
export interface CartLine {
  slug: string;
  qty: number;
  name: string;
  /** English product name, when the catalog has one (display via localName). */
  nameEn?: string | undefined;
  brand: string;
  sku: string;
  /** Agorot. */
  price: number;
  unitLabel: string;
  image: string;
  weightKg: number;
  /** Customer request for this line, e.g. cutting sizes. */
  note?: string | undefined;
}

interface CartState {
  items: CartLine[];
  method: FulfilmentMethod;
}

type Action =
  | { type: "load"; state: CartState }
  | { type: "add"; line: CartLine }
  | { type: "set"; slug: string; qty: number }
  | { type: "remove"; slug: string }
  | { type: "method"; method: FulfilmentMethod }
  | { type: "clear" };

const clampQty = (n: number) => Math.max(1, Math.min(MAX_QTY, Math.floor(n)));

function reducer(state: CartState, action: Action): CartState {
  switch (action.type) {
    case "load":
      return action.state;
    case "add": {
      const existing = state.items.find((i) => i.slug === action.line.slug);
      const items = existing
        ? state.items.map((i) => (i.slug === action.line.slug ? { ...action.line, note: action.line.note ?? i.note, qty: clampQty(i.qty + action.line.qty) } : i))
        : [...state.items, { ...action.line, qty: clampQty(action.line.qty) }];
      return { ...state, items };
    }
    case "set":
      return { ...state, items: state.items.map((i) => (i.slug === action.slug ? { ...i, qty: clampQty(action.qty) } : i)) };
    case "remove":
      return { ...state, items: state.items.filter((i) => i.slug !== action.slug) };
    case "method":
      return { ...state, method: action.method };
    case "clear":
      return { ...state, items: [] };
  }
}

function isLine(v: unknown): v is CartLine {
  if (typeof v !== "object" || v === null) return false;
  const o = v as Record<string, unknown>;
  return typeof o["slug"] === "string" && typeof o["qty"] === "number" && typeof o["name"] === "string" && typeof o["price"] === "number" && Number.isInteger(o["price"]);
}

function readStored(): CartState | null {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { items?: unknown; method?: unknown };
    const items = Array.isArray(parsed.items) ? parsed.items.filter(isLine).map((i) => ({ ...i, qty: clampQty(i.qty) })) : [];
    return { items, method: parsed.method === "pickup" ? "pickup" : "delivery" };
  } catch {
    return null;
  }
}

interface CartContextValue {
  lines: CartLine[];
  method: FulfilmentMethod;
  totals: ReturnType<typeof cartTotals>;
  isDrawerOpen: boolean;
  setDrawerOpen: (open: boolean) => void;
  addItem: (product: Product, qty: number, options?: { openDrawer?: boolean; note?: string }) => void;
  setQty: (slug: string, qty: number) => void;
  removeItem: (slug: string) => void;
  setMethod: (method: FulfilmentMethod) => void;
  clear: () => void;
}

const CartContext = createContext<CartContextValue | null>(null);

export function CartProvider({ children, onAdded }: { children: ReactNode; onAdded?: (message: string) => void }) {
  const [state, dispatch] = useReducer(reducer, { items: [], method: "delivery" });
  const [loaded, setLoaded] = useState(false);
  const [isDrawerOpen, setDrawerOpen] = useState(false);

  // Read the saved cart after hydration so server and first client render match.
  useEffect(() => {
    const stored = readStored();
    if (stored) dispatch({ type: "load", state: stored });
    setLoaded(true);
  }, []);

  useEffect(() => {
    if (!loaded) return;
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Storage full or blocked: the cart still works for this visit.
    }
  }, [state, loaded]);

  const totals = useMemo(() => cartTotals(state.items), [state.items]);

  const addItem = useCallback(
    (product: Product, qty: number, options?: { openDrawer?: boolean; note?: string }) => {
      if (product.price <= 0) return; // "price on request" products are quoted, not sold online
      dispatch({
        type: "add",
        line: { slug: product.slug, qty, name: product.name, ...(product.nameEn ? { nameEn: product.nameEn } : {}), brand: product.brand, sku: product.sku, price: product.price, unitLabel: product.unitLabel, image: product.images[0] ?? "", weightKg: product.weightKg, ...(options?.note ? { note: options.note } : {}) },
      });
      onAdded?.(t("נוספו {qty} × {name} לעגלה", { qty, name: localName(product) }));
      if (options?.openDrawer ?? true) setDrawerOpen(true);
    },
    [onAdded],
  );

  const value = useMemo<CartContextValue>(
    () => ({
      lines: state.items,
      method: state.method,
      totals,
      isDrawerOpen,
      setDrawerOpen,
      addItem,
      setQty: (slug, qty) => dispatch({ type: "set", slug, qty }),
      removeItem: (slug) => dispatch({ type: "remove", slug }),
      setMethod: (method) => dispatch({ type: "method", method }),
      clear: () => dispatch({ type: "clear" }),
    }),
    [state, totals, isDrawerOpen, addItem],
  );

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart(): CartContextValue {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error("useCart must be used inside CartProvider");
  return ctx;
}
