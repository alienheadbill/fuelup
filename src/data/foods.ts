import type { FoodCategory, FoodItem, Preference } from '../types';

function f(
  id: string,
  name: string,
  category: FoodCategory,
  preference: Preference,
  preparations: string[] = [],
  extra: Partial<FoodItem> = {},
): FoodItem {
  return { id, name, category, preference, preparations, keywords: [], notes: '', ...extra };
}

/** Seed preferences from the initial intake. Users can edit everything afterwards. */
export const SEED_FOODS: FoodItem[] = [
  // Breakfast
  f('bacon', 'Bacon', 'breakfast', 'preferred', ['Crispy', 'Oven-baked']),
  f('breakfast-sandwich', 'Breakfast sandwiches', 'breakfast', 'preferred', ['On toast', 'On a muffin']),
  f('cereal', 'Cereal', 'breakfast', 'preferred', ['With whole milk']),
  f('french-toast', 'French toast', 'breakfast', 'preferred'),
  f('fried-eggs', 'Fried eggs', 'breakfast', 'preferred', ['Over easy', 'Over medium']),
  f('hash-browns', 'Hash browns', 'breakfast', 'preferred', ['Crispy']),
  f('muffins', 'Muffins', 'breakfast', 'preferred'),
  f('pancakes', 'Pancakes', 'breakfast', 'preferred'),
  f('sausage', 'Sausage', 'breakfast', 'preferred', ['Links', 'Patties']),
  f('scrambled-eggs', 'Scrambled eggs', 'breakfast', 'preferred', ['Soft', 'With cheese']),
  f('toast', 'Toast', 'breakfast', 'preferred', ['With butter']),
  f('waffles', 'Waffles', 'breakfast', 'preferred'),
  // Proteins
  f('chicken', 'Chicken', 'protein', 'preferred', ['Grilled', 'Breaded', 'Roasted']),
  f('deli-meat', 'Deli meat', 'protein', 'preferred'),
  f('ground-beef', 'Ground beef', 'protein', 'preferred'),
  f('ham', 'Ham', 'protein', 'preferred'),
  f('kielbasa', 'Kielbasa', 'protein', 'preferred', ['Pan-seared']),
  f('pork', 'Pork', 'protein', 'preferred', ['Chops', 'Pulled']),
  f('steak', 'Steak', 'protein', 'preferred', ['Medium']),
  // Carbohydrates
  f('crackers', 'Crackers', 'carb', 'preferred'),
  f('dinner-rolls', 'Dinner rolls', 'carb', 'preferred'),
  f('french-fries', 'French fries', 'carb', 'preferred', ['Oven or air-fried']),
  f('mac-cheese', 'Macaroni and cheese', 'carb', 'preferred'),
  f('mashed-potatoes', 'Mashed potatoes', 'carb', 'preferred', ['With butter']),
  f('pasta', 'Pasta', 'carb', 'preferred'),
  f('roasted-potatoes', 'Roasted potatoes', 'carb', 'preferred'),
  f('tortillas', 'Tortillas', 'carb', 'preferred', ['Flour']),
  f('white-bread', 'White bread', 'carb', 'preferred'),
  f('white-rice', 'White rice', 'carb', 'preferred'),
  // Fruits
  f('apples', 'Apples', 'fruit', 'preferred', ['Sliced']),
  f('blueberries', 'Blueberries', 'fruit', 'preferred'),
  f('grapes', 'Grapes', 'fruit', 'preferred'),
  f('oranges', 'Oranges', 'fruit', 'preferred'),
  f('pineapple', 'Pineapple', 'fruit', 'preferred'),
  f('strawberries', 'Strawberries', 'fruit', 'preferred'),
  // Vegetables
  f('broccoli', 'Broccoli', 'vegetable', 'preferred', ['Roasted', 'Steamed with butter']),
  f('carrots', 'Carrots', 'vegetable', 'preferred', ['Glazed', 'Raw']),
  f('green-beans', 'Green beans', 'vegetable', 'preferred', ['Buttered']),
  // Snacks and drinks
  f('chocolate-milk', 'Chocolate milk', 'snack_drink', 'preferred'),
  f('fruit-smoothies', 'Fruit smoothies', 'snack_drink', 'preferred'),
  f('granola-bars', 'Granola bars', 'snack_drink', 'preferred'),
  f('ice-cream', 'Ice cream', 'snack_drink', 'preferred'),
  f('milkshakes', 'Milkshakes', 'snack_drink', 'preferred'),
  f('protein-shakes', 'Protein shakes', 'snack_drink', 'preferred'),
  f('pudding', 'Pudding', 'snack_drink', 'preferred'),
  f('trail-mix', 'Trail mix', 'snack_drink', 'preferred'),
  f('whole-milk', 'Whole milk', 'snack_drink', 'preferred'),
  // Dislikes
  f('bananas', 'Bananas', 'fruit', 'disliked', [], { keywords: ['banana'] }),
  f('ensure', 'Ensure', 'snack_drink', 'disliked', [], { keywords: ['ensure'] }),
  f('boost', 'Boost', 'snack_drink', 'disliked', [], { keywords: ['boost'] }),
  f('cream-cheese', 'Cream cheese', 'other', 'disliked', [], { keywords: ['cream cheese'] }),
  f('bagels', 'Bagels', 'carb', 'disliked', [], { keywords: ['bagel'] }),
  f('pb-spread', 'Peanut butter as a spread', 'other', 'disliked', [], {
    notes: 'Fine when it is cooked into a recipe — see the tolerated entry.',
  }),
  // Tolerated
  f('oatmeal', 'Oatmeal', 'breakfast', 'tolerated', [], { notes: 'Okay, not a favorite.' }),
  f('pb-cooked', 'Peanut butter in cooked recipes', 'other', 'tolerated', ['Baked in', 'Cooked into sauces']),
];
