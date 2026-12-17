/**
 * Sample catalogue (plan v3 §16.3). Names, prices and text are INVENTED for
 * testing — never copied from the reference site. Every row is flagged
 * `is_sample`, and `npm run check:launch` fails while any remain in production.
 *
 * The mix covers every state the UI must handle: sale prices, low, sold out,
 * coming soon, store only, several packs, counted stock and pieces.
 */
import type { Availability, Channel, Origin } from "../src/domain/types.ts";

export interface SeedCategory {
  slug: string;
  name: string;
}

export interface SeedPack {
  label: string;
  weightGrams: number;
  approx?: boolean;
  price: number | null;
  compareAt?: number;
  /** Counted stock. Omit to let staff set availability by hand. */
  stock?: number;
  /** Manual availability (ignored when `stock` is set or price is null). */
  availability?: Exclude<Availability, "coming-soon">;
}

export interface SeedProduct {
  slug: string;
  name: string;
  category: string;
  origin: Origin;
  channel?: Channel;
  featured?: boolean;
  tags?: string[];
  description: string;
  storageTips?: string;
  seasonMonths?: number[];
  packs: SeedPack[];
}

export const categories: SeedCategory[] = [
  { slug: "apples-pears", name: "Apples & pears" },
  { slug: "citrus", name: "Citrus" },
  { slug: "grapes", name: "Grapes" },
  { slug: "berries", name: "Berries" },
  { slug: "tropical", name: "Tropical" },
  { slug: "melons", name: "Melons" },
  { slug: "local-favourites", name: "Local favourites" },
  { slug: "dates-dried", name: "Dates & dried fruit" },
];

const FRIDGE = "Keep in the fridge and eat within 5 days.";
const COOL = "Keep in a cool, dry place out of direct sun.";

export const products: SeedProduct[] = [
  // ---- Apples & pears ----
  {
    slug: "red-apple",
    name: "Red apple",
    category: "apples-pears",
    origin: "imported",
    featured: true,
    description: "Crisp, sweet red apples for lunch boxes and snacking.",
    storageTips: FRIDGE,
    packs: [
      { label: "1 piece (~180 g)", weightGrams: 180, approx: true, price: 280 },
      { label: "Pack of 4", weightGrams: 720, approx: true, price: 1050, compareAt: 1200 },
    ],
  },
  {
    slug: "green-apple",
    name: "Green apple",
    category: "apples-pears",
    origin: "imported",
    description: "Tart and juicy, great for salads and juices.",
    storageTips: FRIDGE,
    packs: [{ label: "1 kg", weightGrams: 1000, price: 1650 }],
  },
  {
    slug: "gala-apple",
    name: "Gala apple",
    category: "apples-pears",
    origin: "imported",
    description: "Mild, honey-sweet apples with a thin skin.",
    storageTips: FRIDGE,
    packs: [
      { label: "500 g", weightGrams: 500, price: 900 },
      { label: "1 kg", weightGrams: 1000, price: 1700 },
    ],
  },
  {
    slug: "packham-pear",
    name: "Packham pear",
    category: "apples-pears",
    origin: "imported",
    description: "Soft, buttery pears. Ripen on the counter, then chill.",
    packs: [{ label: "1 kg", weightGrams: 1000, price: 1550, availability: "low" }],
  },
  {
    slug: "nashi-pear",
    name: "Nashi pear",
    category: "apples-pears",
    origin: "imported",
    description: "Round, crunchy and very juicy Asian pear.",
    storageTips: FRIDGE,
    packs: [{ label: "1 piece (~300 g)", weightGrams: 300, approx: true, price: 450, stock: 3 }],
  },

  // ---- Citrus ----
  {
    slug: "mandarin",
    name: "Mandarin",
    category: "citrus",
    origin: "imported",
    featured: true,
    description: "Easy-peel mandarins, sweet and seedless.",
    storageTips: COOL,
    packs: [
      { label: "500 g", weightGrams: 500, price: 750 },
      { label: "1 kg", weightGrams: 1000, price: 1400 },
    ],
  },
  {
    slug: "valencia-orange",
    name: "Valencia orange",
    category: "citrus",
    origin: "imported",
    description: "Juicing oranges with plenty of sweet juice.",
    storageTips: COOL,
    packs: [{ label: "1 kg", weightGrams: 1000, price: 1300, compareAt: 1500 }],
  },
  {
    slug: "local-lime",
    name: "Local lime",
    category: "citrus",
    origin: "local",
    tags: ["dehi"],
    description: "Small, fragrant limes for drinks and curries.",
    storageTips: COOL,
    packs: [
      { label: "250 g", weightGrams: 250, price: 180 },
      { label: "500 g", weightGrams: 500, price: 340 },
    ],
  },
  {
    slug: "lemon",
    name: "Lemon",
    category: "citrus",
    origin: "imported",
    description: "Bright, sour lemons for cooking and baking.",
    storageTips: COOL,
    packs: [{ label: "1 kg", weightGrams: 1000, price: 1200, availability: "out" }],
  },
  {
    slug: "grapefruit",
    name: "Grapefruit",
    category: "citrus",
    origin: "imported",
    description: "Pink grapefruit with a sweet-bitter bite.",
    storageTips: COOL,
    packs: [{ label: "1 piece (~400 g)", weightGrams: 400, approx: true, price: 550 }],
  },

  // ---- Grapes ----
  {
    slug: "red-seedless-grapes",
    name: "Red seedless grapes",
    category: "grapes",
    origin: "imported",
    featured: true,
    description: "Firm, sweet red grapes with no seeds.",
    storageTips: FRIDGE,
    packs: [
      { label: "500 g", weightGrams: 500, price: 1100 },
      { label: "1 kg", weightGrams: 1000, price: 2100 },
    ],
  },
  {
    slug: "green-seedless-grapes",
    name: "Green seedless grapes",
    category: "grapes",
    origin: "imported",
    description: "Crisp green grapes, lightly tart.",
    storageTips: FRIDGE,
    packs: [{ label: "500 g", weightGrams: 500, price: 1150, stock: 0 }],
  },
  {
    slug: "black-grapes",
    name: "Black grapes",
    category: "grapes",
    origin: "imported",
    description: "Deep, rich-tasting black grapes.",
    storageTips: FRIDGE,
    packs: [{ label: "500 g", weightGrams: 500, price: 1200, compareAt: 1400 }],
  },
  {
    slug: "globe-grapes",
    name: "Globe grapes",
    category: "grapes",
    origin: "imported",
    description: "Large, round grapes with a few seeds.",
    packs: [{ label: "500 g", weightGrams: 500, price: null }],
  },

  // ---- Berries ----
  {
    slug: "strawberries",
    name: "Strawberries",
    category: "berries",
    origin: "local",
    tags: ["nuwara eliya"],
    description: "Hill-country strawberries, picked ripe.",
    storageTips: "Keep in the fridge and eat within 2 days.",
    packs: [
      { label: "250 g", weightGrams: 250, price: 950 },
      { label: "500 g", weightGrams: 500, price: 1800 },
    ],
  },
  {
    slug: "blueberries",
    name: "Blueberries",
    category: "berries",
    origin: "imported",
    description: "Sweet blueberries for breakfast bowls.",
    storageTips: FRIDGE,
    packs: [{ label: "125 g", weightGrams: 125, price: 1450, stock: 4 }],
  },
  {
    slug: "raspberries",
    name: "Raspberries",
    category: "berries",
    origin: "imported",
    description: "Delicate red raspberries.",
    packs: [{ label: "125 g", weightGrams: 125, price: null }],
  },
  {
    slug: "blackberries",
    name: "Blackberries",
    category: "berries",
    origin: "imported",
    description: "Plump, glossy blackberries.",
    storageTips: FRIDGE,
    packs: [{ label: "125 g", weightGrams: 125, price: 1500, availability: "out" }],
  },

  // ---- Tropical ----
  {
    slug: "rambutan",
    name: "Rambutan",
    category: "tropical",
    origin: "local",
    featured: true,
    description: "Hairy red rambutan with sweet, juicy flesh.",
    seasonMonths: [6, 7, 8],
    storageTips: FRIDGE,
    packs: [
      { label: "500 g", weightGrams: 500, price: 450 },
      { label: "1 kg", weightGrams: 1000, price: 850 },
    ],
  },
  {
    slug: "tjc-mango",
    name: "TJC mango",
    category: "tropical",
    origin: "local",
    tags: ["amba"],
    featured: true,
    description: "Fragrant local mangoes, ripe and ready to eat.",
    seasonMonths: [4, 5, 6],
    packs: [
      { label: "1 kg", weightGrams: 1000, price: 900, compareAt: 1050 },
      { label: "2 kg", weightGrams: 2000, price: 1750 },
    ],
  },
  {
    slug: "pineapple",
    name: "Pineapple",
    category: "tropical",
    origin: "local",
    tags: ["annasi"],
    description: "Sweet local pineapple. We can peel it on request.",
    packs: [{ label: "1 piece (~1.2 kg)", weightGrams: 1200, approx: true, price: 450 }],
  },
  {
    slug: "papaya",
    name: "Papaya",
    category: "tropical",
    origin: "local",
    tags: ["gas labu"],
    description: "Soft, orange papaya, great for breakfast.",
    packs: [{ label: "1 piece (~1 kg)", weightGrams: 1000, approx: true, price: 380 }],
  },
  {
    slug: "mangosteen",
    name: "Mangosteen",
    category: "tropical",
    origin: "local",
    description: "The queen of fruits: sweet, tangy white segments.",
    seasonMonths: [6, 7, 8],
    packs: [{ label: "500 g", weightGrams: 500, price: 950, availability: "low" }],
  },
  {
    slug: "dragon-fruit",
    name: "Dragon fruit",
    category: "tropical",
    origin: "imported",
    description: "Bright pink skin with mild, speckled flesh.",
    storageTips: FRIDGE,
    packs: [{ label: "1 piece (~400 g)", weightGrams: 400, approx: true, price: 650 }],
  },
  {
    slug: "avocado",
    name: "Avocado",
    category: "tropical",
    origin: "local",
    tags: ["alligator pear"],
    description: "Creamy local avocados. Ripen at room temperature.",
    packs: [
      { label: "1 piece (~250 g)", weightGrams: 250, approx: true, price: 220 },
      { label: "Pack of 4", weightGrams: 1000, approx: true, price: 820 },
    ],
  },

  // ---- Melons ----
  {
    slug: "watermelon",
    name: "Watermelon",
    category: "melons",
    origin: "local",
    tags: ["komadu"],
    description: "Big, red and refreshing.",
    packs: [{ label: "1 piece (~3 kg)", weightGrams: 3000, approx: true, price: 750 }],
  },
  {
    slug: "rock-melon",
    name: "Rock melon",
    category: "melons",
    origin: "imported",
    description: "Orange-fleshed melon with a sweet perfume.",
    storageTips: FRIDGE,
    packs: [
      { label: "1 piece (~1.2 kg)", weightGrams: 1200, approx: true, price: 1350, stock: 12 },
    ],
  },
  {
    slug: "honeydew",
    name: "Honeydew melon",
    category: "melons",
    origin: "imported",
    description: "Pale green, very sweet melon.",
    packs: [{ label: "1 piece (~1.5 kg)", weightGrams: 1500, approx: true, price: null }],
  },
  {
    slug: "local-sweet-melon",
    name: "Local sweet melon",
    category: "melons",
    origin: "local",
    channel: "store",
    description: "Seasonal local melon, sold at the shop only.",
    packs: [{ label: "1 piece (~1 kg)", weightGrams: 1000, approx: true, price: 480 }],
  },

  // ---- Local favourites ----
  {
    slug: "king-coconut",
    name: "King coconut",
    category: "local-favourites",
    origin: "local",
    tags: ["thambili"],
    description: "Orange king coconuts, full of sweet water.",
    packs: [
      { label: "1 piece", weightGrams: 1500, approx: true, price: 180 },
      { label: "Pack of 6", weightGrams: 9000, approx: true, price: 1000 },
    ],
  },
  {
    slug: "ambul-banana",
    name: "Ambul banana",
    category: "local-favourites",
    origin: "local",
    tags: ["ambul kesel"],
    description: "Tangy-sweet local bananas.",
    packs: [
      { label: "1 kg", weightGrams: 1000, price: 420 },
      { label: "Bunch of 12", weightGrams: 1200, approx: true, price: 480 },
    ],
  },
  {
    slug: "wood-apple",
    name: "Wood apple",
    category: "local-favourites",
    origin: "local",
    tags: ["divul"],
    channel: "store",
    description: "Hard-shelled fruit for juice and jam, sold at the shop only.",
    packs: [{ label: "1 piece (~400 g)", weightGrams: 400, approx: true, price: 160 }],
  },
  {
    slug: "passion-fruit",
    name: "Passion fruit",
    category: "local-favourites",
    origin: "local",
    description: "Wrinkly purple passion fruit, best for juice.",
    packs: [{ label: "500 g", weightGrams: 500, price: 550, compareAt: 650 }],
  },
  {
    slug: "guava",
    name: "Guava",
    category: "local-favourites",
    origin: "local",
    tags: ["pera"],
    description: "Crunchy pink guava, lovely with salt and chilli.",
    packs: [{ label: "500 g", weightGrams: 500, price: 380, stock: 0 }],
  },
  {
    slug: "soursop",
    name: "Soursop",
    category: "local-favourites",
    origin: "local",
    tags: ["katu anoda"],
    description: "Soft, creamy and tangy. Great for smoothies.",
    packs: [{ label: "1 piece (~800 g)", weightGrams: 800, approx: true, price: 600 }],
  },

  // ---- Dates & dried fruit ----
  {
    slug: "medjool-dates",
    name: "Medjool dates",
    category: "dates-dried",
    origin: "imported",
    description: "Large, soft dates with a caramel taste.",
    storageTips: COOL,
    packs: [
      { label: "250 g", weightGrams: 250, price: 1350 },
      { label: "500 g", weightGrams: 500, price: 2600 },
    ],
  },
  {
    slug: "deglet-dates",
    name: "Deglet Nour dates",
    category: "dates-dried",
    origin: "imported",
    description: "Firm, lightly sweet dates.",
    storageTips: COOL,
    packs: [{ label: "500 g", weightGrams: 500, price: 1100 }],
  },
  {
    slug: "dried-cranberries",
    name: "Dried cranberries",
    category: "dates-dried",
    origin: "imported",
    description: "Sweet-tart dried cranberries for baking and snacks.",
    storageTips: COOL,
    packs: [{ label: "200 g", weightGrams: 200, price: 980 }],
  },
  {
    slug: "dried-mango",
    name: "Dried mango",
    category: "dates-dried",
    origin: "imported",
    description: "Chewy dried mango slices.",
    storageTips: COOL,
    packs: [{ label: "200 g", weightGrams: 200, price: 850, compareAt: 990 }],
  },
  {
    slug: "fruit-and-nut-mix",
    name: "Fruit & nut mix",
    category: "dates-dried",
    origin: "imported",
    description: "Raisins, apricots, cashews and almonds.",
    storageTips: COOL,
    packs: [{ label: "250 g", weightGrams: 250, price: 1450 }],
  },
];
