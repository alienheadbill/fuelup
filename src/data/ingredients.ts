import type { Aisle, Ingredient } from '../types';

/**
 * Ingredient reference table. Nutrition values are rounded estimates for one unit, based on
 * typical USDA FoodData Central figures for common grocery products. Brands vary — these are
 * planning estimates, not laboratory-verified values.
 *
 * unit '' means the ingredient is counted (e.g. "2 eggs").
 */
type Row = [id: string, name: string, unit: string, kcal: number, protein: number, carbs: number, fat: number, aisle: Aisle];

const ROWS: Row[] = [
  // Dairy & eggs
  ['egg', 'egg', '', 72, 6.3, 0.4, 4.8, 'dairy'],
  ['butter', 'butter', 'tbsp', 102, 0.1, 0, 11.5, 'dairy'],
  ['whole-milk', 'whole milk', 'cup', 149, 7.7, 11.7, 8, 'dairy'],
  ['chocolate-milk', 'chocolate milk (whole)', 'cup', 208, 8, 26, 8.5, 'dairy'],
  ['heavy-cream', 'heavy cream', 'tbsp', 51, 0.4, 0.4, 5.4, 'dairy'],
  ['cheddar', 'shredded cheddar', 'oz', 114, 7, 0.4, 9.4, 'dairy'],
  ['american-cheese', 'American cheese', 'slice', 70, 3.5, 1.5, 5.5, 'dairy'],
  ['mozzarella', 'shredded mozzarella', 'oz', 85, 6.3, 0.7, 6.3, 'dairy'],
  ['parmesan', 'grated parmesan', 'tbsp', 22, 2, 0.2, 1.4, 'dairy'],
  ['sour-cream', 'sour cream', 'tbsp', 24, 0.3, 0.6, 2.3, 'dairy'],
  ['greek-yogurt', 'whole-milk Greek yogurt', 'cup', 220, 20, 9, 11, 'dairy'],
  ['vanilla-yogurt', 'whole-milk vanilla yogurt', 'cup', 210, 8, 30, 7, 'dairy'],
  ['alfredo-sauce', 'Alfredo sauce (jar)', 'cup', 360, 4, 8, 34, 'pantry'],
  // Meat
  ['bacon', 'bacon', 'slice', 43, 3, 0.1, 3.3, 'meat'],
  ['sausage-link', 'breakfast sausage link', '', 85, 4.6, 0.4, 7, 'meat'],
  ['sausage-patty', 'breakfast sausage patty', '', 120, 7, 0.5, 10, 'meat'],
  ['chicken-breast', 'boneless chicken breast (raw)', 'oz', 31, 6.5, 0, 0.9, 'meat'],
  ['chicken-thigh', 'boneless chicken thighs (raw)', 'oz', 40, 5, 0, 2.3, 'meat'],
  ['rotisserie-chicken', 'rotisserie chicken meat', 'oz', 50, 7, 0, 2.3, 'meat'],
  ['chicken-tenders', 'breaded chicken tenders (frozen)', 'oz', 70, 4.5, 5, 3.5, 'frozen'],
  ['ground-beef', 'ground beef 80/20 (raw)', 'oz', 72, 4.9, 0, 5.7, 'meat'],
  ['deli-ham', 'sliced deli ham', 'oz', 30, 5, 1, 1, 'meat'],
  ['deli-turkey', 'sliced deli turkey', 'oz', 30, 5, 1, 0.5, 'meat'],
  ['ham-steak', 'ham steak', 'oz', 35, 5.5, 0.5, 1.3, 'meat'],
  ['kielbasa', 'kielbasa', 'oz', 90, 4, 1, 8, 'meat'],
  ['pork-chop', 'boneless pork chops (raw)', 'oz', 40, 6, 0, 1.6, 'meat'],
  ['pork-shoulder', 'pork shoulder (raw)', 'oz', 70, 5, 0, 5.5, 'meat'],
  ['steak', 'steak, sirloin or ribeye (raw)', 'oz', 65, 6, 0, 4.5, 'meat'],
  // Bakery & grains
  ['white-bread', 'white bread', 'slice', 75, 2.5, 14, 1, 'bakery'],
  ['bakery-muffin', 'blueberry muffin (store-bought)', '', 340, 5, 50, 14, 'bakery'],
  ['english-muffin', 'English muffin', '', 130, 5, 26, 1, 'bakery'],
  ['flour-tortilla', 'flour tortilla (8-inch)', '', 145, 4, 24, 3.6, 'bakery'],
  ['dinner-roll', 'dinner roll', '', 85, 2.7, 14, 2, 'bakery'],
  ['hamburger-bun', 'hamburger bun', '', 120, 4, 22, 2, 'bakery'],
  ['hoagie-roll', 'hoagie roll', '', 270, 9, 50, 3.5, 'bakery'],
  ['crackers', 'butter crackers', '', 16, 0.2, 2, 0.9, 'pantry'],
  ['pasta', 'pasta (dry)', 'oz', 105, 3.7, 21, 0.4, 'pantry'],
  ['white-rice', 'white rice (uncooked)', 'cup', 675, 13, 148, 1.2, 'pantry'],
  ['flour', 'all-purpose flour', 'cup', 455, 13, 95, 1.2, 'pantry'],
  ['oats', 'old-fashioned oats', 'cup', 307, 10.7, 55, 5.3, 'pantry'],
  ['cereal', 'breakfast cereal', 'cup', 140, 2.5, 30, 1.5, 'pantry'],
  ['breadcrumbs', 'breadcrumbs', 'cup', 425, 14, 78, 5.3, 'pantry'],
  ['frozen-waffle', 'frozen waffle', '', 95, 2.3, 15, 3, 'frozen'],
  ['hash-brown-patty', 'frozen hash brown patty', '', 130, 1.5, 15, 7, 'frozen'],
  ['shredded-hash-browns', 'frozen shredded hash browns', 'cup', 65, 1.5, 14, 0.2, 'frozen'],
  ['frozen-fries', 'frozen french fries', 'oz', 43, 0.7, 6.8, 1.5, 'frozen'],
  ['granola-bar', 'granola bar', '', 140, 2.5, 22, 5, 'pantry'],
  ['trail-mix', 'trail mix', 'cup', 700, 20, 65, 44, 'pantry'],
  ['peanuts', 'roasted peanuts', 'cup', 830, 34, 24, 72, 'pantry'],
  ['raisins', 'raisins', 'cup', 434, 4.5, 115, 0.7, 'pantry'],
  ['choc-chips', 'chocolate chips', 'tbsp', 70, 0.6, 9, 4, 'pantry'],
  ['pudding-mix', 'instant pudding mix (3.4 oz box)', '', 360, 0, 90, 0, 'pantry'],
  ['protein-powder', 'protein powder', 'scoop', 120, 24, 3, 1.5, 'pantry'],
  ['peanut-butter', 'peanut butter', 'tbsp', 95, 3.5, 3.5, 8, 'pantry'],
  // Produce
  ['potato', 'russet potato (medium)', '', 168, 4.5, 38, 0.2, 'produce'],
  ['baby-potatoes', 'baby potatoes', 'lb', 315, 8, 70, 0.4, 'produce'],
  ['broccoli', 'broccoli florets', 'cup', 31, 2.5, 6, 0.3, 'produce'],
  ['carrots', 'carrots, sliced or baby', 'cup', 52, 1.2, 12, 0.3, 'produce'],
  ['green-beans', 'green beans', 'cup', 31, 1.8, 7, 0.2, 'produce'],
  ['onion', 'onion', '', 44, 1.2, 10, 0.1, 'produce'],
  ['garlic', 'garlic', 'clove', 4.5, 0.2, 1, 0, 'produce'],
  ['apple', 'apple', '', 95, 0.5, 25, 0.3, 'produce'],
  ['blueberries', 'blueberries', 'cup', 84, 1.1, 21, 0.5, 'produce'],
  ['grapes', 'grapes', 'cup', 104, 1.1, 27, 0.2, 'produce'],
  ['orange', 'orange', '', 62, 1.2, 15.4, 0.2, 'produce'],
  ['pineapple', 'pineapple chunks', 'cup', 82, 0.9, 22, 0.2, 'produce'],
  ['strawberries', 'strawberries', 'cup', 50, 1, 12, 0.5, 'produce'],
  ['frozen-berries', 'frozen mixed berries', 'cup', 70, 1, 17, 0.5, 'frozen'],
  ['frozen-strawberries', 'frozen strawberries', 'cup', 77, 1, 20, 0.2, 'frozen'],
  ['frozen-peas-carrots', 'frozen peas and carrots', 'cup', 107, 6.2, 20, 0.7, 'frozen'],
  // Frozen treats & drinks
  ['vanilla-ice-cream', 'vanilla ice cream', 'cup', 275, 4.6, 31, 14.5, 'frozen'],
  ['orange-juice', 'orange juice', 'cup', 112, 1.7, 26, 0.5, 'drinks'],
  // Pantry staples & condiments
  ['vegetable-oil', 'vegetable oil', 'tbsp', 120, 0, 0, 14, 'pantry'],
  ['sugar', 'sugar', 'tbsp', 48, 0, 12.5, 0, 'pantry'],
  ['brown-sugar', 'brown sugar', 'tbsp', 52, 0, 13.5, 0, 'pantry'],
  ['maple-syrup', 'pancake or maple syrup', 'tbsp', 52, 0, 13.4, 0, 'pantry'],
  ['honey', 'honey', 'tbsp', 64, 0, 17, 0, 'pantry'],
  ['choc-syrup', 'chocolate syrup', 'tbsp', 50, 0.4, 12, 0.2, 'pantry'],
  ['baking-powder', 'baking powder', 'tsp', 2, 0, 1.3, 0, 'pantry'],
  ['cinnamon', 'cinnamon', 'tsp', 6, 0.1, 2, 0, 'pantry'],
  ['vanilla', 'vanilla extract', 'tsp', 12, 0, 0.5, 0, 'pantry'],
  ['salt', 'salt', 'tsp', 0, 0, 0, 0, 'pantry'],
  ['pepper', 'black pepper', 'tsp', 6, 0.2, 1.5, 0.1, 'pantry'],
  ['garlic-powder', 'garlic powder', 'tsp', 10, 0.5, 2, 0, 'pantry'],
  ['paprika', 'paprika', 'tsp', 6, 0.3, 1.2, 0.3, 'pantry'],
  ['taco-seasoning', 'taco seasoning', 'tbsp', 20, 0.4, 4, 0.2, 'pantry'],
  ['marinara', 'pasta sauce (jar)', 'cup', 140, 4, 22, 4.5, 'pantry'],
  ['ketchup', 'ketchup', 'tbsp', 20, 0.2, 5, 0, 'pantry'],
  ['mayo', 'mayonnaise', 'tbsp', 94, 0.1, 0.1, 10.3, 'pantry'],
  ['bbq-sauce', 'BBQ sauce', 'tbsp', 29, 0.1, 7, 0.1, 'pantry'],
  ['soy-sauce', 'soy sauce', 'tbsp', 9, 1.3, 0.8, 0, 'pantry'],
  ['chicken-broth', 'chicken broth', 'cup', 15, 1.5, 1, 0.5, 'pantry'],
  ['gravy', 'brown gravy (jar or packet, prepared)', 'cup', 120, 5, 13, 5, 'pantry'],
  ['worcestershire', 'Worcestershire sauce', 'tbsp', 13, 0, 3, 0, 'pantry'],
  ['mustard', 'yellow mustard', 'tsp', 3, 0.2, 0.3, 0.2, 'pantry'],
  ['cornstarch', 'cornstarch', 'tbsp', 30, 0, 7, 0, 'pantry'],
  ['milk-powder', 'nonfat dry milk powder', 'tbsp', 27, 2.7, 3.9, 0.1, 'pantry'],
  ['caramel-dip', 'caramel dip', 'tbsp', 60, 0.3, 11, 1.5, 'produce'],
];

export const INGREDIENTS: Record<string, Ingredient> = Object.fromEntries(
  ROWS.map(([id, name, unit, calories, protein, carbs, fat, aisle]) => [
    id,
    { id, name, unit, per: { calories, protein, carbs, fat }, aisle },
  ]),
);

export const AISLE_LABELS: Record<Aisle, string> = {
  produce: 'Produce',
  meat: 'Meat & deli',
  dairy: 'Dairy & eggs',
  bakery: 'Bread & bakery',
  frozen: 'Frozen',
  pantry: 'Pantry',
  drinks: 'Drinks',
  other: 'Other',
};

export const AISLE_ORDER: Aisle[] = ['produce', 'meat', 'dairy', 'bakery', 'frozen', 'pantry', 'drinks', 'other'];
