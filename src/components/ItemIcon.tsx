import {
  Avocado, Barcode, BeerBottle, Bird, BowlFood, BowlSteam, Bread, Broom, Campfire, Carrot, Cheese, Cherries, Coffee, Cookie, CookingPot, Cow, Cube,
  Drop, Egg, Fish, Flame, Grains, Hamburger, HandSoap, IceCream, JarLabel, Leaf, Nut, Orange, Pepper, PintGlass, Plant, Shower, Snowflake,
  SprayBottle, TeaBag, ToiletPaper, Tooth, Trash, Tree, WashingMachine, type Icon,
} from "@phosphor-icons/react";
import { CATALOG, type Aisle } from "@/lib/catalog";

const AISLE_ICONS: Record<Aisle, Icon> = {
  bakery: Bread, dairy: Cheese, meat: Cow, produce: Carrot, frozen: Snowflake, pantry: Grains, tins: JarLabel, drinks: Coffee,
  snacks: Cookie, braai: Campfire, cleaning: SprayBottle, care: Shower,
};

/** Only where the aisle's own icon would mislead. */
const ICONS: Record<string, Icon> = {
  "milk-2l": PintGlass, "low-fat-milk": PintGlass, "long-life-milk": PintGlass, maas: PintGlass, "fresh-cream": PintGlass, custard: BowlFood,
  yoghurt: BowlFood, butter: Cube, margarine: Cube, "eggs-18": Egg, "eggs-30": Egg,
  oats: Grains, "weet-bix": Grains, "corn-flakes": Grains, muesli: Grains, rusks: Cookie, jam: JarLabel, honey: JarLabel, syrup: JarLabel, rolls: Hamburger,
  "chicken-breast": Bird, "chicken-portions": Bird, "chicken-thighs": Bird, "chicken-drumsticks": Bird, "whole-chicken": Bird,
  bacon: CookingPot, boerewors: CookingPot, viennas: CookingPot, polony: CookingPot, russians: CookingPot, "pork-chops": CookingPot,
  "fish-fingers": Fish, hake: Fish, tuna: Fish, pilchards: Fish, "ice-cream": IceCream, burgers: Hamburger, "frozen-peas": Leaf, "mixed-veg": Carrot,
  potatoes: Plant, onions: Plant, tomatoes: Pepper, bananas: Orange, apples: Orange, mangoes: Orange, avocados: Avocado, grapes: Cherries, mushrooms: Plant, butternut: Plant,
  rice: BowlFood, "basmati-rice": BowlFood, "jasmine-rice": BowlFood, pasta: BowlSteam, noodles: BowlSteam, "white-sugar": Cube, "brown-sugar": Cube, "icing-sugar": Cube,
  "sunflower-oil": Drop, "olive-oil": Drop, vinegar: Drop, "peanut-butter": Nut, "tomato-sauce": BeerBottle,
  tea: TeaBag, rooibos: TeaBag, coke: BeerBottle, "coke-zero": BeerBottle, lemonade: BeerBottle, "fruit-juice": Orange, squash: Orange, water: Drop,
  peanuts: Nut, firewood: Tree, firelighters: Flame, "braai-spice": Pepper, "braai-sauce": BeerBottle,
  "toilet-paper": ToiletPaper, "paper-towels": ToiletPaper, "washing-powder": WashingMachine, "hand-washing-powder": WashingMachine, "fabric-softener": WashingMachine,
  "laundry-bar": HandSoap, "dish-liquid": HandSoap, "refuse-bags": Trash, "cream-cleaner": Broom, soap: HandSoap, toothpaste: Tooth,
};
const AISLE_OF = new Map(CATALOG.map((c) => [c.id, c.aisle]));

export function AisleIcon({ aisle, className }: { aisle: Aisle; className?: string }) {
  const Glyph = AISLE_ICONS[aisle];
  return <Glyph size={24} className={className} aria-hidden="true" />;
}

/** The grocery's icon, or a barcode for anything typed by hand. */
export function ItemIcon({ itemKey, size = 22, className }: { itemKey: string; size?: number; className?: string }) {
  const aisle = AISLE_OF.get(itemKey);
  const Glyph = ICONS[itemKey] ?? (aisle ? AISLE_ICONS[aisle] : Barcode);
  return <Glyph size={size} className={className} aria-hidden="true" />;
}
