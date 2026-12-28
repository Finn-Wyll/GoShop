import type { Size } from "./types";
import { parseSize, stripSize } from "./size";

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
}

export const CATALOG: CatalogItem[] = [
  {
    id: "milk-2l", name: "Full Cream Milk", size: "2 L",
    aliases: ["milk", "full cream milk", "fresh milk", "2l milk"],
    must: [/milk/i, /full cream|jersey|fresh or ultra/i], not: /long life|uht|powder|flavour|butter|condensed|chocolate|yoghurt/i,
  },
  {
    id: "long-life-milk", name: "Long Life Milk", size: "1 L", aliases: ["long life milk", "uht milk"],
    must: [/milk/i, /long ?life|uht/i], not: /flavour|powder|chocolate|almond|soy|oat|coconut|low fat|fat free|x ?6/i,
  },
  {
    id: "white-bread", name: "White Bread", size: "700 g", aliases: ["bread", "white bread", "loaf of bread", "loaf"],
    must: [/white/i, /bread/i], not: /roll|maize|rice bread|low gi|garlic|flour|crumbs|wrap|best of both|sourdough|ciabatta/i,
  },
  {
    id: "brown-bread", name: "Brown Bread", size: "700 g", aliases: ["brown bread"],
    must: [/brown/i, /bread/i], not: /roll|flour|crumbs|low gi|garlic|wrap/i,
  },
  {
    id: "eggs-30", name: "Large Eggs", size: "30 pack", search: "large eggs",
    aliases: ["egg", "large egg", "tray of egg", "egg tray", "30 egg", "egg 30"],
    must: [/eggs/i, /large/i], not: /extra large|chocolate|quail|noodle|free range|marshmallow/i,
  },
  {
    id: "eggs-18", name: "Box of Large Eggs", size: "18 pack", search: "large eggs",
    aliases: ["egg", "large egg", "18 egg", "egg 18"],
    must: [/eggs/i, /large/i], not: /extra large|chocolate|quail|noodle|free range|marshmallow/i,
  },
  {
    id: "butter", name: "Salted Butter", size: "500 g", aliases: ["butter", "salted butter"],
    must: [/butter/i, /(^|[^n])salted/i], not: /unsalted|peanut|spread|biscuit|popcorn|margarine|caramel/i,
  },
  {
    id: "cheddar", name: "Cheddar Cheese", size: "600 g", aliases: ["cheese", "cheddar", "cheddar cheese"],
    must: [/cheddar/i], not: /processed|spread|chips|flavour|sauce|slices? wedges|crackers|snack|sprinkle|biscuit|grated/i,
  },
  {
    id: "yoghurt", name: "Plain Yoghurt", size: "1 kg", aliases: ["yoghurt", "yogurt", "plain yoghurt", "plain yogurt"], search: "plain yoghurt",
    must: [/yog(h)?urt/i, /plain|natural/i], not: /flavour|drink|raisin|coated|fruit/i,
  },
  {
    id: "chicken-breast", name: "Chicken Breast Fillets", size: "1 kg", aliases: ["chicken breast", "chicken breast fillet", "chicken fillet", "chicken"],
    search: "chicken breast fillets",
    must: [/chicken/i, /breast/i], not: /crumbed|smoked|sliced|stir ?fry|schnitzel|nugget|burger|strips|free range|free-range|mayo|noodle|flavour|cooked|roast|topped|stuffed|mozzarella|marinated|basted/i,
  },
  {
    id: "beef-mince", name: "Lean Beef Mince", size: "1 kg", aliases: ["mince", "beef mince", "lean mince", "lean beef mince"], search: "lean beef mince",
    must: [/mince/i, /beef|lean/i], not: /ostrich|chicken|pork|lamb|soya|spice|pie|vetkoek|flavour|plant/i,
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
  },
  {
    id: "maize-meal", name: "Super Maize Meal", size: "2.5 kg", aliases: ["maize meal", "mealie meal", "pap", "iwisa", "mielie meal"], search: "maize meal",
    must: [/maize meal/i], not: /instant|porridge|flavour|special|braai pap/i,
  },
  {
    id: "pasta", name: "Pasta", size: "500 g", aliases: ["pasta", "spaghetti", "macaroni"], search: "spaghetti 500g",
    must: [/spaghetti|macaroni|penne|fusilli/i], not: /sauce|cheese|tinned|bolognese|meatball|gluten|chickpea|lentil|fresh/i,
  },
  {
    id: "cake-flour", name: "Cake Flour", size: "2.5 kg", aliases: ["flour", "cake flour", "cake wheat flour"], search: "cake flour",
    must: [/cake/i, /flour/i], not: /gluten|self|almond|mix/i,
  },
  {
    id: "white-sugar", name: "White Sugar", size: "2.5 kg", aliases: ["sugar", "white sugar"], search: "white sugar",
    must: [/sugar/i, /white/i], not: /free|cubes?|icing|castor|caster|sticks|bread|zero|vinegar|chocolate/i,
  },
  {
    id: "sunflower-oil", name: "Sunflower Oil", size: "2 L", aliases: ["oil", "cooking oil", "sunflower oil"], search: "sunflower oil",
    must: [/sunflower/i, /oil/i], not: /tuna|pilchard|sardine|spray|olive|mussel|oyster|spread/i,
  },
  {
    id: "baked-beans", name: "Baked Beans", size: "410 g", aliases: ["baked bean", "tin of beans", "beans"], search: "baked beans",
    must: [/baked beans/i], not: /sausage|chilli|curry|hot|cheese|reduced|lite/i,
  },
  {
    id: "tuna", name: "Tinned Tuna", size: "170 g", aliases: ["tuna", "tinned tuna", "canned tuna"], search: "tuna",
    must: [/tuna/i], not: /cat |dog |mayo|salad|flavour|sushi|lite meal|spread|steak|frozen|pouch|kitten|whiskas/i,
  },
  {
    id: "peanut-butter", name: "Peanut Butter", size: "400 g", aliases: ["peanut butter"],
    must: [/peanut butter/i], not: /chocolate|bar|biscuit|cookie|cups?|flavour|protein|cereal|ice cream|popcorn|granola/i,
  },
  {
    id: "tomato-sauce", name: "Tomato Sauce", size: "700 ml", aliases: ["tomato sauce", "ketchup"], search: "tomato sauce",
    must: [/tomato sauce|ketchup/i], not: /beans|pasta|pilchard|flavour|chips|tuna|sardine|spaghetti|fish|mackerel|sachet/i,
  },
  {
    id: "oats", name: "Oats", size: "1 kg", aliases: ["oat", "oats", "rolled oat", "jungle oats"], search: "oats 1kg",
    must: [/oats/i], not: /bar|flavour|instant|biscuit|bread|drink|milk|muesli|granola|cookie|rusk|crunchies|gluten/i,
  },
  {
    id: "weet-bix", name: "Weet-Bix", size: "900 g", aliases: ["weetbix", "weet bix", "cereal"], search: "weet-bix",
    must: [/weet-? ?bix/i], not: /bites|minis|bar|chocolate|drink/i,
  },
  {
    id: "rusks", name: "Rusks", size: "500 g", aliases: ["rusk", "ouma rusk"], search: "rusks",
    must: [/rusks/i], not: /baby|teething|gluten/i,
  },
  {
    id: "tea", name: "Black Tea Bags", size: "100 pack", aliases: ["tea", "tea bag", "teabag", "black tea", "five roses", "joko"], search: "tagless teabags 100",
    must: [/tea ?bags|tea /i], not: /rooibos|green|herbal|chamomile|iced|flavour|biscuit|decaf|towel|spoon|creamer/i,
  },
  {
    id: "coffee", name: "Ricoffy Instant Coffee", size: "750 g", aliases: ["coffee", "ricoffy", "instant coffee"], search: "ricoffy",
    must: [/ricoffy/i], not: /sachet|creamer/i,
  },
  {
    id: "potatoes", name: "Potatoes", size: "2 kg", aliases: ["potato", "spud"], search: "potatoes",
    must: [/potato/i], not: /sweet|chips|baby|wedge|mash|fries|salad|crisps|frozen|bake|starch|flavour|roast|rosti|bread|gnocchi|dauphin/i,
  },
  {
    id: "onions", name: "Onions", size: "1 kg", aliases: ["onion"], search: "onions",
    must: [/onion/i], not: /mix|tomato|peeled|chopped|spring|soup|flavour|chips|rings|powder|pickled|dried|fried|salad|cheese|red|sprinkle|dip|garlic|crisps|spice/i,
  },
  {
    id: "tomatoes", name: "Tomatoes", size: "1 kg", aliases: ["tomato"], search: "tomatoes",
    must: [/tomato/i], not: /style|peeled|chopped|tinned|sauce|paste|puree|tinned|canned|chopped|cherry|rosa|soup|dried|ketchup|peeled|diced|pasta|flavour|juice|relish|chutney|whole|braai|spice|baby|chips|basil|mix|in tomato|cocktail|beef|bredie|frozen|bean/i,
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
    id: "toilet-paper", name: "2 Ply Toilet Paper", size: "18 pack", aliases: ["toilet paper", "2 ply toilet paper", "loo paper", "toilet roll", "loo roll"], search: "toilet rolls",
    must: [/toilet/i, /2[ -]?ply|twin ?saver|baby soft|two ply|toilet paper|toilet rolls?/i], not: /1[ -]?ply|wet|moist|holder|brush|cleaner|seat/i,
  },
  {
    id: "washing-powder", name: "OMO Auto Washing Powder", size: "3 kg", aliases: ["washing powder", "omo", "laundry powder"], search: "omo auto washing powder",
    must: [/omo/i, /powder/i, /auto/i], not: /liquid|capsule|hand wash/i,
  },
  {
    id: "dish-liquid", name: "Dishwashing Liquid", size: "750 ml", aliases: ["dishwashing liquid", "dish soap", "sunlight liquid", "dish liquid"], search: "dishwashing liquid",
    must: [/dish ?wash/i, /liquid/i], not: /auto|machine|rinse|tablet|refill/i,
  },
  {
    id: "soap", name: "Dettol Herbal Soap", size: "175 g", aliases: ["soap", "bar soap", "dettol soap", "bath soap"], search: "dettol soap",
    must: [/dettol/i, /soap/i], not: /liquid|hand ?wash|foam|refill/i,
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
