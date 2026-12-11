import type { Nutrition } from '../types';

/**
 * Everyday foods for quick logging, with a typical portion and estimated nutrition for that
 * portion. Values are rounded estimates based on USDA FoodData Central and typical package /
 * restaurant figures. Real portions and brands vary — the logger always lets you adjust.
 */
export interface FoodEntry {
  id: string;
  name: string;
  /** Lowercase phrases people type for this food. */
  aliases: string[];
  /** Default unit (singular), e.g. "slice". */
  unit: string;
  /** Human label for one default unit, e.g. "1 slice of a 14-inch pizza". */
  label: string;
  /** Approximate grams in one default unit (for oz/g conversions); null when not meaningful. */
  grams: number | null;
  per: Nutrition;
  /** Other units in terms of the default unit, e.g. { pie: 8 }. */
  units: Record<string, number>;
  /** Size words that scale the default unit, e.g. { small: 0.6, large: 1.4 }. */
  sizes?: Record<string, number>;
  /** Contains alcohol (its energy isn't from protein/carbs/fat). */
  alcohol?: boolean;
  source?: 'builtin' | 'online' | 'mine';
}

type Row = [id: string, name: string, aliases: string, unit: string, label: string, grams: number | null, kcal: number, p: number, c: number, f: number, units?: string, sizes?: string];

const DRINK_SIZES = 'small=1.33,medium=1.75,large=2.5';
const FRY_SIZES = 'small=0.62,medium=1,large=1.37';
const COFFEE_SIZES = 'small=0.75,medium=1,large=1.25';

const ROWS: Row[] = [
  // ── Breakfast ──
  ['egg', 'Egg (boiled or poached)', 'egg,eggs,boiled egg,hard boiled egg,poached egg', 'egg', '1 large egg', 50, 78, 6.3, 0.6, 5.3],
  ['fried-egg', 'Fried egg', 'fried egg,fried eggs,over easy,sunny side up,over medium', 'egg', '1 large egg, fried', 46, 90, 6.3, 0.4, 7],
  ['scrambled-eggs', 'Scrambled eggs', 'scrambled eggs,scrambled egg,scramble', 'serving', '2 eggs, scrambled', 122, 182, 12, 2, 14, 'egg=0.5,cup=1.1'],
  ['omelet', 'Cheese omelet', 'omelet,omelette,cheese omelet,ham and cheese omelet,western omelet', 'omelet', '3-egg omelet with cheese', 190, 370, 24, 3, 29],
  ['bacon', 'Bacon', 'bacon,bacon strips,strip of bacon', 'slice', '1 slice, cooked', 8, 43, 3, 0.1, 3.3, 'strip=1,piece=1'],
  ['sausage-link', 'Breakfast sausage link', 'sausage,sausages,sausage link,sausage links,breakfast sausage', 'link', '1 link', 25, 85, 4.6, 0.4, 7],
  ['sausage-patty', 'Sausage patty', 'sausage patty,sausage patties', 'patty', '1 patty', 38, 120, 7, 0.5, 10],
  ['pancake', 'Pancake', 'pancake,pancakes,flapjack,hotcakes', 'pancake', '1 pancake, 6 inch, no toppings', 77, 150, 4, 22, 5, 'stack=3,short stack=2'],
  ['waffle', 'Waffle', 'waffle,waffles,eggo,toaster waffle,frozen waffle', 'waffle', '1 toaster waffle', 35, 95, 2.3, 15, 3, 'belgian waffle=2.5'],
  ['french-toast', 'French toast', 'french toast', 'slice', '1 slice', 65, 150, 5, 16, 7],
  ['toast', 'Toast', 'toast,slice of toast,white toast,wheat toast', 'slice', '1 slice, plain', 28, 75, 2.5, 14, 1],
  ['buttered-toast', 'Buttered toast', 'buttered toast,toast with butter', 'slice', '1 slice with butter', 33, 110, 2.6, 14, 5],
  ['bagel', 'Bagel', 'bagel,bagels,plain bagel', 'bagel', '1 bagel, plain', 105, 280, 11, 55, 1.5],
  ['english-muffin', 'English muffin', 'english muffin', 'muffin', '1 English muffin', 57, 130, 5, 26, 1],
  ['muffin', 'Muffin (bakery)', 'muffin,muffins,blueberry muffin,chocolate chip muffin,bran muffin', 'muffin', '1 bakery-size muffin', 113, 380, 5.5, 52, 17, '', 'mini=0.25,small=0.6,large=1.2'],
  ['donut', 'Glazed donut', 'donut,doughnut,glazed donut,donuts,doughnuts', 'donut', '1 glazed donut', 60, 240, 3, 27, 14, '', 'small=0.7,large=1.4'],
  ['croissant', 'Croissant', 'croissant,croissants', 'croissant', '1 medium croissant', 57, 230, 5, 26, 12],
  ['cinnamon-roll', 'Cinnamon roll', 'cinnamon roll,cinnamon bun,cinnabon', 'roll', '1 roll with icing', 100, 380, 5, 52, 17, '', 'small=0.6,large=2'],
  ['cereal', 'Cereal (dry)', 'cereal,dry cereal,cheerios,frosted flakes,corn flakes,cinnamon toast crunch,lucky charms,froot loops', 'cup', '1 cup, no milk', 35, 140, 2.5, 30, 1.5, 'bowl=1.5'],
  ['cereal-milk', 'Bowl of cereal with milk', 'bowl of cereal,cereal with milk,cereal and milk', 'bowl', '1½ cups cereal + 1 cup 2% milk', 300, 330, 11, 57, 7],
  ['oatmeal', 'Oatmeal', 'oatmeal,oats,porridge,instant oatmeal', 'cup', '1 cup cooked', 234, 160, 6, 28, 3, 'bowl=1.25,packet=0.9'],
  ['hash-brown-patty', 'Hash brown patty', 'hash brown patty,hashbrown patty', 'patty', '1 patty', 55, 150, 1.5, 15, 9],
  ['hash-browns', 'Hash browns', 'hash browns,hashbrowns,home fries,breakfast potatoes', 'cup', '1 cup, pan-fried', 156, 300, 3, 33, 17, 'side=0.75'],
  ['breakfast-sandwich', 'Sausage, egg and cheese sandwich', 'breakfast sandwich,sausage egg and cheese,sausage egg cheese,sausage mcmuffin,egg mcmuffin,breakfast sandwhich', 'sandwich', '1 sandwich on an English muffin', 165, 450, 20, 30, 27],
  ['bec', 'Bacon, egg and cheese sandwich', 'bacon egg and cheese,bacon egg cheese,bec,bacon egg and cheese sandwich', 'sandwich', '1 sandwich on a roll', 150, 420, 19, 33, 23],
  ['breakfast-burrito', 'Breakfast burrito', 'breakfast burrito', 'burrito', '1 burrito', 220, 500, 20, 45, 26],
  ['yogurt', 'Yogurt (flavored)', 'yogurt,yoghurt,flavored yogurt,yogurt cup,go-gurt', 'cup', '1 container (6 oz)', 170, 150, 6, 25, 2],
  ['greek-yogurt', 'Greek yogurt (whole milk)', 'greek yogurt,plain greek yogurt', 'cup', '1 cup', 227, 220, 20, 9, 11, 'container=0.75'],
  ['granola', 'Granola', 'granola', 'cup', '1 cup', 110, 500, 12, 65, 22],
  ['syrup', 'Pancake syrup', 'syrup,maple syrup,pancake syrup', 'tbsp', '1 tablespoon', 20, 52, 0, 13.4, 0, 'cup=16'],

  // ── Proteins & mains ──
  ['chicken-breast', 'Chicken breast (grilled)', 'chicken breast,grilled chicken,baked chicken,chicken,chicken breasts', 'breast', '1 breast, about 5 oz cooked', 140, 230, 43, 0, 5, 'oz=0.2'],
  ['chicken-thigh', 'Chicken thigh', 'chicken thigh,chicken thighs,thigh', 'thigh', '1 thigh, cooked with skin', 80, 200, 19, 0, 13],
  ['fried-chicken', 'Fried chicken (breast piece)', 'fried chicken,fried chicken breast,kfc,piece of fried chicken', 'piece', '1 breast piece', 160, 360, 34, 12, 19],
  ['drumstick', 'Fried chicken drumstick', 'drumstick,drumsticks,chicken leg,fried drumstick', 'drumstick', '1 drumstick', 75, 190, 15, 6, 11],
  ['wings', 'Chicken wings (sauced)', 'wings,chicken wings,buffalo wings,hot wings,boneless wings', 'wing', '1 wing', 32, 90, 7, 2, 6, 'dozen=12,order=8'],
  ['tenders', 'Chicken tenders', 'chicken tenders,tenders,chicken strips,chicken fingers', 'tender', '1 tender', 45, 120, 8, 7, 6.5],
  ['nuggets', 'Chicken nuggets', 'nuggets,chicken nuggets,mcnuggets,nugget', 'nugget', '1 nugget', 16, 47, 2.5, 3, 3],
  ['rotisserie', 'Rotisserie chicken', 'rotisserie chicken,roast chicken', 'cup', '1 cup chopped meat', 140, 280, 38, 0, 13, 'oz=0.2'],
  ['steak', 'Steak', 'steak,sirloin,ribeye,new york strip,t-bone,steak dinner', 'steak', '6 oz cooked', 170, 420, 46, 0, 26, 'oz=0.167'],
  ['burger-patty', 'Burger patty (no bun)', 'burger patty,hamburger patty,beef patty', 'patty', '¼ lb patty, cooked', 85, 230, 20, 0, 16],
  ['ground-beef', 'Ground beef (cooked)', 'ground beef,hamburger meat,taco meat', 'cup', '1 cup, cooked and drained', 135, 400, 36, 0, 27, 'oz=0.21'],
  ['hamburger', 'Hamburger', 'hamburger,burger,plain burger', 'burger', '1 fast-food hamburger', 100, 250, 12, 30, 9],
  ['cheeseburger', 'Cheeseburger', 'cheeseburger,cheese burger', 'burger', '1 fast-food cheeseburger', 115, 300, 15, 33, 13],
  ['double-cheeseburger', 'Double cheeseburger', 'double cheeseburger,double burger,double', 'burger', '1 double cheeseburger', 165, 450, 25, 35, 24],
  ['big-burger', 'Restaurant burger', 'restaurant burger,big burger,bacon cheeseburger,whopper,big mac,quarter pounder', 'burger', '1 large burger with cheese', 270, 700, 35, 45, 42],
  ['hot-dog', 'Hot dog with bun', 'hot dog,hotdog,hot dogs,frank,frankfurter', 'hot dog', '1 hot dog in a bun', 100, 290, 11, 24, 17],
  ['corn-dog', 'Corn dog', 'corn dog,corndog', 'corn dog', '1 corn dog', 85, 250, 7, 25, 14],
  ['ham', 'Ham', 'ham,ham steak,baked ham,sliced ham', 'serving', '3 oz', 85, 140, 18, 2, 6, 'oz=0.33,slice=0.33'],
  ['deli-meat', 'Deli meat', 'deli meat,lunch meat,turkey slices,deli turkey,deli ham,cold cuts', 'slice', '1 slice (1 oz)', 28, 30, 5, 1, 0.8, 'oz=1'],
  ['kielbasa', 'Kielbasa / smoked sausage', 'kielbasa,smoked sausage,polish sausage,bratwurst,brat', 'serving', '2 oz piece', 56, 180, 7, 2, 16, 'oz=0.5,link=2'],
  ['pork-chop', 'Pork chop', 'pork chop,pork chops', 'chop', '1 chop, about 5 oz cooked', 140, 280, 38, 0, 13],
  ['pulled-pork', 'Pulled pork', 'pulled pork,bbq pork,carnitas', 'cup', '1 cup with sauce', 230, 420, 32, 20, 22],
  ['pulled-pork-sandwich', 'Pulled pork sandwich', 'pulled pork sandwich,bbq sandwich', 'sandwich', '1 sandwich on a bun', 250, 520, 30, 50, 20],
  ['meatballs', 'Meatballs', 'meatballs,meatball', 'meatball', '1 medium meatball', 35, 75, 4.5, 2, 5.5],
  ['meatloaf', 'Meatloaf', 'meatloaf', 'slice', '1 slice', 115, 280, 18, 10, 18],
  ['salmon', 'Salmon', 'salmon,salmon fillet', 'fillet', '4 oz cooked', 113, 230, 25, 0, 14, 'oz=0.25'],
  ['tuna', 'Canned tuna', 'tuna,canned tuna,tuna fish', 'can', '1 can, drained', 140, 150, 33, 0, 1.5],
  ['tuna-salad', 'Tuna salad', 'tuna salad', 'cup', '1 cup', 205, 380, 33, 19, 19],
  ['shrimp', 'Shrimp', 'shrimp,prawns,grilled shrimp', 'serving', '4 oz cooked', 113, 120, 23, 1, 2, 'oz=0.25'],
  ['fried-shrimp', 'Fried shrimp', 'fried shrimp,popcorn shrimp,coconut shrimp', 'serving', '6 large shrimp', 115, 300, 15, 20, 17],
  ['fish-sticks', 'Fish sticks', 'fish sticks,fish fingers', 'stick', '1 fish stick', 28, 70, 3, 6, 3.5],
  ['tofu', 'Tofu', 'tofu', 'cup', '½ cup firm tofu', 126, 180, 20, 4, 11],

  // ── Grains, potatoes & sides ──
  ['rice', 'White rice', 'rice,white rice,steamed rice', 'cup', '1 cup cooked', 158, 205, 4, 45, 0.4, 'bowl=1.5'],
  ['brown-rice', 'Brown rice', 'brown rice', 'cup', '1 cup cooked', 195, 215, 5, 45, 2],
  ['fried-rice', 'Fried rice', 'fried rice,chicken fried rice,pork fried rice,shrimp fried rice', 'cup', '1 cup', 140, 240, 7, 34, 9, 'order=3,container=3'],
  ['pasta', 'Pasta (plain)', 'pasta,noodles,spaghetti noodles,plain pasta,buttered noodles', 'cup', '1 cup cooked', 140, 220, 8, 43, 1.3, 'bowl=2,plate=2'],
  ['spaghetti', 'Spaghetti with meat sauce', 'spaghetti,spaghetti and meat sauce,spaghetti with meat sauce,pasta with meat sauce,bolognese', 'cup', '1 cup', 250, 300, 14, 37, 10, 'plate=2,bowl=2'],
  ['pasta-marinara', 'Pasta with marinara', 'pasta with marinara,spaghetti marinara,pasta with sauce,penne', 'cup', '1 cup', 250, 260, 9, 47, 4, 'plate=2,bowl=2'],
  ['alfredo', 'Fettuccine alfredo', 'alfredo,fettuccine alfredo,chicken alfredo', 'cup', '1 cup', 250, 560, 18, 45, 34, 'plate=2,bowl=2'],
  ['mac-cheese', 'Macaroni and cheese', 'mac and cheese,macaroni and cheese,mac n cheese,mac & cheese,kraft mac and cheese', 'cup', '1 cup', 200, 350, 13, 40, 16, 'bowl=1.5,box=2.5'],
  ['lasagna', 'Lasagna', 'lasagna,lasagne', 'piece', '1 piece', 250, 400, 22, 35, 18],
  ['mashed', 'Mashed potatoes', 'mashed potatoes,mashed potato,potatoes', 'cup', '1 cup with butter and milk', 210, 240, 4, 35, 9, 'scoop=0.5,side=0.66'],
  ['baked-potato', 'Baked potato (plain)', 'baked potato,potato', 'potato', '1 medium potato', 173, 160, 4, 37, 0.2],
  ['loaded-potato', 'Loaded baked potato', 'loaded baked potato,loaded potato', 'potato', '1 potato with butter, cheese, bacon, sour cream', 280, 450, 14, 40, 26],
  ['fries', 'French fries', 'fries,french fries,freedom fries,fry,curly fries,waffle fries', 'serving', '1 medium fast-food order', 117, 365, 4, 48, 17, 'order=1', FRY_SIZES],
  ['tots', 'Tater tots', 'tater tots,tots', 'serving', '9 tots', 86, 160, 2, 21, 8, 'tot=0.11'],
  ['onion-rings', 'Onion rings', 'onion rings', 'serving', '1 medium order (8–9 rings)', 115, 410, 5, 46, 22, 'ring=0.12'],
  ['roasted-potatoes', 'Roasted potatoes', 'roasted potatoes,roast potatoes,potato wedges', 'cup', '1 cup', 150, 220, 4, 32, 9],
  ['potato-salad', 'Potato salad', 'potato salad', 'cup', '½ cup', 125, 180, 3, 14, 12, 'side=1'],
  ['mac-salad', 'Macaroni salad', 'macaroni salad,pasta salad', 'cup', '½ cup', 110, 200, 3, 22, 11, 'side=1'],
  ['coleslaw', 'Coleslaw', 'coleslaw,cole slaw,slaw', 'cup', '½ cup', 100, 150, 1, 14, 10, 'side=1'],
  ['baked-beans', 'Baked beans', 'baked beans,beans', 'cup', '½ cup', 127, 120, 6, 25, 0.5, 'side=1'],
  ['stuffing', 'Stuffing', 'stuffing,dressing', 'cup', '½ cup', 100, 180, 3, 22, 9],
  ['corn', 'Corn', 'corn,corn on the cob,ear of corn', 'ear', '1 ear', 90, 90, 3, 19, 1.4, 'cup=1.4'],
  ['bread', 'Bread', 'bread,slice of bread,white bread,wheat bread', 'slice', '1 slice', 28, 75, 2.5, 14, 1],
  ['roll', 'Dinner roll', 'roll,dinner roll,rolls,bun', 'roll', '1 roll', 30, 85, 2.7, 14, 2],
  ['biscuit', 'Biscuit', 'biscuit,biscuits', 'biscuit', '1 biscuit', 60, 220, 4, 26, 11],
  ['garlic-bread', 'Garlic bread', 'garlic bread,garlic toast,breadstick,breadsticks', 'slice', '1 slice or breadstick', 40, 150, 3, 17, 8],
  ['cornbread', 'Cornbread', 'cornbread', 'piece', '1 piece', 65, 200, 4, 28, 8],
  ['tortilla', 'Flour tortilla', 'tortilla,flour tortilla,wrap', 'tortilla', '1 tortilla, 8 inch', 49, 145, 4, 24, 3.6],
  ['corn-tortilla', 'Corn tortilla', 'corn tortilla', 'tortilla', '1 corn tortilla', 26, 55, 1.5, 11, 0.7],
  ['crackers', 'Crackers', 'crackers,ritz,saltines,cracker', 'cracker', '1 cracker', 4, 16, 0.2, 2, 0.9, 'sleeve=30'],

  // ── Pizza, sandwiches & takeout ──
  ['pizza', 'Cheese pizza', 'pizza,cheese pizza,slice of pizza,pizza slice', 'slice', '1 slice of a 14-inch pizza', 107, 285, 12, 36, 10, 'pie=8,pizza=8', 'small=0.75,large=1.25'],
  ['pepperoni-pizza', 'Pepperoni pizza', 'pepperoni pizza,pepperoni', 'slice', '1 slice of a 14-inch pizza', 111, 310, 13, 35, 13, 'pie=8,pizza=8', 'small=0.75,large=1.25'],
  ['supreme-pizza', 'Supreme / meat pizza', 'supreme pizza,meat lovers pizza,sausage pizza,meat pizza', 'slice', '1 slice of a 14-inch pizza', 125, 340, 15, 35, 16, 'pie=8,pizza=8', 'small=0.75,large=1.25'],
  ['personal-pizza', 'Personal pizza', 'personal pizza,frozen pizza,individual pizza', 'pizza', '1 personal / single-serve pizza', 250, 650, 26, 75, 27],
  ['pizza-roll', 'Pizza rolls / bites', 'pizza rolls,pizza bites,bagel bites', 'roll', '1 piece', 13, 35, 1.3, 4, 1.5],
  ['turkey-sandwich', 'Turkey sandwich', 'turkey sandwich,deli sandwich', 'sandwich', '1 sandwich', 200, 350, 22, 35, 12],
  ['ham-sandwich', 'Ham and cheese sandwich', 'ham and cheese,ham sandwich,ham and cheese sandwich', 'sandwich', '1 sandwich', 190, 380, 21, 34, 17],
  ['grilled-cheese', 'Grilled cheese', 'grilled cheese,grilled cheese sandwich', 'sandwich', '1 sandwich', 135, 400, 14, 32, 24],
  ['blt', 'BLT', 'blt,bacon lettuce tomato', 'sandwich', '1 sandwich', 150, 350, 12, 28, 21],
  ['pbj', 'Peanut butter and jelly sandwich', 'pbj,pb&j,pb and j,peanut butter and jelly,peanut butter jelly sandwich', 'sandwich', '1 sandwich', 100, 380, 12, 50, 16],
  ['chicken-sandwich', 'Fried chicken sandwich', 'chicken sandwich,fried chicken sandwich,crispy chicken sandwich,spicy chicken sandwich', 'sandwich', '1 sandwich', 210, 500, 25, 47, 23],
  ['grilled-chicken-sandwich', 'Grilled chicken sandwich', 'grilled chicken sandwich', 'sandwich', '1 sandwich', 210, 380, 32, 40, 10],
  ['sub', 'Sub sandwich (6-inch)', 'sub,sub sandwich,hoagie,italian sub,subway,hero', 'sub', '6-inch sub with meat and cheese', 230, 450, 22, 45, 20, 'footlong=2'],
  ['cheesesteak', 'Philly cheesesteak', 'cheesesteak,philly cheesesteak,steak and cheese,steak sandwich', 'sandwich', '1 sandwich', 280, 650, 35, 50, 33],
  ['chicken-salad-sandwich', 'Chicken salad sandwich', 'chicken salad sandwich,chicken salad', 'sandwich', '1 sandwich', 200, 450, 22, 30, 26],
  ['wrap', 'Chicken wrap', 'wrap,chicken wrap,chicken caesar wrap', 'wrap', '1 wrap', 230, 520, 30, 40, 26],
  ['burrito', 'Burrito', 'burrito,bean burrito,beef burrito,chicken burrito,burritos', 'burrito', '1 large burrito', 300, 600, 26, 70, 22],
  ['burrito-bowl', 'Burrito bowl', 'burrito bowl,rice bowl,chipotle bowl', 'bowl', '1 bowl', 450, 650, 35, 70, 24],
  ['taco', 'Taco', 'taco,tacos,crunchy taco,beef taco', 'taco', '1 crunchy beef taco', 78, 170, 8, 13, 10],
  ['soft-taco', 'Soft taco', 'soft taco,street taco,chicken taco', 'taco', '1 soft taco', 100, 200, 10, 20, 9],
  ['quesadilla', 'Quesadilla', 'quesadilla,cheese quesadilla,chicken quesadilla', 'quesadilla', '1 whole quesadilla (8–10 inch)', 200, 520, 25, 40, 28, 'wedge=0.25,half=0.5'],
  ['enchilada', 'Enchilada', 'enchilada,enchiladas', 'enchilada', '1 enchilada', 150, 250, 12, 22, 13],
  ['nachos', 'Nachos with cheese', 'nachos,loaded nachos', 'plate', '1 plate', 250, 570, 15, 55, 32],
  ['lo-mein', 'Lo mein', 'lo mein,chow mein,noodles stir fry', 'cup', '1 cup', 200, 310, 12, 40, 11, 'order=3,container=3'],
  ['orange-chicken', 'Orange chicken', 'orange chicken,general tso,general tsos chicken,sesame chicken,sweet and sour chicken', 'cup', '1 cup', 160, 420, 20, 42, 18, 'order=2.5'],
  ['egg-roll', 'Egg roll', 'egg roll,egg rolls,spring roll', 'roll', '1 egg roll', 89, 200, 6, 22, 10],
  ['dumplings', 'Dumplings / potstickers', 'dumplings,potstickers,dumpling,gyoza', 'dumpling', '1 dumpling', 30, 60, 3, 7, 2.5],
  ['sushi', 'Sushi roll', 'sushi,california roll,sushi roll,maki', 'roll', '1 roll (8 pieces)', 200, 255, 9, 38, 7, 'piece=0.125'],
  ['ramen', 'Instant ramen', 'ramen,instant ramen,cup noodles,top ramen,maruchan', 'package', '1 package, prepared', 85, 380, 9, 52, 14, 'cup=0.75'],
  ['soup-chicken-noodle', 'Chicken noodle soup', 'chicken noodle soup,soup,chicken soup', 'cup', '1 cup', 245, 80, 6, 9, 2, 'bowl=1.5,can=2'],
  ['tomato-soup', 'Tomato soup', 'tomato soup', 'cup', '1 cup', 245, 110, 2, 20, 2, 'bowl=1.5,can=2'],
  ['chili', 'Chili', 'chili,beef chili,chili con carne', 'cup', '1 cup', 250, 260, 18, 22, 11, 'bowl=1.5'],
  ['beef-stew', 'Beef stew', 'beef stew,stew', 'cup', '1 cup', 245, 230, 16, 18, 10, 'bowl=1.5'],
  ['pot-pie', 'Chicken pot pie', 'pot pie,chicken pot pie', 'pie', '1 individual pie', 280, 550, 15, 45, 34],
  ['fish-and-chips', 'Fish and chips', 'fish and chips,fish & chips,fried fish', 'order', '1 order', 350, 850, 32, 75, 45],
  ['hot-pocket', 'Microwave sandwich (pocket)', 'hot pocket,hot pockets,pocket sandwich,lean pocket', 'piece', '1 piece', 127, 300, 10, 39, 11],
  ['frozen-dinner', 'Frozen dinner', 'frozen dinner,tv dinner,microwave meal,frozen meal', 'meal', '1 tray', 300, 400, 18, 45, 15],
  ['mozz-sticks', 'Mozzarella sticks', 'mozzarella sticks,mozz sticks,cheese sticks', 'stick', '1 stick', 30, 90, 4, 7, 5],
  ['caesar-salad', 'Caesar salad', 'caesar salad,caesar', 'bowl', '1 bowl with dressing', 200, 350, 10, 15, 28],
  ['chicken-caesar', 'Chicken caesar salad', 'chicken caesar salad,chicken salad bowl', 'bowl', '1 bowl with dressing', 320, 520, 38, 17, 33],
  ['side-salad', 'Side salad', 'side salad,salad,garden salad,green salad', 'bowl', '1 side salad, no dressing', 100, 40, 2, 7, 0.5],

  // ── Vegetables & fruit ──
  ['broccoli', 'Broccoli', 'broccoli,steamed broccoli', 'cup', '1 cup cooked', 156, 55, 4, 11, 0.6],
  ['green-beans', 'Green beans', 'green beans,string beans', 'cup', '1 cup cooked', 125, 44, 2.4, 10, 0.4],
  ['carrots', 'Carrots', 'carrots,baby carrots,carrot', 'cup', '1 cup', 128, 52, 1.2, 12, 0.3, 'carrot=0.5'],
  ['peas', 'Peas', 'peas,green peas', 'cup', '1 cup cooked', 160, 125, 8, 23, 0.4],
  ['veggies', 'Mixed vegetables', 'vegetables,veggies,mixed vegetables,mixed veggies', 'cup', '1 cup cooked', 180, 110, 5, 24, 0.3],
  ['apple', 'Apple', 'apple,apples', 'apple', '1 medium apple', 182, 95, 0.5, 25, 0.3, 'slice=0.125'],
  ['banana', 'Banana', 'banana,bananas', 'banana', '1 medium banana', 118, 105, 1.3, 27, 0.4],
  ['orange', 'Orange', 'orange,oranges,clementine,cutie,mandarin', 'orange', '1 medium orange', 131, 62, 1.2, 15.4, 0.2],
  ['grapes', 'Grapes', 'grapes,grape', 'cup', '1 cup', 151, 104, 1.1, 27, 0.2, 'grape=0.033,handful=0.5'],
  ['strawberries', 'Strawberries', 'strawberries,strawberry', 'cup', '1 cup', 152, 50, 1, 12, 0.5, 'strawberry=0.1'],
  ['blueberries', 'Blueberries', 'blueberries', 'cup', '1 cup', 148, 84, 1.1, 21, 0.5, 'handful=0.33'],
  ['pineapple', 'Pineapple', 'pineapple', 'cup', '1 cup chunks', 165, 82, 0.9, 22, 0.2],
  ['watermelon', 'Watermelon', 'watermelon', 'cup', '1 cup', 152, 46, 0.9, 11.5, 0.2, 'slice=2'],
  ['peach', 'Peach', 'peach,peaches,nectarine', 'peach', '1 medium peach', 150, 60, 1.4, 15, 0.4],
  ['pear', 'Pear', 'pear,pears', 'pear', '1 medium pear', 178, 100, 0.6, 27, 0.2],
  ['mango', 'Mango', 'mango', 'cup', '1 cup', 165, 100, 1.4, 25, 0.6],
  ['fruit-cup', 'Fruit cup / applesauce', 'fruit cup,applesauce,apple sauce,mandarin cup,diced peaches', 'cup', '1 snack cup (4 oz)', 113, 90, 0.4, 22, 0.2],
  ['raisins', 'Raisins', 'raisins', 'box', '1 small box (1.5 oz)', 43, 130, 1.3, 34, 0.2],

  // ── Dairy & spreads ──
  ['whole-milk', 'Whole milk', 'milk,whole milk,glass of milk', 'cup', '1 cup (8 oz)', 244, 150, 8, 12, 8, 'glass=1,oz=0.125'],
  ['2-milk', '2% milk', '2% milk,two percent milk,reduced fat milk', 'cup', '1 cup', 244, 122, 8, 12, 5, 'glass=1,oz=0.125'],
  ['skim-milk', 'Skim milk', 'skim milk,fat free milk,nonfat milk', 'cup', '1 cup', 245, 83, 8, 12, 0.2, 'glass=1,oz=0.125'],
  ['chocolate-milk', 'Chocolate milk', 'chocolate milk', 'cup', '1 cup (8 oz)', 250, 208, 8, 26, 8.5, 'glass=1,bottle=2,oz=0.125'],
  ['oat-milk', 'Oat milk', 'oat milk', 'cup', '1 cup', 240, 120, 3, 16, 5],
  ['almond-milk', 'Almond milk', 'almond milk', 'cup', '1 cup', 240, 40, 1, 2, 3],
  ['american-cheese', 'American cheese', 'american cheese,cheese slice,slice of cheese,kraft single', 'slice', '1 slice', 21, 70, 3.5, 1.5, 5.5],
  ['cheese', 'Cheddar cheese', 'cheese,cheddar,shredded cheese,cheddar cheese', 'oz', '1 oz (¼ cup shredded)', 28, 115, 7, 0.4, 9.4, 'slice=0.75,cup=4'],
  ['string-cheese', 'String cheese', 'string cheese,cheese stick,mozzarella stick snack', 'stick', '1 stick', 28, 80, 7, 1, 6],
  ['cottage-cheese', 'Cottage cheese', 'cottage cheese', 'cup', '½ cup', 113, 110, 12, 5, 5],
  ['ice-cream', 'Ice cream', 'ice cream,scoop of ice cream,vanilla ice cream,chocolate ice cream', 'scoop', '1 scoop (½ cup)', 66, 140, 2.4, 16, 7.3, 'cup=2,pint=4,bowl=2', 'small=0.75,large=1.5'],
  ['milkshake', 'Milkshake', 'milkshake,shake,milk shake,chocolate shake,vanilla shake,strawberry shake', 'shake', '1 medium (16 oz)', 330, 560, 14, 85, 18, '', 'small=0.7,medium=1,large=1.4'],
  ['pudding', 'Pudding cup', 'pudding,pudding cup,snack pack', 'cup', '1 snack cup (4 oz)', 99, 100, 2, 18, 3],
  ['butter', 'Butter', 'butter', 'tbsp', '1 tablespoon', 14, 102, 0.1, 0, 11.5, 'pat=0.33,tsp=0.33'],
  ['cream-cheese', 'Cream cheese', 'cream cheese,schmear', 'tbsp', '1 tablespoon', 15, 50, 1, 1, 5],
  ['sour-cream', 'Sour cream', 'sour cream', 'tbsp', '1 tablespoon', 12, 24, 0.3, 0.6, 2.3],
  ['peanut-butter', 'Peanut butter', 'peanut butter,pb', 'tbsp', '1 tablespoon', 16, 95, 3.5, 3.5, 8, 'spoon=1,spoonful=1'],
  ['jelly', 'Jelly / jam', 'jelly,jam,preserves', 'tbsp', '1 tablespoon', 20, 50, 0, 13, 0],
  ['honey', 'Honey', 'honey', 'tbsp', '1 tablespoon', 21, 64, 0, 17, 0, 'tsp=0.33'],
  ['ketchup', 'Ketchup', 'ketchup,catsup', 'tbsp', '1 tablespoon', 17, 20, 0.2, 5, 0, 'packet=0.6'],
  ['mayo', 'Mayonnaise', 'mayo,mayonnaise', 'tbsp', '1 tablespoon', 14, 94, 0.1, 0.1, 10.3, 'packet=0.7'],
  ['ranch', 'Ranch dressing', 'ranch,ranch dressing,dressing,salad dressing', 'tbsp', '1 tablespoon', 15, 65, 0.2, 1, 6.7, 'cup=2,packet=3'],
  ['bbq-sauce', 'BBQ sauce', 'bbq sauce,barbecue sauce', 'tbsp', '1 tablespoon', 17, 29, 0.1, 7, 0.1, 'cup=2'],
  ['gravy', 'Gravy', 'gravy,brown gravy', 'cup', '¼ cup', 60, 30, 1, 4, 1.3],
  ['salsa', 'Salsa', 'salsa', 'tbsp', '2 tablespoons', 32, 10, 0.5, 2, 0],
  ['guacamole', 'Guacamole', 'guacamole,guac', 'tbsp', '2 tablespoons', 30, 50, 0.6, 3, 4.5],
  ['cheese-sauce', 'Nacho cheese sauce', 'nacho cheese,cheese sauce,queso', 'cup', '¼ cup', 63, 110, 3, 6, 8],

  // ── Snacks & sweets ──
  ['granola-bar', 'Granola bar', 'granola bar,nature valley,chewy bar,cereal bar,nutri grain', 'bar', '1 bar', 28, 130, 2, 21, 5],
  ['protein-bar', 'Protein bar', 'protein bar,quest bar,clif bar,builder bar', 'bar', '1 bar', 60, 210, 20, 22, 7],
  ['trail-mix', 'Trail mix', 'trail mix', 'handful', '1 handful (about ¼ cup)', 38, 175, 5, 16, 11, 'cup=4'],
  ['peanuts', 'Peanuts', 'peanuts,peanut', 'oz', '1 oz (small handful)', 28, 165, 7, 6, 14, 'handful=1,cup=5'],
  ['almonds', 'Almonds', 'almonds,almond', 'oz', '1 oz (about 23)', 28, 165, 6, 6, 14, 'handful=1,cup=5'],
  ['mixed-nuts', 'Mixed nuts', 'mixed nuts,nuts,cashews', 'oz', '1 oz', 28, 170, 5, 7, 15, 'handful=1,cup=5'],
  ['pb-crackers', 'Peanut butter crackers', 'peanut butter crackers,cracker sandwiches,lance crackers', 'pack', '1 pack (6 crackers)', 39, 200, 5, 23, 10],
  ['chips', 'Potato chips', 'potato chips,lays,doritos,chips bag,bag of chips,pringles,cheetos', 'bag', '1 small bag (1 oz)', 28, 150, 2, 15, 10, 'oz=1,handful=0.5,chip=0.07', 'large=2.5,family=10'],
  ['tortilla-chips', 'Tortilla chips', 'tortilla chips,chips and salsa', 'oz', '1 oz (about 10 chips)', 28, 140, 2, 18, 7, 'handful=1,basket=4'],
  ['pretzels', 'Pretzels', 'pretzels,pretzel', 'oz', '1 oz', 28, 110, 3, 23, 1, 'handful=1'],
  ['soft-pretzel', 'Soft pretzel', 'soft pretzel,auntie annes', 'pretzel', '1 large soft pretzel', 120, 390, 9, 80, 3.5],
  ['popcorn', 'Popcorn (buttered)', 'popcorn,microwave popcorn,movie popcorn', 'cup', '1 cup popped', 11, 55, 1, 6, 3, 'bag=7', 'small=6,medium=11,large=16'],
  ['goldfish', 'Cheese crackers', 'goldfish,cheez its,cheez-its,cheese crackers', 'oz', '1 oz (about 55 goldfish)', 28, 140, 3, 19, 5, 'handful=0.7,bag=1'],
  ['jerky', 'Beef jerky', 'jerky,beef jerky,slim jim', 'oz', '1 oz', 28, 116, 9, 3, 7, 'stick=0.5'],
  ['cookie', 'Cookie', 'cookie,cookies,chocolate chip cookie,oreo,oreos', 'cookie', '1 medium cookie', 16, 78, 1, 10, 4, '', 'small=0.6,large=2.8'],
  ['brownie', 'Brownie', 'brownie,brownies', 'brownie', '1 brownie (2-inch square)', 56, 230, 3, 30, 12, '', 'large=1.6'],
  ['cake', 'Cake (frosted)', 'cake,slice of cake,birthday cake,chocolate cake', 'slice', '1 slice', 95, 350, 4, 50, 16],
  ['cupcake', 'Cupcake', 'cupcake,cupcakes', 'cupcake', '1 frosted cupcake', 70, 260, 2.5, 38, 11],
  ['pie', 'Pie', 'pie,apple pie,pumpkin pie,cherry pie,slice of pie', 'slice', '1 slice (⅛ of 9-inch pie)', 125, 330, 3, 45, 16],
  ['candy-bar', 'Chocolate candy bar', 'candy bar,chocolate bar,snickers,kit kat,hershey bar,milky way,twix,chocolate', 'bar', '1 regular bar', 50, 250, 3.5, 31, 13],
  ['reeses', 'Peanut butter cups', 'reeses,peanut butter cups,reese cups', 'pack', '1 pack (2 cups)', 42, 210, 5, 24, 13],
  ['mms', 'Chocolate candies', 'm&ms,m and ms,mms,chocolate candies', 'bag', '1 regular bag', 48, 240, 2, 34, 10],
  ['gummies', 'Gummy / chewy candy', 'gummy bears,gummies,skittles,sour patch,starburst,candy,fruit snacks', 'oz', '1 oz (small bag)', 28, 100, 1, 23, 0.5, 'bag=1.5,pouch=0.8'],
  ['pop-tart', 'Toaster pastry', 'pop tart,pop tarts,poptart,toaster pastry,toaster strudel', 'pastry', '1 pastry', 50, 200, 2, 37, 5, 'pack=2'],
  ['rice-krispie', 'Crispy rice treat', 'rice krispie treat,rice crispy treat,krispie treat', 'bar', '1 bar', 22, 90, 1, 17, 2.5],
  ['jello', 'Gelatin cup', 'jello,jell-o,gelatin', 'cup', '1 cup', 99, 70, 1, 17, 0],
  ['popsicle', 'Popsicle / ice pop', 'popsicle,ice pop,freezie,otter pop', 'pop', '1 pop', 55, 50, 0, 12, 0],
  ['ice-cream-bar', 'Ice cream bar / sandwich', 'ice cream bar,ice cream sandwich,drumstick cone,klondike', 'bar', '1 bar', 75, 250, 3, 27, 15],

  // ── Drinks ──
  ['soda', 'Soda', 'soda,pop,coke,pepsi,sprite,dr pepper,root beer,mountain dew,ginger ale,fanta,coca cola', 'can', '1 can (12 oz)', 355, 150, 0, 39, 0, 'bottle=1.67,cup=1.33,oz=0.083,liter=2.8', DRINK_SIZES],
  ['diet-soda', 'Diet soda', 'diet soda,diet coke,coke zero,pepsi zero,diet pepsi,sprite zero', 'can', '1 can (12 oz)', 355, 0, 0, 0, 0, 'bottle=1.67,cup=1.33', DRINK_SIZES],
  ['orange-juice', 'Orange juice', 'orange juice,oj', 'cup', '1 cup (8 oz)', 248, 112, 1.7, 26, 0.5, 'glass=1,bottle=1.5,oz=0.125'],
  ['apple-juice', 'Apple juice', 'apple juice,juice,grape juice,cranberry juice', 'cup', '1 cup (8 oz)', 248, 115, 0.2, 28, 0.3, 'glass=1,oz=0.125'],
  ['juice-box', 'Juice box / fruit punch', 'juice box,capri sun,fruit punch,hi-c', 'box', '1 box or pouch (6 oz)', 180, 90, 0, 23, 0],
  ['lemonade', 'Lemonade', 'lemonade', 'cup', '1 cup (8 oz)', 248, 100, 0, 26, 0, 'glass=1,bottle=2', DRINK_SIZES],
  ['sweet-tea', 'Sweet tea', 'sweet tea,iced tea,arizona,arizona tea', 'cup', '16 oz', 480, 180, 0, 45, 0, 'can=1.4,bottle=1.25', DRINK_SIZES],
  ['unsweet-tea', 'Unsweetened tea', 'unsweetened tea,tea,green tea,hot tea', 'cup', '1 cup', 240, 2, 0, 0.5, 0],
  ['coffee', 'Coffee (black)', 'coffee,black coffee,americano,cold brew,espresso', 'cup', '1 cup', 240, 2, 0.3, 0, 0, '', COFFEE_SIZES],
  ['coffee-cream-sugar', 'Coffee with cream and sugar', 'coffee with cream and sugar,coffee with cream,regular coffee,coffee with milk', 'cup', '12 oz', 360, 70, 1, 9, 3.5, '', COFFEE_SIZES],
  ['latte', 'Latte', 'latte,cappuccino,flat white', 'cup', '16 oz with whole milk', 480, 220, 12, 18, 11, '', COFFEE_SIZES],
  ['mocha', 'Mocha / flavored latte', 'mocha,flavored latte,vanilla latte,caramel latte,pumpkin spice latte,macchiato,caramel macchiato', 'cup', '16 oz', 480, 330, 12, 45, 12, '', COFFEE_SIZES],
  ['iced-coffee', 'Sweet iced coffee', 'iced coffee,iced latte,dunkin iced coffee', 'cup', '16 oz with cream and sugar', 480, 180, 2, 30, 6, '', COFFEE_SIZES],
  ['frappe', 'Frozen coffee drink', 'frappuccino,frappe,frozen coffee', 'cup', '16 oz', 480, 380, 5, 60, 14, '', COFFEE_SIZES],
  ['hot-chocolate', 'Hot chocolate', 'hot chocolate,hot cocoa,cocoa', 'cup', '1 cup made with milk', 250, 190, 8, 27, 6, '', COFFEE_SIZES],
  ['energy-drink', 'Energy drink', 'energy drink,monster,bang,rockstar,celsius,reign', 'can', '1 can (16 oz)', 473, 210, 0, 54, 0],
  ['red-bull', 'Small energy drink (8 oz)', 'red bull,small energy drink', 'can', '1 can (8.4 oz)', 250, 110, 0, 28, 0],
  ['sugar-free-energy', 'Sugar-free energy drink', 'sugar free energy drink,zero sugar monster,sugar free red bull,diet energy drink', 'can', '1 can', 473, 10, 0, 3, 0],
  ['sports-drink', 'Sports drink', 'sports drink,gatorade,powerade,bodyarmor', 'bottle', '1 bottle (20 oz)', 591, 130, 0, 34, 0, 'cup=0.4'],
  ['smoothie', 'Fruit smoothie', 'smoothie,fruit smoothie,strawberry smoothie,smoothie king,tropical smoothie', 'cup', '16 oz', 480, 300, 5, 65, 2, '', 'small=0.75,medium=1,large=1.5'],
  ['protein-shake', 'Protein shake (ready to drink)', 'protein shake,premier protein,fairlife shake,muscle milk,core power,protein drink', 'bottle', '1 bottle (11 oz)', 325, 160, 30, 6, 3],
  ['nutrition-shake', 'Nutrition shake', 'ensure,boost,nutrition shake,meal replacement shake,carnation breakfast', 'bottle', '1 bottle (8 oz)', 237, 220, 9, 33, 6],
  ['water', 'Water', 'water,sparkling water,seltzer,la croix', 'cup', '1 glass', 240, 0, 0, 0, 0, 'bottle=2'],
  ['beer', 'Beer', 'beer,lager,ipa,ale', 'can', '1 can or bottle (12 oz)', 355, 150, 1.6, 13, 0, 'pint=1.33,bottle=1'],
  ['light-beer', 'Light beer', 'light beer,bud light,coors light,miller lite,michelob ultra', 'can', '1 can (12 oz)', 355, 100, 0.9, 6, 0, 'pint=1.33,bottle=1'],
  ['wine', 'Wine', 'wine,red wine,white wine,glass of wine', 'glass', '1 glass (5 oz)', 147, 125, 0.1, 4, 0],
  ['liquor', 'Liquor shot', 'shot,liquor,vodka,whiskey,tequila,rum', 'shot', '1 shot (1.5 oz)', 42, 100, 0, 0, 0],
  ['mixed-drink', 'Mixed drink / cocktail', 'mixed drink,cocktail,margarita,rum and coke,long island', 'drink', '1 drink', 240, 250, 0, 20, 0],
  ['hard-seltzer', 'Hard seltzer', 'hard seltzer,white claw,truly', 'can', '1 can (12 oz)', 355, 100, 0, 2, 0],
];

const ALCOHOL = new Set(['beer', 'light-beer', 'wine', 'liquor', 'mixed-drink', 'hard-seltzer']);

function parseMap(spec?: string): Record<string, number> {
  const out: Record<string, number> = {};
  if (!spec) return out;
  for (const part of spec.split(',')) {
    const [k, v] = part.split('=');
    if (k && v) out[k.trim()] = Number(v);
  }
  return out;
}

export const FOOD_DB: FoodEntry[] = ROWS.map(([id, name, aliases, unit, label, grams, calories, protein, carbs, fat, units, sizes]) => ({
  id,
  name,
  aliases: aliases.split(',').map((a) => a.trim().toLowerCase()).filter(Boolean),
  unit,
  label,
  grams,
  per: { calories, protein, carbs, fat },
  units: { [unit]: 1, ...parseMap(units) },
  ...(sizes ? { sizes: parseMap(sizes) } : {}),
  ...(ALCOHOL.has(id) ? { alcohol: true } : {}),
  source: 'builtin' as const,
}));

export const FOOD_DB_MAP: Record<string, FoodEntry> = Object.fromEntries(FOOD_DB.map((f) => [f.id, f]));
