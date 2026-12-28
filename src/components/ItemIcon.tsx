import {
  Barcode, BeerBottle, BowlFood, BowlSteam, Bread, Cheese, Coffee, CookingPot, Cookie, Cow, Cube, Drop, Egg, Fish, Grains,
  HandSoap, Nut, Orange, Pepper, PintGlass, Plant, TeaBag, ToiletPaper, Tooth, WashingMachine, Bird, type Icon,
} from "@phosphor-icons/react";

const ICONS: Record<string, Icon> = {
  "milk-2l": PintGlass, "long-life-milk": PintGlass, yoghurt: BowlFood, butter: Cube, cheddar: Cheese,
  "white-bread": Bread, "brown-bread": Bread, "eggs-18": Egg, "eggs-30": Egg,
  "chicken-breast": Bird, "beef-mince": Cow, bacon: CookingPot, boerewors: CookingPot, tuna: Fish,
  rice: BowlFood, "maize-meal": Grains, pasta: BowlSteam, "cake-flour": Grains, "white-sugar": Cube, oats: Grains, "weet-bix": Grains,
  "sunflower-oil": Drop, "baked-beans": BowlSteam, "peanut-butter": Nut, "tomato-sauce": BeerBottle, rusks: Cookie,
  tea: TeaBag, coffee: Coffee, potatoes: Plant, onions: Plant, tomatoes: Pepper, bananas: Orange, apples: Orange, coke: BeerBottle,
  "toilet-paper": ToiletPaper, "washing-powder": WashingMachine, "dish-liquid": HandSoap, soap: HandSoap, toothpaste: Tooth,
};

/** The staple's icon, or a barcode for anything typed by hand. */
export function ItemIcon({ itemKey, size = 22, className }: { itemKey: string; size?: number; className?: string }) {
  const Glyph = ICONS[itemKey] ?? Barcode;
  return <Glyph size={size} className={className} aria-hidden="true" />;
}
