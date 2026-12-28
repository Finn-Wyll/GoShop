import type { Size, StoreId } from "./types";
import { parseSize, stripSize } from "./size";

export interface PublishedSource {
  name: string;
  url: string;
  /** When the prices were collected, not when the article went up. */
  seen: string;
}

/** Published price surveys. Every number below comes from one of these pages. */
export const SURVEYS = {
  facts2026: {
    name: "Facts About South Africa basket",
    url: "https://community.southafricafacts.co.za/t/grocery-basket-price-comparison-checkers-vs-pick-n-pay-vs-woolworths-may-2026/199",
    seen: "2026-11-15",
  },
  citizen2026: {
    name: "The Citizen house brand survey",
    url: "https://www.citizen.co.za/business/personal-finance/battle-of-the-house-brands-how-the-prices-compare/",
    seen: "2026-04-03",
  },
  businesstech2025: {
    name: "BusinessTech basket",
    url: "https://businesstech.co.za/news/business/844232/walmart-prices-vs-woolworths-checkers-pick-n-pay-and-spar-and-the-winner-is-clear/",
    seen: "2025-11-22",
  },
} satisfies Record<string, PublishedSource>;

type SurveyId = keyof typeof SURVEYS;

export interface PublishedPrice {
  survey: SurveyId;
  prices: Partial<Record<StoreId, number>>;
  note?: string;
}

export interface CatalogItem {
  id: string;
  name: string;
  size: string;
  /** What shoppers type for this item, in the singular. */
  aliases: string[];
  /** Search term to send to the stores, when the name alone is a poor one. */
  search?: string;
  /** Every pattern must appear in a matching product name. */
  must: RegExp[];
  /** None of these may appear. */
  not?: RegExp;
  published?: PublishedPrice[];
}

const HOUSE = "House brand, rounded to the nearest rand. The survey did not list a pack size.";
const all = (checkers: number, spar: number, pnp: number, woolworths: number) => ({ checkers, spar, pnp, woolworths });

export const CATALOG: CatalogItem[] = [
  {
    id: "milk-2l", name: "Full Cream Milk", size: "2 L",
    aliases: ["milk", "full cream milk", "fresh milk", "2l milk"],
    must: [/milk/i, /full cream|jersey|fresh or ultra/i], not: /long life|uht|powder|flavour|butter|condensed|chocolate|yoghurt/i,
    published: [
      { survey: "facts2026", prices: { checkers: 37.99, pnp: 34.99, woolworths: 38.99 } },
      { survey: "businesstech2025", prices: all(32.99, 29.99, 34.99, 38.99) },
    ],
  },
  {
    id: "long-life-milk", name: "Long Life Milk", size: "1 L", aliases: ["long life milk", "uht milk"],
    must: [/milk/i, /long ?life|uht/i], not: /flavour|powder|chocolate|almond|soy|oat|coconut|low fat|fat free|x ?6/i,
  },
  {
    id: "white-bread", name: "White Bread", size: "700 g", aliases: ["bread", "white bread", "loaf of bread", "loaf"],
    must: [/white/i, /bread/i], not: /roll|maize|rice bread|low gi|garlic|flour|crumbs|wrap|best of both|sourdough|ciabatta/i,
    published: [
      { survey: "facts2026", prices: { checkers: 17.99, pnp: 17.99, woolworths: 21.99 } },
      { survey: "businesstech2025", prices: all(19.99, 19.99, 19.99, 21.99), note: "Albany Superior sliced white." },
    ],
  },
  {
    id: "brown-bread", name: "Brown Bread", size: "700 g", aliases: ["brown bread"],
    must: [/brown/i, /bread/i], not: /roll|flour|crumbs|low gi|garlic|wrap/i,
  },
  {
    id: "eggs-18", name: "Large Eggs", size: "18 pack", aliases: ["egg", "large egg"], search: "large eggs",
    must: [/eggs/i, /large/i], not: /extra large|chocolate|quail|noodle|free range|marshmallow/i,
    published: [
      { survey: "facts2026", prices: { checkers: 59.99, pnp: 51, woolworths: 91.99 }, note: "Woolworths eggs are free range. Pick n Pay was worked out from a 30 pack." },
    ],
  },
  {
    id: "eggs-30", name: "Tray of Large Eggs", size: "30 pack", aliases: ["egg tray", "tray of eggs", "30 egg"], search: "large eggs",
    must: [/eggs/i], not: /chocolate|quail|noodle|free range|marshmallow/i,
    published: [{ survey: "citizen2026", prices: all(70, 85, 80, 175), note: "House brand, rounded to the nearest rand." }],
  },
  {
    id: "butter", name: "Salted Butter", size: "500 g", aliases: ["butter", "salted butter"],
    must: [/butter/i, /(^|[^n])salted/i], not: /unsalted|peanut|spread|biscuit|popcorn|margarine|caramel/i,
    published: [{ survey: "facts2026", prices: { checkers: 99.99, pnp: 83.99, woolworths: 99.99 } }],
  },
  {
    id: "cheddar", name: "Cheddar Cheese", size: "400 g", aliases: ["cheese", "cheddar", "cheddar cheese"],
    must: [/cheddar/i], not: /processed|spread|chips|flavour|sauce|slices? wedges|crackers|snack|sprinkle|biscuit|grated/i,
    published: [{ survey: "facts2026", prices: { checkers: 99.99, pnp: 104.99, woolworths: 99.99 } }],
  },
  {
    id: "yoghurt", name: "Plain Yoghurt", size: "1 kg", aliases: ["yoghurt", "yogurt", "plain yoghurt", "plain yogurt"], search: "plain yoghurt",
    must: [/yog(h)?urt/i, /plain|natural/i], not: /flavour|drink|raisin|coated|fruit/i,
  },
  {
    id: "chicken-breast", name: "Chicken Breast Fillets", size: "1 kg", aliases: ["chicken breast", "chicken breast fillet", "chicken fillet", "chicken"],
    search: "chicken breast fillets",
    must: [/chicken/i, /breast/i], not: /crumbed|smoked|sliced|stir ?fry|schnitzel|nugget|burger|strips|free range|free-range|mayo|noodle|flavour|cooked|roast|topped|stuffed|mozzarella|marinated|basted/i,
    published: [{ survey: "facts2026", prices: { checkers: 79.99, pnp: 79.99, woolworths: 114.99 }, note: "Woolworths price is for a premium line." }],
  },
  {
    id: "beef-mince", name: "Lean Beef Mince", size: "500 g", aliases: ["mince", "beef mince", "lean mince", "lean beef mince"], search: "lean beef mince",
    must: [/mince/i, /beef|lean/i], not: /ostrich|chicken|pork|lamb|soya|spice|pie|vetkoek|flavour|plant/i,
    published: [{ survey: "facts2026", prices: { checkers: 62.5, pnp: 69.99, woolworths: 84.99 }, note: "Woolworths mince is free range." }],
  },
  {
    id: "bacon", name: "Back Bacon", size: "200 g", aliases: ["bacon", "back bacon"],
    must: [/bacon/i], not: /flavour|chips|bits|macon|kips|cheese|spread|crackers|viennas?|noodle/i,
  },
  {
    id: "boerewors", name: "Boerewors", size: "1 kg", aliases: ["boerewors", "wors"],
    must: [/boerewors|braaiwors/i], not: /roll|spice|flavour|chips|droë|bites/i,
  },
  {
    id: "rice", name: "Tastic Rice", size: "2 kg", aliases: ["rice", "tastic", "tastic rice", "white rice"],
    must: [/tastic/i, /rice/i], not: /brown|basmati|jasmine|wholegrain|aromatic|flavour|savoury/i,
    published: [
      { survey: "facts2026", prices: { checkers: 44.99, pnp: 44.99, woolworths: 44.99 } },
      { survey: "businesstech2025", prices: all(42.99, 44.99, 42.99, 46.99) },
    ],
  },
  {
    id: "maize-meal", name: "Super Maize Meal", size: "2.5 kg", aliases: ["maize meal", "mealie meal", "pap", "iwisa", "mielie meal"], search: "maize meal",
    must: [/maize meal/i], not: /instant|porridge|flavour|special|braai pap/i,
    published: [{ survey: "businesstech2025", prices: all(41.99, 39.99, 39.99, 34.99), note: "Iwisa." }],
  },
  {
    id: "pasta", name: "Pasta", size: "500 g", aliases: ["pasta", "spaghetti", "macaroni"], search: "spaghetti 500g",
    must: [/spaghetti|macaroni|penne|fusilli/i], not: /sauce|cheese|tinned|bolognese|meatball|gluten|chickpea|lentil|fresh/i,
    published: [{ survey: "citizen2026", prices: all(16, 19, 14, 50), note: `${HOUSE} Pick n Pay was on special at two for R28.` }],
  },
  {
    id: "cake-flour", name: "Cake Flour", size: "2.5 kg", aliases: ["flour", "cake flour", "cake wheat flour"], search: "cake flour",
    must: [/cake/i, /flour/i], not: /gluten|self|almond|mix/i,
    published: [{ survey: "businesstech2025", prices: all(41.99, 39.99, 41.99, 41.99), note: "Snowflake." }],
  },
  {
    id: "white-sugar", name: "White Sugar", size: "2.5 kg", aliases: ["sugar", "white sugar"], search: "white sugar",
    must: [/sugar/i, /white/i], not: /free|cubes?|icing|castor|caster|sticks|bread|zero|vinegar|chocolate/i,
    published: [{ survey: "businesstech2025", prices: all(65.99, 63.99, 65.99, 68.99), note: "Selati." }],
  },
  {
    id: "sunflower-oil", name: "Sunflower Oil", size: "2 L", aliases: ["oil", "cooking oil", "sunflower oil"], search: "sunflower oil",
    must: [/sunflower/i, /oil/i], not: /tuna|pilchard|sardine|spray|olive|mussel|oyster|spread/i,
    published: [{ survey: "businesstech2025", prices: all(84.99, 77.99, 74.99, 86.99) }],
  },
  {
    id: "baked-beans", name: "Baked Beans", size: "410 g", aliases: ["baked bean", "tin of beans", "beans"], search: "baked beans",
    must: [/baked beans/i], not: /sausage|chilli|curry|hot|cheese|reduced|lite/i,
    published: [{ survey: "citizen2026", prices: all(13, 15, 12, 17), note: HOUSE }],
  },
  {
    id: "tuna", name: "Tinned Tuna", size: "170 g", aliases: ["tuna", "tinned tuna", "canned tuna"], search: "tuna",
    must: [/tuna/i], not: /cat |dog |mayo|salad|flavour|sushi|lite meal|spread|steak|frozen|pouch|kitten|whiskas/i,
    published: [{ survey: "citizen2026", prices: all(22, 24, 22, 29), note: HOUSE }],
  },
  {
    id: "peanut-butter", name: "Peanut Butter", size: "400 g", aliases: ["peanut butter"],
    must: [/peanut butter/i], not: /chocolate|bar|biscuit|cookie|cups?|flavour|protein|cereal|ice cream|popcorn|granola/i,
    published: [{ survey: "citizen2026", prices: all(40, 47, 40, 52), note: HOUSE }],
  },
  {
    id: "tomato-sauce", name: "Tomato Sauce", size: "700 ml", aliases: ["tomato sauce", "ketchup"], search: "tomato sauce",
    must: [/tomato sauce|ketchup/i], not: /beans|pasta|pilchard|flavour|chips|tuna|sardine|spaghetti|fish|mackerel|sachet/i,
    published: [{ survey: "citizen2026", prices: all(28, 39, 25, 50), note: HOUSE }],
  },
  {
    id: "oats", name: "Oats", size: "1 kg", aliases: ["oat", "oats", "rolled oat", "jungle oats"], search: "oats 1kg",
    must: [/oats/i], not: /bar|flavour|instant|biscuit|bread|drink|milk|muesli|granola|cookie|rusk|crunchies|gluten/i,
    published: [{ survey: "citizen2026", prices: { checkers: 37, pnp: 39, woolworths: 42 }, note: "House brand, rounded to the nearest rand." }],
  },
  {
    id: "weet-bix", name: "Weet-Bix", size: "900 g", aliases: ["weetbix", "weet bix", "cereal"], search: "weet-bix",
    must: [/weet-? ?bix/i], not: /bites|minis|bar|chocolate|drink/i,
  },
  {
    id: "rusks", name: "Rusks", size: "500 g", aliases: ["rusk", "ouma rusk"], search: "rusks",
    must: [/rusks/i], not: /baby|teething|gluten/i,
    published: [{ survey: "citizen2026", prices: all(54, 60, 50, 80), note: HOUSE }],
  },
  {
    id: "tea", name: "Black Tea Bags", size: "100 pack", aliases: ["tea", "tea bag", "teabag", "black tea", "five roses", "joko"], search: "tagless teabags 100",
    must: [/tea ?bags|tea /i], not: /rooibos|green|herbal|chamomile|iced|flavour|biscuit|decaf|towel|spoon|creamer/i,
    published: [{ survey: "citizen2026", prices: all(29, 30, 27, 50), note: HOUSE }],
  },
  {
    id: "coffee", name: "Ricoffy Instant Coffee", size: "750 g", aliases: ["coffee", "ricoffy", "instant coffee"], search: "ricoffy",
    must: [/ricoffy/i], not: /sachet|creamer/i,
    published: [{ survey: "facts2026", prices: { checkers: 179.99, pnp: 174.99, woolworths: 179.99 } }],
  },
  {
    id: "potatoes", name: "Potatoes", size: "2 kg", aliases: ["potato", "spud"], search: "potatoes",
    must: [/potato/i], not: /sweet|chips|baby|wedge|mash|fries|salad|crisps|frozen|bake|starch|flavour|roast|rosti|bread|gnocchi|dauphin/i,
    published: [{ survey: "facts2026", prices: { checkers: 50, pnp: 49.98, woolworths: 55 }, note: "Worked out from the survey's price per kilogram." }],
  },
  {
    id: "onions", name: "Onions", size: "1 kg", aliases: ["onion"], search: "onions",
    must: [/onion/i], not: /spring|soup|flavour|chips|rings|powder|pickled|dried|fried|salad|cheese|red|sprinkle|dip|garlic|crisps|spice/i,
  },
  {
    id: "tomatoes", name: "Tomatoes", size: "1 kg", aliases: ["tomato"], search: "tomatoes",
    must: [/tomato/i], not: /sauce|paste|puree|tinned|canned|chopped|cherry|rosa|soup|dried|ketchup|peeled|diced|pasta|flavour|juice|relish|chutney|whole|braai|spice|baby|chips|basil|mix|in tomato|cocktail|beef|bredie|frozen|bean/i,
  },
  {
    id: "bananas", name: "Bananas", size: "1 kg", aliases: ["banana"], search: "bananas",
    must: [/banana/i], not: /flavour|mageu|yog|chips|bread|loaf|drink|milk|custard|muffin|cake|puree|purity|cereal|baby|smoothie|dried|coated|marie/i,
  },
  {
    id: "apples", name: "Apples", size: "1.5 kg", aliases: ["apple"], search: "apples 1.5kg",
    must: [/apple/i], not: /juice|flavour|pine|sauce|pie|cider|vinegar|drink|dried|crumble|puree|purity|jam|tinned|cereal|rings/i,
  },
  {
    id: "coke", name: "Coca-Cola", size: "2 L", aliases: ["coke", "coca cola", "cola", "cooldrink", "cool drink"], search: "coca-cola 2l",
    must: [/coca-? ?cola|coke/i], not: /zero|light|no sugar|diet|vanilla|cherry/i,
  },
  {
    id: "toilet-paper", name: "2 Ply Toilet Paper", size: "9 pack", aliases: ["toilet paper", "loo paper", "toilet roll", "loo roll"], search: "2 ply toilet paper",
    must: [/toilet/i, /2[ -]?ply|twin ?saver|baby soft|two ply|toilet paper|toilet rolls?/i], not: /1[ -]?ply|wet|moist|holder|brush|cleaner|seat/i,
    published: [
      { survey: "facts2026", prices: { checkers: 69.99, pnp: 69.99, woolworths: 79.99 } },
      { survey: "businesstech2025", prices: all(69.99, 75.95, 74.99, 79.99) },
    ],
  },
  {
    id: "washing-powder", name: "OMO Auto Washing Powder", size: "2 kg", aliases: ["washing powder", "omo", "laundry powder"], search: "omo auto washing powder",
    must: [/omo/i, /powder/i, /auto/i], not: /liquid|capsule|hand wash/i,
    published: [{ survey: "facts2026", prices: { checkers: 104.99, pnp: 109.99, woolworths: 104.99 } }],
  },
  {
    id: "dish-liquid", name: "Dishwashing Liquid", size: "750 ml", aliases: ["dishwashing liquid", "dish soap", "sunlight liquid", "dish liquid"], search: "dishwashing liquid",
    must: [/dish ?wash/i, /liquid/i], not: /auto|machine|rinse|tablet|refill/i,
    published: [{ survey: "citizen2026", prices: all(30, 40, 27, 50), note: HOUSE }],
  },
  {
    id: "soap", name: "Dettol Herbal Soap", size: "175 g", aliases: ["soap", "bar soap", "dettol soap", "bath soap"], search: "dettol soap",
    must: [/dettol/i, /soap/i], not: /liquid|hand ?wash|foam|refill/i,
    published: [{ survey: "businesstech2025", prices: all(19.99, 18.99, 19.99, 19.99) }],
  },
  {
    id: "toothpaste", name: "Colgate Toothpaste", size: "100 ml", aliases: ["toothpaste", "colgate"], search: "colgate toothpaste",
    must: [/colgate/i, /tooth ?paste|triple|cavity|herbal|total/i], not: /brush|kids|junior|mouthwash|mouth wash|floss/i,
  },
];

export const catalogSize = (item: CatalogItem): Size => parseSize(item.size)!;

const singular = (w: string) =>
  w.length > 3 ? w.replace(/oes$/, "o").replace(/([^s])s$/, "$1") : w;

/** Lowercase words, singular, punctuation dropped. */
export function words(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/&/g, " ")
    .replace(/[^a-z0-9% ]+/g, " ")
    .split(/\s+/)
    .filter(Boolean)
    .map(singular);
}

const lookup = new Map<string, CatalogItem[]>();
for (const item of CATALOG) {
  for (const alias of new Set([...item.aliases, item.name].map((a) => words(a).join(" ")))) {
    lookup.set(alias, [...(lookup.get(alias) ?? []), item]);
  }
}

/** Finds the staple a shopper means. A size that differs from every staple means no match. */
export function findCatalogItem(text: string): CatalogItem | undefined {
  const size = parseSize(text);
  const found = lookup.get(words(stripSize(text)).join(" "));
  if (!found) return undefined;
  if (!size) return found[0];
  return found.find((item) => {
    const s = catalogSize(item);
    return s.unit === size.unit && Math.abs(s.value / size.value - 1) < 0.03;
  });
}
