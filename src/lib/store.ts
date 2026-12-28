"use client";

import { useSyncExternalStore } from "react";
import { itemKey, parseList } from "./parse";
import type { ListItem, PriceResult, StoreId } from "./types";

type ByStore<T> = Partial<Record<StoreId, T>>;
export type Lookup = { status: "loading" } | { status: "error" } | { status: "done"; result: PriceResult };

export interface ShopState {
  items: ListItem[];
  /** Prices the shopper typed in, by item key. */
  own: Record<string, ByStore<{ price: number; seen: string }>>;
  /** Products the shopper picked in place of our match, by item key. */
  picked: Record<string, ByStore<string>>;
  lookups: Record<string, Lookup>;
  /** True once Compare was pressed. New items then get priced on their own. */
  comparing: boolean;
  toast: { id: number; text: string; undo?: () => void } | null;
}

export const needsRetry = (l: Lookup) => l.status === "error" || (l.status === "done" && l.result.failed.length > 0);

const STORAGE_KEY = "goshop";
const AT_ONCE = 3;
const EMPTY: ShopState = { items: [], own: {}, picked: {}, lookups: {}, comparing: false, toast: null };

let state = EMPTY;
let loaded = false;
const listeners = new Set<() => void>();

function load() {
  loaded = true;
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "null");
    if (Array.isArray(saved?.items)) {
      state = { ...EMPTY, items: saved.items, own: saved.own ?? {}, picked: saved.picked ?? {} };
    }
  } catch {
    // Unreadable or blocked storage: start with an empty list.
  }
}

function set(patch: Partial<ShopState>) {
  state = { ...state, ...patch };
  try {
    const { items, own, picked } = state;
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ items, own, picked }));
  } catch {
    // Storage full or blocked: the list still works until the tab closes.
  }
  listeners.forEach((l) => l());
}

export function useShop(): ShopState {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    () => {
      if (!loaded) load();
      return state;
    },
    () => EMPTY,
  );
}

/** Starts lookups for items without prices, a few at a time. */
function pump() {
  if (!state.comparing) return;
  let busy = Object.values(state.lookups).filter((l) => l.status === "loading").length;
  for (const { text } of state.items) {
    if (busy >= AT_ONCE) return;
    const key = itemKey(text);
    if (state.lookups[key]) continue;
    busy++;
    set({ lookups: { ...state.lookups, [key]: { status: "loading" } } });
    void fetch(`/api/prices?${new URLSearchParams({ item: text })}`)
      .then(async (res): Promise<Lookup> => (res.ok ? { status: "done", result: await res.json() } : { status: "error" }))
      .catch((): Lookup => ({ status: "error" }))
      .then((lookup) => {
        set({ lookups: { ...state.lookups, [key]: lookup } });
        pump();
      });
  }
}

let toastId = 0;
function toast(text: string, undo?: () => void) {
  set({ toast: { id: ++toastId, text, undo } });
}

export const actions = {
  /** Adds typed or pasted text. Items already listed gain quantity instead. Returns how many were read. */
  add(input: string): number {
    const parsed = parseList(input);
    let items = state.items;
    for (const { text, qty } of parsed) {
      const key = itemKey(text);
      const match = items.find((i) => itemKey(i.text) === key);
      items = match
        ? items.map((i) => (i === match ? { ...i, qty: Math.min(99, i.qty + qty) } : i))
        : [...items, { id: crypto.randomUUID(), text, qty }];
    }
    if (parsed.length) set({ items });
    pump();
    return parsed.length;
  },
  setQty(id: string, qty: number) {
    set({ items: state.items.map((i) => (i.id === id ? { ...i, qty: Math.min(99, Math.max(1, qty)) } : i)) });
  },
  remove(id: string, name: string) {
    const at = state.items.findIndex((i) => i.id === id);
    if (at < 0) return;
    const item = state.items[at];
    set({ items: state.items.filter((i) => i.id !== id) });
    toast(`Removed ${name}`, () => {
      set({ items: state.items.toSpliced(Math.min(at, state.items.length), 0, item) });
      pump();
    });
  },
  clear() {
    const { items, comparing } = state;
    set({ items: [], comparing: false });
    toast("List cleared", () => {
      set({ items: [...items, ...state.items], comparing });
      pump();
    });
  },
  /** Prices the list. Items we could not fully check last time are tried again. */
  compare() {
    const lookups = Object.fromEntries(Object.entries(state.lookups).filter(([, l]) => !needsRetry(l)));
    set({ comparing: true, lookups });
    pump();
  },
  pick(key: string, store: StoreId, offerId: string) {
    const own = { ...state.own[key] };
    delete own[store];
    set({
      picked: { ...state.picked, [key]: { ...state.picked[key], [store]: offerId } },
      own: { ...state.own, [key]: own },
    });
  },
  setOwn(key: string, store: StoreId, price: number) {
    set({ own: { ...state.own, [key]: { ...state.own[key], [store]: { price, seen: new Date().toISOString() } } } });
  },
  clearOwn(key: string, store: StoreId) {
    const own = { ...state.own[key] };
    delete own[store];
    set({ own: { ...state.own, [key]: own } });
  },
  toast,
  dismissToast(id: number) {
    if (state.toast?.id === id) set({ toast: null });
  },
};
