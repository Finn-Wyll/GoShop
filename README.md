# GoShop

Type or paste a grocery list and see what it costs at Checkers, Pick n Pay, Woolworths and SPAR.

- **One Store** totals the whole list at each store and marks the cheapest.
- **Per Item** shows the cheapest store for each item, and what a trip split across stores would cost.

Tap any price to choose a different matching product or enter the price you saw in the shop. The list and your own prices are saved in the browser.

## Run It

Needs Node 20.9 or newer.

```bash
npm install
npm run dev
```

Checks: `npm test`, `npm run typecheck`, `npm run lint`, `npm run build`.

## Where Prices Come From

| Source | Covers | Notes |
| --- | --- | --- |
| [Pricey](https://www.pricey.co.za) | Mostly Checkers, Pick n Pay and Woolworths | Read from its public search pages. There is no agreement or official API, so contact Pricey before launching this publicly. Its listings carry no price date. |
| Published basket surveys | Staples at all four stores | Typed into `src/lib/catalog.ts` with the date each was collected. Add newer surveys there. |
| Your own feed | Any store | Optional, see below. |
| Prices the shopper enters | Any store | Stay in that browser. |

The stores publish no price API. Checkers and Pick n Pay refused automated requests when this was built, and this app does not try to get around that. SPAR stores set their own prices and few are online, so SPAR usually needs a feed or prices you enter before it can be ranked.

### Adding a Feed

Set these where the app runs. Each store has its own pair, with the prefix `CHECKERS`, `PNP`, `WOOLWORTHS` or `SPAR`:

```bash
SPAR_FEED_URL="https://example.com/search?q={query}"
SPAR_FEED_TOKEN="optional, sent as a bearer token"
```

The URL must return JSON like `[{ "name": "Full Cream Milk 2L", "price": 34.99, "url": "https://…" }]`.

## How the Cheapest Store Is Picked

- Prices older than 120 days are shown with their date but can't win.
- A store is ranked only if it has recent prices for at least 60% of the list.
- A missing price is filled with the middle of what the other stores charge and marked "est."
- Pack sizes are matched to the size on the list. If only another size is found, the price is scaled.
- A listing far below others for the same size is moved down and flagged as possibly out of date.

The rules are in `src/lib/basket.ts` and `src/lib/match.ts`.
