/**
 * Real food photography, hotlinked from Unsplash (free to use under the Unsplash License; Unsplash supports
 * hotlinking from images.unsplash.com). Each id was checked against its Unsplash page; the comment says what it shows
 * and who took it. The browser loads them directly, so nothing is stored in our services.
 */
const P = {
  koshary: { id: 'photo-1779592639268-acee1edc1133', alt: 'A spoonful of koshary with pasta, chickpeas and fried onions' }, // Unsplash jj563epOwdw
  sandwich: { id: 'photo-1699728088614-7d1d4277414b', alt: 'A meat and vegetable sandwich in bread' }, // Yoad Shejtman
  grill: { id: 'photo-1521473717695-e8f5635b7f6a', alt: 'Barbecue skewers on a charcoal grill' }, // Tuân Nguyễn Minh
  skewers: { id: 'photo-1623253458786-eac05e77be2b', alt: 'Chicken skewers grilling' }, // Keji Gao
  pizza: { id: 'photo-1593504049359-74330189a345', alt: 'A cheese pizza, close up' }, // Pablo Pacheco
  burger: { id: 'photo-1553979459-d2229ba7433b', alt: 'A burger, close up' }, // amirali mirhashemian
  fries: { id: 'photo-1735230532394-64f07ef3c73c', alt: 'Burger and fries' }, // Yoad Shejtman
  fish: { id: 'photo-1725393325387-07f0d4951528', alt: 'Grilled fish on a plate with onions and peppers' },
  pastry: { id: 'photo-1702090888946-d330cd452f5e', alt: 'Flaky pastry with a jar of honey' }, // Jess Bailey
  noodles: { id: 'photo-1622896259876-530f7772fb0b', alt: 'Fried noodles' }, // Krystal Ng
  wok: { id: 'photo-1464500650248-1a4b45debb9f', alt: 'Vegetables tossed in a wok' }, // Clem Onojeghuo
  salad: { id: 'photo-1505253716362-afaea1d3d1af', alt: 'A vegetable salad bowl' }, // Taylor Kiser
  konafa: { id: 'photo-1482930172332-2293d7138235', alt: 'Pistachio konafa on a plate' }, // Malicki M Beser
  baklava: { id: 'photo-1676014959543-81df1079b423', alt: 'A tray of baklava with pistachio' },
  lemonade: { id: 'photo-1623157980612-da2c2cdb4c0b', alt: 'Lemon and mint drink' }, // Victoria Shes
  courier: { id: 'photo-1572195577046-2f25894c06fc', alt: 'A delivery rider on a scooter in old city streets' }, // Lucian Alexe
} as const;

export type PhotoKey = keyof typeof P;

export const photoUrl = (key: PhotoKey, w = 800, h?: number) =>
  `https://images.unsplash.com/${P[key].id}?auto=format&fit=crop&w=${w}${h ? `&h=${h}` : ''}&q=70`;
export const photoAlt = (key: PhotoKey) => P[key].alt;

/** Cover photo for each restaurant (seeded slugs), with a cuisine fallback for restaurants added later. */
const BY_SLUG: Record<string, PhotoKey> = {
  'koshary-corner': 'koshary', 'hawawshi-house': 'sandwich', 'nile-grill': 'grill', 'pizza-bel-gebna': 'pizza', 'burger-lab': 'burger',
  'alex-fish-market': 'fish', 'feteer-w-helw': 'pastry', 'wok-street': 'noodles', 'green-bowl': 'salad', 'om-ali-co': 'konafa',
};
const BY_CUISINE: Record<string, PhotoKey> = {
  egyptian: 'koshary', grill: 'grill', pizza: 'pizza', burgers: 'burger', seafood: 'fish', desserts: 'konafa', asian: 'noodles', healthy: 'salad',
};
export const restaurantPhoto = (slug?: string, cuisine?: string): PhotoKey => BY_SLUG[slug ?? ''] ?? BY_CUISINE[cuisine ?? ''] ?? 'koshary';
export const cuisinePhoto = (cuisine: string): PhotoKey => BY_CUISINE[cuisine] ?? 'koshary';

/** A photo for a dish, matched on its name; falls back to the restaurant's cover. */
const RULES: [RegExp, PhotoKey][] = [
  [/koshary|liver|onions/i, 'koshary'],
  [/hawawshi|sandwich|pastrami feteer/i, 'sandwich'],
  [/mixed grill|kofta|chicken \(half\)|charcoal/i, 'grill'],
  [/teriyaki|grilled chicken/i, 'skewers'],
  [/pizza|margherita|four cheese|garlic bread/i, 'pizza'],
  [/fries/i, 'fries'],
  [/smash|burger|swiss/i, 'burger'],
  [/sea bream|calamari|shrimp|sayadeya|fish/i, 'fish'],
  [/feteer|mesh cheese/i, 'pastry'],
  [/noodle|fried rice|spring roll|sticky rice/i, 'noodles'],
  [/salad|bowl|hummus|falafel|halloumi|baba|tahini|pickles|energy/i, 'salad'],
  [/konafa|kunafa|om ali|basbousa|qatayef|pudding|brownie/i, 'konafa'],
  [/juice|lemon|mint|karkade|tea|cola|shake|sahlab|coffee|sugarcane/i, 'lemonade'],
];
export function dishPhoto(name: string, restaurantSlug?: string): PhotoKey {
  for (const [re, key] of RULES) if (re.test(name)) return key;
  return restaurantPhoto(restaurantSlug);
}
