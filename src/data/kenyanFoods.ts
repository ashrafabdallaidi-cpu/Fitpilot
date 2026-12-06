// Reference values for the "Add your own food" box. Typical home or street portions, not lab-verified: the app labels
// every result as an estimate. To teach it a new food, add a line here: name, other names people type, what one
// portion is, its weight in grams (used for "200 g rice"), calories and protein for that one portion.

export interface FoodRef {
  name: string;
  keys: string[];
  portion: string;
  grams: number;
  kcal: number;
  protein: number;
}

const f = (name: string, keys: string[], portion: string, grams: number, kcal: number, protein: number): FoodRef =>
  ({ name, keys: [name.toLowerCase(), ...keys], portion, grams, kcal, protein });

export const foodRefs: FoodRef[] = [
  // Staples
  f('Ugali', ['sima', 'posho', 'ngima', 'obusuma'], '1 plate (250 g)', 250, 280, 5),
  f('Rice', ['white rice', 'boiled rice', 'plain rice', 'wali'], '1 cup cooked', 160, 205, 4),
  f('Pilau', ['pulao', 'spiced rice'], '1 plate', 300, 480, 14),
  f('Biryani', ['biriani'], '1 plate', 350, 520, 18),
  f('Chapati', ['chapo', 'chapatti'], '1 piece', 80, 280, 6),
  f('Mandazi', ['maandazi', 'mandasi', 'mahamri', 'mamri', 'ndazi'], '1 piece', 60, 180, 3),
  f('Githeri', ['muthokoi', 'maize and beans'], '1 cup', 200, 230, 10),
  f('Mukimo', ['irio', 'mashed potato and greens'], '1 cup', 200, 260, 6),
  f('Matoke', ['plantain', 'cooking banana'], '1 cup', 150, 175, 1.5),
  f('Arrow roots', ['arrowroot', 'arrow root', 'nduma'], '100 g boiled', 100, 110, 1.5),
  f('Cassava', ['muhogo', 'mihogo', 'boiled cassava'], '100 g boiled', 100, 160, 1.4),
  f('Sweet potato', ['viazi vitamu'], '1 medium', 130, 130, 2.5),
  f('Potato', ['irish potato', 'boiled potato', 'viazi', 'mashed potato'], '1 medium boiled', 150, 130, 3),
  f('Chips', ['fries', 'french fries', 'kenyan chips', 'chipsi', 'wedges', 'potato wedges'], '1 plate', 200, 600, 7),
  f('Chips mayai', ['chipsi mayai', 'egg chips'], '1 plate', 300, 750, 20),
  f('Bhajia', ['bajia', 'bhajias', 'potato bhajia'], '1 serving', 150, 330, 5),
  f('Kaimati', ['kaimati balls'], '3 pieces', 90, 270, 3),
  f('Bread', ['mkate', 'toast', 'white bread', 'brown bread'], '1 slice', 30, 80, 3),
  f('Pasta', ['spaghetti', 'macaroni'], '1 cup cooked', 140, 220, 8),
  f('Indomie', ['noodles', 'instant noodles', 'ramen'], '1 packet cooked', 250, 380, 8),
  f('Uji', ['porridge', 'millet porridge', 'maize porridge', 'sorghum porridge', 'uji wa wimbi'], '1 cup (250 ml)', 250, 160, 3),
  f('Oatmeal', ['oats', 'oat porridge'], '1 cup cooked', 240, 160, 6),
  f('Cereal', ['cornflakes', 'corn flakes', 'weetabix'], '1 bowl with milk', 250, 260, 8),
  f('Pancake', ['pancakes', 'crepe'], '1 medium', 70, 180, 4),
  f('Maize', ['mahindi', 'mahindi choma', 'roasted maize', 'boiled maize', 'corn', 'corn on the cob', 'sweet corn'], '1 cob', 150, 150, 4.5),

  // Meat, fish, eggs
  f('Eggs', ['egg', 'boiled egg', 'mayai'], '1 egg', 50, 70, 6),
  f('Omelette', ['omelet', 'scrambled eggs', 'fried egg', 'egg fry'], '2 eggs', 110, 190, 13),
  f('Nyama choma', ['roast meat', 'grilled meat', 'goat meat', 'roasted goat', 'choma', 'beef roast', 'roast beef'], '100 g', 100, 240, 25),
  f('Beef stew', ['beef', 'meat', 'meat stew', 'stew', 'nyama', 'goat', 'goat stew', 'mbuzi', 'ng\'ombe'], '1 cup (200 g)', 200, 300, 24),
  f('Mutura', ['african sausage', 'blood sausage'], '100 g', 100, 270, 15),
  f('Matumbo', ['tripe', 'offal'], '1 cup stew', 150, 190, 20),
  f('Liver', ['maini', 'fried liver'], '100 g fried', 100, 190, 26),
  f('Chicken', ['kuku', 'fried chicken', 'roast chicken', 'chicken stew', 'chicken wing', 'chicken leg'], '1 piece (100 g)', 100, 230, 24),
  f('Fish', ['boiled fish', 'steamed fish'], '100 g cooked', 100, 130, 26),
  f('Tilapia', ['fried fish', 'fish fry', 'samaki', 'whole fish', 'fried tilapia'], '1 medium fish', 250, 280, 30),
  f('Omena', ['dagaa', 'usipa', 'silver fish', 'small fish', 'fried omena'], '1 serving cooked', 100, 180, 25),
  f('Sausage', ['smokie', 'smokies', 'smokey', 'smoky', 'boerewors', 'hot dog'], '1 piece', 60, 170, 7),
  f('Samosa', ['sambusa', 'meat samosa'], '1 piece', 60, 180, 5),
  f('Meat pie', ['pie', 'sausage roll'], '1 pie', 120, 320, 9),
  f('Burger', ['hamburger', 'cheeseburger', 'beef burger', 'chicken burger'], '1 burger', 200, 500, 25),
  f('Pizza', [], '1 slice', 110, 285, 12),
  f('Shawarma', ['wrap', 'kebab', 'chicken wrap'], '1 wrap', 250, 500, 22),
  f('Sandwich', ['sandwiches', 'egg sandwich'], '1 sandwich', 150, 300, 12),
  f('Soup', ['mchuzi', 'broth'], '1 bowl', 250, 120, 6),

  // Beans, greens, vegetables
  f('Beans', ['maharagwe', 'maharage', 'kidney beans', 'beans stew'], '1 cup cooked', 180, 220, 13),
  f('Ndengu', ['dengu', 'green grams', 'green gram', 'mung beans'], '1 cup cooked', 200, 210, 14),
  f('Njahi', ['black beans'], '1 cup cooked', 190, 230, 14),
  f('Kunde', ['cowpeas', 'black eyed peas'], '1 cup cooked', 170, 200, 13),
  f('Peas', ['green peas', 'mbaazi', 'pigeon peas'], '1 cup cooked', 160, 135, 9),
  f('Sukuma wiki', ['sukuma', 'kale', 'collard greens'], '1 cup cooked', 150, 60, 3),
  f('Greens', ['spinach', 'managu', 'terere', 'saga', 'mchicha', 'amaranth', 'nightshade', 'mboga', 'vegetables', 'veggies'], '1 cup cooked', 150, 55, 4),
  f('Cabbage', ['kabichi'], '1 cup cooked', 150, 35, 1.5),
  f('Kachumbari', ['salad', 'tomato and onion', 'vegetable salad', 'green salad'], '1 cup', 120, 40, 1),
  f('Tomato', ['tomatoes', 'nyanya'], '1 medium', 120, 22, 1),
  f('Carrot', ['carrots', 'karoti'], '1 medium', 60, 25, 0.6),

  // Fruit and nuts
  f('Banana', ['bananas', 'ndizi'], '1 medium', 118, 105, 1.3),
  f('Mango', ['mangoes', 'embe'], '1 medium', 200, 130, 1.4),
  f('Orange', ['oranges', 'chungwa'], '1 medium', 130, 62, 1.2),
  f('Apple', ['apples', 'tufaha'], '1 medium', 180, 95, 0.5),
  f('Pear', ['pears'], '1 medium', 180, 100, 0.6),
  f('Watermelon', ['tikiti', 'tikiti maji', 'melon'], '1 slice', 280, 85, 1.7),
  f('Pawpaw', ['papaya', 'papai', 'paw paw'], '1 cup', 150, 65, 1),
  f('Pineapple', ['nanasi'], '1 cup chunks', 165, 80, 1),
  f('Passion fruit', ['passion', 'karakara'], '1 fruit', 18, 17, 0.4),
  f('Guava', ['mapera', 'pera'], '1 medium', 55, 38, 1.4),
  f('Grapes', ['zabibu'], '1 cup', 150, 100, 1),
  f('Avocado', ['parachichi'], 'half', 100, 160, 2),
  f('Groundnuts', ['peanuts', 'njugu', 'karanga', 'njugu karanga', 'nuts', 'roasted nuts'], 'small handful (30 g)', 30, 170, 7.5),
  f('Cashew nuts', ['cashew', 'cashews', 'korosho'], 'small handful (30 g)', 30, 165, 5),
  f('Macadamia', ['macadamia nuts'], 'small handful (30 g)', 30, 205, 2),

  // Drinks
  f('Chai', ['tea', 'milk tea', 'chai ya maziwa', 'tea with milk', 'kenyan tea', 'masala tea', 'tea with milk and sugar'], '1 cup (250 ml)', 250, 100, 3),
  f('Black tea', ['chai kavu', 'green tea', 'herbal tea', 'tea without milk', 'strong tea'], '1 cup', 240, 30, 0),
  f('Coffee', ['kahawa', 'coffee with milk', 'latte', 'cappuccino'], '1 cup', 240, 80, 3),
  f('Black coffee', ['coffee black', 'espresso'], '1 cup', 240, 5, 0.3),
  f('Milk', ['maziwa', 'fresh milk', 'cow milk', 'glass of milk'], '1 cup (250 ml)', 250, 150, 8),
  f('Maziwa lala', ['mala', 'mursik', 'fermented milk', 'sour milk'], '1 cup (250 ml)', 250, 150, 8),
  f('Yoghurt', ['yogurt', 'mtindi'], '1 cup (170 g)', 170, 150, 6),
  f('Soda', ['coke', 'fanta', 'sprite', 'pepsi', 'cola', 'soft drink', 'stoney', 'krest', 'mirinda'], '1 bottle (300 ml)', 300, 130, 0),
  f('Juice', ['fruit juice', 'orange juice', 'mango juice', 'passion juice', 'apple juice', 'glass of juice'], '1 glass (250 ml)', 250, 115, 1),
  f('Milkshake', ['smoothie', 'shake'], '1 glass', 300, 300, 8),
  f('Energy drink', ['red bull', 'monster', 'predator'], '1 can (250 ml)', 250, 115, 0),
  f('Beer', ['tusker', 'pilsner', 'white cap', 'guinness', 'lager', 'balozi', 'serengeti'], '1 bottle (500 ml)', 500, 210, 2),
  f('Protein shake', ['whey', 'protein powder', 'whey protein'], '1 scoop (30 g)', 30, 120, 24),

  // Sweet things and snacks
  f('Cookies', ['cookie', 'chocolate chip cookie', 'chocolate cookie'], '1 cookie', 30, 140, 1.5),
  f('Biscuit', ['biscuits', 'digestive', 'marie', 'tea biscuit', 'plain biscuit'], '1 biscuit', 13, 55, 1),
  f('Cream biscuit', ['oreo', 'sandwich biscuit'], '1 biscuit', 11, 53, 0.5),
  f('Crackers', ['cracker', 'krackjacks', 'salt biscuit', 'cream cracker'], '3 crackers', 15, 65, 1.5),
  f('Cake', ['sponge cake', 'birthday cake', 'slice of cake'], '1 slice', 80, 300, 4),
  f('Cupcake', ['queen cake', 'muffin'], '1 piece', 70, 270, 3.5),
  f('Doughnut', ['donut', 'donuts', 'doughnuts'], '1 piece', 60, 250, 3),
  f('Chocolate', ['chocolate bar', 'dairy milk', 'candy bar', 'snickers', 'mars'], '1 bar (40 g)', 40, 210, 3),
  f('Ice cream', ['icecream', 'ice cream cone'], '1 scoop', 70, 140, 2),
  f('Sweets', ['sweet', 'candy', 'lollipop'], '1 piece', 5, 20, 0),
  f('Crisps', ['potato crisps', 'potato chips', 'simba chips', 'pringles'], '1 small pack (30 g)', 30, 160, 2),
  f('Popcorn', [], '1 bowl', 30, 110, 3),
  f('Energy bar', ['protein bar', 'granola bar', 'cereal bar'], '1 bar', 40, 170, 6),

  // Spreads and extras
  f('Sugar', ['sukari'], '1 teaspoon', 4, 16, 0),
  f('Margarine', ['blue band', 'butter', 'siagi'], '1 tablespoon', 14, 100, 0),
  f('Cooking oil', ['oil', 'mafuta'], '1 tablespoon', 14, 120, 0),
  f('Honey', ['asali'], '1 tablespoon', 21, 64, 0.1),
  f('Peanut butter', ['groundnut butter', 'siagi ya karanga'], '1 tablespoon', 16, 95, 4),
  f('Jam', ['jelly'], '1 tablespoon', 20, 50, 0.1),
  f('Mayonnaise', ['mayo'], '1 tablespoon', 14, 90, 0),
  f('Ketchup', ['tomato sauce', 'tomato ketchup'], '1 tablespoon', 17, 20, 0.2),
  f('Cheese', [], '1 slice (28 g)', 28, 110, 7),
];
