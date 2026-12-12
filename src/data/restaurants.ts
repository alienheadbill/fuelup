import type { FoodEntry } from './foodDb';

/**
 * Popular US chain menu items with nutrition as published by the restaurants (approximate;
 * menus and recipes change — each chain links to its official nutrition page so the user can
 * check). Values are per item as served, in the default size.
 */
export interface Chain {
  id: string;
  name: string;
  /** Lowercase spellings people type (apostrophes are stripped before matching). */
  aliases: string[];
  url: string;
}

export const CHAINS: Chain[] = [
  { id: 'mcdonalds', name: "McDonald's", aliases: ['mcdonalds', 'mcdonald', 'mcd', 'mcds', 'mickey ds', 'micky ds'], url: 'https://www.mcdonalds.com/us/en-us/about-our-food/nutrition-calculator.html' },
  { id: 'burger-king', name: 'Burger King', aliases: ['burger king', 'bk'], url: 'https://www.bk.com/nutrition-explorer' },
  { id: 'wendys', name: "Wendy's", aliases: ['wendys', 'wendy'], url: 'https://www.wendys.com/nutrition' },
  { id: 'taco-bell', name: 'Taco Bell', aliases: ['taco bell', 'tbell'], url: 'https://www.tacobell.com/nutrition/info' },
  { id: 'chick-fil-a', name: 'Chick-fil-A', aliases: ['chick fil a', 'chick-fil-a', 'chickfila', 'chik fil a', 'cfa'], url: 'https://www.chick-fil-a.com/nutrition-allergens' },
  { id: 'subway', name: 'Subway', aliases: ['subway'], url: 'https://www.subway.com/en-US/MenuNutrition/Nutrition' },
  { id: 'kfc', name: 'KFC', aliases: ['kfc', 'kentucky fried chicken'], url: 'https://www.kfc.com/nutrition' },
  { id: 'popeyes', name: 'Popeyes', aliases: ['popeyes', 'popeye'], url: 'https://www.popeyes.com/nutrition' },
  { id: 'chipotle', name: 'Chipotle', aliases: ['chipotle'], url: 'https://www.chipotle.com/nutrition-calculator' },
  { id: 'dominos', name: "Domino's", aliases: ['dominos', 'domino'], url: 'https://www.dominos.com/en/pages/content/nutritional/cal-o-meter' },
  { id: 'pizza-hut', name: 'Pizza Hut', aliases: ['pizza hut'], url: 'https://www.pizzahut.com/' },
  { id: 'starbucks', name: 'Starbucks', aliases: ['starbucks', 'sbux'], url: 'https://www.starbucks.com/menu' },
  { id: 'dunkin', name: "Dunkin'", aliases: ['dunkin', 'dunkin donuts', 'dunkin donut', 'dd'], url: 'https://www.dunkindonuts.com/en/nutrition' },
  { id: 'panda-express', name: 'Panda Express', aliases: ['panda express', 'panda'], url: 'https://www.pandaexpress.com/nutritioninformation' },
  { id: 'five-guys', name: 'Five Guys', aliases: ['five guys', '5 guys'], url: 'https://www.fiveguys.com/' },
  { id: 'dairy-queen', name: 'Dairy Queen', aliases: ['dairy queen', 'dq'], url: 'https://www.dairyqueen.com/' },
  { id: 'arbys', name: "Arby's", aliases: ['arbys', 'arby'], url: 'https://www.arbys.com/nutrition/' },
  { id: 'whataburger', name: 'Whataburger', aliases: ['whataburger'], url: 'https://whataburger.com/menu' },
];

export const CHAIN_MAP: Record<string, Chain> = Object.fromEntries(CHAINS.map((c) => [c.id, c]));

type Row = [chain: string, id: string, name: string, aliases: string, unit: string, label: string, kcal: number, p: number, c: number, f: number, units?: string, sizes?: string];

const FRIES = 'small=0.72,medium=1,large=1.5';
const DRINK = 'small=0.75,medium=1,large=1.45';
const SBUX = 'tall=0.75,grande=1,venti=1.25,small=0.75,medium=1,large=1.25';

const ROWS: Row[] = [
  // McDonald's
  ['mcdonalds', 'big-mac', 'Big Mac', 'big mac', 'sandwich', '1 Big Mac', 590, 25, 46, 34],
  ['mcdonalds', 'qpc', 'Quarter Pounder with Cheese', 'quarter pounder,quarter pounder with cheese,qpc', 'sandwich', '1 sandwich', 520, 30, 42, 26],
  ['mcdonalds', 'dqpc', 'Double Quarter Pounder with Cheese', 'double quarter pounder,double quarter pounder with cheese', 'sandwich', '1 sandwich', 740, 48, 43, 42],
  ['mcdonalds', 'mcd-cheeseburger', 'Cheeseburger', 'cheeseburger', 'burger', '1 cheeseburger', 300, 15, 32, 13],
  ['mcdonalds', 'mcd-double-cheeseburger', 'Double Cheeseburger', 'double cheeseburger', 'burger', '1 burger', 450, 25, 34, 24],
  ['mcdonalds', 'mcd-hamburger', 'Hamburger', 'hamburger,burger', 'burger', '1 hamburger', 250, 12, 31, 9],
  ['mcdonalds', 'mcdouble', 'McDouble', 'mcdouble', 'burger', '1 McDouble', 400, 22, 33, 20],
  ['mcdonalds', 'mcchicken', 'McChicken', 'mcchicken,chicken sandwich', 'sandwich', '1 sandwich', 400, 14, 39, 21],
  ['mcdonalds', 'mccrispy', 'McCrispy', 'mccrispy,crispy chicken sandwich,spicy mccrispy', 'sandwich', '1 sandwich', 470, 26, 46, 20],
  ['mcdonalds', 'filet-o-fish', 'Filet-O-Fish', 'filet o fish,filet-o-fish,fish sandwich,fish filet', 'sandwich', '1 sandwich', 390, 16, 38, 19],
  ['mcdonalds', 'mcnuggets', 'Chicken McNuggets', 'mcnuggets,nuggets,chicken nuggets,nugget', 'nugget', '1 nugget (10 = 410 kcal)', 41, 2.3, 2.6, 2.4],
  ['mcdonalds', 'mcd-fries', "McDonald's fries", 'fries,french fries,fry', 'serving', 'medium fries', 320, 5, 43, 15, 'order=1', FRIES],
  ['mcdonalds', 'mcd-hash-brown', 'Hash Browns', 'hash brown,hash browns,hashbrown', 'piece', '1 hash brown', 140, 2, 18, 8],
  ['mcdonalds', 'egg-mcmuffin', 'Egg McMuffin', 'egg mcmuffin,mcmuffin', 'sandwich', '1 sandwich', 310, 17, 30, 13],
  ['mcdonalds', 'sausage-mcmuffin-egg', 'Sausage McMuffin with Egg', 'sausage mcmuffin with egg,sausage egg mcmuffin,sausage mcmuffin', 'sandwich', '1 sandwich', 480, 20, 30, 31],
  ['mcdonalds', 'mcd-bec-biscuit', 'Bacon, Egg & Cheese Biscuit', 'bacon egg and cheese biscuit,bacon egg cheese biscuit,biscuit', 'sandwich', '1 sandwich', 460, 17, 39, 26],
  ['mcdonalds', 'mcd-sausage-burrito', 'Sausage Burrito', 'sausage burrito,breakfast burrito,burrito', 'burrito', '1 burrito', 310, 13, 25, 17],
  ['mcdonalds', 'hotcakes', 'Hotcakes (with butter and syrup)', 'hotcakes,pancakes', 'order', '3 hotcakes with butter and syrup', 580, 9, 101, 15],
  ['mcdonalds', 'mcflurry-oreo', 'McFlurry with Oreo', 'mcflurry,oreo mcflurry,mcflurry with oreo', 'mcflurry', '1 regular McFlurry', 510, 12, 80, 16, '', 'small=0.65,regular=1,medium=1'],
  ['mcdonalds', 'mcd-cone', 'Vanilla cone', 'cone,ice cream cone,vanilla cone', 'cone', '1 cone', 200, 5, 33, 5],
  ['mcdonalds', 'mcd-apple-pie', 'Baked Apple Pie', 'apple pie,pie', 'pie', '1 pie', 230, 2, 33, 11],
  ['mcdonalds', 'mcd-coke', 'Coca-Cola', 'coke,soda,coca cola,pop,sprite,dr pepper', 'drink', 'medium (21 oz)', 200, 0, 55, 0, '', DRINK],
  ['mcdonalds', 'mcd-shake', 'Chocolate shake', 'shake,milkshake,chocolate shake,vanilla shake,strawberry shake', 'shake', 'medium shake', 650, 14, 105, 19, '', 'small=0.82,medium=1,large=1.25'],
  ['mcdonalds', 'mcd-sweet-tea', 'Sweet tea', 'sweet tea,tea,iced tea', 'drink', 'medium', 150, 0, 38, 0, '', DRINK],
  // Burger King
  ['burger-king', 'whopper', 'Whopper', 'whopper,burger', 'sandwich', '1 Whopper', 670, 31, 54, 40],
  ['burger-king', 'whopper-cheese', 'Whopper with Cheese', 'whopper with cheese,cheese whopper', 'sandwich', '1 sandwich', 770, 35, 55, 47],
  ['burger-king', 'whopper-jr', 'Whopper Jr.', 'whopper jr,whopper junior,whopper jr.', 'sandwich', '1 sandwich', 330, 15, 28, 19],
  ['burger-king', 'bacon-king', 'Bacon King', 'bacon king', 'sandwich', '1 sandwich', 1150, 61, 49, 79],
  ['burger-king', 'bk-chicken-fries', 'Chicken Fries', 'chicken fries', 'serving', '9 pieces', 280, 13, 20, 17, 'piece=0.111'],
  ['burger-king', 'bk-nuggets', 'Chicken Nuggets', 'nuggets,chicken nuggets,nugget', 'nugget', '1 nugget (8 = 380 kcal)', 47.5, 2.1, 2.9, 3],
  ['burger-king', 'bk-original-chicken', 'Original Chicken Sandwich', 'original chicken sandwich,chicken sandwich', 'sandwich', '1 sandwich', 670, 26, 56, 39],
  ['burger-king', 'bk-fries', 'Burger King fries', 'fries,french fries,fry', 'serving', 'medium fries', 370, 5, 53, 15, 'order=1', 'small=0.65,medium=1,large=1.3'],
  ['burger-king', 'bk-onion-rings', 'Onion rings', 'onion rings', 'serving', 'medium', 410, 6, 51, 20, '', 'small=0.6,medium=1,large=1.25'],
  ['burger-king', 'croissanwich', "Sausage, Egg & Cheese Croissan'wich", 'croissanwich,sausage egg and cheese croissanwich,croissant sandwich', 'sandwich', '1 sandwich', 500, 19, 28, 34],
  ['burger-king', 'bk-hash-browns', 'Hash browns', 'hash browns,hash brown', 'serving', 'small', 250, 2, 25, 16],
  // Wendy's
  ['wendys', 'daves-single', "Dave's Single", 'daves single,single,burger,cheeseburger', 'burger', '1 burger', 590, 29, 39, 37],
  ['wendys', 'daves-double', "Dave's Double", 'daves double,double', 'burger', '1 burger', 860, 49, 39, 55],
  ['wendys', 'baconator', 'Baconator', 'baconator', 'burger', '1 burger', 950, 57, 38, 62],
  ['wendys', 'jr-bacon-cheeseburger', 'Jr. Bacon Cheeseburger', 'jr bacon cheeseburger,junior bacon cheeseburger,jbc', 'burger', '1 burger', 370, 19, 25, 22],
  ['wendys', 'wendys-spicy-chicken', 'Spicy Chicken Sandwich', 'spicy chicken sandwich,chicken sandwich', 'sandwich', '1 sandwich', 490, 28, 50, 19],
  ['wendys', 'wendys-nuggets', 'Chicken Nuggets', 'nuggets,chicken nuggets,nugget,spicy nuggets', 'nugget', '1 nugget (10 = 450 kcal)', 45, 2.3, 2.7, 2.8],
  ['wendys', 'frosty', 'Chocolate Frosty', 'frosty,chocolate frosty,vanilla frosty', 'frosty', 'medium', 470, 12, 74, 12, '', 'small=0.74,medium=1,large=1.3'],
  ['wendys', 'wendys-fries', "Wendy's fries", 'fries,french fries,fry', 'serving', 'medium fries', 350, 5, 46, 16, 'order=1', 'small=0.66,medium=1,large=1.34'],
  ['wendys', 'wendys-chili', 'Chili', 'chili', 'cup', 'small', 250, 17, 22, 11, '', 'small=1,large=1.5'],
  // Taco Bell
  ['taco-bell', 'tb-crunchy-taco', 'Crunchy Taco', 'crunchy taco,taco,tacos', 'taco', '1 taco', 170, 8, 13, 9],
  ['taco-bell', 'tb-soft-taco', 'Soft Taco', 'soft taco', 'taco', '1 taco', 180, 9, 18, 8],
  ['taco-bell', 'crunchwrap', 'Crunchwrap Supreme', 'crunchwrap,crunchwrap supreme', 'item', '1 Crunchwrap', 530, 16, 71, 21],
  ['taco-bell', 'chalupa', 'Chalupa Supreme', 'chalupa,chalupa supreme', 'item', '1 chalupa', 350, 13, 30, 20],
  ['taco-bell', 'tb-bean-burrito', 'Bean Burrito', 'bean burrito', 'burrito', '1 burrito', 350, 13, 54, 9],
  ['taco-bell', 'tb-burrito-supreme', 'Burrito Supreme', 'burrito supreme,burrito', 'burrito', '1 burrito', 390, 16, 51, 14],
  ['taco-bell', 'tb-quesadilla', 'Chicken Quesadilla', 'quesadilla,chicken quesadilla', 'item', '1 quesadilla', 520, 27, 41, 27],
  ['taco-bell', 'nachos-bellgrande', 'Nachos BellGrande', 'nachos bellgrande,nachos', 'order', '1 order', 740, 16, 82, 38],
  ['taco-bell', 'cheesy-gordita', 'Cheesy Gordita Crunch', 'cheesy gordita crunch,gordita', 'item', '1 item', 500, 20, 41, 28],
  ['taco-bell', 'mexican-pizza', 'Mexican Pizza', 'mexican pizza', 'item', '1 pizza', 540, 20, 47, 30],
  ['taco-bell', 'cinnamon-twists', 'Cinnamon Twists', 'cinnamon twists', 'order', '1 order', 170, 1, 26, 7],
  // Chick-fil-A
  ['chick-fil-a', 'cfa-sandwich', 'Chick-fil-A Chicken Sandwich', 'chicken sandwich,sandwich,original chicken sandwich', 'sandwich', '1 sandwich', 420, 29, 41, 18],
  ['chick-fil-a', 'cfa-spicy', 'Spicy Chicken Sandwich', 'spicy chicken sandwich,spicy sandwich', 'sandwich', '1 sandwich', 450, 28, 44, 19],
  ['chick-fil-a', 'cfa-deluxe', 'Deluxe Chicken Sandwich', 'deluxe,deluxe chicken sandwich', 'sandwich', '1 sandwich', 490, 30, 43, 22],
  ['chick-fil-a', 'cfa-nuggets', 'Nuggets', 'nuggets,chicken nuggets,nugget', 'nugget', '1 nugget (8 = 250 kcal)', 31, 3.4, 1.4, 1.4],
  ['chick-fil-a', 'cfa-grilled-nuggets', 'Grilled Nuggets', 'grilled nuggets,grilled nugget', 'nugget', '1 nugget (8 = 130 kcal)', 16, 3.1, 0.1, 0.4],
  ['chick-fil-a', 'cfa-strips', 'Chick-n-Strips', 'strips,chicken strips,chick n strips,tenders', 'strip', '1 strip (3 = 310 kcal)', 103, 9.7, 5.3, 4.7],
  ['chick-fil-a', 'cfa-fries', 'Waffle Potato Fries', 'waffle fries,fries,waffle potato fries', 'serving', 'medium', 420, 5, 45, 24, 'order=1', 'small=0.75,medium=1,large=1.33'],
  ['chick-fil-a', 'cfa-mac', 'Mac & Cheese', 'mac and cheese,mac & cheese', 'serving', 'medium', 450, 20, 29, 29, '', 'small=0.6,medium=1,large=1.5'],
  ['chick-fil-a', 'cfa-chicken-biscuit', 'Chicken Biscuit', 'chicken biscuit,biscuit', 'biscuit', '1 biscuit', 460, 19, 45, 23],
  ['chick-fil-a', 'cfa-minis', 'Chick-n-Minis', 'minis,chick n minis,chicken minis', 'serving', '4 minis', 360, 19, 41, 13, 'mini=0.25'],
  // Subway (6-inch unless footlong)
  ['subway', 'sub-turkey', 'Oven-Roasted Turkey (6-inch)', 'turkey,turkey sub,turkey breast', 'sub', '6-inch', 280, 20, 42, 4, 'footlong=2'],
  ['subway', 'sub-bmt', 'Italian B.M.T. (6-inch)', 'bmt,italian bmt,italian', 'sub', '6-inch', 400, 19, 45, 16, 'footlong=2'],
  ['subway', 'sub-meatball', 'Meatball Marinara (6-inch)', 'meatball,meatball marinara,meatball sub', 'sub', '6-inch', 460, 20, 54, 18, 'footlong=2'],
  ['subway', 'sub-steak', 'Steak & Cheese (6-inch)', 'steak and cheese,steak & cheese,steak', 'sub', '6-inch', 380, 25, 44, 11, 'footlong=2'],
  ['subway', 'sub-teriyaki', 'Sweet Onion Chicken Teriyaki (6-inch)', 'chicken teriyaki,teriyaki', 'sub', '6-inch', 350, 25, 50, 5, 'footlong=2'],
  ['subway', 'sub-tuna', 'Tuna (6-inch)', 'tuna,tuna sub', 'sub', '6-inch', 480, 19, 42, 25, 'footlong=2'],
  ['subway', 'sub-spicy-italian', 'Spicy Italian (6-inch)', 'spicy italian', 'sub', '6-inch', 470, 19, 43, 25, 'footlong=2'],
  ['subway', 'sub-cookie', 'Chocolate chip cookie', 'cookie,cookies', 'cookie', '1 cookie', 210, 2, 30, 10],
  // KFC
  ['kfc', 'kfc-or-breast', 'Original Recipe breast', 'breast,chicken breast,original recipe breast,fried chicken', 'piece', '1 breast', 390, 39, 11, 21],
  ['kfc', 'kfc-or-drumstick', 'Original Recipe drumstick', 'drumstick,leg,original recipe drumstick', 'piece', '1 drumstick', 130, 12, 4, 8],
  ['kfc', 'kfc-or-thigh', 'Original Recipe thigh', 'thigh,original recipe thigh', 'piece', '1 thigh', 280, 19, 8, 19],
  ['kfc', 'kfc-xc-breast', 'Extra Crispy breast', 'extra crispy,extra crispy breast', 'piece', '1 breast', 530, 35, 18, 35],
  ['kfc', 'kfc-tenders', 'Tenders', 'tenders,tender,chicken tenders,strips', 'tender', '1 tender', 140, 12, 7, 7],
  ['kfc', 'famous-bowl', 'Famous Bowl', 'famous bowl,bowl', 'bowl', '1 bowl', 740, 26, 81, 35],
  ['kfc', 'kfc-mashed', 'Mashed potatoes with gravy', 'mashed potatoes,mashed potatoes and gravy,potatoes', 'serving', 'individual side', 130, 3, 19, 4.5],
  ['kfc', 'kfc-mac', 'Mac & cheese', 'mac and cheese,mac & cheese', 'serving', 'individual side', 140, 6, 15, 6],
  ['kfc', 'kfc-biscuit', 'Biscuit', 'biscuit,biscuits', 'biscuit', '1 biscuit', 180, 4, 22, 8],
  ['kfc', 'kfc-coleslaw', 'Coleslaw', 'coleslaw,slaw', 'serving', 'individual side', 170, 1, 21, 9],
  ['kfc', 'kfc-pot-pie', 'Chicken pot pie', 'pot pie,chicken pot pie', 'pie', '1 pot pie', 720, 26, 60, 41],
  ['kfc', 'kfc-sandwich', 'KFC Chicken Sandwich', 'chicken sandwich,sandwich', 'sandwich', '1 sandwich', 650, 34, 49, 35],
  // Popeyes
  ['popeyes', 'pop-sandwich', 'Classic Chicken Sandwich', 'chicken sandwich,sandwich,spicy chicken sandwich', 'sandwich', '1 sandwich', 700, 28, 50, 42],
  ['popeyes', 'pop-tenders', 'Tenders', 'tenders,tender,strips,chicken tenders', 'tender', '1 tender', 150, 12, 9, 7],
  ['popeyes', 'pop-fries', 'Cajun fries', 'cajun fries,fries', 'serving', 'regular', 260, 3, 33, 13, '', 'regular=1,large=2'],
  ['popeyes', 'pop-red-beans', 'Red beans and rice', 'red beans and rice,red beans', 'serving', 'regular', 250, 7, 30, 11, '', 'regular=1,large=2.6'],
  ['popeyes', 'pop-biscuit', 'Biscuit', 'biscuit,biscuits', 'biscuit', '1 biscuit', 200, 3, 23, 11],
  ['popeyes', 'pop-mashed', 'Mashed potatoes with gravy', 'mashed potatoes,mashed potatoes and gravy', 'serving', 'regular', 110, 1, 18, 4, '', 'regular=1,large=3'],
  ['popeyes', 'pop-mac', 'Mac and cheese', 'mac and cheese,mac & cheese', 'serving', 'regular', 280, 10, 22, 17, '', 'regular=1,large=2.7'],
  // Chipotle
  ['chipotle', 'chip-burrito', 'Chicken burrito', 'burrito,chicken burrito,steak burrito', 'burrito', 'rice, beans, chicken, salsa, cheese', 1050, 56, 116, 38],
  ['chipotle', 'chip-bowl', 'Chicken burrito bowl', 'bowl,burrito bowl,chicken bowl,steak bowl', 'bowl', 'rice, beans, chicken, salsa, cheese, lettuce', 750, 50, 77, 26],
  ['chipotle', 'chip-quesadilla', 'Chicken quesadilla', 'quesadilla,chicken quesadilla', 'quesadilla', '1 quesadilla', 1150, 70, 75, 62],
  ['chipotle', 'chip-chips', 'Chips', 'chips,tortilla chips', 'bag', '1 bag', 540, 7, 73, 25],
  ['chipotle', 'chip-chips-guac', 'Chips & guacamole', 'chips and guac,chips and guacamole,chips & guac', 'order', '1 order', 770, 9, 81, 47],
  ['chipotle', 'chip-guac', 'Guacamole (side)', 'guac,guacamole', 'side', '1 side', 230, 2, 8, 22],
  // Domino's (large 14-inch hand tossed)
  ['dominos', 'dom-cheese', "Domino's cheese pizza", 'cheese pizza,pizza', 'slice', '1 slice, large hand tossed', 290, 12, 36, 11, 'pie=8,pizza=8', 'medium=0.75,large=1'],
  ['dominos', 'dom-pepperoni', "Domino's pepperoni pizza", 'pepperoni pizza,pepperoni', 'slice', '1 slice, large hand tossed', 330, 14, 36, 15, 'pie=8,pizza=8', 'medium=0.75,large=1'],
  // Pizza Hut (large hand tossed)
  ['pizza-hut', 'ph-cheese', 'Pizza Hut cheese pizza', 'cheese pizza,pizza', 'slice', '1 slice, large hand tossed', 290, 12, 33, 12, 'pie=8,pizza=8', 'medium=0.75,large=1'],
  ['pizza-hut', 'ph-pepperoni', 'Pizza Hut pepperoni pizza', 'pepperoni pizza,pepperoni', 'slice', '1 slice, large hand tossed', 320, 13, 33, 15, 'pie=8,pizza=8', 'medium=0.75,large=1'],
  ['pizza-hut', 'ph-personal-pan', 'Personal Pan pepperoni pizza', 'personal pan pizza,personal pizza,personal pan', 'pizza', '1 personal pan pizza', 640, 26, 70, 29],
  ['pizza-hut', 'ph-breadstick', 'Breadstick', 'breadstick,breadsticks', 'breadstick', '1 breadstick', 140, 4, 19, 5],
  // Starbucks (grande with 2% milk)
  ['starbucks', 'sb-latte', 'Caffè Latte', 'latte,caffe latte,iced latte', 'drink', 'grande, 2% milk', 190, 13, 19, 7, '', SBUX],
  ['starbucks', 'sb-caramel-macchiato', 'Caramel Macchiato', 'caramel macchiato,macchiato,iced caramel macchiato', 'drink', 'grande, 2% milk', 250, 10, 35, 7, '', SBUX],
  ['starbucks', 'sb-caramel-frap', 'Caramel Frappuccino', 'caramel frappuccino,frappuccino,frap', 'drink', 'grande', 380, 4, 55, 16, '', SBUX],
  ['starbucks', 'sb-mocha', 'Caffè Mocha', 'mocha,caffe mocha', 'drink', 'grande with whipped cream', 370, 13, 43, 15, '', SBUX],
  ['starbucks', 'sb-psl', 'Pumpkin Spice Latte', 'pumpkin spice latte,psl', 'drink', 'grande', 390, 14, 52, 14, '', SBUX],
  ['starbucks', 'sb-iced-coffee', 'Iced coffee (sweetened)', 'iced coffee', 'drink', 'grande', 80, 0, 20, 0, '', SBUX],
  ['starbucks', 'sb-pink-drink', 'Pink Drink', 'pink drink', 'drink', 'grande', 140, 1, 27, 2.5, '', SBUX],
  ['starbucks', 'sb-vscb', 'Vanilla Sweet Cream Cold Brew', 'vanilla sweet cream cold brew,cold brew,sweet cream cold brew', 'drink', 'grande', 110, 1, 14, 5, '', SBUX],
  ['starbucks', 'sb-bacon-gouda', 'Bacon, Gouda & Egg Sandwich', 'bacon gouda,bacon gouda sandwich,bacon gouda and egg', 'sandwich', '1 sandwich', 360, 19, 34, 18],
  ['starbucks', 'sb-sausage-cheddar', 'Sausage, Cheddar & Egg Sandwich', 'sausage cheddar and egg,sausage egg and cheddar,sausage sandwich', 'sandwich', '1 sandwich', 480, 15, 34, 29],
  ['starbucks', 'sb-croissant', 'Butter croissant', 'croissant,butter croissant', 'pastry', '1 croissant', 260, 5, 31, 14],
  ['starbucks', 'sb-blueberry-muffin', 'Blueberry muffin', 'blueberry muffin,muffin', 'muffin', '1 muffin', 360, 5, 52, 15],
  // Dunkin' (medium)
  ['dunkin', 'dd-iced-coffee', 'Iced coffee with cream & sugar', 'iced coffee,iced coffee with cream and sugar', 'drink', 'medium', 200, 2, 37, 6, '', DRINK],
  ['dunkin', 'dd-hot-coffee', 'Hot coffee with cream & sugar', 'coffee,hot coffee,coffee with cream and sugar', 'drink', 'medium', 160, 2, 25, 6, '', DRINK],
  ['dunkin', 'dd-glazed', 'Glazed donut', 'glazed donut,donut,doughnut,glazed', 'donut', '1 donut', 240, 3, 33, 11],
  ['dunkin', 'dd-boston-kreme', 'Boston Kreme donut', 'boston kreme,boston cream', 'donut', '1 donut', 300, 4, 42, 13],
  ['dunkin', 'dd-choc-frosted', 'Chocolate frosted donut', 'chocolate frosted,chocolate donut,chocolate frosted donut', 'donut', '1 donut', 280, 3, 37, 13],
  ['dunkin', 'munchkins', 'Munchkins', 'munchkins,munchkin,donut holes', 'munchkin', '1 glazed munchkin', 60, 1, 8, 3],
  ['dunkin', 'dd-sec-croissant', 'Sausage, Egg & Cheese on croissant', 'sausage egg and cheese,sausage egg and cheese croissant,breakfast sandwich', 'sandwich', '1 sandwich', 710, 23, 39, 51],
  ['dunkin', 'dd-hash-browns', 'Hash browns', 'hash browns,hash brown', 'serving', '6 pieces', 130, 1, 15, 7],
  // Panda Express (one entrée or side serving)
  ['panda-express', 'panda-orange-chicken', 'Orange Chicken', 'orange chicken', 'serving', '1 entrée serving', 490, 25, 51, 23],
  ['panda-express', 'panda-beijing-beef', 'Beijing Beef', 'beijing beef', 'serving', '1 entrée serving', 470, 13, 46, 26],
  ['panda-express', 'panda-broccoli-beef', 'Broccoli Beef', 'broccoli beef', 'serving', '1 entrée serving', 150, 9, 13, 7],
  ['panda-express', 'panda-kung-pao', 'Kung Pao Chicken', 'kung pao chicken,kung pao', 'serving', '1 entrée serving', 290, 16, 14, 19],
  ['panda-express', 'panda-walnut-shrimp', 'Honey Walnut Shrimp', 'honey walnut shrimp,walnut shrimp', 'serving', '1 entrée serving', 360, 13, 35, 23],
  ['panda-express', 'panda-chow-mein', 'Chow Mein', 'chow mein,lo mein,noodles', 'serving', '1 side serving', 510, 13, 80, 20],
  ['panda-express', 'panda-fried-rice', 'Fried Rice', 'fried rice', 'serving', '1 side serving', 520, 11, 85, 16],
  ['panda-express', 'panda-white-rice', 'White Steamed Rice', 'white rice,steamed rice,rice', 'serving', '1 side serving', 380, 7, 87, 0],
  ['panda-express', 'panda-egg-roll', 'Chicken Egg Roll', 'egg roll,egg rolls', 'roll', '1 egg roll', 200, 6, 20, 10],
  ['panda-express', 'panda-rangoon', 'Cream Cheese Rangoon', 'rangoon,rangoons,crab rangoon,cream cheese rangoon', 'serving', '3 pieces', 190, 5, 24, 8, 'piece=0.333'],
  // Five Guys
  ['five-guys', 'fg-cheeseburger', 'Five Guys Cheeseburger', 'cheeseburger,burger', 'burger', '2 patties with cheese', 980, 47, 40, 62],
  ['five-guys', 'fg-little-cheeseburger', 'Little Cheeseburger', 'little cheeseburger,little burger', 'burger', '1 patty with cheese', 610, 27, 40, 34],
  ['five-guys', 'fg-fries', 'Five Guys fries', 'fries,cajun fries,french fries', 'serving', 'regular', 950, 15, 131, 41, '', 'little=0.55,small=0.55,regular=1,medium=1,large=1.6'],
  // Dairy Queen
  ['dairy-queen', 'dq-blizzard', 'Oreo Blizzard', 'blizzard,oreo blizzard', 'blizzard', 'medium', 760, 15, 110, 28, '', 'mini=0.42,small=0.72,medium=1,large=1.4'],
  ['dairy-queen', 'dq-dipped-cone', 'Chocolate dipped cone', 'dipped cone,cone', 'cone', 'medium', 470, 8, 55, 24, '', 'small=0.7,medium=1,large=1.45'],
  // Arby's
  ['arbys', 'arbys-classic', 'Classic Roast Beef', 'roast beef,classic roast beef', 'sandwich', '1 sandwich', 360, 23, 37, 14],
  ['arbys', 'arbys-beef-cheddar', "Classic Beef 'n Cheddar", 'beef and cheddar,beef n cheddar', 'sandwich', '1 sandwich', 450, 23, 44, 20],
  ['arbys', 'arbys-curly-fries', 'Curly fries', 'curly fries,fries', 'serving', 'medium', 550, 7, 65, 29, '', 'small=0.75,medium=1,large=1.3'],
  // Whataburger
  ['whataburger', 'whataburger', 'Whataburger', 'whataburger,burger', 'burger', '1 burger', 590, 29, 62, 25],
];

export const RESTAURANT_FOODS: FoodEntry[] = ROWS.map(([chain, id, name, aliases, unit, label, calories, protein, carbs, fat, units, sizes]) => {
  const parse = (spec?: string) => Object.fromEntries((spec ?? '').split(',').filter(Boolean).map((p) => { const [k, v] = p.split('='); return [k.trim(), Number(v)]; }));
  const chainName = CHAIN_MAP[chain].name;
  return {
    id: `r:${chain}:${id}`,
    name: name.includes(chainName) ? name : `${name} (${chainName})`,
    aliases: aliases.split(',').map((a) => a.trim().toLowerCase()).filter(Boolean),
    unit,
    label,
    grams: null,
    per: { calories, protein, carbs, fat },
    units: { [unit]: 1, ...parse(units) },
    ...(sizes ? { sizes: parse(sizes) } : {}),
    source: 'builtin' as const,
    restaurant: chain,
  };
});
