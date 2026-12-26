/**
 * Plan L2: the diet library. Meal times of an Indian day, food tips (to keep
 * away from, or to have more of), and starting plans a doctor changes to suit
 * the patient. Every line has a Hindi version.
 */

export type MealSlot =
  | "early_morning"
  | "breakfast"
  | "mid_morning"
  | "lunch"
  | "evening"
  | "dinner"
  | "bedtime";

export type FoodType = "veg" | "egg" | "nonveg";

export const MEAL_SLOTS: {
  key: MealSlot;
  label: string;
  labelHi: string;
  time: string;
}[] = [
  {
    key: "early_morning",
    label: "Early morning",
    labelHi: "सुबह जल्दी",
    time: "06:30",
  },
  { key: "breakfast", label: "Breakfast", labelHi: "नाश्ता", time: "08:00" },
  {
    key: "mid_morning",
    label: "Mid-morning",
    labelHi: "दोपहर से पहले",
    time: "11:00",
  },
  { key: "lunch", label: "Lunch", labelHi: "दोपहर का खाना", time: "13:30" },
  {
    key: "evening",
    label: "Evening snack",
    labelHi: "शाम का नाश्ता",
    time: "17:00",
  },
  { key: "dinner", label: "Dinner", labelHi: "रात का खाना", time: "20:00" },
  { key: "bedtime", label: "Bedtime", labelHi: "सोने से पहले", time: "22:00" },
];

export const FOOD_TYPES: { key: FoodType; label: string; labelHi: string }[] = [
  { key: "veg", label: "Vegetarian", labelHi: "शाकाहारी" },
  { key: "egg", label: "Vegetarian with eggs", labelHi: "अंडे के साथ शाकाहारी" },
  { key: "nonveg", label: "Non-vegetarian", labelHi: "मांसाहारी" },
];

/** The groups on the patient's daily plate check. */
export const PLATE_GROUPS: {
  key: "veg" | "protein" | "grain" | "curd" | "fruit";
  label: string;
  labelHi: string;
  hint: string;
  hintHi: string;
}[] = [
  {
    key: "veg",
    label: "Vegetables",
    labelHi: "सब्ज़ियाँ",
    hint: "Half the plate",
    hintHi: "आधी थाली",
  },
  {
    key: "protein",
    label: "Dal, paneer, egg or meat",
    labelHi: "दाल, पनीर, अंडा या मांस",
    hint: "A quarter",
    hintHi: "एक चौथाई",
  },
  {
    key: "grain",
    label: "Roti or rice",
    labelHi: "रोटी या चावल",
    hint: "A quarter",
    hintHi: "एक चौथाई",
  },
  {
    key: "curd",
    label: "Curd or buttermilk",
    labelHi: "दही या छाछ",
    hint: "On the side",
    hintHi: "साथ में",
  },
  {
    key: "fruit",
    label: "A fruit",
    labelHi: "एक फल",
    hint: "On the side",
    hintHi: "साथ में",
  },
];

export type PlateGroup = (typeof PLATE_GROUPS)[number]["key"];

export type FoodTip = {
  key: string;
  kind: "avoid" | "enjoy";
  label: string;
  labelHi: string;
};

export const FOOD_TIPS: FoodTip[] = [
  // keep away from
  {
    key: "sugar_sweets",
    kind: "avoid",
    label: "Sugar, sweets and mithai",
    labelHi: "चीनी, मिठाई",
  },
  {
    key: "sugary_drinks",
    kind: "avoid",
    label: "Soft drinks and packed juices",
    labelHi: "कोल्ड ड्रिंक और पैक वाले जूस",
  },
  {
    key: "fried_snacks",
    kind: "avoid",
    label: "Fried snacks: samosa, pakora, puri",
    labelHi: "तली चीज़ें: समोसा, पकौड़ा, पूरी",
  },
  {
    key: "extra_salt",
    kind: "avoid",
    label: "Extra salt at the table",
    labelHi: "खाने में ऊपर से नमक",
  },
  {
    key: "pickles_papad",
    kind: "avoid",
    label: "Pickles and papad",
    labelHi: "अचार और पापड़",
  },
  {
    key: "packaged_food",
    kind: "avoid",
    label: "Chips, namkeen and instant noodles",
    labelHi: "चिप्स, नमकीन, इंस्टेंट नूडल्स",
  },
  {
    key: "maida",
    kind: "avoid",
    label: "White bread, maida and bakery items",
    labelHi: "मैदा, सफ़ेद ब्रेड, बेकरी की चीज़ें",
  },
  {
    key: "red_meat",
    kind: "avoid",
    label: "Red meat and processed meat",
    labelHi: "लाल मांस और प्रोसेस्ड मीट",
  },
  {
    key: "ghee_butter_excess",
    kind: "avoid",
    label: "Extra ghee, butter and cream",
    labelHi: "ज़्यादा घी, मक्खन, मलाई",
  },
  {
    key: "tea_coffee",
    kind: "avoid",
    label: "More than 2 cups of tea or coffee",
    labelHi: "दिन में 2 कप से ज़्यादा चाय या कॉफ़ी",
  },
  {
    key: "tea_with_meals",
    kind: "avoid",
    label: "Tea or coffee with meals",
    labelHi: "खाने के साथ चाय या कॉफ़ी",
  },
  {
    key: "spicy_food",
    kind: "avoid",
    label: "Very spicy or oily food",
    labelHi: "बहुत तीखा या तैलीय खाना",
  },
  {
    key: "late_dinner",
    kind: "avoid",
    label: "Eating late at night",
    labelHi: "देर रात खाना",
  },
  { key: "alcohol", kind: "avoid", label: "Alcohol", labelHi: "शराब" },
  {
    key: "raw_papaya",
    kind: "avoid",
    label: "Raw papaya",
    labelHi: "कच्चा पपीता",
  },
  {
    key: "street_food",
    kind: "avoid",
    label: "Street food and cut fruit from outside",
    labelHi: "बाहर का खाना और कटे हुए फल",
  },
  {
    key: "hard_food",
    kind: "avoid",
    label: "Hard, dry or very chewy food",
    labelHi: "सख़्त, सूखा या चबाने में मुश्किल खाना",
  },
  // have more of
  {
    key: "leafy_greens",
    kind: "enjoy",
    label: "Leafy greens: palak, methi, sarson",
    labelHi: "हरी पत्तेदार सब्ज़ियाँ: पालक, मेथी, सरसों",
  },
  {
    key: "whole_grains",
    kind: "enjoy",
    label: "Whole grains: atta, ragi, bajra, jowar",
    labelHi: "साबुत अनाज: आटा, रागी, बाजरा, ज्वार",
  },
  {
    key: "dal_pulses",
    kind: "enjoy",
    label: "Dal, chana, rajma and sprouts",
    labelHi: "दाल, चना, राजमा, अंकुरित अनाज",
  },
  {
    key: "fruits",
    kind: "enjoy",
    label: "Whole fruit instead of juice",
    labelHi: "जूस की जगह साबुत फल",
  },
  {
    key: "curd",
    kind: "enjoy",
    label: "Curd and buttermilk",
    labelHi: "दही और छाछ",
  },
  {
    key: "nuts_seeds",
    kind: "enjoy",
    label: "A small handful of nuts and seeds",
    labelHi: "थोड़े मेवे और बीज",
  },
  {
    key: "salad",
    kind: "enjoy",
    label: "A bowl of salad before lunch and dinner",
    labelHi: "दोपहर और रात के खाने से पहले एक कटोरी सलाद",
  },
  {
    key: "vitamin_c",
    kind: "enjoy",
    label: "Lemon, amla or orange with meals",
    labelHi: "खाने के साथ नींबू, आंवला या संतरा",
  },
  {
    key: "jaggery_dates",
    kind: "enjoy",
    label: "A little jaggery, dates and roasted chana",
    labelHi: "थोड़ा गुड़, खजूर और भुना चना",
  },
  {
    key: "milk",
    kind: "enjoy",
    label: "Milk, paneer or curd every day",
    labelHi: "रोज़ दूध, पनीर या दही",
  },
  {
    key: "soft_foods",
    kind: "enjoy",
    label: "Soft foods: khichdi, dalia, idli, curd rice",
    labelHi: "नरम खाना: खिचड़ी, दलिया, इडली, दही-चावल",
  },
  {
    key: "small_meals",
    kind: "enjoy",
    label: "Small meals every 3 hours",
    labelHi: "हर 3 घंटे में थोड़ा-थोड़ा खाना",
  },
];

type TemplateMeal = {
  slot: MealSlot;
  time?: string;
  veg: string;
  vegHi: string;
  /** Used for egg and non-vegetarian plans when given. */
  nonveg?: string;
  nonvegHi?: string;
};

export type DietTemplate = {
  key: string;
  title: string;
  titleHi: string;
  weeks: number;
  waterGlasses: number;
  avoid: string[];
  enjoy: string[];
  meals: TemplateMeal[];
  note: string;
  noteHi: string;
};

export const DIET_TEMPLATES: DietTemplate[] = [
  {
    key: "diabetes",
    title: "Diabetes-friendly meals",
    titleHi: "मधुमेह के लिए भोजन",
    weeks: 8,
    waterGlasses: 8,
    avoid: [
      "sugar_sweets",
      "sugary_drinks",
      "maida",
      "fried_snacks",
      "packaged_food",
    ],
    enjoy: ["whole_grains", "salad", "dal_pulses", "fruits", "small_meals"],
    meals: [
      {
        slot: "early_morning",
        veg: "Warm water with 1 tsp soaked methi seeds",
        vegHi: "गुनगुना पानी और 1 चम्मच भीगे मेथी दाने",
      },
      {
        slot: "breakfast",
        veg: "Vegetable poha or 2 besan chilla with mint chutney, tea without sugar",
        vegHi:
          "सब्ज़ी वाला पोहा या 2 बेसन चीला पुदीने की चटनी के साथ, बिना चीनी की चाय",
        nonveg:
          "2-egg vegetable omelette with 1 multigrain roti, tea without sugar",
        nonvegHi: "2 अंडे का सब्ज़ी ऑमलेट और 1 मल्टीग्रेन रोटी, बिना चीनी की चाय",
      },
      {
        slot: "mid_morning",
        veg: "1 guava or apple, or a handful of roasted chana",
        vegHi: "1 अमरूद या सेब, या मुट्ठी भर भुना चना",
      },
      {
        slot: "lunch",
        veg: "Salad first, then 2 roti (atta or millet), 1 bowl dal, 1 bowl green sabzi, curd",
        vegHi:
          "पहले सलाद, फिर 2 रोटी (आटा या बाजरा), 1 कटोरी दाल, 1 कटोरी हरी सब्ज़ी, दही",
        nonveg:
          "Salad first, then 2 roti, chicken or fish curry with little oil, green sabzi, curd",
        nonvegHi: "पहले सलाद, फिर 2 रोटी, कम तेल में चिकन या मछली, हरी सब्ज़ी, दही",
      },
      {
        slot: "evening",
        veg: "Buttermilk or tea without sugar, with sprouts chaat",
        vegHi: "छाछ या बिना चीनी की चाय, अंकुरित चाट के साथ",
      },
      {
        slot: "dinner",
        veg: "1–2 roti or a small bowl of brown rice, dal or paneer, plenty of sabzi",
        vegHi: "1–2 रोटी या छोटी कटोरी ब्राउन राइस, दाल या पनीर, भरपूर सब्ज़ी",
        nonveg: "1–2 roti, grilled fish or chicken, plenty of sabzi",
        nonvegHi: "1–2 रोटी, भुनी मछली या चिकन, भरपूर सब्ज़ी",
      },
      {
        slot: "bedtime",
        veg: "Half a cup of warm milk without sugar, if hungry",
        vegHi: "भूख लगे तो आधा कप बिना चीनी का गुनगुना दूध",
      },
    ],
    note: "Eat at the same times each day and don't skip meals. Fill half the plate with vegetables. Check your sugar as your doctor advised.",
    noteHi:
      "रोज़ एक ही समय पर खाएँ और कोई खाना न छोड़ें। आधी थाली सब्ज़ियों से भरें। डॉक्टर के बताए अनुसार शुगर जाँचते रहें।",
  },
  {
    key: "low_salt_bp",
    title: "Low salt for blood pressure",
    titleHi: "बीपी के लिए कम नमक",
    weeks: 8,
    waterGlasses: 8,
    avoid: [
      "extra_salt",
      "pickles_papad",
      "packaged_food",
      "fried_snacks",
      "alcohol",
    ],
    enjoy: ["fruits", "leafy_greens", "curd", "dal_pulses", "salad"],
    meals: [
      {
        slot: "breakfast",
        veg: "Oats or dalia with milk and fruit, or 2 idli with sambar made with little salt",
        vegHi: "दूध और फल के साथ ओट्स या दलिया, या कम नमक वाले सांभर के साथ 2 इडली",
        nonveg: "2 boiled eggs (one with yolk) with 1 roti and fruit",
        nonvegHi: "2 उबले अंडे (एक पीले भाग के साथ), 1 रोटी और फल",
      },
      {
        slot: "mid_morning",
        veg: "1 banana or orange, or a glass of coconut water",
        vegHi: "1 केला या संतरा, या एक गिलास नारियल पानी",
      },
      {
        slot: "lunch",
        veg: "2 roti, dal, sabzi cooked with little salt, curd, salad with lemon instead of salt",
        vegHi: "2 रोटी, दाल, कम नमक की सब्ज़ी, दही, नमक की जगह नींबू वाला सलाद",
        nonveg:
          "2 roti, fish or chicken curry with little salt, sabzi, curd, salad with lemon",
        nonvegHi: "2 रोटी, कम नमक में मछली या चिकन, सब्ज़ी, दही, नींबू वाला सलाद",
      },
      {
        slot: "evening",
        veg: "Roasted makhana without salt, with tea",
        vegHi: "बिना नमक के भुने मखाने, चाय के साथ",
      },
      {
        slot: "dinner",
        veg: "Moong dal khichdi, or 2 roti with lauki or tori sabzi",
        vegHi: "मूंग दाल खिचड़ी, या लौकी या तोरी की सब्ज़ी के साथ 2 रोटी",
        nonveg: "2 roti with grilled fish or chicken and sabzi, little salt",
        nonvegHi: "2 रोटी, भुनी मछली या चिकन और सब्ज़ी, कम नमक",
      },
    ],
    note: "Use about half a teaspoon of salt a day in all your cooking. Add taste with lemon, herbs and spices. Packaged food is full of hidden salt.",
    noteHi:
      "पूरे दिन के खाने में लगभग आधा चम्मच नमक ही डालें। स्वाद के लिए नींबू, हरे पत्ते और मसाले डालें। पैकेट वाले खाने में छिपा हुआ नमक बहुत होता है।",
  },
  {
    key: "weight_loss",
    title: "Weight loss",
    titleHi: "वज़न घटाने के लिए",
    weeks: 12,
    waterGlasses: 10,
    avoid: [
      "sugar_sweets",
      "sugary_drinks",
      "fried_snacks",
      "maida",
      "late_dinner",
    ],
    enjoy: ["salad", "dal_pulses", "whole_grains", "curd", "fruits"],
    meals: [
      {
        slot: "early_morning",
        veg: "A glass of warm water with lemon",
        vegHi: "एक गिलास गुनगुना पानी नींबू के साथ",
      },
      {
        slot: "breakfast",
        veg: "Moong dal chilla with vegetables or vegetable upma, tea without sugar",
        vegHi: "सब्ज़ियों वाला मूंग दाल चीला या सब्ज़ी उपमा, बिना चीनी की चाय",
        nonveg: "2-egg bhurji with vegetables and 1 roti, tea without sugar",
        nonvegHi: "सब्ज़ियों वाली 2 अंडे की भुर्जी और 1 रोटी, बिना चीनी की चाय",
      },
      {
        slot: "mid_morning",
        veg: "1 fruit: apple, papaya or guava",
        vegHi: "1 फल: सेब, पपीता या अमरूद",
      },
      {
        slot: "lunch",
        veg: "Salad first, then 2 roti, dal, sabzi and curd",
        vegHi: "पहले सलाद, फिर 2 रोटी, दाल, सब्ज़ी और दही",
        nonveg:
          "Salad first, then 1 roti, chicken curry with little oil, sabzi",
        nonvegHi: "पहले सलाद, फिर 1 रोटी, कम तेल में चिकन, सब्ज़ी",
      },
      {
        slot: "evening",
        veg: "Green tea or buttermilk with roasted chana",
        vegHi: "भुने चने के साथ ग्रीन टी या छाछ",
      },
      {
        slot: "dinner",
        time: "19:30",
        veg: "Vegetable soup, then paneer or dal with sabzi and 1 roti",
        vegHi: "सब्ज़ियों का सूप, फिर पनीर या दाल, सब्ज़ी और 1 रोटी",
        nonveg:
          "Vegetable soup, then grilled chicken or fish with sautéed vegetables",
        nonvegHi: "सब्ज़ियों का सूप, फिर भुना चिकन या मछली और हल्की भुनी सब्ज़ियाँ",
      },
    ],
    note: "Aim to lose about half a kilo a week. Eat dinner 2 to 3 hours before bed, walk for 30 minutes a day, and weigh yourself once a week at the same time.",
    noteHi:
      "हर हफ़्ते लगभग आधा किलो वज़न कम करने का लक्ष्य रखें। सोने से 2–3 घंटे पहले रात का खाना खाएँ, रोज़ 30 मिनट चलें, और हफ़्ते में एक बार एक ही समय पर वज़न लें।",
  },
  {
    key: "heart_healthy",
    title: "Heart-healthy meals",
    titleHi: "दिल के लिए अच्छा भोजन",
    weeks: 12,
    waterGlasses: 8,
    avoid: [
      "ghee_butter_excess",
      "fried_snacks",
      "red_meat",
      "extra_salt",
      "packaged_food",
    ],
    enjoy: [
      "whole_grains",
      "nuts_seeds",
      "fruits",
      "leafy_greens",
      "dal_pulses",
    ],
    meals: [
      {
        slot: "breakfast",
        veg: "Oats porridge or oats upma with a few nuts, and 1 fruit",
        vegHi: "कुछ मेवों के साथ ओट्स दलिया या ओट्स उपमा, और 1 फल",
        nonveg: "Omelette of 2 egg whites with vegetables and 1 roti, 1 fruit",
        nonvegHi: "2 अंडों की सफ़ेदी का सब्ज़ी ऑमलेट और 1 रोटी, 1 फल",
      },
      {
        slot: "mid_morning",
        veg: "A small handful of almonds or walnuts",
        vegHi: "थोड़े बादाम या अखरोट",
      },
      {
        slot: "lunch",
        veg: "2 millet roti, rajma or chana, sabzi in mustard or groundnut oil, salad",
        vegHi:
          "2 बाजरा/ज्वार रोटी, राजमा या चना, सरसों या मूंगफली के तेल में सब्ज़ी, सलाद",
        nonveg: "2 roti, fish curry with little oil, sabzi and salad",
        nonvegHi: "2 रोटी, कम तेल में मछली, सब्ज़ी और सलाद",
      },
      {
        slot: "evening",
        veg: "Sprouts salad with tea",
        vegHi: "चाय के साथ अंकुरित सलाद",
      },
      {
        slot: "dinner",
        veg: "Vegetable khichdi with curd, or 2 roti with dal and sabzi",
        vegHi: "दही के साथ सब्ज़ी खिचड़ी, या दाल-सब्ज़ी के साथ 2 रोटी",
        nonveg: "2 roti with grilled fish and sabzi",
        nonvegHi: "भुनी मछली और सब्ज़ी के साथ 2 रोटी",
      },
    ],
    note: "Use 3 to 4 teaspoons of oil a day in all, and change between mustard, groundnut and rice bran oil. Fish twice a week is good if you eat it.",
    noteHi:
      "पूरे दिन में 3–4 चम्मच तेल ही इस्तेमाल करें, और सरसों, मूंगफली और राइस ब्रान तेल बदलते रहें। अगर मछली खाते हैं तो हफ़्ते में दो बार अच्छी है।",
  },
  {
    key: "pregnancy",
    title: "Pregnancy nutrition",
    titleHi: "गर्भावस्था में पोषण",
    weeks: 12,
    waterGlasses: 10,
    avoid: [
      "alcohol",
      "raw_papaya",
      "street_food",
      "tea_coffee",
      "packaged_food",
    ],
    enjoy: ["milk", "leafy_greens", "dal_pulses", "fruits", "nuts_seeds"],
    meals: [
      {
        slot: "early_morning",
        veg: "A few soaked almonds and a glass of milk",
        vegHi: "कुछ भीगे बादाम और एक गिलास दूध",
      },
      {
        slot: "breakfast",
        veg: "Vegetable paratha with little oil and curd, or poha with peanuts",
        vegHi: "कम तेल का सब्ज़ी पराठा और दही, या मूंगफली वाला पोहा",
        nonveg: "2 well-boiled eggs with toast and a fruit",
        nonvegHi: "2 अच्छे से उबले अंडे, टोस्ट और एक फल",
      },
      {
        slot: "mid_morning",
        veg: "1 fruit and a glass of coconut water",
        vegHi: "1 फल और एक गिलास नारियल पानी",
      },
      {
        slot: "lunch",
        veg: "Rice or 2 roti, dal, green leafy sabzi, curd and salad",
        vegHi: "चावल या 2 रोटी, दाल, हरी पत्तेदार सब्ज़ी, दही और सलाद",
        nonveg:
          "Rice or 2 roti, well-cooked chicken or fish, green sabzi, curd",
        nonvegHi: "चावल या 2 रोटी, अच्छे से पका चिकन या मछली, हरी सब्ज़ी, दही",
      },
      {
        slot: "evening",
        veg: "Roasted chana with a little jaggery, or sprouts chaat, and milk",
        vegHi: "थोड़े गुड़ के साथ भुना चना, या अंकुरित चाट, और दूध",
      },
      {
        slot: "dinner",
        veg: "2 roti, paneer or dal, and sabzi",
        vegHi: "2 रोटी, पनीर या दाल, और सब्ज़ी",
        nonveg: "2 roti, egg curry or chicken, and sabzi",
        nonvegHi: "2 रोटी, अंडा करी या चिकन, और सब्ज़ी",
      },
      {
        slot: "bedtime",
        veg: "A glass of warm milk",
        vegHi: "एक गिलास गुनगुना दूध",
      },
    ],
    note: "If you feel sick, eat small meals often. Take your iron, calcium and folic acid tablets as your doctor advised. Eggs, meat and fish must be well cooked.",
    noteHi:
      "जी मिचलाए तो थोड़ा-थोड़ा कई बार खाएँ। डॉक्टर के बताए अनुसार आयरन, कैल्शियम और फ़ोलिक एसिड की गोलियाँ लें। अंडे, मांस और मछली अच्छी तरह पके हों।",
  },
  {
    key: "iron_rich",
    title: "Iron-rich meals for anaemia",
    titleHi: "खून की कमी के लिए आयरन वाला भोजन",
    weeks: 12,
    waterGlasses: 8,
    avoid: ["tea_with_meals", "tea_coffee", "packaged_food"],
    enjoy: [
      "leafy_greens",
      "vitamin_c",
      "jaggery_dates",
      "dal_pulses",
      "whole_grains",
    ],
    meals: [
      {
        slot: "early_morning",
        veg: "A few soaked raisins and 2 dates",
        vegHi: "कुछ भीगी किशमिश और 2 खजूर",
      },
      {
        slot: "breakfast",
        veg: "Ragi dosa or bajra roti with palak, and an orange or amla",
        vegHi: "पालक के साथ रागी डोसा या बाजरा रोटी, और एक संतरा या आंवला",
        nonveg: "Egg bhurji with palak and 1 roti, and an orange",
        nonvegHi: "पालक वाली अंडा भुर्जी और 1 रोटी, और एक संतरा",
      },
      {
        slot: "mid_morning",
        veg: "Roasted chana with a little jaggery",
        vegHi: "थोड़े गुड़ के साथ भुना चना",
      },
      {
        slot: "lunch",
        veg: "2 roti, rajma or chole, palak or methi sabzi, salad with lemon",
        vegHi: "2 रोटी, राजमा या छोले, पालक या मेथी की सब्ज़ी, नींबू वाला सलाद",
        nonveg:
          "2 roti, chicken liver or mutton curry, palak sabzi, salad with lemon",
        nonvegHi: "2 रोटी, चिकन लिवर या मटन, पालक की सब्ज़ी, नींबू वाला सलाद",
      },
      {
        slot: "evening",
        veg: "Sprouts chaat with lemon, and buttermilk",
        vegHi: "नींबू वाली अंकुरित चाट और छाछ",
      },
      {
        slot: "dinner",
        veg: "Bajra or jowar roti, dal, and beetroot or green sabzi",
        vegHi: "बाजरा या ज्वार रोटी, दाल, और चुकंदर या हरी सब्ज़ी",
        nonveg: "2 roti, fish or egg curry, and green sabzi",
        nonvegHi: "2 रोटी, मछली या अंडा करी, और हरी सब्ज़ी",
      },
    ],
    note: "Have tea or coffee at least an hour away from meals, because it stops iron being taken in. Lemon, amla and orange help. Take your iron tablets as advised.",
    noteHi:
      "चाय या कॉफ़ी खाने से कम से कम एक घंटा दूर रखें, क्योंकि इससे आयरन कम सोखा जाता है। नींबू, आंवला और संतरा मदद करते हैं। आयरन की गोलियाँ बताए अनुसार लें।",
  },
  {
    key: "soft_recovery",
    title: "Soft food for recovery",
    titleHi: "ठीक होने के लिए नरम भोजन",
    weeks: 2,
    waterGlasses: 10,
    avoid: ["spicy_food", "fried_snacks", "hard_food", "street_food"],
    enjoy: ["soft_foods", "curd", "small_meals", "milk"],
    meals: [
      {
        slot: "breakfast",
        veg: "Dalia or suji upma, or 2 soft idli with thin sambar",
        vegHi: "दलिया या सूजी उपमा, या पतले सांभर के साथ 2 नरम इडली",
        nonveg: "Soft scrambled eggs with dalia",
        nonvegHi: "नरम अंडा भुर्जी और दलिया",
      },
      {
        slot: "mid_morning",
        veg: "Mashed banana or stewed apple",
        vegHi: "मसला केला या उबला सेब",
      },
      {
        slot: "lunch",
        veg: "Moong dal khichdi with a little ghee, and curd",
        vegHi: "थोड़े घी के साथ मूंग दाल खिचड़ी, और दही",
        nonveg: "Soft rice with mild chicken stew",
        nonvegHi: "नरम चावल और हल्का चिकन स्टू",
      },
      {
        slot: "evening",
        veg: "Thin vegetable or dal soup, and coconut water",
        vegHi: "पतला सब्ज़ी या दाल का सूप, और नारियल पानी",
      },
      {
        slot: "dinner",
        veg: "Curd rice, or soft khichdi with lauki",
        vegHi: "दही-चावल, या लौकी वाली नरम खिचड़ी",
        nonveg: "Soft khichdi, or rice with mild fish stew",
        nonvegHi: "नरम खिचड़ी, या चावल और हल्का मछली स्टू",
      },
      {
        slot: "bedtime",
        veg: "Warm milk with a pinch of haldi, if it suits you",
        vegHi: "अच्छा लगे तो चुटकी भर हल्दी वाला गुनगुना दूध",
      },
    ],
    note: "Eat small amounts often and sip water through the day. Go back to your usual food slowly as you feel better.",
    noteHi:
      "थोड़ा-थोड़ा कई बार खाएँ और दिन भर पानी पीते रहें। अच्छा महसूस होने पर धीरे-धीरे रोज़ का खाना शुरू करें।",
  },
  {
    key: "acidity_gentle",
    title: "Gentle on the stomach (acidity)",
    titleHi: "पेट के लिए हल्का (एसिडिटी)",
    weeks: 4,
    waterGlasses: 8,
    avoid: [
      "spicy_food",
      "tea_coffee",
      "fried_snacks",
      "late_dinner",
      "sugary_drinks",
    ],
    enjoy: ["small_meals", "curd", "whole_grains", "fruits"],
    meals: [
      {
        slot: "early_morning",
        veg: "A glass of lukewarm water; no tea on an empty stomach",
        vegHi: "एक गिलास गुनगुना पानी; ख़ाली पेट चाय नहीं",
      },
      {
        slot: "breakfast",
        veg: "Poha or oats with a ripe banana",
        vegHi: "पके केले के साथ पोहा या ओट्स",
        nonveg: "2 boiled eggs with toast and a banana",
        nonvegHi: "2 उबले अंडे, टोस्ट और एक केला",
      },
      {
        slot: "mid_morning",
        veg: "Coconut water or a bowl of ripe papaya",
        vegHi: "नारियल पानी या एक कटोरी पका पपीता",
      },
      {
        slot: "lunch",
        veg: "2 roti, dal, lauki or tori sabzi, and curd",
        vegHi: "2 रोटी, दाल, लौकी या तोरी की सब्ज़ी, और दही",
        nonveg: "2 roti, mild chicken stew, sabzi and curd",
        nonvegHi: "2 रोटी, हल्का चिकन स्टू, सब्ज़ी और दही",
      },
      {
        slot: "evening",
        veg: "Buttermilk with roasted jeera and a handful of puffed rice",
        vegHi: "भुने जीरे वाली छाछ और मुट्ठी भर मुरमुरे",
      },
      {
        slot: "dinner",
        time: "19:30",
        veg: "Khichdi, or 2 roti with dal and mild sabzi",
        vegHi: "खिचड़ी, या दाल और हल्की सब्ज़ी के साथ 2 रोटी",
      },
    ],
    note: "Eat small meals at fixed times, don't lie down for 2 hours after eating, and raise the head end of the bed if acidity comes at night.",
    noteHi:
      "तय समय पर थोड़ा खाएँ, खाने के बाद 2 घंटे तक न लेटें, और रात में एसिडिटी हो तो पलंग का सिरहाना ऊँचा रखें।",
  },
];

export function dietTemplate(key: string): DietTemplate | undefined {
  return DIET_TEMPLATES.find((t) => t.key === key);
}

export function foodTip(key: string): FoodTip | undefined {
  return FOOD_TIPS.find((t) => t.key === key);
}

export function mealSlot(key: string) {
  return MEAL_SLOTS.find((s) => s.key === key);
}

/** The meals of a template for a food type, as plan meals. */
export function templateMeals(t: DietTemplate, foodType: FoodType) {
  return t.meals.map((m, i) => {
    // Egg plans take the non-vegetarian line only when it is an egg dish.
    const nv =
      !!m.nonveg &&
      (foodType === "nonveg" ||
        (foodType === "egg" && /\begg/i.test(m.nonveg)));
    return {
      id: `${m.slot}-${i + 1}`,
      slot: m.slot,
      time: m.time ?? mealSlot(m.slot)!.time,
      text: nv ? m.nonveg! : m.veg,
      textHi: (nv ? m.nonvegHi : m.vegHi) ?? null,
    };
  });
}
