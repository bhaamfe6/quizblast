// Word & Emoji Puzzles. Format: [question, correctAnswer, wrong1, wrong2, wrong3]
// Word Scramble and Missing Vowels build fresh puzzles every round with make().

const shuffleStr = (w) => {
  let s;
  do {
    const a = w.split('');
    for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
    s = a.join('');
  } while (s === w);
  return s.split('').join(' ');
};

// [word, look-alike wrong answers]
const SCRAMBLES = [
  ['PLANET', 'PALLET', 'PLACED', 'PLENTY'], ['GARDEN', 'GOLDEN', 'GRADES', 'BARREN'],
  ['PICKLE', 'TICKLE', 'PIGLET', 'PICNIC'], ['TURTLE', 'TURKEY', 'HURDLE', 'TURNIP'],
  ['MONKEY', 'DONKEY', 'HOCKEY', 'MONDAY'], ['CASTLE', 'CATTLE', 'CANDLE', 'CASTER'],
  ['ROCKET', 'POCKET', 'LOCKET', 'RACKET'], ['BANANA', 'CABANA', 'BAZAAR', 'BANNER'],
  ['WINTER', 'WINNER', 'WRITER', 'WONDER'], ['PUZZLE', 'PUDDLE', 'MUZZLE', 'NOZZLE'],
  ['KITTEN', 'MITTEN', 'BITTEN', 'KETTLE'], ['JUNGLE', 'JINGLE', 'BUNGLE', 'JUGGLE'],
  ['SNOWMAN', 'SHOWMAN', 'NEWSMAN', 'SNOWING'], ['BUTTER', 'BETTER', 'BITTER', 'BUTLER'],
  ['CANDLE', 'HANDLE', 'DANGLE', 'CANDID'], ['PIRATE', 'PARADE', 'PRIEST', 'POTATO'],
  ['CHEESE', 'CHOOSE', 'CHEERS', 'CHEESY'], ['ORANGE', 'ORACLE', 'GARAGE', 'ORIGIN'],
  ['HAMSTER', 'HIPSTER', 'MONSTER', 'HAMMERS'], ['BLANKET', 'BRACKET', 'BLINKED', 'BLASTED'],
  ['RAINBOW', 'RAINING', 'RIBBONS', 'WINDOWS'], ['MAGNET', 'GARNET', 'MAGPIE', 'MANTEL'],
  ['SPIDER', 'SLIDER', 'SPIKED', 'SPICED'], ['POTATO', 'TOMATO', 'POTION', 'PATIOS'],
  ['GUITAR', 'GUTTER', 'GRATIS', 'GAITER'],
];
const makeScrambles = () => SCRAMBLES.map(([w, ...wrong]) => [`Unscramble the word:  ${shuffleStr(w)}`, w, ...wrong]);

const VOWEL_GROUPS = [
  ['Animals', ['ELEPHANT', 'GIRAFFE', 'KANGAROO', 'PENGUIN', 'OCTOPUS', 'CROCODILE', 'BUTTERFLY', 'CHEETAH']],
  ['Fruits & veggies', ['PINEAPPLE', 'BLUEBERRY', 'WATERMELON', 'BROCCOLI', 'AVOCADO', 'CUCUMBER', 'STRAWBERRY', 'POMEGRANATE']],
  ['Countries', ['AUSTRALIA', 'MEXICO', 'JAPAN', 'BRAZIL', 'PORTUGAL', 'NIGERIA', 'GERMANY', 'ICELAND']],
  ['Sports', ['BASKETBALL', 'VOLLEYBALL', 'FOOTBALL', 'SWIMMING', 'HOCKEY', 'TENNIS', 'BOWLING', 'SKATEBOARDING']],
];
const pick3 = (arr, not) => arr.filter((x) => x !== not).sort(() => Math.random() - 0.5).slice(0, 3);
const makeVowels = () => VOWEL_GROUPS.flatMap(([hint, words]) => words.map((w) => [
  `Missing vowels (${hint}):  ${w.replace(/[AEIOU]/g, '').split('').join(' ')}`,
  w[0] + w.slice(1).toLowerCase(),
  ...pick3(words, w).map((x) => x[0] + x.slice(1).toLowerCase()),
]));

module.exports = {
  name: 'Word & Emoji Puzzles',
  emoji: '🧠',
  tagline: 'Emoji riddles, scrambles, missing vowels and word links',
  categories: [
    { name: 'Emoji Movies', emoji: '🍿', questions: [
      ['Name the movie: 🦁👑', 'The Lion King', 'The Jungle Book', 'Madagascar', 'Tarzan'],
      ['Name the movie: 🐠🔍', 'Finding Nemo', 'The Little Mermaid', 'Shark Tale', 'Moana'],
      ['Name the movie: ❄️👸⛄', 'Frozen', 'Tangled', 'Cinderella', 'Brave'],
      ['Name the movie: 🕷️🧑🏙️', 'Spider-Man', 'Ant-Man', 'Batman', 'Iron Man'],
      ['Name the movie: 🧸🤠🚀', 'Toy Story', 'Cars', 'Up', 'WALL-E'],
      ['Name the movie: 🎈🎈🏠👴', 'Up', 'Coco', 'Inside Out', 'Home Alone'],
      ['Name the movie: 🦖🏝️🚙', 'Jurassic Park', 'King Kong', 'Ice Age', 'Godzilla'],
      ['Name the movie: 🚢🧊💔', 'Titanic', 'Jaws', 'Life of Pi', 'Cast Away'],
      ['Name the movie: 👻🚫', 'Ghostbusters', 'Casper', 'Beetlejuice', 'Coco'],
      ['Name the movie: 🐀👨‍🍳🇫🇷', 'Ratatouille', 'Stuart Little', 'Chef', 'Flushed Away'],
      ['Name the movie: 🧙‍♂️⚡👓', 'Harry Potter', 'The Hobbit', 'Doctor Strange', 'The Sword in the Stone'],
      ['Name the movie: 🦈🏖️😱', 'Jaws', 'Moana', 'Lilo & Stitch', 'Free Willy'],
      ['Name the movie: 🐼🥋', 'Kung Fu Panda', 'The Karate Kid', 'Mulan', 'Big Hero 6'],
      ['Name the movie: 🚗⚡🏁', 'Cars', 'Speed Racer', 'Planes', 'Turbo'],
      ['Name the movie: 👽📞🏠', 'E.T.', 'Lilo & Stitch', 'Men in Black', 'Toy Story'],
      ['Name the movie: 🍫🏭🎫', 'Charlie and the Chocolate Factory', 'Matilda', 'Ratatouille', 'Chicken Run'],
      ['Name the movie: 🤖🌱🚀', 'WALL-E', 'Big Hero 6', 'The Iron Giant', 'Robots'],
      ['Name the movie: 💀🎸🇲🇽', 'Coco', 'Encanto', 'Moana', 'Soul'],
      ['Name the movie: 🐸👸🎺', 'The Princess and the Frog', 'Cinderella', 'Enchanted', 'Brave'],
      ['Name the movie: 🧞🪔🐒', 'Aladdin', 'The Jungle Book', 'Sinbad', 'Hercules'],
    ]},
    { name: 'Emoji Sayings', emoji: '💬', questions: [
      ['Guess the saying: 🌧️🐱🐶', "It's raining cats and dogs", 'Fighting like cats and dogs', 'Let sleeping dogs lie', 'Curiosity killed the cat'],
      ['Guess the saying: 🧩🍰', 'Piece of cake', 'Icing on the cake', 'Easy as pie', 'Have your cake and eat it too'],
      ['Guess the saying: ⏰🟰💰', 'Time is money', 'Money talks', 'Time flies', 'Save for a rainy day'],
      ['Guess the saying: 🐦🌅🪱', 'The early bird gets the worm', 'A bird in the hand', 'Rise and shine', 'Night owl'],
      ['Guess the saying: 🍎👁️', 'The apple of my eye', 'An apple a day', 'One bad apple', 'Eye candy'],
      ['Guess the saying: 🔨🧊', 'Break the ice', 'Cold feet', 'Tip of the iceberg', 'Chill out'],
      ['Guess the saying: 🐘🛋️', 'The elephant in the room', 'White elephant', 'Bull in a china shop', 'Home sweet home'],
      ['Guess the saying: 🐱👜➡️', 'Let the cat out of the bag', 'Cat got your tongue', "It's in the bag", 'Curiosity killed the cat'],
      ['Guess the saying: 1️⃣🔵🌕', 'Once in a blue moon', 'Over the moon', 'Feeling blue', 'Shoot for the moon'],
      ['Guess the saying: 🥶🦶🦶', 'Cold feet', 'Break the ice', 'Put your foot down', 'Cold shoulder'],
      ['Guess the saying: ☁️9️⃣', 'On cloud nine', 'Head in the clouds', 'Every cloud has a silver lining', 'Seventh heaven'],
      ['Guess the saying: 🍳➡️🔥', 'Out of the frying pan, into the fire', 'Too many cooks', "Where there's smoke, there's fire", 'Hot potato'],
      ['Guess the saying: 🛋️🥔', 'Couch potato', 'Hot potato', 'Small potatoes', 'Lazy bones'],
      ['Guess the saying: 🙈🙉🙊', 'See no evil, hear no evil, speak no evil', 'Monkey see, monkey do', 'Monkey business', 'More fun than a barrel of monkeys'],
      ['Guess the saying: 🌍🦪', 'The world is your oyster', "It's a small world", 'Pearls of wisdom', 'On top of the world'],
      ['Guess the saying: 🍋➡️🥤', 'When life gives you lemons, make lemonade', 'Sour grapes', 'Easy peasy lemon squeezy', 'Squeeze the day'],
      ['Guess the saying: 🐴👄', "Straight from the horse's mouth", 'Hold your horses', 'Dark horse', 'Horsing around'],
      ['Guess the saying: 🧠⛈️', 'Brainstorm', 'Brain freeze', 'Stormy weather', 'Mind blown'],
      ['Guess the saying: 🦶🚪', 'A foot in the door', 'Put your foot down', 'Get your feet wet', 'Open-door policy'],
      ['Guess the saying: ⏰🪰', 'Time flies', 'Time is money', 'A fly on the wall', 'Time out'],
    ]},
    { name: 'Emoji Compound Words', emoji: '➕', questions: [
      ['What word is this? ☀️ + 🌻', 'Sunflower', 'Sunshine', 'Flowerpot', 'Daylight'],
      ['What word is this? 🔥 + 🪰', 'Firefly', 'Fireworks', 'Dragonfly', 'Campfire'],
      ['What word is this? 🧈 + 🪰', 'Butterfly', 'Buttercup', 'Firefly', 'Buttermilk'],
      ['What word is this? ⭐ + 🐟', 'Starfish', 'Swordfish', 'Starlight', 'Goldfish'],
      ['What word is this? 🌧️ + 🏹', 'Rainbow', 'Raincoat', 'Crossbow', 'Rainfall'],
      ['What word is this? ❄️ + 👨', 'Snowman', 'Snowflake', 'Iceman', 'Snowball'],
      ['What word is this? 🦶 + ⚽', 'Football', 'Footprint', 'Baseball', 'Kickball'],
      ['What word is this? 🌙 + 💡', 'Moonlight', 'Moonbeam', 'Flashlight', 'Daylight'],
      ['What word is this? 🍯 + 🌙', 'Honeymoon', 'Honeycomb', 'Moonshine', 'Honeybee'],
      ['What word is this? ☕ + 🎂', 'Cupcake', 'Cheesecake', 'Teacup', 'Pancake'],
      ['What word is this? 🐮 + 👦', 'Cowboy', 'Cowbell', 'Tomboy', 'Bullfrog'],
      ['What word is this? 🐴 + 👞', 'Horseshoe', 'Horsepower', 'Snowshoe', 'Racehorse'],
      ['What word is this? 🌊 + 🐴', 'Seahorse', 'Seashell', 'Racehorse', 'Seaweed'],
      ['What word is this? 🐶 + 🏠', 'Doghouse', 'Hotdog', 'Greenhouse', 'Lighthouse'],
      ['What word is this? 👁️ + ⚽', 'Eyeball', 'Eyebrow', 'Baseball', 'Eyelash'],
      ['What word is this? ✋ + 👜', 'Handbag', 'Handshake', 'Backpack', 'Sandbag'],
      ['What word is this? 🦷 + 🖌️', 'Toothbrush', 'Toothpaste', 'Hairbrush', 'Paintbrush'],
      ['What word is this? 🌳 + 🏠', 'Treehouse', 'Greenhouse', 'Treetop', 'Farmhouse'],
      ['What word is this? 🐱 + 🐟', 'Catfish', 'Catwalk', 'Goldfish', 'Catnap'],
      ['What word is this? 🥚 + 🪴', 'Eggplant', 'Eggshell', 'Houseplant', 'Eggnog'],
    ]},
    { name: 'Word Scramble', emoji: '🔀', questions: makeScrambles(), make: makeScrambles },
    { name: 'Missing Vowels', emoji: '🅰️', questions: makeVowels(), make: makeVowels },
    { name: 'Riddles', emoji: '❓', questions: [
      ["What has keys but can't open locks?", 'A piano', 'A map', 'A door', 'A diary'],
      ['What gets wetter the more it dries?', 'A towel', 'A sponge', 'Rain', 'Soap'],
      ["What has hands but can't clap?", 'A clock', 'A glove', 'A statue', 'A robot'],
      ['What has a neck but no head?', 'A bottle', 'A snake', 'A sock', 'A table'],
      ["What can you catch but not throw?", 'A cold', 'A ball', 'A frisbee', 'A pillow'],
      ['What has to be broken before you can use it?', 'An egg', 'A window', 'A promise', 'A record'],
      ['What goes up but never comes down?', 'Your age', 'A balloon', 'A rocket', 'Smoke'],
      ["What has one eye but can't see?", 'A needle', 'A camera', 'A mirror', 'A button'],
      ['The more you take, the more you leave behind. What are they?', 'Footsteps', 'Photos', 'Breaths', 'Cookies'],
      ['What is full of holes but still holds water?', 'A sponge', 'A net', 'A bucket', 'A colander'],
      ["What has many teeth but can't bite?", 'A comb', 'A shark', 'A baby', 'A crocodile'],
      ['What runs but never walks?', 'A river', 'A cheetah', 'A horse', 'A turtle'],
      ["I'm tall when I'm young and short when I'm old. What am I?", 'A candle', 'A tree', 'A giraffe', 'A ladder'],
      ['What month has 28 days?', 'All of them', 'February', 'None of them', 'Only leap years'],
      ['What can travel around the world while staying in a corner?', 'A stamp', 'A spider', 'A globe', 'A plane'],
      ['What has a head and a tail but no body?', 'A coin', 'A snake', 'A kite', 'A mouse'],
      ['What belongs to you, but other people use it more than you do?', 'Your name', 'Your phone', 'Your car', 'Your money'],
      ['What can fill a room but takes up no space?', 'Light', 'Air', 'Water', 'Furniture'],
      ['What has words but never speaks?', 'A book', 'A parrot', 'A radio', 'A mime'],
      ["If you share me, you don't have me anymore. What am I?", 'A secret', 'A pizza', 'A gift', 'A joke'],
    ]},
    { name: 'Word Links', emoji: '🔗', questions: [
      ['Which word goes with all three?  FIRE · BUTTER · DRAGON', 'FLY', 'BALL', 'CUP', 'WORK'],
      ['Which word goes with all three?  SUN · MOON · FLASH', 'LIGHT', 'STONE', 'BEAM', 'DAY'],
      ['Which word goes with all three?  FOOT · BASKET · SNOW', 'BALL', 'PRINT', 'FLAKE', 'MAN'],
      ['Which word goes with all three?  CUP · PAN · CHEESE', 'CAKE', 'BOARD', 'BURGER', 'CLOTH'],
      ['Which word goes with all three?  RAIN · DEW · TEAR', 'DROP', 'BOW', 'FALL', 'STORM'],
      ['Which word goes with all three?  TOOTH · HAIR · PAINT', 'BRUSH', 'PASTE', 'CUT', 'BALL'],
      ['Which word goes with all three?  BED · BATH · CLASS', 'ROOM', 'TIME', 'MATE', 'TUB'],
      ['Which word goes with all three?  RAIL · HIGH · DRIVE', 'WAY', 'ROAD', 'LAND', 'SHORE'],
      ['Which word goes with all three?  BIRTH · HOLI · TO', 'DAY', 'HOUSE', 'WORK', 'LAND'],
      ['Which word goes with all three?  AIR · SPACE · BATTLE', 'SHIP', 'PORT', 'PLANE', 'FIELD'],
      ['Which word goes with all three?  BLUE · STRAW · RASP', 'BERRY', 'JAY', 'SKY', 'HAT'],
      ['Which word goes with all three?  DOG · BIRD · TREE', 'HOUSE', 'BELL', 'BATH', 'FOOD'],
      ['Which word goes with all three?  NOTE · TEXT · FACE', 'BOOK', 'PAD', 'MESSAGE', 'MASK'],
      ['Which word goes with all three?  MAIL · LUNCH · TOOL', 'BOX', 'MAN', 'TIME', 'ROOM'],
      ['Which word goes with all three?  PEA · WAL · DOUGH', 'NUT', 'COCK', 'BREAD', 'BUTTER'],
      ['Which word goes with all three?  KEY · SKATE · CHALK', 'BOARD', 'HOLE', 'PARK', 'DUST'],
      ['Which word goes with all three?  STAR · CAT · SWORD', 'FISH', 'LIGHT', 'NAP', 'PLAY'],
      ['Which word goes with all three?  WATER · SNOW · RAIN', 'FALL', 'STORM', 'BOW', 'MAN'],
      ['Which word goes with all three?  LIFE · ROW · SAIL', 'BOAT', 'GUARD', 'TIME', 'FISH'],
      ['Which word goes with all three?  TEA · TABLE · DESSERT', 'SPOON', 'CUP', 'CLOTH', 'TOP'],
    ]},
  ],
};
