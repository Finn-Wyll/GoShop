import type { StoreId } from "./types";

/** Today's date in South Africa, like 2026-12-30. */
export const today = (now = new Date()) => new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Johannesburg" }).format(now);

const CARDS: Partial<Record<StoreId, string>> = { spar: "a SPAR Rewards", pnp: "a Smart Shopper", checkers: "an Xtra Savings" };
export const cardNote = (store: StoreId) => CARDS[store] && `Needs ${CARDS[store]} card.`;
