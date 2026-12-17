/**
 * The real shop content provided by the owner (28 Nov 2026), loaded with
 * `npm run content:load`. Prices and delivery fees were NOT provided, so:
 *   - products have one "1 kg" pack with no price → "Price coming soon"
 *   - delivery areas get placeholder fees and stay flagged `is_sample` until
 *     an Admin saves each one with the real fee (the launch check lists them)
 * Everything here can be changed later in the admin panel.
 */
export const store = {
  name: "Benthota Fresh Fruits",
  tagline: "Fresh imported fruit, delivered from Aluthgama across the south and west coast.",
  phones: ["077 786 8583", "076 700 5231"],
  whatsapp: "94777868583",
  email: "yasiruinduwara56@gmail.com",
  address: "59 Douglas Gunawardana Mawatha,\nAluthgama 80500, Sri Lanka",
  mapUrl:
    "https://www.google.com/maps/search/?api=1&query=59+Douglas+Gunawardana+Mawatha+Aluthgama+Sri+Lanka",
};

/** Cities the shop delivers to. Fees are placeholders until the owner sets them. */
export const deliveryAreas = [
  "Aluthgama",
  "Galle",
  "Panadura",
  "Colombo",
  "Malabe",
  "Matara",
  "Imaduwa",
  "Akuressa",
  "Deniyaya",
];

export const categories = [
  { slug: "apples", name: "Apples" },
  { slug: "pears", name: "Pears" },
  { slug: "oranges-mandarins", name: "Oranges & mandarins" },
  { slug: "grapes", name: "Grapes" },
  { slug: "berries", name: "Berries" },
  { slug: "pomegranates-plums", name: "Pomegranates & plums" },
];

export interface ContentProduct {
  slug: string;
  name: string;
  category: string;
  description: string;
  storageTips: string;
  featured?: boolean;
  photos: { file: string; alt: string }[];
}

const FRIDGE = "Keep in the fridge and eat within a week.";
const COOL = "Keep in a cool, dry place out of direct sun, or in the fridge to keep longer.";

export const products: ContentProduct[] = [
  {
    slug: "fuji-apple",
    name: "Fuji apple",
    category: "apples",
    description: "Big, crisp and very sweet apples, packed in protective netting.",
    storageTips: FRIDGE,
    featured: true,
    photos: [
      { file: "fuji-apple-1.webp", alt: "Fuji apples in pink foam netting" },
      {
        file: "fuji-apple-2.webp",
        alt: "Close-up of red Fuji apples with stickers in foam netting",
      },
    ],
  },
  {
    slug: "red-apple",
    name: "Red apple",
    category: "apples",
    description: "Bright red, crunchy apples for snacking and lunch boxes.",
    storageTips: FRIDGE,
    featured: true,
    photos: [{ file: "red-apple.webp", alt: "A tray of shiny red apples" }],
  },
  {
    slug: "royal-gala-apple",
    name: "Royal Gala apple",
    category: "apples",
    description: "Sweet, juicy apples with a thin red and yellow skin.",
    storageTips: FRIDGE,
    photos: [{ file: "royal-gala-apple.webp", alt: "Royal Gala apples with water drops" }],
  },
  {
    slug: "bosc-pear",
    name: "Bosc pear",
    category: "pears",
    description: "Brown-skinned pears with firm, honey-sweet flesh.",
    storageTips: "Ripen on the counter, then keep in the fridge.",
    photos: [{ file: "bosc-pear.webp", alt: "A pile of brown Bosc pears" }],
  },
  {
    slug: "red-pear",
    name: "Red pear",
    category: "pears",
    description: "Juicy red pears, sweet and mild.",
    storageTips: "Ripen on the counter, then keep in the fridge.",
    photos: [{ file: "red-pear.webp", alt: "Two trays of red pears" }],
  },
  {
    slug: "mandarin",
    name: "Mandarin",
    category: "oranges-mandarins",
    description: "Easy-peel, sweet mandarins. A favourite with children.",
    storageTips: COOL,
    featured: true,
    photos: [
      { file: "mandarin-1.webp", alt: "A box of mandarins with stickers" },
      { file: "mandarin-2.webp", alt: "A pile of loose mandarins" },
      { file: "mandarin-3.webp", alt: "Close-up of glossy mandarins" },
    ],
  },
  {
    slug: "honey-mandarin",
    name: "Honey mandarin",
    category: "oranges-mandarins",
    description: "Small, very sweet honey mandarins sold in net bags.",
    storageTips: COOL,
    photos: [{ file: "honey-mandarin.webp", alt: "Honey mandarins in an orange net bag" }],
  },
  {
    slug: "navel-orange",
    name: "Navel orange",
    category: "oranges-mandarins",
    description: "Seedless, juicy oranges that are easy to peel.",
    storageTips: COOL,
    featured: true,
    photos: [{ file: "navel-orange.webp", alt: "A box of navel oranges with blue stickers" }],
  },
  {
    slug: "valencia-orange",
    name: "Valencia orange",
    category: "oranges-mandarins",
    description: "Sweet juicing oranges, packed one by one.",
    storageTips: COOL,
    photos: [{ file: "valencia-orange.webp", alt: "Oranges packed in paper wrappers" }],
  },
  {
    slug: "sweet-orange",
    name: "Sweet orange",
    category: "oranges-mandarins",
    description: "Bright, sweet oranges for eating and juice.",
    storageTips: COOL,
    photos: [{ file: "sweet-orange.webp", alt: "Oranges, some in pink and yellow wrappers" }],
  },
  {
    slug: "red-globe-grapes",
    name: "Red globe grapes",
    category: "grapes",
    description: "Large, crisp red grapes with a gentle sweetness.",
    storageTips: FRIDGE,
    featured: true,
    photos: [{ file: "red-globe-grapes.webp", alt: "Red globe grapes" }],
  },
  {
    slug: "black-grapes",
    name: "Black grapes",
    category: "grapes",
    description: "Rich, sweet black grapes in handy punnets.",
    storageTips: FRIDGE,
    photos: [{ file: "black-grapes.webp", alt: "Black grapes in clear punnets" }],
  },
  {
    slug: "blueberries",
    name: "Blueberries",
    category: "berries",
    description: "Plump blueberries for breakfast, smoothies and snacks.",
    storageTips: "Keep in the fridge and eat within a few days.",
    featured: true,
    photos: [{ file: "blueberries.webp", alt: "A punnet of blueberries" }],
  },
  {
    slug: "pomegranate",
    name: "Pomegranate",
    category: "pomegranates-plums",
    description: "Pomegranates full of juicy seeds, each one in protective netting.",
    storageTips: COOL,
    photos: [{ file: "pomegranate.webp", alt: "Pomegranates in red foam netting" }],
  },
  {
    slug: "red-plum",
    name: "Red plum",
    category: "pomegranates-plums",
    description: "Juicy red plums, sweet with a little tang.",
    storageTips: FRIDGE,
    photos: [{ file: "red-plum.webp", alt: "Red plums in a box" }],
  },
];
