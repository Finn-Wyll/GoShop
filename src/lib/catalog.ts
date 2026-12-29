import type { Size } from "./types";
import { parseSize, stripSize } from "./size";

/** In the order most people walk the shop. */
export const AISLES = {
  bakery: "Bread & Breakfast",
  dairy: "Milk, Cheese & Eggs",
  meat: "Meat & Chicken",
  produce: "Fruit & Veg",
  frozen: "Frozen Food",
  pantry: "Rice, Pasta & Baking",
  tins: "Tins & Sauces",
  drinks: "Tea, Coffee & Drinks",
  snacks: "Chips & Sweets",
  braai: "For the Braai",
  cleaning: "Cleaning & Laundry",
  care: "Toiletries",
} as const;
export type Aisle = keyof typeof AISLES;

export interface CatalogItem {
  id: string;
  name: string;
  size: string;
  aisle: Aisle;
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
    id: "milk-2l", aisle: "dairy", name: "Full Cream Milk", size: "2 L",
    aliases: ["milk", "full cream milk", "fresh milk", "2l milk"],
    must: [/milk/i, /full cream|jersey|fresh or ultra/i], not: /long life|uht|powder|flavour|butter|condensed|chocolate|yoghurt/i,
  },
  {
    id: "long-life-milk", aisle: "dairy", name: "Long Life Milk", size: "1 L", aliases: ["long life milk", "uht milk"],
    must: [/milk/i, /long ?life|uht/i], not: /flavour|powder|chocolate|almond|soy|oat|coconut|low fat|fat free|x ?6/i,
  },
  {
    id: "white-bread", aisle: "bakery", name: "White Bread", size: "700 g", aliases: ["bread", "white bread", "loaf of bread", "loaf"],
    must: [/white/i, /bread/i], not: /roll|maize|rice bread|low gi|garlic|flour|crumbs|wrap|best of both|sourdough|ciabatta/i,
  },
  {
    id: "brown-bread", aisle: "bakery", name: "Brown Bread", size: "700 g", aliases: ["brown bread"],
    must: [/brown/i, /bread/i], not: /roll|flour|crumbs|low gi|garlic|wrap/i,
  },
  {
    id: "eggs-30", aisle: "dairy", name: "Large Eggs", size: "30 pack", search: "large eggs",
    aliases: ["egg", "large egg", "tray of egg", "egg tray", "30 egg", "egg 30"],
    must: [/eggs/i, /large/i], not: /extra large|chocolate|quail|noodle|marshmallow/i,
  },
  {
    id: "eggs-18", aisle: "dairy", name: "Box of Large Eggs", size: "18 pack", search: "large eggs",
    aliases: ["egg", "large egg", "18 egg", "egg 18"],
    must: [/eggs/i, /large/i], not: /extra large|chocolate|quail|noodle|marshmallow/i,
  },
  {
    id: "butter", aisle: "dairy", name: "Salted Butter", size: "500 g", aliases: ["butter", "salted butter"],
    must: [/butter/i, /(^|[^n])salted/i], not: /unsalted|peanut|spread|biscuit|popcorn|margarine|caramel/i,
  },
  {
    id: "cheddar", aisle: "dairy", name: "Cheddar Cheese", size: "600 g", aliases: ["cheese", "cheddar", "cheddar cheese"],
    must: [/cheddar/i], not: /processed|spread|chips|flavour|sauce|slices? wedges|crackers|snack|sprinkle|biscuit|grated/i,
  },
  {
    id: "yoghurt", aisle: "dairy", name: "Plain Yoghurt", size: "1 kg", aliases: ["yoghurt", "yogurt", "plain yoghurt", "plain yogurt"], search: "plain yoghurt",
    must: [/yog(h)?urt/i, /plain|natural/i], not: /flavour|drink|raisin|coated|fruit/i,
  },
  {
    id: "chicken-breast", aisle: "meat", name: "Chicken Breast Fillets", size: "1 kg", aliases: ["chicken breast", "chicken breast fillet", "chicken fillet", "chicken"],
    search: "chicken breast fillets",
    must: [/chicken/i, /breast/i], not: /crumbed|smoked|sliced|stir ?fry|schnitzel|nugget|burger|strips|free range|free-range|mayo|noodle|flavour|cooked|roast|topped|stuffed|mozzarella|marinated|basted/i,
  },
  {
    id: "beef-mince", aisle: "meat", name: "Lean Beef Mince", size: "1 kg", aliases: ["mince", "beef mince", "lean mince", "lean beef mince"], search: "lean beef mince",
    must: [/mince/i, /beef|lean/i], not: /ostrich|chicken|pork|lamb|soya|spice|pie|vetkoek|flavour|plant/i,
  },
  {
    id: "bacon", aisle: "meat", name: "Back Bacon", size: "200 g", aliases: ["bacon", "back bacon"],
    must: [/bacon/i], not: /flavour|chips|bits|macon|kips|cheese|spread|crackers|viennas?|noodle/i,
  },
  {
    id: "boerewors", aisle: "meat", name: "Boerewors", size: "1 kg", aliases: ["boerewors", "wors"],
    must: [/boerewors|braaiwors/i], not: /roll|spice|flavour|chips|droë|bites/i,
  },
  {
    id: "rice", aisle: "pantry", name: "Tastic Rice", size: "2 kg", aliases: ["rice", "tastic", "tastic rice", "white rice"],
    must: [/tastic/i, /rice/i], not: /brown|basmati|jasmine|wholegrain|aromatic|flavour|savoury/i,
  },
  {
    id: "maize-meal", aisle: "pantry", name: "Super Maize Meal", size: "2.5 kg", aliases: ["maize meal", "mealie meal", "pap", "iwisa", "mielie meal"], search: "maize meal",
    must: [/maize meal/i], not: /instant|porridge|flavour|special|braai pap/i,
  },
  {
    id: "pasta", aisle: "pantry", name: "Pasta", size: "500 g", aliases: ["pasta", "spaghetti", "macaroni"], search: "spaghetti 500g",
    must: [/spaghetti|macaroni|penne|fusilli/i], not: /sauce|cheese|tinned|bolognese|meatball|gluten|chickpea|lentil|fresh/i,
  },
  {
    id: "cake-flour", aisle: "pantry", name: "Cake Flour", size: "2.5 kg", aliases: ["flour", "cake flour", "cake wheat flour"], search: "cake flour",
    must: [/cake/i, /flour/i], not: /gluten|self|almond|mix/i,
  },
  {
    id: "white-sugar", aisle: "pantry", name: "White Sugar", size: "2.5 kg", aliases: ["sugar", "white sugar"], search: "white sugar",
    must: [/sugar/i, /white/i], not: /free|cubes?|icing|castor|caster|sticks|bread|zero|vinegar|chocolate/i,
  },
  {
    id: "sunflower-oil", aisle: "pantry", name: "Sunflower Oil", size: "2 L", aliases: ["oil", "cooking oil", "sunflower oil"], search: "sunflower oil",
    must: [/sunflower/i, /oil/i], not: /tuna|pilchard|sardine|spray|olive|mussel|oyster|spread/i,
  },
  {
    id: "baked-beans", aisle: "tins", name: "Baked Beans", size: "410 g", aliases: ["baked bean", "tin of beans", "beans"], search: "baked beans",
    must: [/baked beans/i], not: /sausage|chilli|curry|hot|cheese|reduced|lite/i,
  },
  {
    id: "tuna", aisle: "tins", name: "Tinned Tuna", size: "170 g", aliases: ["tuna", "tinned tuna", "canned tuna"], search: "tuna",
    must: [/tuna/i], not: /cat |dog |mayo|salad|flavour|sushi|lite meal|spread|steak|frozen|pouch|kitten|whiskas/i,
  },
  {
    id: "peanut-butter", aisle: "tins", name: "Peanut Butter", size: "400 g", aliases: ["peanut butter"],
    must: [/peanut butter/i], not: /chocolate|bar|biscuit|cookie|cups?|flavour|protein|cereal|ice cream|popcorn|granola/i,
  },
  {
    id: "tomato-sauce", aisle: "tins", name: "Tomato Sauce", size: "700 ml", aliases: ["tomato sauce", "ketchup"], search: "tomato sauce",
    must: [/tomato sauce|ketchup/i], not: /beans|pasta|pilchard|flavour|chips|tuna|sardine|spaghetti|fish|mackerel|sachet/i,
  },
  {
    id: "oats", aisle: "bakery", name: "Oats", size: "1 kg", aliases: ["oat", "oats", "rolled oat", "jungle oats"], search: "oats 1kg",
    must: [/oats/i], not: /bar|flavour|instant|biscuit|bread|drink|milk|muesli|granola|cookie|rusk|crunchies|gluten|brine|beans|oatso|variety/i,
  },
  {
    id: "weet-bix", aisle: "bakery", name: "Weet-Bix", size: "900 g", aliases: ["weetbix", "weet bix", "cereal"], search: "weet-bix",
    must: [/weet-? ?bix/i], not: /bites|minis|bar|chocolate|drink/i,
  },
  {
    id: "rusks", aisle: "bakery", name: "Rusks", size: "500 g", aliases: ["rusk", "ouma rusk"], search: "rusks",
    must: [/rusks/i], not: /baby|teething|gluten/i,
  },
  {
    id: "tea", aisle: "drinks", name: "Black Tea Bags", size: "100 pack", aliases: ["tea", "tea bag", "teabag", "black tea", "five roses", "joko"], search: "tagless teabags 100",
    must: [/tea ?bags|tea /i], not: /rooibos|green|herbal|chamomile|iced|flavour|biscuit|decaf|towel|spoon|creamer/i,
  },
  {
    id: "coffee", aisle: "drinks", name: "Ricoffy Instant Coffee", size: "750 g", aliases: ["coffee", "ricoffy", "instant coffee"], search: "ricoffy",
    must: [/ricoffy/i], not: /sachet|creamer/i,
  },
  {
    id: "potatoes", aisle: "produce", name: "Potatoes", size: "2 kg", aliases: ["potato", "spud"], search: "potatoes",
    must: [/potato/i], not: /sweet|chips|baby|wedge|mash|fries|salad|crisps|frozen|bake|starch|flavour|roast|rosti|bread|gnocchi|dauphin/i,
  },
  {
    id: "onions", aisle: "produce", name: "Onions", size: "1 kg", aliases: ["onion"], search: "onions",
    must: [/onion/i], not: /mix|tomato|chopped|spring|soup|flavour|chips|rings|powder|pickled|dried|fried|salad|cheese|red|sprinkle|dip|garlic|crisps|spice|with|beef|chicken|relish|marmalade|bread|rolls?\b/i,
  },
  {
    id: "tomatoes", aisle: "produce", name: "Tomatoes", size: "1 kg", aliases: ["tomato"], search: "tomatoes",
    must: [/tomato/i], not: /style|peeled|chopped|tinned|sauce|paste|puree|tinned|canned|chopped|cherry|rosa|soup|dried|ketchup|peeled|diced|pasta|flavour|juice|relish|chutney|whole|braai|spice|baby|chips|basil|mix|in tomato|cocktail|beef|bredie|frozen|bean|snack|corn|cheese|bread|chicken/i,
  },
  {
    id: "bananas", aisle: "produce", name: "Bananas", size: "1 kg", aliases: ["banana"], search: "bananas",
    must: [/banana/i], not: /flavour|mageu|yog|chips|bread|loaf|drink|milk|custard|muffin|cake|puree|purity|cereal|baby|smoothie|dried|coated|marie/i,
  },
  {
    id: "apples", aisle: "produce", name: "Apples", size: "1.5 kg", aliases: ["apple"], search: "apples 1.5kg",
    must: [/apple/i], not: /juice|flavour|pine|sauce|pie|cider|vinegar|drink|dried|crumble|puree|purity|jam|tinned|cereal|rings/i,
  },
  {
    id: "coke", aisle: "drinks", name: "Coca-Cola", size: "2 L", aliases: ["coke", "coca cola", "cola", "cooldrink", "cool drink"], search: "coca-cola 2l",
    must: [/coca-? ?cola|coke/i], not: /zero|light|no sugar|diet|vanilla|cherry/i,
  },
  {
    id: "toilet-paper", aisle: "cleaning", name: "2 Ply Toilet Paper", size: "18 pack", aliases: ["toilet paper", "2 ply toilet paper", "loo paper", "toilet roll", "loo roll"], search: "toilet rolls",
    must: [/toilet/i, /2[ -]?ply|twin ?saver|baby soft|two ply|toilet paper|toilet rolls?/i], not: /1[ -]?ply|wet|moist|holder|brush|cleaner|seat/i,
  },
  {
    id: "washing-powder", aisle: "cleaning", name: "OMO Auto Washing Powder", size: "3 kg", aliases: ["washing powder", "omo", "laundry powder"], search: "omo auto washing powder",
    must: [/omo/i, /powder/i, /auto/i], not: /liquid|capsule|hand wash/i,
  },
  {
    id: "dish-liquid", aisle: "cleaning", name: "Dishwashing Liquid", size: "750 ml", aliases: ["dishwashing liquid", "dish soap", "sunlight liquid", "dish liquid"], search: "dishwashing liquid",
    must: [/dish ?wash/i, /liquid/i], not: /auto|machine|rinse|tablet|refill/i,
  },
  {
    id: "soap", aisle: "care", name: "Bar Soap", size: "175 g", aliases: ["soap", "bar soap", "soap bar", "bath soap", "dettol soap", "dettol herbal soap", "lifebuoy"], search: "soap",
    must: [/soap/i, /\bbar\b|dettol|lifebuoy|protex|\blux\b|palmolive/i], not: /liquid|hand ?wash|foam|refill|laundry|dish|mega|holder/i,
  },
  {
    id: "toothpaste", aisle: "care", name: "Colgate Toothpaste", size: "100 ml", aliases: ["toothpaste", "colgate"], search: "colgate toothpaste",
    must: [/colgate/i, /tooth ?paste|triple|cavity|herbal|total/i], not: /brush|kids|junior|mouthwash|mouth wash|floss/i,
  },
  {
    id: "rolls", aisle: "bakery", name: "Hot Dog Rolls", size: "6 pack", aliases: ["roll", "hot dog roll", "bread roll", "hamburger bun", "bun", "hamburger roll"], search: "hot dog rolls",
    must: [/hot ?dog rolls?|hamburger (?:buns?|rolls?)/i], not: /sausage|chocolate|garlic|gluten/i,
  },
  {
    id: "garlic-bread", aisle: "bakery", name: "Garlic Bread", size: "330 g", aliases: ["garlic bread", "garlic loaf"], search: "garlic bread",
    must: [/garlic (?:bread|loaf)/i], not: /naan|spice|chips/i,
  },
  {
    id: "corn-flakes", aisle: "bakery", name: "Corn Flakes", size: "1 kg", aliases: ["corn flake", "cornflake", "kellogg's corn flake"], search: "corn flakes",
    must: [/corn ?flakes/i], not: /bar|crumbs|chocolate/i,
  },
  {
    id: "muesli", aisle: "bakery", name: "Muesli", size: "750 g", aliases: ["muesli", "granola"], search: "muesli",
    must: [/muesli/i], not: /bar|yog|rusk|bread/i,
  },
  {
    id: "jam", aisle: "bakery", name: "Jam", size: "900 g", aliases: ["jam", "apricot jam", "strawberry jam"], search: "jam",
    must: [/\bjam\b/i], not: /biscuit|doughnut|tart|roll|yog/i,
  },
  {
    id: "honey", aisle: "bakery", name: "Honey", size: "500 g", aliases: ["honey"], search: "honey",
    must: [/\bhoney\b/i], not: /oat|bread|bran|mustard|flavour|nut|soy|cappuc|latte|chip|dip|glaz|brisket|chicken|pork|gammon|yogh?urt|strained|sauce|dressing|\btea\b|cereal|granola|biscuit|cake|shampoo|soap|infused/i,
  },
  {
    id: "syrup", aisle: "bakery", name: "Golden Syrup", size: "500 g", aliases: ["syrup", "golden syrup"], search: "golden syrup",
    must: [/golden syrup|illovo syrup/i], not: /flavour|biscuit/i,
  },
  {
    id: "low-fat-milk", aisle: "dairy", name: "Low Fat Milk", size: "2 L", aliases: ["low fat milk", "2% milk"], search: "low fat milk",
    must: [/milk/i, /low fat/i], not: /long life|uht|powder|flavour|condensed|protein|lactose|x ?6|6 ?x|drink|steri|yog/i,
  },
  {
    id: "margarine", aisle: "dairy", name: "Margarine", size: "500 g", aliases: ["margarine", "marge", "rama", "stork", "fat spread"], search: "spread 500g",
    must: [/rama|stork|margarine|fat spread/i], not: /cheese|peanut|nut spread|chocolate/i,
  },
  {
    id: "fresh-cream", aisle: "dairy", name: "Fresh Cream", size: "250 ml", aliases: ["cream", "fresh cream", "whipping cream"], search: "fresh cream",
    must: [/(?:fresh|pouring|whipping) cream|cream cup/i], not: /sour|milk|ice|yog|soup|sauce|long life|uht/i,
  },
  {
    id: "maas", aisle: "dairy", name: "Maas", size: "2 L", aliases: ["maas", "amasi", "sour milk"], search: "maas",
    must: [/maas|amasi/i], not: /flavour/i,
  },
  {
    id: "gouda", aisle: "dairy", name: "Gouda Cheese", size: "600 g", aliases: ["gouda", "gouda cheese"], search: "gouda",
    must: [/gouda/i], not: /processed|slice|grated/i,
  },
  {
    id: "feta", aisle: "dairy", name: "Feta Cheese", size: "400 g", aliases: ["feta", "feta cheese"], search: "feta",
    must: [/feta/i], not: /pizza|crisps|dip|pie|herb|olive|frozen|salad|tomato/i,
  },
  {
    id: "cream-cheese", aisle: "dairy", name: "Cream Cheese", size: "250 g", aliases: ["cream cheese"], search: "cream cheese",
    must: [/cream cheese/i], not: /bites|roulade|cottage|full cream cheese/i,
  },
  {
    id: "cottage-cheese", aisle: "dairy", name: "Cottage Cheese", size: "250 g", aliases: ["cottage cheese"], search: "cottage cheese",
    must: [/cottage cheese/i], not: /dip/i,
  },
  {
    id: "custard", aisle: "dairy", name: "Custard", size: "1 L", aliases: ["custard", "ultra mel", "ultramel"], search: "custard",
    must: [/custard/i], not: /powder|biscuit|creams|dessert|ice cream|brulee|brûlée/i,
  },
  {
    id: "chicken-portions", aisle: "meat", name: "Frozen Chicken Portions", size: "4 kg", aliases: ["chicken portion", "chicken piece", "mixed portion", "frozen chicken"], search: "chicken portions",
    must: [/chicken/i, /portions?/i], not: /crumbed|cooked|roast|flavour|marinad|soup/i,
  },
  {
    id: "chicken-thighs", aisle: "meat", name: "Chicken Thighs", size: "1.5 kg", aliases: ["chicken thigh", "thigh"], search: "chicken thighs",
    must: [/chicken/i, /thighs?/i], not: /drum|debon|marinat|skinless|crumbed|free|flavour/i,
  },
  {
    id: "chicken-drumsticks", aisle: "meat", name: "Chicken Drumsticks", size: "1.5 kg", aliases: ["drumstick", "chicken drumstick"], search: "drumsticks",
    must: [/chicken/i, /drumsticks?/i], not: /thigh|marinat|crumbed|free/i,
  },
  {
    id: "whole-chicken", aisle: "meat", name: "Whole Chicken", size: "1.3 kg", aliases: ["whole chicken", "braai chicken"], search: "whole chicken",
    must: [/whole/i, /chicken/i], not: /free|marinade|smoked|roast|cooked|spice/i,
  },
  {
    id: "pork-chops", aisle: "meat", name: "Pork Chops", size: "1 kg", aliases: ["pork chop", "pork", "pork braai chop"], search: "pork chops",
    must: [/pork/i, /chops?/i], not: /smoked|spice|marinat/i,
  },
  {
    id: "lamb-chops", aisle: "meat", name: "Lamb Chops", size: "1 kg", aliases: ["lamb chop", "lamb", "lamb braai chop"], search: "lamb chops",
    must: [/lamb/i, /chops?/i], not: /spice|marinat|rack/i,
  },
  {
    id: "viennas", aisle: "meat", name: "Viennas", size: "500 g", aliases: ["vienna", "frankfurter"], search: "viennas",
    must: [/viennas?/i], not: /cheese|roll|tinned|flavour/i,
  },
  {
    id: "polony", aisle: "meat", name: "Polony", size: "1 kg", aliases: ["polony", "french polony"], search: "polony",
    must: [/polony/i], not: /slice|roll/i,
  },
  {
    id: "russians", aisle: "meat", name: "Russians", size: "500 g", aliases: ["russian", "russian sausage"], search: "russians",
    must: [/russians?/i], not: /cheese|roll|salad/i,
  },
  {
    id: "avocados", aisle: "produce", name: "Avocados", size: "4 pack", aliases: ["avocado", "avo"], search: "avocado",
    must: [/avo(?:cado)?s?\b/i], not: /oil|dip|dressing|guac|flavour|shampoo/i,
  },
  {
    id: "butternut", aisle: "produce", name: "Butternut", size: "3 kg", aliases: ["butternut"], search: "butternut",
    must: [/butternut/i], not: /pasta|soup|fettuc|diced|cubes|ravioli|puree|baby/i,
  },
  {
    id: "mushrooms", aisle: "produce", name: "Button Mushrooms", size: "400 g", aliases: ["mushroom", "button mushroom"], search: "mushrooms",
    must: [/button mushrooms?/i], not: /flavour|soup|sauce|pasta|tin/i,
  },
  {
    id: "grapes", aisle: "produce", name: "Grapes", size: "500 g", aliases: ["grape", "seedless grape"], search: "grapes",
    must: [/grapes/i], not: /juice|vinegar|wine|dried|jelly/i,
  },
  {
    id: "mangoes", aisle: "produce", name: "Mangoes", size: "1 kg", aliases: ["mango", "mangoes"], search: "mangoes",
    must: [/mangoe?s\b/i], not: /juice|atchar|flavour|dried|yog|chutney/i,
  },
  {
    id: "fish-fingers", aisle: "frozen", name: "Fish Fingers", size: "600 g", aliases: ["fish finger"], search: "fish fingers",
    must: [/fish fingers?/i], not: /biscuit/i,
  },
  {
    id: "hake", aisle: "frozen", name: "Hake Fillets", size: "500 g", aliases: ["hake", "fish", "fish fillet", "frozen fish", "hake fillet"], search: "hake",
    must: [/\bhake\b/i], not: /finger|cake|burger|pie|curry/i,
  },
  {
    id: "frozen-chips", aisle: "frozen", name: "Frozen Chips", size: "1 kg", aliases: ["frozen chip", "slap chip", "oven chip", "french fries", "fries"], search: "frozen chips",
    must: [/chips|fries/i, /frozen|mccain/i], not: /fish|corn|crisp|sweet potato/i,
  },
  {
    id: "frozen-peas", aisle: "frozen", name: "Frozen Peas", size: "1 kg", aliases: ["pea", "frozen pea", "garden pea"], search: "peas",
    must: [/garden peas|frozen peas/i], not: /split|sauce|chick|carrot|corn|brine/i,
  },
  {
    id: "mixed-veg", aisle: "frozen", name: "Frozen Mixed Vegetables", size: "900 g", aliases: ["mixed vegetable", "mixed veg", "frozen vegetable", "frozen veg", "veg"], search: "mixed vegetables",
    must: [/veg|country mix/i, /frozen|nature'?s garden/i], not: /sauce|lasagn|nugget|stir.?fry/i,
  },
  {
    id: "ice-cream", aisle: "frozen", name: "Ice Cream", size: "1.8 L", aliases: ["ice cream", "ice-cream", "vanilla ice cream"], search: "ice cream",
    must: [/ice cream/i], not: /stick|cone|mini|bar|topping|sandwich/i,
  },
  {
    id: "burgers", aisle: "frozen", name: "Beef Burgers", size: "800 g", aliases: ["burger", "beef burger", "burger patty", "beefer"], search: "burgers",
    must: [/beefers|beef burger/i], not: /bun|roll|sauce|spice|flavour/i,
  },
  {
    id: "basmati-rice", aisle: "pantry", name: "Basmati Rice", size: "1 kg", aliases: ["basmati", "basmati rice"], search: "basmati rice",
    must: [/basmati/i], not: /wholegrain|brown|flavour|cooked|lime|savoury|frozen|mix/i,
  },
  {
    id: "jasmine-rice", aisle: "pantry", name: "Jasmine Rice", size: "1 kg", aliases: ["jasmine", "jasmine rice"], search: "jasmine rice",
    must: [/jasmine/i, /rice/i], not: /cooked|coconut|brown/i,
  },
  {
    id: "brown-sugar", aisle: "pantry", name: "Brown Sugar", size: "2 kg", aliases: ["brown sugar"], search: "brown sugar",
    must: [/brown sugar/i], not: /bread|sachet|flavour/i,
  },
  {
    id: "icing-sugar", aisle: "pantry", name: "Icing Sugar", size: "500 g", aliases: ["icing sugar", "castor sugar"], search: "icing sugar",
    must: [/[il]cing (?:or castor )?sugar/i], not: /biscuit|tube/i,
  },
  {
    id: "self-raising-flour", aisle: "pantry", name: "Self-Raising Flour", size: "2.5 kg", aliases: ["self raising flour", "self-raising flour"], search: "self raising flour",
    must: [/self.?raising/i], not: /gluten/i,
  },
  {
    id: "baking-powder", aisle: "pantry", name: "Baking Powder", size: "200 g", aliases: ["baking powder"], search: "baking powder",
    must: [/baking powder/i], not: /flour/i,
  },
  {
    id: "samp", aisle: "pantry", name: "Samp", size: "1 kg", aliases: ["samp"], search: "samp",
    must: [/\bsamp\b/i], not: /beans|tinned|flavour/i,
  },
  {
    id: "noodles", aisle: "pantry", name: "Instant Noodles", size: "5 pack", aliases: ["noodle", "instant noodle", "2 minute noodle", "two minute noodle", "maggi"], search: "instant noodles",
    must: [/noodles/i], not: /soup|sauce|cup|egg|rice noodle/i,
  },
  {
    id: "lentils", aisle: "pantry", name: "Brown Lentils", size: "500 g", aliases: ["lentil", "brown lentil"], search: "brown lentils",
    must: [/brown lentils/i], not: /soup|chips|fusilli|pasta|curry/i,
  },
  {
    id: "vinegar", aisle: "pantry", name: "White Vinegar", size: "750 ml", aliases: ["vinegar", "white vinegar", "white spirit vinegar"], search: "white spirit vinegar",
    must: [/vinegar/i, /white/i], not: /chips|crisps|grape|wine|balsamic|italian/i,
  },
  {
    id: "olive-oil", aisle: "pantry", name: "Olive Oil", size: "500 ml", aliases: ["olive oil", "extra virgin olive oil"], search: "extra virgin olive oil 500ml",
    must: [/olive oil/i, /extra virgin/i], not: /flavour|blend|seed|spray|tuna|sardine|infused|mussels/i,
  },
  {
    id: "pilchards", aisle: "tins", name: "Pilchards", size: "400 g", aliases: ["pilchard", "tinned fish", "lucky star"], search: "pilchards",
    must: [/pilchards?/i], not: /cat |chilli/i,
  },
  {
    id: "chopped-tomatoes", aisle: "tins", name: "Tinned Tomatoes", size: "410 g", aliases: ["tinned tomato", "chopped tomato", "canned tomato", "tomatoes tin"], search: "peeled tomatoes",
    must: [/tomato/i, /\bpeeled|chopped|diced/i], not: /paste|puree|pasta|beans|soup|fresh/i,
  },
  {
    id: "sweetcorn", aisle: "tins", name: "Creamstyle Sweetcorn", size: "410 g", aliases: ["sweetcorn", "corn", "creamstyle corn", "creamstyle sweetcorn", "sweet corn"], search: "style",
    must: [/corn/i, /cream ?style/i], not: /chakalaka|chips|soup|frozen/i,
  },
  {
    id: "chakalaka", aisle: "tins", name: "Chakalaka", size: "410 g", aliases: ["chakalaka"], search: "chakalaka",
    must: [/chakalaka/i], not: /flavour|chips|spice|noodle|rice/i,
  },
  {
    id: "tinned-peaches", aisle: "tins", name: "Tinned Peaches", size: "410 g", aliases: ["tinned peach", "peach", "peach slice", "peach halves", "canned peach"], search: "peach",
    must: [/peach/i, /slices|halves/i], not: /tea|juice|yog|flavour|nectar|dried/i,
  },
  {
    id: "beetroot", aisle: "tins", name: "Beetroot", size: "780 g", aliases: ["beetroot", "tinned beetroot", "sliced beetroot"], search: "beetroot",
    must: [/beetroot/i], not: /juice|crisps|chips|fresh|salad|powder|hummus|tortilla|wrap|bread/i,
  },
  {
    id: "mayonnaise", aisle: "tins", name: "Mayonnaise", size: "750 g", aliases: ["mayonnaise", "mayo"], search: "mayonnaise",
    must: [/mayonnaise/i], not: /flavour|tuna|chips|sachet/i,
  },
  {
    id: "chutney", aisle: "tins", name: "Fruit Chutney", size: "470 g", aliases: ["chutney", "mrs ball's chutney", "mrs balls", "fruit chutney"], search: "chutney",
    must: [/chutney/i], not: /flavour|chips|crisps|biltong|pasta/i,
  },
  {
    id: "condensed-milk", aisle: "tins", name: "Condensed Milk", size: "385 g", aliases: ["condensed milk"], search: "condensed milk",
    must: [/condensed milk/i], not: /cappuc|coffee|hug|biscuit|fudge|rusk|ice cream|cake/i,
  },
  {
    id: "rooibos", aisle: "drinks", name: "Rooibos Tea", size: "80 pack", aliases: ["rooibos", "rooibos tea", "red bush tea"], search: "rooibos tagless",
    must: [/rooibos/i, /bags/i], not: /vanilla|infus|flavour|berries|honey|green|latte|cappuc|iced|chai/i,
  },
  {
    id: "instant-coffee", aisle: "drinks", name: "Nescafé Gold Coffee", size: "200 g", aliases: ["nescafe", "nescafe gold", "nescafé gold", "nescafé gold coffee"], search: "nescafe gold",
    must: [/nescaf/i, /gold/i], not: /refill|sachet|latte|cappuc|stick|capsule|decaf|aero|honeycomb/i,
  },
  {
    id: "creamer", aisle: "drinks", name: "Coffee Creamer", size: "750 g", aliases: ["creamer", "cremora", "coffee creamer"], search: "creamer",
    must: [/creamer|cremora/i], not: /sachet|flavour/i,
  },
  {
    id: "hot-chocolate", aisle: "drinks", name: "Hot Chocolate", size: "500 g", aliases: ["hot chocolate", "drinking chocolate"], search: "hot chocolate",
    must: [/hot chocolate|drinking chocolate/i], not: /sachet|vegan|refill|spoon/i,
  },
  {
    id: "coke-zero", aisle: "drinks", name: "Coca-Cola Zero Sugar", size: "2 L", aliases: ["coke zero", "coca cola zero", "coca cola zero sugar"], search: "coca-cola zero sugar 2l",
    must: [/coca-? ?cola|coke/i, /zero sugar/i], not: /caffeine|vanilla|cherry/i,
  },
  {
    id: "lemonade", aisle: "drinks", name: "Lemonade", size: "1 L", aliases: ["lemonade"], search: "lemonade",
    must: [/lemonade/i], not: /powder|ginger|syrup/i,
  },
  {
    id: "fruit-juice", aisle: "drinks", name: "Fruit Juice", size: "1 L", aliases: ["juice", "fruit juice", "orange juice", "apple juice", "100% juice"], search: "fruit juice",
    must: [/100 ?%/i, /juice/i], not: /x ?200|nectar|squash|concentrate|cold pressed|squeezed/i,
  },
  {
    id: "squash", aisle: "drinks", name: "Oros Orange Squash", size: "2 L", aliases: ["oros", "squash", "orange squash"], search: "oros",
    must: [/oros/i], not: /ready|free/i,
  },
  {
    id: "water", aisle: "drinks", name: "Still Water", size: "5 L", aliases: ["water", "still water", "bottled water"], search: "still water",
    must: [/water/i, /still|spring/i], not: /sparkling|flavour|micellar/i,
  },
  {
    id: "potato-chips", aisle: "snacks", name: "Lay’s Potato Chips", size: "120 g", aliases: ["chip", "potato chip", "crisp", "lays", "lay's", "lay's potato chip", "packet of chips"], search: "lay's potato chips",
    must: [/lay'?s/i, /chips?/i], not: /frozen|dip/i,
  },
  {
    id: "corn-chips", aisle: "snacks", name: "Doritos Corn Chips", size: "145 g", aliases: ["dorito", "corn chip", "nacho", "doritos corn chip"], search: "doritos",
    must: [/doritos/i], not: /dip|salsa/i,
  },
  {
    id: "chocolate", aisle: "snacks", name: "Cadbury Chocolate Slab", size: "150 g", aliases: ["chocolate", "chocolate slab", "cadbury", "dairy milk", "slab of chocolate"], search: "chocolate slab",
    must: [/cadbury/i, /slabs?/i], not: /drink|biscuit|ice/i,
  },
  {
    id: "marie-biscuits", aisle: "snacks", name: "Marie Biscuits", size: "200 g", aliases: ["marie biscuit", "biscuit", "marie"], search: "marie biscuits",
    must: [/marie/i, /biscuits?/i], not: /pudding/i,
  },
  {
    id: "cream-crackers", aisle: "snacks", name: "Cream Crackers", size: "400 g", aliases: ["cream cracker", "cracker"], search: "cream crackers",
    must: [/cream crackers/i], not: /dip/i,
  },
  {
    id: "peanuts", aisle: "snacks", name: "Peanuts", size: "150 g", aliases: ["peanut", "peanuts and raisins", "nut"], search: "peanuts",
    must: [/\bpeanuts\b/i], not: /butter|chocolate|coated|brittle|flavour/i,
  },
  {
    id: "jelly", aisle: "snacks", name: "Jelly", size: "40 g", aliases: ["jelly", "jelly powder"], search: "jelly",
    must: [/jelly/i], not: /petroleum|baby|sweets|babies|beans|tots/i,
  },
  {
    id: "charcoal", aisle: "braai", name: "Charcoal", size: "4 kg", aliases: ["charcoal", "briquette"], search: "charcoal",
    must: [/charcoal/i], not: /tooth|face|soap|mask|starter/i,
  },
  {
    id: "firewood", aisle: "braai", name: "Firewood", size: "5 kg", aliases: ["firewood", "wood", "braai wood"], search: "firewood",
    must: [/firewood/i], not: /lighter/i,
  },
  {
    id: "firelighters", aisle: "braai", name: "Firelighters", size: "12 pack", aliases: ["firelighter", "blitz"], search: "firelighters",
    must: [/fire ?lighters?/i], not: /gas|refill/i,
  },
  {
    id: "braai-spice", aisle: "braai", name: "Braai Spice", size: "200 g", aliases: ["braai spice", "braai salt", "steak spice"], search: "braai spice",
    must: [/braai/i, /spice/i], not: /marinade|sauce|chips|flavour/i,
  },
  {
    id: "braai-sauce", aisle: "braai", name: "Braai Sauce", size: "700 ml", aliases: ["braai sauce", "bbq sauce", "barbecue sauce"], search: "braai sauce",
    must: [/braai|bbq|barbe/i, /sauce/i], not: /flavour|chips|ribs?|beans/i,
  },
  {
    id: "hand-washing-powder", aisle: "cleaning", name: "Hand Washing Powder", size: "2 kg", aliases: ["hand washing powder", "handwash powder", "hand wash powder", "sunlight powder"], search: "hand washing powder",
    must: [/hand ?wash/i, /powder/i], not: /liquid/i,
  },
  {
    id: "fabric-softener", aisle: "cleaning", name: "Fabric Softener", size: "500 ml", aliases: ["fabric softener", "sta soft", "sta-soft", "fabric conditioner"], search: "fabric conditioner",
    must: [/fabric (?:softener|conditioner)/i], not: /sheet/i,
  },
  {
    id: "laundry-bar", aisle: "cleaning", name: "Laundry Bar", size: "500 g", aliases: ["laundry bar", "sunlight bar", "green bar", "washing soap"], search: "laundry bar",
    must: [/laundry/i, /bar/i], not: /powder|liquid/i,
  },
  {
    id: "bleach", aisle: "cleaning", name: "Bleach", size: "750 ml", aliases: ["bleach", "jik"], search: "bleach",
    must: [/bleach|\bjik\b/i], not: /hair|free|wipes/i,
  },
  {
    id: "cream-cleaner", aisle: "cleaning", name: "Handy Andy Cleaner", size: "750 ml", aliases: ["handy andy", "cream cleaner", "kitchen cleaner", "handy andy cleaner"], search: "handy andy",
    must: [/handy andy/i], not: /trigger|wipes|refill/i,
  },
  {
    id: "toilet-cleaner", aisle: "cleaning", name: "Toilet Cleaner", size: "500 ml", aliases: ["toilet cleaner", "duck", "harpic", "toilet duck"], search: "toilet cleaner",
    must: [/duck|harpic|toilet cleaner/i], not: /block|disc|meat|wipes/i,
  },
  {
    id: "paper-towels", aisle: "cleaning", name: "Paper Towels", size: "2 pack", aliases: ["paper towel", "kitchen towel", "roller towel", "kitchen roll"], search: "roller towels",
    must: [/roller towels?/i], not: /bath|beach/i,
  },
  {
    id: "refuse-bags", aisle: "cleaning", name: "Refuse Bags", size: "20 pack", aliases: ["refuse bag", "black bag", "dustbin bag", "garbage bag", "bin bag", "rubbish bag"], search: "refuse bags",
    must: [/refuse bags?/i], not: /pedal/i,
  },
  {
    id: "insect-spray", aisle: "cleaning", name: "Insect Spray", size: "300 ml", aliases: ["insect spray", "doom", "insecticide", "fly spray"], search: "insecticide",
    must: [/doom|insecticide/i], not: /repellent|refill|plug|coil|trap/i,
  },
  {
    id: "shampoo", aisle: "care", name: "Shampoo", size: "400 ml", aliases: ["shampoo"], search: "shampoo",
    must: [/shampoo/i], not: /dry|baby|dog|pet|kids|\bcar\b/i,
  },
  {
    id: "conditioner", aisle: "care", name: "Hair Conditioner", size: "400 ml", aliases: ["conditioner", "hair conditioner"], search: "hair conditioner",
    must: [/conditioner/i], not: /fabric|softener|refill/i,
  },
  {
    id: "deodorant", aisle: "care", name: "Roll-On Deodorant", size: "50 ml", aliases: ["deodorant", "roll on", "roll-on", "roll-on deodorant"], search: "roll on deodorant",
    must: [/roll.?on/i, /deodorant/i], not: /shampoo/i,
  },
  {
    id: "body-lotion", aisle: "care", name: "Body Lotion", size: "400 ml", aliases: ["body lotion", "lotion", "body cream"], search: "body lotion",
    must: [/lotion/i], not: /sun|baby|wash|shave/i,
  },
  {
    id: "pads", aisle: "care", name: "Sanitary Pads", size: "12 pack", aliases: ["sanitary pad", "pad", "always"], search: "sanitary pads",
    must: [/sanitary|always/i, /\bpads?\b/i], not: /liner/i,
  },
  {
    id: "insect-repellent", aisle: "care", name: "Insect Repellent", size: "150 g", aliases: ["insect repellent", "peaceful sleep", "mosquito repellent", "tabard"], search: "insect repellent",
    must: [/repellent/i], not: /candle|coil/i,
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
