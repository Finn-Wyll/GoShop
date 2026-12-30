# GoShop

Type or paste a grocery list and see what it costs at Checkers, Pick n Pay, Woolworths and SPAR.

- **One Store** totals the whole list at each store and marks the cheapest.
- **Per Item** shows the cheapest store for each item, and what a trip split across stores would cost.

Tap any price to choose a different matching product or enter the price you saw in the shop. The small leaflet icon beside a special opens the leaflet picture it was read from, with the item ringed. The list and your own prices are saved in the browser.

GoShop is made for personal use in KwaZulu-Natal. It is free to run.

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
| [Woolworths' own site](https://www.woolworths.co.za) | Woolworths | Its aisle pages, read once a week at one page every ten seconds. Used ahead of Pricey. The prices are those shown without a delivery address. |
| [Pick n Pay's own site](https://www.pnp.co.za) | Pick n Pay | Its aisles, read once a week at one page every ten seconds, between 04:00 and 08:45 UTC as its robots.txt asks. Used ahead of Pricey. The prices are those of the branch it shows without a delivery address, which is in Cape Town. Smart Shopper prices are listed beside the shelf price. |
| [Pricey](https://www.pricey.co.za) | Mostly Checkers, Pick n Pay and Woolworths | Read from its public search pages. There is no agreement or official API. Its listings carry no price date, but some show a usual price beside a special. |
| SPAR's weekly leaflets | SPAR, by region | Pictures from [SPAR's site](https://www.spar.co.za/region-and-national-specials), read on your own machine. |
| Checkers and Pick n Pay weekly leaflets | KwaZulu-Natal | Pictures from [My Catalogue](https://my-catalogue.co.za), read the same way. Its operator sells leaflet data, so keep this to light personal use. |
| Your own feed | Any store | Optional, see below. |
| Prices the shopper enters | Any store | Stay in that browser. |

The stores publish no price API. Checkers refuses automated requests, and this app does not try to get around that. SPAR stores set their own prices and few are online, so outside the specials SPAR relies on a feed or prices you enter.

### Leaflet Specials

The app checks for new leaflets every six hours while it is in use. It starts in KwaZulu-Natal, and the region can be changed under the list. New pages are read in the background, a few seconds each, so the first run takes about a minute. The text is kept in `.goshop/`, or in Blob storage when hosted, and each page is read only once.

- Text recognition runs locally with PaddleOCR models, so nothing is sent to a paid service.
- A price that is unclear, or could belong to more than one product, is left out.
- "Buy 3 for R50" counts only when the list has enough of the item.
- Many specials need a SPAR Rewards, Smart Shopper or Xtra Savings card. Those are marked.
- SUPERSPAR's pictures for KwaZulu-Natal are too small to read, so choose SPAR there.
- Woolworths has no weekly leaflet.

## Hosting It

It runs on your own computer with `npm run build` and `npm start`, or on Vercel's free Hobby plan, which is for personal use.

On Vercel it needs a private Blob store connected to the project, to keep what was read, and two environment variables:

- `GOSHOP_CODE`, in lower case: asked for once on each device, so the site stays in the family. A link ending in `/?code=your-code` enters it for you. Without it a Vercel copy lets nobody in.
- `CRON_SECRET`: lets Vercel's daily job in, a fallback described below. `vercel.json` sets its time.

Reading leaflets is slow on Vercel, so a GitHub Action (`.github/workflows/leaflets.yml`) reads KwaZulu-Natal's at 03:17 South African time every day and sends the text to the app. Opening the app then only looks up what is saved. The Action proves who it is with the token GitHub signs for each run, so it needs no stored key. To run it by hand, open the repository's Actions tab, choose "Read leaflets" and press "Run workflow".

A second Action (`.github/workflows/shops.yml`) reads the shops' own sites every Wednesday and sends the prices the same way. It takes an hour or two because it goes slowly, and it rests or stops when a shop stops answering. Prices it did not get to are kept for 30 days.

- GitHub runs schedules from the default branch only, and pauses them in public repositories after 60 days without a commit. It emails you first, and one click turns it back on.
- If the Action stops, Vercel's own daily job reads what is missing, only more slowly.
- Other regions are still read when someone picks them, which can take several minutes when hosted.
- If the app's address, the repository's name or the workflow's file name changes, update `GOSHOP_URL` in the workflow and `src/lib/github.ts`.

Every push to `main` deploys.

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
- A missing price is filled with one from the middle of what the other stores charge and marked "est."
- Prices are always what the pack costs at the till. If a store only has another size, its total uses an estimate, and you can choose that pack instead. Prices are only ever multiplied, never divided: two of an item cost twice the price, or one pack of double the size if that is less.
- Meat sold by the kilogram is priced for whole kilograms and up.
- A deal like "3 for R50" costs R50 once the list has 3. Extras are added at the normal price. Different items count together when the leaflet prints them in the same special.
- When the list is at least halfway to a deal that would be used, a button offers to add the rest.
- The 132 groceries in the search and aisles are in `src/lib/catalog.ts`, each with its aisle and usual size. Anything else can still be added by typing it; the stores are searched for those words.
- `src/lib/search.ts` ranks what is typed: exact names first, then names that start with it, and it forgives one wrong letter.
- A listing far below others for the same size is moved down and flagged as possibly out of date.

The rules are in `src/lib/basket.ts` and `src/lib/match.ts`.
