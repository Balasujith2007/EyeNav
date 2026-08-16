// English Dictionary and Word Prediction logic for EyeNav

const words = [
  "the", "of", "to", "and", "a", "in", "is", "it", "you", "that", "he", "was", "for", "on", "are", "as", "with", "his", "they", "i",
  "at", "be", "this", "have", "from", "or", "one", "had", "by", "word", "but", "not", "what", "all", "were", "we", "when", "your", "can", "said",
  "there", "use", "an", "each", "which", "she", "do", "how", "their", "if", "will", "up", "other", "about", "out", "many", "then", "them", "these", "so",
  "some", "her", "would", "make", "like", "him", "into", "time", "has", "look", "two", "more", "write", "go", "see", "number", "no", "way", "could", "people",
  "my", "than", "first", "water", "been", "call", "who", "oil", "its", "now", "find", "long", "down", "day", "did", "get", "come", "made", "may", "part",
  "over", "new", "sound", "take", "only", "little", "work", "know", "place", "years", "live", "me", "back", "give", "most", "very", "after", "thing", "our", "just",
  "name", "sentence", "great", "think", "say", "help", "low", "line", "differ", "turn", "cause", "much", "mean", "before", "move", "right", "boy", "old", "too", "same",
  "about", "above", "across", "act", "active", "activity", "add", "afraid", "again", "against", "age", "ago", "agree", "air", "alone", "along", "already", "always",
  "am", "amount", "ancient", "angry", "animal", "another", "answer", "any", "anyone", "anything", "anytime", "appear", "apple", "area", "arm", "around", "arrive", "art",
  "ask", "attack", "aunt", "autumn", "away", "baby", "bad", "bag", "ball", "banana", "band", "bank", "bar", "base", "basket", "bath",
  "bean", "bear", "beautiful", "beauty", "because", "become", "bed", "bedroom", "beer", "begin", "behind", "bell", "below", "besides", "best", "better", "between", "big", "bird",
  "birth", "birthday", "bit", "bite", "black", "blank", "block", "blood", "blow", "blue", "board", "boat", "body", "bone", "book", "boot", "border", "born", "borrow", "boss",
  "both", "bottle", "bottom", "bowl", "box", "brain", "branch", "brave", "bread", "break", "breakfast", "breath", "breathe", "bridge", "bright", "bring", "brother", "brown", "brush",
  "build", "building", "burn", "bus", "busy", "butter", "button", "buy", "cake", "calendar", "camera", "camp", "cap", "capital", "car", "card",
  "care", "careful", "careless", "carry", "case", "cat", "catch", "cave", "center", "century", "certain", "chair", "chance", "change", "character", "charge", "cheap", "cheat", "check",
  "cheese", "chicken", "child", "children", "chocolate", "choice", "choose", "circle", "city", "class", "classroom", "clean", "clear", "clever", "climb", "clock", "close", "cloth", "clothes", "cloud",
  "cloudy", "club", "coal", "coat", "coffee", "cold", "collar", "collect", "college", "color", "comb", "comfortable", "common", "company", "compare", "complete", "computer", "condition", "continue",
  "control", "cook", "cool", "copper", "corner", "correct", "cost", "cotton", "couch", "council", "count", "country", "course", "court", "cousin", "cover", "cow", "coward", "crack",
  "cradle", "crash", "crayon", "crazy", "cream", "create", "creature", "crew", "cricket", "crime", "crop", "cross", "crowd", "crown", "cruel", "cry", "cup", "cupboard", "cure", "curious",
  "curtain", "curve", "cushion", "custom", "cut", "cycle", "dad", "daily", "damage", "dance", "danger", "dangerous", "dare", "dark", "darling", "date", "daughter", "dawn", "dead",
  "deal", "dear", "death", "debt", "decade", "decide", "decision", "deck", "declare", "deep", "deer", "defeat", "defend", "define", "degree", "delay", "delicate", "delicious", "deliver", "demand",
  "department", "depend", "depth", "describe", "desert", "deserve", "design", "desire", "desk", "despair", "destroy", "detail", "detect", "develop", "device", "devil", "diamond", "dictionary", "die", "difference",
  "different", "difficult", "dig", "dinner", "direct", "direction", "dirty", "discover", "discovery", "discuss", "discussion", "disease", "dish", "dismiss", "distance", "distant", "distribute", "district", "divide", "division",
  "doctor", "dog", "doll", "dollar", "donkey", "door", "double", "doubt", "dozen", "drag", "drain", "draw", "drawer", "drawing", "dream", "dress", "drink", "drive",
  "driver", "drop", "drown", "drum", "dry", "duck", "due", "dull", "during", "dust", "duty", "eager", "eagle", "ear", "early", "earn", "earth", "east", "eastern",
  "easy", "eat", "edge", "education", "effect", "effort", "egg", "eight", "either", "elastic", "elder", "elect", "election", "electric", "electricity", "elephant", "eleven", "else", "employ", "empty",
  "enemy", "engine", "engineer", "enjoy", "enough", "enter", "envelope", "environment", "equal", "escape", "especially", "essay", "essential", "even", "evening", "event", "ever", "every", "everyone", "everything",
  "everywhere", "evil", "exact", "examine", "example", "excellent", "except", "exchange", "excited", "excitement", "excuse", "exercise", "exist", "existence", "expect", "expense", "expensive", "experience", "explain", "express",
  "expression", "extra", "eye", "face", "fact", "factory", "fail", "failure", "faint", "fair", "faith", "fall", "false", "fame", "familiar", "family", "famous", "fan", "far", "farm",
  "farmer", "fashion", "fast", "fat", "fate", "father", "fault", "favor", "favorite", "fear", "fearful", "feast", "feather", "feature", "feed", "feel", "feeling", "fellow", "female", "fence",
  "festival", "fever", "few", "field", "fierce", "fight", "figure", "fill", "film", "filter", "fine", "finger", "finish", "fire", "firm", "fish", "fit", "five",
  "flag", "flame", "flash", "flat", "flavor", "flesh", "flight", "float", "flood", "floor", "flour", "flow", "flower", "fly", "fold", "folk", "follow", "food", "fool",
  "foot", "football", "force", "foreign", "forest", "forget", "forgive", "fork", "form", "formal", "former", "forth", "fortune", "forty", "forward", "found", "fountain", "four", "fourth",
  "frame", "free", "freedom", "freeze", "frequent", "fresh", "friend", "friendly", "friendship", "fright", "frighten", "frog", "front", "fruit", "fry", "fuel", "full", "fun", "funeral",
  "funny", "fur", "furniture", "future", "gain", "game", "gap", "garage", "garden", "garlic", "gas", "gate", "gather", "gay", "general", "generous", "gentle", "gentleman", "geography", "germ",
  "gesture", "giant", "gift", "giraffe", "girl", "glad", "glass", "glory", "glove", "glow", "glue", "goat", "god", "gold", "golden", "good", "goodbye",
  "goodness", "goods", "goose", "govern", "government", "grace", "grade", "grain", "grand", "grandchild", "granddaughter", "grandfather", "grandmother", "grandson", "granny", "grape", "grass", "grateful", "grave", "gray",
  "greed", "greedy", "green", "greet", "grey", "grief", "grill", "grind", "grocer", "ground", "group", "grow", "growth", "guard", "guess", "guest", "guide", "guilt", "guilty",
  "gum", "gun", "habit", "hair", "half", "hall", "hammer", "hand", "handful", "handkerchief", "handle", "handsome", "handy", "hang", "happen", "happy", "harbor", "hard", "hardly", "harm",
  "harmful", "harmless", "harmony", "harvest", "hat", "hate", "hatred", "hay", "head", "headache", "heal", "health", "healthy", "heap", "hear", "heart", "heat",
  "heaven", "heavy", "heel", "height", "hello", "helpful", "hen", "herd", "here", "hero", "hers", "herself", "hide", "high", "hill", "him", "himself", "hire",
  "history", "hit", "hobby", "hold", "hole", "holiday", "hollow", "holy", "home", "honest", "honesty", "honey", "honor", "hook", "hope", "hopeful", "hopeless", "horn", "horse",
  "hospital", "host", "hot", "hotel", "hour", "house", "household", "housewife", "however", "huge", "human", "humble", "hunger", "hungry", "hunt", "hunter", "hurry", "hurt", "husband",
  "hut", "ice", "idea", "ideal", "idle", "ill", "imagination", "imagine", "immediate", "important", "impossible", "improve", "improvement", "inch", "include", "income", "increase", "indeed",
  "indoor", "industry", "influence", "inform", "information", "ink", "inn", "innocent", "insect", "inside", "insist", "inspect", "inspector", "install", "instance", "instant", "instead", "instrument", "insult", "insurance",
  "intend", "intention", "interest", "interesting", "international", "interrupt", "introduce", "introduction", "invent", "invention", "inventor", "invite", "iron", "island", "itself", "ivy",
  "jacket", "jam", "jar", "jaw", "jealous", "jealousy", "jeans", "jelly", "jewel", "jewelry", "job", "join", "joint", "joke", "journey", "joy", "judge", "judgment", "juice", "jump",
  "jungle", "jury", "justice", "keep", "keeper", "kettle", "kick", "kid", "kill", "killer", "kilogram", "kilometer", "kind", "kindness", "king", "kingdom", "kiss", "kitchen",
  "kite", "kitten", "knee", "kneel", "knife", "knock", "knot", "knowledge", "labor", "lace", "lack", "ladder", "lady", "lake", "lamb", "lame", "lamp", "land", "landlord",
  "lane", "language", "lantern", "lap", "last", "lately", "later", "latter", "laugh", "laughter", "law", "lawyer", "lay", "lazy", "lead", "leader", "leaf", "league",
  "lean", "leap", "learn", "learner", "leather", "leave", "lecture", "leg", "lend", "length", "lesson", "let", "letter", "level", "liar", "liberty", "library",
  "license", "lid", "lie", "life", "lift", "lightning", "likely", "limb", "lime", "limit", "linen", "lion", "lip", "liquid", "listen", "listener",
  "lively", "liver", "load", "loaf", "loan", "local", "lock", "log", "lonely", "loose", "lord", "lose", "loss", "lost", "lot", "loud",
  "love", "lovely", "lover", "loyal", "loyalty", "luck", "lucky", "luggage", "lump", "lunch", "lung", "machine", "mad", "magazine", "magic", "magician", "magnificent", "maid", "mail",
  "main", "maker", "male", "man", "manage", "manager", "manner", "map", "marble", "march", "mark", "market", "marriage", "marry", "mask", "mass", "master", "match",
  "mate", "material", "mathematics", "matter", "maybe", "meal", "meaning", "meantime", "meanwhile", "measure", "measurement", "meat", "mechanic", "medal", "medicine", "meeting",
  "melt", "member", "memory", "men", "mend", "mention", "merchant", "mercy", "mere", "merry", "message", "metal", "middle", "midnight", "might", "mild", "mile", "milk", "mill", "million",
  "mind", "mine", "mineral", "minister", "mirror", "mischief", "miserable", "misery", "miss", "mistake", "mix", "mixture", "model", "moderate", "modern", "modest", "moment", "monarch", "money",
  "monkey", "month", "monument", "mood", "moon", "moonlight", "moral", "moreover", "morning", "mosquito", "mother", "motion", "motor", "mountain", "mouth", "movement",
  "movie", "mud", "multiplication", "murder", "murderer", "muscle", "music", "musical", "musician", "mustard", "myself", "mystery", "nail", "narrow", "nation", "national",
  "native", "natural", "nature", "nearby", "nearly", "neat", "necessary", "neck", "necklace", "needle", "neglect", "neighbor", "neighborhood", "neither", "nephew", "nest", "never",
  "nevertheless", "news", "newspaper", "next", "nice", "niece", "night", "nightmare", "nine", "noble", "nobody", "nod", "noise", "noisy", "none", "nonsense", "noon", "nor",
  "north", "northern", "note", "notebook", "nothing", "notice", "novel", "novelist", "nowadays", "nowhere", "nuisance", "nurse", "nursery", "nut", "oat", "obedient",
  "obey", "object", "observation", "observe", "obtain", "obvious", "occasion", "ocean", "o'clock", "odd", "off", "offend", "offense", "offer", "office", "officer", "official", "often",
  "old-fashioned", "olive", "omission", "omit", "once", "onion", "onset", "onto", "opening", "opera", "operate", "operation", "opinion", "opponent", "opportunity",
  "oppose", "opposite", "oppress", "optics", "option", "orange", "orbit", "orchard", "order", "ordinary", "organ", "organization", "organize", "origin", "original", "ornament", "orphan", "otherwise",
  "ought", "ours", "ourselves", "outdoor", "outer", "outline", "outside", "oven", "overcoat", "overcome", "overhead", "overlook", "overseas", "owe", "owl", "owner", "ox", "oxygen", "oyster", "pace", "pack", "package",
  "packet", "pad", "page", "pain", "painful", "paint", "painter", "painting", "pair", "palace", "pale", "palm", "panel", "panic", "paper", "parade", "paragraph", "parallel", "pardon", "parent", "park", "parliament",
  "particular", "partly", "partner", "party", "passage", "passenger", "passion", "passive",
  "paste", "pasture", "pat", "path", "patience", "patient", "patriot", "patriotic", "pattern", "pause", "paw", "payment", "peace", "peaceful", "peach", "peak", "pear", "pebble",
  "peculiar", "pedal", "peel", "peep", "pen", "pencil", "penny", "pepper", "per", "perfect", "perform", "performance", "performer", "perfume", "perhaps", "period", "permanent", "permission", "permit",
  "personal", "persuade", "pet", "petrol", "pharmacy", "photo", "photograph", "photographer", "photography", "phrase", "physical", "piano", "pick", "nicnic", "picture", "piece", "pig", "pigeon", "pile",
  "pill", "pillar", "pillow", "pilot", "pinch", "pine", "pink", "pint", "pipe", "pirate", "piston", "pit", "pity", "plain", "plane", "planet", "plank",
  "plaster", "plastic", "plate", "platform", "play", "player", "playground", "playmate", "pleasant", "please", "pleased", "pleasure", "plenty", "plow", "plug", "plum", "plural", "plus", "pocket",
  "poem", "poet", "poetry", "poison", "poisonous", "pole", "police", "policeman", "polish", "polite", "political", "politician", "politics", "pond", "pony", "pool", "popular", "population",
  "porch", "pork", "portion", "portrait", "positive", "possess", "possession", "possibility", "possible", "possibly", "postage", "postcard", "poster", "postman", "postpone", "pot", "potato",
  "pottery", "pound", "pour", "poverty", "powder", "powerful", "practical", "practice", "practise", "praise", "pray", "prayer", "preach", "preacher", "precious", "prefer", "preference", "pregnant",
  "prejudice", "prepare", "presence", "preserve", "president", "pressure", "pretend", "pretty", "prevent", "prevention", "previous", "prey", "price", "prick", "pride", "priest", "prince", "princess",
  "principal", "principle", "printer", "prison", "prisoner", "private", "prize", "probable", "probably", "problem", "process", "procession", "produce", "producer", "product", "production", "profession", "professor", "profit",
  "program", "progress", "project", "promise", "pronoun", "pronounce", "pronunciation", "proof", "property", "proposal", "propose", "protect", "protection", "protest", "proud", "prove", "proverb", "province",
  "provision", "public", "publish", "publisher", "pudding", "puddle", "pulley", "pump", "pumpkin", "punch", "punish", "punishment", "pupil", "puppet", "puppy", "purchase", "pure", "purple",
  "purse", "push", "puzzle", "pyramid", "quack", "qualification", "qualify", "quality", "quantity", "quarrel", "quarter", "queen", "queer", "question", "quick", "quiet", "quill", "quilt", "quite",
  "quiz", "rabbit", "racial", "radium", "rag", "rail", "railway", "rain", "rainbow", "rainy", "rake", "ram", "rapid", "rare", "rat", "rate", "rather",
  "raw", "ray", "razor", "reach", "reader", "reading", "ready", "realize", "really", "rear", "reason", "reasonable", "rebel", "rebellion", "recall", "receipt", "receiver",
  "recently", "reception", "recognize", "record", "recorder", "recover", "recovery", "reduce", "reduction", "reed", "reef", "refer", "reference", "refuse", "regard", "regret", "regular",
  "reject", "rejoice", "relate", "relation", "relationship", "relative", "relax", "release", "relief", "relieve", "religion", "religious", "remains", "remark", "remarkable", "remember", "remind", "remove",
  "rent", "repeat", "repetition", "replace", "reply", "reporter", "represent", "representative", "republic", "reputation", "request", "requirement", "rescue", "resemble", "reserve", "resign",
  "resist", "resistance", "respect", "respectful", "responsible", "responsibility", "restaurant", "result", "retail", "retain", "retire", "reveal", "revenge", "reverse", "review", "revolution", "reward", "rhythm",
  "rib", "ribbon", "rice", "rich", "rid", "riddle", "rider", "ridge", "rifle", "rigid", "ring", "ripe", "rise", "risk", "rival", "river", "road", "roar",
  "roast", "rob", "robber", "robbery", "rocket", "rod", "roll", "roller", "roof", "root", "rope", "rose", "rot", "rotten", "rough", "route", "row",
  "royal", "rub", "rubber", "rubbish", "rude", "rug", "ruin", "ruler", "rumor", "runner", "rural", "rush", "rust", "sack", "sacred", "sadness",
  "safety", "sail", "sailing", "sailor", "sake", "salad", "salary", "salesman", "salt", "salty", "salute", "sample", "sand", "sandwich", "sandy", "sane",
  "satisfaction", "satisfy", "sauce", "saucer", "sausage", "savage", "savings", "saw", "saying", "scarce", "scarcely", "scare", "scarf", "scatter", "scene", "scenery", "scent",
  "schoolboy", "schoolgirl", "schoolmaster", "science", "scientific", "scientist", "scissors", "scold", "score", "scorn", "scout", "scrape", "scratch", "scream", "screw", "script", "scrub", "sea",
  "seal", "search", "season", "seat", "second", "secret", "secretary", "section", "secure", "security", "seed", "seek", "seem", "seize", "seldom", "selection", "self", "selfish",
  "seller", "sender", "sense", "sensible", "sensitive", "separate", "separation", "septum", "serious", "servant", "service", "settle", "settlement", "settler", "seven",
  "several", "severe", "sew", "sewing", "sex", "shade", "shadow", "shady", "shake", "shall", "shallow", "shame", "shampoo", "shape", "share", "shark", "sharp", "shave", "shear",
  "sheep", "sheet", "shelf", "shell", "shelter", "shield", "shine", "shiny", "ship", "shirt", "shiver", "shock", "shoe", "shoot", "shopkeeper", "shopping", "shore",
  "shortage", "shortly", "shot", "shoulder", "shout", "shovel", "shower", "shrimp", "shrink", "shrub", "shut", "shutter", "shy", "sickness", "sidewalk", "sigh",
  "sight", "signal", "signature", "significance", "significant", "silence", "silent", "silk", "silly", "silver", "similar", "simple", "simplicity", "simply", "since", "sincere", "singer", "single",
  "sink", "sir", "sister", "site", "situation", "size", "sketch", "skilled", "skin", "skirt", "sky", "slave", "slavery", "sleepy", "sleeve", "slice",
  "slight", "slightly", "slim", "slipper", "slippery", "slope", "slowly", "slum", "sly", "small", "smart", "smash", "smell", "smile", "smoke", "smooth", "snake",
  "snap", "sneeze", "snowy", "soap", "sob", "sober", "social", "society", "sock", "softly", "soil", "soldier", "solemn", "solid", "solution", "solve",
  "somebody", "somehow", "someone", "sometime", "sometimes", "somewhat", "somewhere", "song", "soon", "sore", "sorrow", "sorry", "sort", "soul", "soup", "sour",
  "source", "southern", "sow", "spade", "spare", "spark", "sparrow", "speaker", "spear", "species", "specific", "specimen", "spectacles", "speech", "spelling", "spend", "spill", "spin",
  "spirit", "spit", "spite", "splendid", "sponge", "spoon", "sport", "spread", "spring", "spy", "square", "squeeze", "squirrel",
  "stable", "stack", "staff", "stage", "stain", "stair", "staircase", "stake", "stale", "stall", "stamp", "standard", "star", "stare", "statement", "stationery",
  "statue", "steady", "steal", "steam", "steel", "steep", "steer", "stem", "steward", "sticky", "stiff", "sting", "stir", "stitch", "stocking",
  "stomach", "stone", "stony", "stool", "stoop", "stoppage", "store", "storey", "stormy", "story", "stout", "stove", "straight", "strain", "stranger", "strap", "straw",
  "strawberry", "stream", "timetable", "tin", "tiny", "tire", "tired", "title", "toad", "toast", "tobacco",
  "today", "toe", "together", "toilet", "token", "tomato", "tomb", "tomorrow", "ton", "tone", "tongue", "tonight", "toothbrush", "top", "torch", "torrent",
  "torture", "touch", "tough", "tourist", "towards", "towel", "tower", "town", "trace", "tractor", "trader", "tradition", "traditional", "traffic",
  "tragedy", "trail", "trainer", "training", "tram", "translate", "translation", "translator", "transparent", "traveler", "tray", "treasure", "treat", "treatment", "treaty", "tremble",
  "triangle", "tribe", "trifle", "trim", "triumph", "troop", "trousers", "truck", "trumpet", "trunk", "truthful", "tube", "tune", "tunnel", "turkey", "turning", "turnip", "twice",
  "twin", "twist", "typewriter", "typical", "umbrella", "uncle", "underground", "underline",
  "understanding", "underwear", "undress", "unfortunate", "unfortunately", "uniform", "union", "unit", "unite", "unity", "universal", "universe", "university", "unkind", "unknown", "unless", "unlike", "unlikely", "unload",
  "unlock", "unlucky", "unnecessary", "unpleasant", "unsatisfactory", "unstable", "unsuitable", "untidy", "until", "unto", "unusual", "unwilling", "upon", "upper", "upright", "upset", "upside", "upstairs", "upward",
  "urgent", "used", "useful", "useless", "user", "usual", "usually", "vacant", "vacation", "vain", "valley", "valuable", "value", "vanish", "vapor", "variety",
  "varnish", "vase", "veal", "vegetable", "vehicle", "veil", "vein", "velocity", "velvet", "venture", "verb", "verdict", "verge", "verse", "version", "vessel", "vest",
  "veto", "vex", "vibrate", "vibration", "vicar", "victim", "victor", "victory", "vide", "view", "vigil", "vigilant", "vigor", "vigorous", "villa", "villager",
  "villain", "vinegar", "violate", "violence", "violent", "violet", "violin", "virgin", "virtue", "virus", "visible", "vision", "visitor", "visor", "vital",
  "vitamin", "vivid", "vocabulary", "vocal", "void", "volcano", "volley", "volt", "voltage", "volume", "voluntary", "volunteer", "voter", "vow", "voyage", "vulgar", "vulture", "wade",
  "wafer", "waffle", "wager", "wagon", "waist", "waiter", "waiting", "waitress", "waken", "walker", "walking", "wall", "wallet", "walnut", "wander",
  "wardrobe", "warmth", "warning", "warrant", "warrior", "washer", "washing", "wasp", "wasteful", "watcher", "watchmaker", "waterfall", "waterproof", "wave", "wedding",
  "wedge", "weed", "weekday", "weekend", "weekly", "weep", "weigh", "welfare", "western", "wet", "whale", "whatever", "wheat", "wheelbarrow", "whenever", "whereas", "whereby", "wherever",
  "whether", "whichever", "whiskey", "whisper", "whistle", "whoever", "wholesome", "wholly", "whichever", "wicked", "widely", "widen", "widow", "widower", "width", "wife", "wig",
  "wilderness", "willingness", "willow", "window", "windy", "winner", "winter", "wipe", "wire", "wisdom", "witch", "withdrawal", "within", "without",
  "witness", "wolf", "woman", "womb", "wonderful", "wooden", "woodpecker", "woolen", "worker", "working", "workman", "workshop", "world", "worry",
  "worship", "worst", "worthless", "worthy", "wound", "wreath", "wreck", "wrist", "writer", "wrong", "yard", "yarn", "yawn", "yearly",
  "yeast", "yesterday", "yield", "yolk", "young", "yours", "yourself", "yourselves", "youth", "zeal", "zebra", "zero", "zinc", "zone"
];

export function getPredictions(prefix, limit = 3) {
  if (!prefix) {
    // Return standard top common words
    return ["the", "you", "and"].slice(0, limit);
  }
  
  const lowerPrefix = prefix.toLowerCase();
  
  // Find words starting with the prefix
  const matches = [];
  for (const word of words) {
    if (word.toLowerCase().startsWith(lowerPrefix)) {
      matches.push(word);
      if (matches.length >= limit) {
        break;
      }
    }
  }
  
  // If we don't have enough matches, fallback to words containing the prefix
  if (matches.length < limit) {
    for (const word of words) {
      if (word.toLowerCase().includes(lowerPrefix) && !matches.includes(word)) {
        matches.push(word);
        if (matches.length >= limit) {
          break;
        }
      }
    }
  }
  
  // If still not enough, pad with standard suggestions
  const fallbacks = ["the", "and", "to", "you", "for", "that", "this", "with", "have"];
  let fallbackIdx = 0;
  while (matches.length < limit && fallbackIdx < fallbacks.length) {
    const word = fallbacks[fallbackIdx++];
    if (!matches.includes(word)) {
      matches.push(word);
    }
  }
  
  return matches.slice(0, limit);
}
