/**
 * Plan L1: the home exercise library. Each exercise has short steps in English
 * and Hindi, a pose the web and app draw as a simple picture, and a starting
 * dose the doctor can change. Plan templates group exercises for common
 * problems; the doctor edits every number before sending.
 */

export type ExerciseArea =
  | "knee"
  | "hip"
  | "back"
  | "neck"
  | "shoulder"
  | "ankle"
  | "breathing"
  | "balance";

/** Body position the picture shows. */
export type ExercisePose =
  | "lie_back"
  | "lie_knees_bent"
  | "lie_front"
  | "all_fours"
  | "sit_chair"
  | "stand"
  | "stand_wall"
  | "stand_one_leg";

/** Body part the picture marks. */
export type ExerciseFocus =
  "knee" | "hip" | "back" | "neck" | "shoulder" | "ankle" | "chest" | "belly";

export type Exercise = {
  key: string;
  area: ExerciseArea;
  pose: ExercisePose;
  focus: ExerciseFocus;
  title: string;
  titleHi: string;
  steps: string[];
  stepsHi: string[];
  /** Starting dose. holdSec 0 means no hold; reps 1 with holdSec means one long hold. */
  reps: number;
  sets: number;
  holdSec: number;
  perDay: number;
  caution?: string;
  cautionHi?: string;
};

export const EXERCISE_AREAS: {
  key: ExerciseArea;
  label: string;
  labelHi: string;
}[] = [
  { key: "knee", label: "Knee", labelHi: "घुटना" },
  { key: "hip", label: "Hip", labelHi: "कूल्हा" },
  { key: "back", label: "Back", labelHi: "कमर" },
  { key: "neck", label: "Neck", labelHi: "गर्दन" },
  { key: "shoulder", label: "Shoulder", labelHi: "कंधा" },
  { key: "ankle", label: "Ankle and foot", labelHi: "टखना और पैर" },
  { key: "breathing", label: "Breathing", labelHi: "साँस" },
  { key: "balance", label: "Balance", labelHi: "संतुलन" },
];

export const EXERCISES: Exercise[] = [
  /* -------------------------------------------------------------- knee */
  {
    key: "quad_set",
    area: "knee",
    pose: "lie_back",
    focus: "knee",
    title: "Thigh tightening",
    titleHi: "जाँघ कसना",
    steps: [
      "Lie on your back with legs straight.",
      "Press the back of your knee down into the bed by tightening the front of the thigh.",
      "Hold, then relax slowly.",
    ],
    stepsHi: [
      "पीठ के बल लेटें, पैर सीधे रखें।",
      "जाँघ के आगे की मांसपेशी कसकर घुटने के पीछे का हिस्सा बिस्तर पर दबाएँ।",
      "रोकें, फिर धीरे से ढीला छोड़ें।",
    ],
    reps: 10,
    sets: 2,
    holdSec: 5,
    perDay: 2,
  },
  {
    key: "straight_leg_raise",
    area: "knee",
    pose: "lie_back",
    focus: "hip",
    title: "Straight leg raise",
    titleHi: "सीधा पैर उठाना",
    steps: [
      "Lie on your back. Bend the other knee with the foot flat.",
      "Tighten the thigh of the straight leg and lift it to the height of the bent knee.",
      "Hold, then lower slowly.",
    ],
    stepsHi: [
      "पीठ के बल लेटें। दूसरा घुटना मोड़ें, पैर का तलवा ज़मीन पर रखें।",
      "सीधे पैर की जाँघ कसें और उसे मुड़े घुटने की ऊँचाई तक उठाएँ।",
      "रोकें, फिर धीरे से नीचे लाएँ।",
    ],
    reps: 10,
    sets: 2,
    holdSec: 3,
    perDay: 2,
  },
  {
    key: "heel_slide",
    area: "knee",
    pose: "lie_back",
    focus: "knee",
    title: "Heel slide",
    titleHi: "एड़ी खिसकाना",
    steps: [
      "Lie on your back with legs straight.",
      "Slide the heel towards your bottom, bending the knee as far as is comfortable.",
      "Slide it back down slowly.",
    ],
    stepsHi: [
      "पीठ के बल लेटें, पैर सीधे रखें।",
      "एड़ी को कूल्हे की ओर खिसकाएँ और घुटना जितना आराम से मुड़े उतना मोड़ें।",
      "धीरे से वापस सीधा करें।",
    ],
    reps: 10,
    sets: 2,
    holdSec: 0,
    perDay: 2,
  },
  {
    key: "sit_knee_straighten",
    area: "knee",
    pose: "sit_chair",
    focus: "knee",
    title: "Sitting knee straighten",
    titleHi: "बैठकर घुटना सीधा करना",
    steps: [
      "Sit on a firm chair with feet on the floor.",
      "Straighten one knee until the leg is level, toes pointing up.",
      "Hold, then lower slowly. Change legs.",
    ],
    stepsHi: [
      "मज़बूत कुर्सी पर बैठें, पैर ज़मीन पर रखें।",
      "एक घुटना सीधा करें जब तक पैर सीधा न हो जाए, पंजा ऊपर की ओर।",
      "रोकें, फिर धीरे से नीचे लाएँ। पैर बदलें।",
    ],
    reps: 10,
    sets: 2,
    holdSec: 5,
    perDay: 2,
  },
  {
    key: "sit_to_stand",
    area: "knee",
    pose: "sit_chair",
    focus: "hip",
    title: "Sit to stand",
    titleHi: "बैठकर खड़े होना",
    steps: [
      "Sit near the front of a firm chair, feet apart.",
      "Lean forward a little and stand up without using your hands if you can.",
      "Sit down slowly, with control.",
    ],
    stepsHi: [
      "मज़बूत कुर्सी के आगे की ओर बैठें, पैर थोड़े खुले रखें।",
      "थोड़ा आगे झुकें और हो सके तो बिना हाथों के खड़े हों।",
      "धीरे और संभलकर वापस बैठें।",
    ],
    reps: 8,
    sets: 2,
    holdSec: 0,
    perDay: 1,
    caution: "Keep a table or wall near you for support.",
    cautionHi: "सहारे के लिए पास में मेज़ या दीवार रखें।",
  },
  {
    key: "calf_raise",
    area: "ankle",
    pose: "stand_wall",
    focus: "ankle",
    title: "Heel raise",
    titleHi: "एड़ी उठाना",
    steps: [
      "Stand facing a wall or holding a chair back.",
      "Rise up on your toes, lifting both heels.",
      "Lower slowly.",
    ],
    stepsHi: [
      "दीवार की ओर मुँह करके या कुर्सी की पीठ पकड़कर खड़े हों।",
      "दोनों एड़ियाँ उठाकर पंजों पर खड़े हों।",
      "धीरे से नीचे आएँ।",
    ],
    reps: 10,
    sets: 2,
    holdSec: 2,
    perDay: 2,
  },
  {
    key: "hamstring_stretch",
    area: "knee",
    pose: "sit_chair",
    focus: "knee",
    title: "Back of thigh stretch",
    titleHi: "जाँघ के पीछे का खिंचाव",
    steps: [
      "Sit on the edge of a chair with one leg straight out, heel on the floor.",
      "Keep your back straight and lean forward from the hips until you feel a gentle stretch.",
      "Hold, then sit up. Change legs.",
    ],
    stepsHi: [
      "कुर्सी के किनारे बैठें, एक पैर सामने सीधा, एड़ी ज़मीन पर।",
      "पीठ सीधी रखते हुए कूल्हों से आगे झुकें जब तक हल्का खिंचाव न लगे।",
      "रोकें, फिर सीधे बैठें। पैर बदलें।",
    ],
    reps: 3,
    sets: 1,
    holdSec: 20,
    perDay: 2,
  },
  /* --------------------------------------------------------------- hip */
  {
    key: "bridge",
    area: "hip",
    pose: "lie_knees_bent",
    focus: "hip",
    title: "Bridge",
    titleHi: "ब्रिज (कूल्हा उठाना)",
    steps: [
      "Lie on your back with knees bent and feet flat.",
      "Squeeze your bottom and lift your hips until body and thighs are in a line.",
      "Hold, then lower slowly.",
    ],
    stepsHi: [
      "पीठ के बल लेटें, घुटने मोड़ें और तलवे ज़मीन पर रखें।",
      "कूल्हे कसें और उन्हें उठाएँ जब तक शरीर और जाँघ एक सीध में न हों।",
      "रोकें, फिर धीरे से नीचे आएँ।",
    ],
    reps: 10,
    sets: 2,
    holdSec: 3,
    perDay: 1,
  },
  {
    key: "side_leg_raise",
    area: "hip",
    pose: "stand_wall",
    focus: "hip",
    title: "Standing side leg lift",
    titleHi: "खड़े होकर पैर बगल में उठाना",
    steps: [
      "Stand holding a chair back or wall.",
      "Keep your body straight and lift one leg out to the side.",
      "Lower slowly. Change legs.",
    ],
    stepsHi: [
      "कुर्सी की पीठ या दीवार पकड़कर खड़े हों।",
      "शरीर सीधा रखें और एक पैर बगल की ओर उठाएँ।",
      "धीरे से नीचे लाएँ। पैर बदलें।",
    ],
    reps: 10,
    sets: 2,
    holdSec: 0,
    perDay: 1,
  },
  /* -------------------------------------------------------------- back */
  {
    key: "pelvic_tilt",
    area: "back",
    pose: "lie_knees_bent",
    focus: "back",
    title: "Pelvic tilt",
    titleHi: "कमर दबाना (पेल्विक टिल्ट)",
    steps: [
      "Lie on your back with knees bent and feet flat.",
      "Tighten your stomach and press the small of your back into the bed.",
      "Hold, breathing normally, then relax.",
    ],
    stepsHi: [
      "पीठ के बल लेटें, घुटने मोड़ें और तलवे ज़मीन पर रखें।",
      "पेट कसें और कमर का निचला हिस्सा बिस्तर पर दबाएँ।",
      "सामान्य साँस लेते हुए रोकें, फिर ढीला छोड़ें।",
    ],
    reps: 10,
    sets: 1,
    holdSec: 5,
    perDay: 2,
  },
  {
    key: "knee_to_chest",
    area: "back",
    pose: "lie_knees_bent",
    focus: "back",
    title: "Knee to chest",
    titleHi: "घुटना छाती की ओर",
    steps: [
      "Lie on your back with knees bent.",
      "Hold one knee with both hands and gently pull it towards your chest.",
      "Hold, then lower. Change legs.",
    ],
    stepsHi: [
      "पीठ के बल लेटें, घुटने मोड़ें।",
      "एक घुटना दोनों हाथों से पकड़ें और धीरे से छाती की ओर खींचें।",
      "रोकें, फिर नीचे लाएँ। पैर बदलें।",
    ],
    reps: 5,
    sets: 1,
    holdSec: 15,
    perDay: 2,
  },
  {
    key: "cat_camel",
    area: "back",
    pose: "all_fours",
    focus: "back",
    title: "Cat and camel",
    titleHi: "बिल्ली और ऊँट",
    steps: [
      "Kneel on hands and knees, hands under shoulders.",
      "Slowly round your back up towards the ceiling, letting your head drop.",
      "Then let your back sag gently and look up. Move slowly between the two.",
    ],
    stepsHi: [
      "हाथों और घुटनों के बल आएँ, हाथ कंधों के नीचे।",
      "धीरे से पीठ ऊपर की ओर गोल करें, सिर नीचे झुकने दें।",
      "फिर पीठ को धीरे से नीचे झुकाएँ और ऊपर देखें। दोनों के बीच धीरे चलें।",
    ],
    reps: 10,
    sets: 1,
    holdSec: 0,
    perDay: 2,
  },
  {
    key: "bird_dog",
    area: "back",
    pose: "all_fours",
    focus: "back",
    title: "Arm and leg reach",
    titleHi: "हाथ और पैर फैलाना",
    steps: [
      "Kneel on hands and knees with your back flat.",
      "Reach one arm forward and the opposite leg back, keeping your back still.",
      "Hold, then return. Change sides.",
    ],
    stepsHi: [
      "हाथों और घुटनों के बल आएँ, पीठ सीधी रखें।",
      "एक हाथ आगे और उल्टा पैर पीछे फैलाएँ, पीठ स्थिर रखें।",
      "रोकें, फिर वापस आएँ। तरफ़ बदलें।",
    ],
    reps: 8,
    sets: 1,
    holdSec: 3,
    perDay: 1,
  },
  {
    key: "prone_press_up",
    area: "back",
    pose: "lie_front",
    focus: "back",
    title: "Lying press-up",
    titleHi: "पेट के बल ऊपर उठना",
    steps: [
      "Lie on your stomach with hands under your shoulders.",
      "Push your upper body up, keeping your hips on the bed.",
      "Hold, then lower slowly.",
    ],
    stepsHi: [
      "पेट के बल लेटें, हाथ कंधों के नीचे रखें।",
      "कूल्हे बिस्तर पर रखते हुए ऊपरी शरीर को ऊपर उठाएँ।",
      "रोकें, फिर धीरे से नीचे आएँ।",
    ],
    reps: 8,
    sets: 1,
    holdSec: 3,
    perDay: 2,
    caution: "Stop if pain spreads down your leg.",
    cautionHi: "अगर दर्द पैर में नीचे फैले तो रोक दें।",
  },
  /* -------------------------------------------------------------- neck */
  {
    key: "chin_tuck",
    area: "neck",
    pose: "sit_chair",
    focus: "neck",
    title: "Chin tuck",
    titleHi: "ठुड्डी पीछे करना",
    steps: [
      "Sit up straight and look ahead.",
      "Gently slide your chin straight back, making a double chin. Do not tip your head down.",
      "Hold, then relax.",
    ],
    stepsHi: [
      "सीधे बैठें और सामने देखें।",
      "ठुड्डी को धीरे से सीधे पीछे खिसकाएँ। सिर नीचे न झुकाएँ।",
      "रोकें, फिर ढीला छोड़ें।",
    ],
    reps: 10,
    sets: 1,
    holdSec: 5,
    perDay: 3,
  },
  {
    key: "neck_side_stretch",
    area: "neck",
    pose: "sit_chair",
    focus: "neck",
    title: "Neck side stretch",
    titleHi: "गर्दन का बगल में खिंचाव",
    steps: [
      "Sit up straight with shoulders relaxed.",
      "Tilt your ear towards your shoulder until you feel a gentle stretch.",
      "Hold, then come back to the middle. Change sides.",
    ],
    stepsHi: [
      "सीधे बैठें, कंधे ढीले रखें।",
      "कान को कंधे की ओर झुकाएँ जब तक हल्का खिंचाव न लगे।",
      "रोकें, फिर बीच में आएँ। तरफ़ बदलें।",
    ],
    reps: 3,
    sets: 1,
    holdSec: 15,
    perDay: 3,
  },
  {
    key: "shoulder_roll",
    area: "neck",
    pose: "sit_chair",
    focus: "shoulder",
    title: "Shoulder rolls",
    titleHi: "कंधे घुमाना",
    steps: [
      "Sit or stand tall with arms relaxed.",
      "Lift your shoulders up, roll them back and down in a slow circle.",
    ],
    stepsHi: [
      "सीधे बैठें या खड़े हों, हाथ ढीले रखें।",
      "कंधे ऊपर उठाएँ, फिर पीछे और नीचे धीरे से गोल घुमाएँ।",
    ],
    reps: 10,
    sets: 1,
    holdSec: 0,
    perDay: 3,
  },
  /* ---------------------------------------------------------- shoulder */
  {
    key: "pendulum",
    area: "shoulder",
    pose: "stand",
    focus: "shoulder",
    title: "Pendulum swing",
    titleHi: "हाथ झुलाना (पेंडुलम)",
    steps: [
      "Lean forward with your good hand on a table.",
      "Let the sore arm hang down loosely.",
      "Rock your body gently so the arm swings in small circles.",
    ],
    stepsHi: [
      "अच्छे हाथ को मेज़ पर रखकर आगे झुकें।",
      "दर्द वाले हाथ को ढीला नीचे लटकने दें।",
      "शरीर को धीरे से हिलाएँ ताकि हाथ छोटे घेरों में झूले।",
    ],
    reps: 10,
    sets: 2,
    holdSec: 0,
    perDay: 3,
  },
  {
    key: "wall_finger_walk",
    area: "shoulder",
    pose: "stand_wall",
    focus: "shoulder",
    title: "Finger walk up the wall",
    titleHi: "दीवार पर उँगलियाँ चढ़ाना",
    steps: [
      "Stand facing a wall, an arm's length away.",
      "Walk your fingers up the wall as high as is comfortable.",
      "Hold, then walk them down slowly.",
    ],
    stepsHi: [
      "दीवार की ओर मुँह करके, एक हाथ की दूरी पर खड़े हों।",
      "उँगलियों को दीवार पर जितना आराम से हो उतना ऊपर चढ़ाएँ।",
      "रोकें, फिर धीरे से नीचे लाएँ।",
    ],
    reps: 10,
    sets: 1,
    holdSec: 5,
    perDay: 2,
  },
  {
    key: "towel_stretch",
    area: "shoulder",
    pose: "stand",
    focus: "shoulder",
    title: "Towel stretch behind the back",
    titleHi: "पीठ के पीछे तौलिये से खिंचाव",
    steps: [
      "Hold a towel over one shoulder with the good hand.",
      "Hold the bottom end behind your back with the sore hand.",
      "Pull up gently with the good hand. Hold, then relax.",
    ],
    stepsHi: [
      "अच्छे हाथ से तौलिया एक कंधे के ऊपर पकड़ें।",
      "दर्द वाले हाथ से पीठ के पीछे तौलिये का निचला सिरा पकड़ें।",
      "अच्छे हाथ से धीरे ऊपर खींचें। रोकें, फिर ढीला छोड़ें।",
    ],
    reps: 5,
    sets: 1,
    holdSec: 10,
    perDay: 2,
  },
  {
    key: "cross_body_stretch",
    area: "shoulder",
    pose: "stand",
    focus: "shoulder",
    title: "Arm across the chest",
    titleHi: "हाथ छाती के पार",
    steps: [
      "Bring the sore arm across your chest.",
      "With the other hand, gently press it closer above the elbow.",
      "Hold, then relax.",
    ],
    stepsHi: [
      "दर्द वाले हाथ को छाती के पार लाएँ।",
      "दूसरे हाथ से कोहनी के ऊपर धीरे से पास दबाएँ।",
      "रोकें, फिर ढीला छोड़ें।",
    ],
    reps: 5,
    sets: 1,
    holdSec: 15,
    perDay: 2,
  },
  /* ------------------------------------------------------------- ankle */
  {
    key: "ankle_pumps",
    area: "ankle",
    pose: "lie_back",
    focus: "ankle",
    title: "Ankle pumps",
    titleHi: "टखना ऊपर-नीचे",
    steps: [
      "Lie or sit with your legs straight.",
      "Point your toes down, then pull them up towards you.",
      "Keep a steady rhythm.",
    ],
    stepsHi: [
      "पैर सीधे रखकर लेटें या बैठें।",
      "पंजे नीचे की ओर करें, फिर अपनी ओर खींचें।",
      "एक जैसी लय रखें।",
    ],
    reps: 20,
    sets: 2,
    holdSec: 0,
    perDay: 3,
  },
  {
    key: "ankle_circles",
    area: "ankle",
    pose: "sit_chair",
    focus: "ankle",
    title: "Ankle circles",
    titleHi: "टखना घुमाना",
    steps: [
      "Sit with one foot lifted a little off the floor.",
      "Draw slow circles with your toes, one way and then the other.",
    ],
    stepsHi: [
      "बैठें और एक पैर ज़मीन से थोड़ा उठाएँ।",
      "पंजे से धीरे-धीरे गोले बनाएँ, पहले एक तरफ़ फिर दूसरी तरफ़।",
    ],
    reps: 10,
    sets: 1,
    holdSec: 0,
    perDay: 3,
  },
  {
    key: "towel_scrunch",
    area: "ankle",
    pose: "sit_chair",
    focus: "ankle",
    title: "Towel scrunch",
    titleHi: "तौलिया उँगलियों से खींचना",
    steps: [
      "Sit with a small towel flat on the floor under your foot.",
      "Use your toes to pull the towel towards you.",
      "Spread it out again and repeat.",
    ],
    stepsHi: [
      "बैठें, पैर के नीचे ज़मीन पर छोटा तौलिया बिछाएँ।",
      "पैर की उँगलियों से तौलिये को अपनी ओर खींचें।",
      "फिर बिछाएँ और दोहराएँ।",
    ],
    reps: 10,
    sets: 1,
    holdSec: 0,
    perDay: 2,
  },
  /* --------------------------------------------------------- breathing */
  {
    key: "belly_breathing",
    area: "breathing",
    pose: "lie_knees_bent",
    focus: "belly",
    title: "Belly breathing",
    titleHi: "पेट से साँस लेना",
    steps: [
      "Lie or sit comfortably with one hand on your belly.",
      "Breathe in slowly through your nose so the belly rises.",
      "Breathe out slowly through your mouth so the belly falls.",
    ],
    stepsHi: [
      "आराम से लेटें या बैठें, एक हाथ पेट पर रखें।",
      "नाक से धीरे साँस लें ताकि पेट ऊपर उठे।",
      "मुँह से धीरे साँस छोड़ें ताकि पेट नीचे आए।",
    ],
    reps: 10,
    sets: 1,
    holdSec: 0,
    perDay: 3,
  },
  {
    key: "pursed_lip",
    area: "breathing",
    pose: "sit_chair",
    focus: "chest",
    title: "Pursed-lip breathing",
    titleHi: "होंठ सिकोड़कर साँस छोड़ना",
    steps: [
      "Sit relaxed. Breathe in through your nose for a count of two.",
      "Purse your lips as if to whistle.",
      "Breathe out slowly through your lips for a count of four.",
    ],
    stepsHi: [
      "आराम से बैठें। दो गिनती तक नाक से साँस लें।",
      "होंठ ऐसे सिकोड़ें जैसे सीटी बजानी हो।",
      "चार गिनती तक होंठों से धीरे साँस छोड़ें।",
    ],
    reps: 10,
    sets: 1,
    holdSec: 0,
    perDay: 3,
  },
  {
    key: "deep_breath_hold",
    area: "breathing",
    pose: "sit_chair",
    focus: "chest",
    title: "Deep breath and hold",
    titleHi: "गहरी साँस लेकर रोकना",
    steps: [
      "Sit up straight.",
      "Take a slow, deep breath to fill your chest.",
      "Hold it, then breathe out slowly. Cough gently after a few if you need to.",
    ],
    stepsHi: [
      "सीधे बैठें।",
      "धीरे से गहरी साँस लेकर छाती भरें।",
      "रोकें, फिर धीरे से छोड़ें। ज़रूरत हो तो कुछ बार के बाद हल्का खाँसें।",
    ],
    reps: 5,
    sets: 1,
    holdSec: 3,
    perDay: 4,
  },
  /* ----------------------------------------------------------- balance */
  {
    key: "single_leg_stand",
    area: "balance",
    pose: "stand_one_leg",
    focus: "ankle",
    title: "Stand on one leg",
    titleHi: "एक पैर पर खड़े होना",
    steps: [
      "Stand next to a counter or chair back and hold it lightly.",
      "Lift one foot off the floor and balance.",
      "Hold, then change legs. Use the support as much as you need.",
    ],
    stepsHi: [
      "किचन की स्लैब या कुर्सी की पीठ के पास खड़े हों और हल्के से पकड़ें।",
      "एक पैर ज़मीन से उठाएँ और संतुलन बनाएँ।",
      "रोकें, फिर पैर बदलें। जितना ज़रूरी हो सहारा लें।",
    ],
    reps: 3,
    sets: 1,
    holdSec: 10,
    perDay: 2,
    caution: "Always have something to hold within reach.",
    cautionHi: "पकड़ने के लिए हमेशा कुछ पास में रखें।",
  },
  {
    key: "heel_toe_walk",
    area: "balance",
    pose: "stand",
    focus: "ankle",
    title: "Heel to toe walk",
    titleHi: "एड़ी से पंजा मिलाकर चलना",
    steps: [
      "Stand beside a wall you can touch.",
      "Walk forward placing the heel of one foot just in front of the toes of the other.",
      "Take slow steps and look ahead.",
    ],
    stepsHi: [
      "ऐसी दीवार के पास खड़े हों जिसे छू सकें।",
      "एक पैर की एड़ी को दूसरे पैर के पंजे के ठीक आगे रखते हुए चलें।",
      "धीरे कदम रखें और सामने देखें।",
    ],
    reps: 10,
    sets: 2,
    holdSec: 0,
    perDay: 1,
    caution: "Do this with someone nearby if you have fallen before.",
    cautionHi: "अगर पहले गिर चुके हैं तो किसी को पास रखकर करें।",
  },
];

export type ExerciseTemplateItem = {
  key: string;
  reps?: number;
  sets?: number;
  holdSec?: number;
  perDay?: number;
};

export type ExerciseTemplate = {
  key: string;
  title: string;
  titleHi: string;
  weeks: number;
  daysPerWeek: number;
  items: ExerciseTemplateItem[];
  note: string;
  noteHi: string;
};

const STOP_NOTE =
  "Move slowly and breathe normally. Mild stretching discomfort is fine; stop if the pain is sharp or stays worse for more than two hours afterwards, and tell us.";
const STOP_NOTE_HI =
  "धीरे करें और सामान्य साँस लेते रहें। हल्का खिंचाव ठीक है; तेज़ दर्द हो या बाद में दो घंटे से ज़्यादा दर्द बढ़ा रहे तो रोक दें और हमें बताएँ।";

export const EXERCISE_TEMPLATES: ExerciseTemplate[] = [
  {
    key: "knee_pain",
    title: "Knee pain",
    titleHi: "घुटने का दर्द",
    weeks: 6,
    daysPerWeek: 5,
    items: [
      { key: "quad_set" },
      { key: "straight_leg_raise" },
      { key: "sit_knee_straighten" },
      { key: "hamstring_stretch" },
      { key: "calf_raise" },
    ],
    note: STOP_NOTE,
    noteHi: STOP_NOTE_HI,
  },
  {
    key: "after_knee_surgery",
    title: "After knee surgery (first weeks)",
    titleHi: "घुटने की सर्जरी के बाद (शुरुआती हफ़्ते)",
    weeks: 4,
    daysPerWeek: 7,
    items: [
      { key: "ankle_pumps" },
      { key: "quad_set", perDay: 3 },
      { key: "heel_slide", perDay: 3 },
      { key: "straight_leg_raise", reps: 8 },
    ],
    note: "Do these little and often. Keep your leg raised when resting. Call us if the calf is swollen or painful, or the wound is red or leaking.",
    noteHi:
      "ये थोड़ा-थोड़ा और बार-बार करें। आराम करते समय पैर ऊँचा रखें। पिंडली सूजी या दर्द वाली हो, या घाव लाल हो या रिसे, तो हमें फ़ोन करें।",
  },
  {
    key: "back_pain",
    title: "Lower back pain",
    titleHi: "कमर का दर्द",
    weeks: 4,
    daysPerWeek: 7,
    items: [
      { key: "pelvic_tilt" },
      { key: "knee_to_chest" },
      { key: "cat_camel" },
      { key: "bridge" },
    ],
    note: "Keep walking a little every day. Avoid lifting heavy things and long bed rest. Stop and tell us if you feel numbness or weakness in a leg.",
    noteHi:
      "हर दिन थोड़ा चलते रहें। भारी सामान उठाने और लंबे समय तक बिस्तर पर आराम से बचें। पैर में सुन्नपन या कमज़ोरी लगे तो रोकें और हमें बताएँ।",
  },
  {
    key: "neck_pain",
    title: "Neck pain and stiffness",
    titleHi: "गर्दन का दर्द और जकड़न",
    weeks: 4,
    daysPerWeek: 7,
    items: [
      { key: "chin_tuck" },
      { key: "neck_side_stretch" },
      { key: "shoulder_roll" },
    ],
    note: "Take a short break from screens every 30 minutes. Keep the phone at eye level. Tell us if you feel tingling or weakness in an arm.",
    noteHi:
      "हर 30 मिनट में स्क्रीन से छोटा ब्रेक लें। फ़ोन आँखों की ऊँचाई पर रखें। हाथ में झनझनाहट या कमज़ोरी लगे तो हमें बताएँ।",
  },
  {
    key: "frozen_shoulder",
    title: "Frozen shoulder",
    titleHi: "फ्रोज़न शोल्डर (कंधे की जकड़न)",
    weeks: 8,
    daysPerWeek: 7,
    items: [
      { key: "pendulum" },
      { key: "wall_finger_walk" },
      { key: "towel_stretch" },
      { key: "cross_body_stretch" },
    ],
    note: "A warm compress for 10 minutes before the exercises helps. Go only as far as a gentle stretch; this takes weeks, so keep at it.",
    noteHi:
      "व्यायाम से पहले 10 मिनट गर्म सिकाई मदद करती है। केवल हल्के खिंचाव तक जाएँ; इसमें हफ़्ते लगते हैं, इसलिए लगे रहें।",
  },
  {
    key: "ankle_sprain",
    title: "Ankle sprain (recovering)",
    titleHi: "टखने की मोच (ठीक होते समय)",
    weeks: 4,
    daysPerWeek: 7,
    items: [
      { key: "ankle_pumps" },
      { key: "ankle_circles" },
      { key: "towel_scrunch" },
      { key: "calf_raise", reps: 8 },
      { key: "single_leg_stand" },
    ],
    note: "Start the standing exercises only when you can walk without limping. Ice for 15 minutes after if the ankle swells.",
    noteHi:
      "खड़े होने वाले व्यायाम तभी शुरू करें जब बिना लँगड़ाए चल सकें। टखना सूजे तो बाद में 15 मिनट बर्फ़ लगाएँ।",
  },
  {
    key: "breathing_recovery",
    title: "Breathing after a chest infection",
    titleHi: "छाती के संक्रमण के बाद साँस के व्यायाम",
    weeks: 3,
    daysPerWeek: 7,
    items: [
      { key: "belly_breathing" },
      { key: "pursed_lip" },
      { key: "deep_breath_hold" },
    ],
    note: "Sit upright, not slumped. Call us at once if breathlessness gets worse, your lips look blue, or you have chest pain.",
    noteHi:
      "सीधे बैठें, झुककर नहीं। साँस फूलना बढ़े, होंठ नीले लगें या छाती में दर्द हो तो तुरंत हमें फ़ोन करें।",
  },
  {
    key: "balance_falls",
    title: "Balance and fall prevention",
    titleHi: "संतुलन और गिरने से बचाव",
    weeks: 8,
    daysPerWeek: 5,
    items: [
      { key: "sit_to_stand" },
      { key: "calf_raise" },
      { key: "side_leg_raise" },
      { key: "single_leg_stand" },
      { key: "heel_toe_walk" },
    ],
    note: "Wear firm shoes. Keep a chair or counter within reach for every exercise, and have someone nearby the first few times.",
    noteHi:
      "मज़बूत जूते पहनें। हर व्यायाम के लिए कुर्सी या स्लैब पास रखें, और शुरुआत में किसी को पास रखें।",
  },
];

const BY_KEY = new Map(EXERCISES.map((e) => [e.key, e]));

export function exerciseByKey(key: string): Exercise | undefined {
  return BY_KEY.get(key);
}

export function exerciseTemplate(key: string): ExerciseTemplate | undefined {
  return EXERCISE_TEMPLATES.find((t) => t.key === key);
}
