/**
 * Plan I1: the starter library of daily tips and weekly quizzes, in English
 * and Hindi. Plain, general advice; nothing here replaces a doctor's advice.
 * Admin can edit or switch off any of these once they are added.
 */

export type TipTopic =
  | "heart"
  | "sugar"
  | "food"
  | "water"
  | "move"
  | "sleep"
  | "mind"
  | "child"
  | "pregnancy"
  | "elder"
  | "season"
  | "medicine"
  | "hygiene"
  | "general";

export const TIP_TOPICS: TipTopic[] = [
  "heart",
  "sugar",
  "food",
  "water",
  "move",
  "sleep",
  "mind",
  "child",
  "pregnancy",
  "elder",
  "season",
  "medicine",
  "hygiene",
  "general",
];

/** Who a tip suits; empty means everyone. */
export const TIP_AUDIENCES = [
  "child",
  "pregnancy",
  "older",
  "hypertension",
  "diabetes",
  "thyroid",
  "weight",
  "women",
  "men",
] as const;
export type TipAudience = (typeof TIP_AUDIENCES)[number];

export type BuiltinTip = {
  key: string;
  kind: "tip" | "quiz";
  topic: TipTopic;
  title: string;
  titleHi: string;
  body: string;
  bodyHi: string;
  answer?: boolean;
  audience?: TipAudience[];
  months?: number[];
};

const MONSOON = [6, 7, 8, 9];
const SUMMER = [4, 5, 6];
const WINTER = [11, 12, 1, 2];

export const BUILTIN_TIPS: BuiltinTip[] = [
  // Everyone
  {
    key: "water-day",
    kind: "tip",
    topic: "water",
    title: "Keep a water bottle in sight",
    titleHi: "पानी की बोतल सामने रखें",
    body: "Most adults need 8 to 10 glasses of water a day, more in hot weather. A bottle on your desk or by your bed is an easy reminder. Pale yellow urine is a good sign.",
    bodyHi:
      "ज़्यादातर बड़ों को दिन में 8 से 10 गिलास पानी चाहिए, गर्मी में और ज़्यादा। मेज़ या बिस्तर के पास रखी बोतल अच्छी याद दिलाती है। हल्के पीले रंग का पेशाब अच्छा संकेत है।",
  },
  {
    key: "walk-after-meal",
    kind: "tip",
    topic: "move",
    title: "A short walk after meals",
    titleHi: "खाने के बाद थोड़ी सैर",
    body: "A 10 to 15 minute slow walk after lunch or dinner helps digestion and keeps blood sugar steadier. It does not need to be fast.",
    bodyHi:
      "दोपहर या रात के खाने के बाद 10 से 15 मिनट धीरे टहलने से पाचन अच्छा होता है और शुगर ज़्यादा स्थिर रहती है। तेज़ चलना ज़रूरी नहीं।",
  },
  {
    key: "plate-half-veg",
    kind: "tip",
    topic: "food",
    title: "Fill half your plate with vegetables",
    titleHi: "आधी थाली में सब्ज़ियाँ",
    body: "Try half a plate of vegetables or salad, a quarter dal, curd or other protein, and a quarter roti or rice. It keeps you full without too many calories.",
    bodyHi:
      "आधी थाली में सब्ज़ी या सलाद, चौथाई में दाल, दही या कोई प्रोटीन, और चौथाई में रोटी या चावल रखें। इससे पेट भरता है और कैलोरी ज़्यादा नहीं होती।",
  },
  {
    key: "salt-less",
    kind: "tip",
    topic: "heart",
    title: "Go easy on salt",
    titleHi: "नमक कम करें",
    body: "Pickles, papad, namkeen and packet snacks carry a lot of hidden salt. Keep them for small portions and taste food before adding extra salt.",
    bodyHi:
      "अचार, पापड़, नमकीन और पैकेट वाले स्नैक्स में बहुत छिपा हुआ नमक होता है। इन्हें थोड़ा ही खाएँ और ऊपर से नमक डालने से पहले खाना चख लें।",
  },
  {
    key: "sleep-routine",
    kind: "tip",
    topic: "sleep",
    title: "Same bedtime, most days",
    titleHi: "रोज़ लगभग एक ही समय सोएँ",
    body: "Going to bed and waking up at about the same time helps you sleep better. Put the phone away 30 minutes before sleep.",
    bodyHi:
      "रोज़ लगभग एक ही समय पर सोने और उठने से नींद अच्छी आती है। सोने से 30 मिनट पहले फ़ोन दूर रख दें।",
  },
  {
    key: "hand-wash",
    kind: "tip",
    topic: "hygiene",
    title: "Wash hands for 20 seconds",
    titleHi: "20 सेकंड तक हाथ धोएँ",
    body: "Soap and water before eating, after the toilet and after coming home stops many stomach and chest infections. Rub between fingers and under nails.",
    bodyHi:
      "खाने से पहले, शौच के बाद और घर लौटने पर साबुन-पानी से हाथ धोने से पेट और छाती के कई संक्रमण रुकते हैं। उँगलियों के बीच और नाखूनों के नीचे भी रगड़ें।",
  },
  {
    key: "breathe-calm",
    kind: "tip",
    topic: "mind",
    title: "One minute of slow breathing",
    titleHi: "एक मिनट धीमी साँस",
    body: "Breathe in through the nose for 4 counts and out slowly for 6 counts, for one minute. It can calm a busy mind before a meeting or before sleep.",
    bodyHi:
      "नाक से 4 गिनती तक साँस लें और 6 गिनती तक धीरे छोड़ें, एक मिनट तक। मीटिंग या सोने से पहले मन शांत करने में मदद मिलती है।",
  },
  {
    key: "talk-to-someone",
    kind: "tip",
    topic: "mind",
    title: "Talk to someone you trust",
    titleHi: "किसी भरोसेमंद से बात करें",
    body: "Feeling low or worried for many days is common and treatable. Talking to a friend, family member or your doctor is a good first step.",
    bodyHi:
      "कई दिनों तक उदास या परेशान रहना आम है और इसका इलाज हो सकता है। किसी दोस्त, परिवार वाले या डॉक्टर से बात करना अच्छा पहला कदम है।",
  },
  {
    key: "antibiotic-course",
    kind: "tip",
    topic: "medicine",
    title: "Antibiotics only when prescribed",
    titleHi: "एंटीबायोटिक सिर्फ़ डॉक्टर के लिखने पर",
    body: "Most colds and coughs are viral and get better without antibiotics. When a doctor does prescribe one, take the full course as written.",
    bodyHi:
      "ज़्यादातर सर्दी-खाँसी वायरल होती है और बिना एंटीबायोटिक ठीक हो जाती है। जब डॉक्टर एंटीबायोटिक लिखें, तो पूरा कोर्स लिखे अनुसार लें।",
  },
  {
    key: "medicine-list",
    kind: "tip",
    topic: "medicine",
    title: "Carry your medicine list",
    titleHi: "अपनी दवाओं की सूची साथ रखें",
    body: "Keep a list of the medicines you take, with doses, on your phone. Show it at every visit so your doctor can avoid clashes.",
    bodyHi:
      "जो दवाएँ आप लेते हैं, उनकी खुराक के साथ सूची फ़ोन में रखें। हर बार डॉक्टर को दिखाएँ ताकि दवाएँ आपस में न टकराएँ।",
  },
  {
    key: "screen-eyes",
    kind: "tip",
    topic: "general",
    title: "Rest your eyes: 20-20-20",
    titleHi: "आँखों को आराम: 20-20-20",
    body: "Every 20 minutes at a screen, look at something 20 feet away for 20 seconds. It eases tired, dry eyes.",
    bodyHi:
      "स्क्रीन पर हर 20 मिनट बाद 20 फ़ुट दूर किसी चीज़ को 20 सेकंड देखें। इससे थकी और सूखी आँखों को आराम मिलता है।",
  },
  {
    key: "fruit-not-juice",
    kind: "tip",
    topic: "food",
    title: "Eat the fruit, skip the juice",
    titleHi: "जूस नहीं, पूरा फल खाएँ",
    body: "A whole fruit has fibre that keeps you full and slows the sugar. Packaged juice has the sugar without the fibre.",
    bodyHi:
      "पूरे फल में रेशा होता है जो पेट भरा रखता है और शुगर धीरे बढ़ाता है। पैकेट वाले जूस में शुगर होती है, रेशा नहीं।",
  },
  {
    key: "stairs",
    kind: "tip",
    topic: "move",
    title: "Take the stairs for one floor",
    titleHi: "एक मंज़िल सीढ़ियों से",
    body: "Small bits of movement add up. Take the stairs for a floor or two, or get off the bus one stop early, if your knees allow.",
    bodyHi:
      "छोटी-छोटी हलचल मिलकर बड़ी बनती है। घुटने ठीक हों तो एक-दो मंज़िल सीढ़ियाँ लें, या बस से एक स्टॉप पहले उतर जाएँ।",
  },
  {
    key: "yearly-check",
    kind: "tip",
    topic: "general",
    title: "A yearly check-up after 30",
    titleHi: "30 के बाद साल में एक बार जाँच",
    body: "After 30, a yearly check of blood pressure, blood sugar and weight catches problems early, often before you feel anything.",
    bodyHi:
      "30 साल के बाद साल में एक बार बीपी, शुगर और वज़न की जाँच से समस्याएँ जल्दी पकड़ में आती हैं, अक्सर कुछ महसूस होने से पहले।",
  },
  // Seasons
  {
    key: "monsoon-mosquito",
    kind: "tip",
    topic: "season",
    title: "Monsoon: stop mosquitoes breeding",
    titleHi: "बरसात: मच्छर पनपने न दें",
    body: "Empty water from coolers, pots, tyres and flower trays once a week. Dengue mosquitoes bite in the daytime, so wear full sleeves and use a repellent.",
    bodyHi:
      "हफ़्ते में एक बार कूलर, गमले, टायर और ट्रे का पानी खाली करें। डेंगू के मच्छर दिन में काटते हैं, इसलिए पूरी बाँह के कपड़े पहनें और रिपेलेंट लगाएँ।",
    months: MONSOON,
  },
  {
    key: "monsoon-water",
    kind: "tip",
    topic: "season",
    title: "Monsoon: drink boiled or filtered water",
    titleHi: "बरसात: उबला या फ़िल्टर किया पानी पिएँ",
    body: "Stomach infections and typhoid rise in the rains. Drink boiled or filtered water and avoid cut fruit and street food that has been left open.",
    bodyHi:
      "बरसात में पेट के संक्रमण और टाइफ़ाइड बढ़ते हैं। उबला या फ़िल्टर किया पानी पिएँ और खुले में रखे कटे फल व बाहर का खाना न खाएँ।",
    months: MONSOON,
  },
  {
    key: "summer-heat",
    kind: "tip",
    topic: "season",
    title: "Hot days: avoid the noon sun",
    titleHi: "गर्मी: दोपहर की धूप से बचें",
    body: "Stay indoors between 12 and 3 when you can. Drink water, buttermilk or ORS often, and wear loose cotton clothes and a cap.",
    bodyHi:
      "हो सके तो दोपहर 12 से 3 बजे तक घर के अंदर रहें। बार-बार पानी, छाछ या ORS पिएँ, और ढीले सूती कपड़े व टोपी पहनें।",
    months: SUMMER,
  },
  {
    key: "summer-heatstroke",
    kind: "tip",
    topic: "season",
    title: "Know the signs of heat stroke",
    titleHi: "लू लगने के लक्षण पहचानें",
    body: "Very hot dry skin, confusion, fast heartbeat or fainting after time in the heat needs a doctor at once. Move the person to shade and cool them with water.",
    bodyHi:
      "गर्मी में रहने के बाद बहुत गर्म सूखी त्वचा, भ्रम, तेज़ धड़कन या बेहोशी हो तो तुरंत डॉक्टर के पास जाएँ। व्यक्ति को छाँव में ले जाएँ और पानी से ठंडा करें।",
    months: SUMMER,
  },
  {
    key: "winter-warm",
    kind: "tip",
    topic: "season",
    title: "Cold mornings: keep warm",
    titleHi: "ठंडी सुबह: गर्म रहें",
    body: "Blood pressure can rise in the cold. Older people and heart patients should dress in layers and avoid going out very early on cold mornings.",
    bodyHi:
      "ठंड में बीपी बढ़ सकता है। बुज़ुर्ग और दिल के मरीज़ परतों में कपड़े पहनें और बहुत ठंडी सुबह जल्दी बाहर निकलने से बचें।",
    months: WINTER,
  },
  {
    key: "winter-flu",
    kind: "tip",
    topic: "season",
    title: "Winter: ask about the flu shot",
    titleHi: "सर्दी: फ़्लू के टीके के बारे में पूछें",
    body: "A yearly flu vaccine is useful for people over 60, pregnant women, and those with diabetes, asthma or heart disease. Ask your doctor if it suits you.",
    bodyHi:
      "साल में एक बार फ़्लू का टीका 60 से ऊपर के लोगों, गर्भवती महिलाओं और डायबिटीज़, अस्थमा या दिल के मरीज़ों के लिए उपयोगी है। डॉक्टर से पूछें कि आपके लिए ठीक है या नहीं।",
    months: [10, 11, 12],
  },
  // Blood pressure
  {
    key: "bp-same-time",
    kind: "tip",
    topic: "heart",
    title: "Check BP at the same time each day",
    titleHi: "रोज़ एक ही समय बीपी नापें",
    body: "Sit quietly for 5 minutes, feet flat, arm resting at heart level. Take two readings a minute apart and log the lower one.",
    bodyHi:
      "5 मिनट शांत बैठें, पैर ज़मीन पर, बाँह दिल की ऊँचाई पर टिकी हो। एक मिनट के अंतर पर दो बार नापें और कम वाली रीडिंग लिखें।",
    audience: ["hypertension"],
  },
  {
    key: "bp-dont-stop",
    kind: "tip",
    topic: "heart",
    title: "Don't stop BP tablets on your own",
    titleHi: "बीपी की दवा ख़ुद से बंद न करें",
    body: "Normal readings usually mean the tablets are working. Stopping them can make the pressure rise again. Talk to your doctor before any change.",
    bodyHi:
      "सामान्य रीडिंग का मतलब अक्सर यह है कि दवा काम कर रही है। बंद करने से बीपी फिर बढ़ सकता है। कोई भी बदलाव डॉक्टर से पूछकर करें।",
    audience: ["hypertension"],
  },
  // Diabetes
  {
    key: "dm-feet",
    kind: "tip",
    topic: "sugar",
    title: "Look at your feet every day",
    titleHi: "रोज़ अपने पैर देखें",
    body: "With diabetes, small cuts can go unnoticed. Check your feet daily, keep them dry between the toes, and wear soft footwear even at home.",
    bodyHi:
      "डायबिटीज़ में छोटे घाव पता नहीं चलते। रोज़ पैर देखें, उँगलियों के बीच सूखा रखें, और घर में भी मुलायम चप्पल पहनें।",
    audience: ["diabetes"],
  },
  {
    key: "dm-low-sugar",
    kind: "tip",
    topic: "sugar",
    title: "Know what to do for low sugar",
    titleHi: "शुगर कम होने पर क्या करें",
    body: "Shaking, sweating or sudden hunger can mean low sugar. Take 3 teaspoons of sugar or glucose in water, and check again after 15 minutes.",
    bodyHi:
      "काँपना, पसीना या अचानक भूख शुगर कम होने का संकेत हो सकता है। पानी में 3 चम्मच चीनी या ग्लूकोज़ लें और 15 मिनट बाद फिर जाँचें।",
    audience: ["diabetes"],
  },
  {
    key: "dm-eyes",
    kind: "tip",
    topic: "sugar",
    title: "A yearly eye check with diabetes",
    titleHi: "डायबिटीज़ में साल में एक बार आँखों की जाँच",
    body: "Diabetes can affect the back of the eye without any early signs. A yearly eye check finds changes while they can still be treated.",
    bodyHi:
      "डायबिटीज़ बिना शुरुआती लक्षण के आँख के पिछले हिस्से पर असर कर सकती है। साल में एक बार जाँच से बदलाव समय रहते पकड़ में आते हैं।",
    audience: ["diabetes"],
  },
  // Thyroid and weight
  {
    key: "thyroid-empty-stomach",
    kind: "tip",
    topic: "medicine",
    title: "Thyroid tablet on an empty stomach",
    titleHi: "थायरॉइड की गोली ख़ाली पेट",
    body: "Take it with water first thing in the morning and wait 30 to 45 minutes before tea or breakfast, unless your doctor said otherwise.",
    bodyHi:
      "सुबह सबसे पहले पानी के साथ लें और चाय या नाश्ते से पहले 30 से 45 मिनट रुकें, जब तक डॉक्टर ने कुछ और न कहा हो।",
    audience: ["thyroid"],
  },
  {
    key: "weight-slow",
    kind: "tip",
    topic: "food",
    title: "Slow and steady weight loss",
    titleHi: "धीरे-धीरे वज़न घटाएँ",
    body: "Half a kilo a week is a healthy pace. Eating slowly, smaller plates and no sugary drinks usually help more than strict diets.",
    bodyHi:
      "हफ़्ते में आधा किलो घटाना सेहतमंद रफ़्तार है। धीरे खाना, छोटी प्लेट और मीठे पेय छोड़ना अक्सर सख़्त डाइट से ज़्यादा काम करता है।",
    audience: ["weight"],
  },
  // Pregnancy
  {
    key: "preg-iron",
    kind: "tip",
    topic: "pregnancy",
    title: "Iron and folic acid every day",
    titleHi: "रोज़ आयरन और फ़ोलिक एसिड",
    body: "Take the iron and folic acid tablets your doctor gave you. Iron is better taken with lemon water than with tea or milk.",
    bodyHi:
      "डॉक्टर ने जो आयरन और फ़ोलिक एसिड की गोलियाँ दी हैं, वे रोज़ लें। आयरन चाय या दूध की बजाय नींबू पानी के साथ बेहतर लगता है।",
    audience: ["pregnancy"],
  },
  {
    key: "preg-kicks",
    kind: "tip",
    topic: "pregnancy",
    title: "Notice your baby's movements",
    titleHi: "बच्चे की हलचल पर ध्यान दें",
    body: "From about 28 weeks, notice your baby's usual pattern of kicks. If the movements become clearly fewer, call your doctor the same day.",
    bodyHi:
      "लगभग 28 हफ़्ते से बच्चे की हलचल का सामान्य ढंग पहचानें। अगर हलचल साफ़ तौर पर कम हो जाए, तो उसी दिन डॉक्टर को फ़ोन करें।",
    audience: ["pregnancy"],
  },
  // Children
  {
    key: "child-vaccines",
    kind: "tip",
    topic: "child",
    title: "Keep your child's vaccines on time",
    titleHi: "बच्चे के टीके समय पर लगवाएँ",
    body: "Vaccines protect best when given on schedule. Keep the vaccine card safe and check what's due next on the vaccines page.",
    bodyHi:
      "टीके समय पर लगें तो सबसे अच्छी सुरक्षा देते हैं। टीका कार्ड सँभालकर रखें और अगला टीका टीकों वाले पेज पर देखें।",
    audience: ["child"],
  },
  {
    key: "child-ors",
    kind: "tip",
    topic: "child",
    title: "ORS for loose motions",
    titleHi: "दस्त में ORS",
    body: "For loose motions, give ORS in small sips after each stool, and keep feeding. See a doctor if the child is very sleepy, passes little urine or has blood in the stool.",
    bodyHi:
      "दस्त में हर बार के बाद ORS घूँट-घूँट दें और खाना जारी रखें। बच्चा बहुत सुस्त हो, पेशाब कम हो या मल में ख़ून हो तो डॉक्टर को दिखाएँ।",
    audience: ["child"],
  },
  {
    key: "child-screen",
    kind: "tip",
    topic: "child",
    title: "Less screen, more play",
    titleHi: "स्क्रीन कम, खेल ज़्यादा",
    body: "Children under 2 are best with no screens, and older children with about an hour a day. Outdoor play helps sleep, eyes and mood.",
    bodyHi:
      "2 साल से छोटे बच्चों के लिए स्क्रीन न हो तो बेहतर, बड़े बच्चों के लिए दिन में लगभग एक घंटा। बाहर खेलने से नींद, आँखें और मन अच्छे रहते हैं।",
    audience: ["child"],
  },
  // Older adults
  {
    key: "elder-falls",
    kind: "tip",
    topic: "elder",
    title: "Make the home safe from falls",
    titleHi: "घर को गिरने से सुरक्षित बनाएँ",
    body: "Good light at night, a mat that doesn't slip in the bathroom and a handrail by the toilet prevent many falls. Wear footwear with a good grip.",
    bodyHi:
      "रात में अच्छी रोशनी, बाथरूम में न फिसलने वाली चटाई और शौचालय के पास पकड़ने की रेलिंग से कई बार गिरना रुकता है। अच्छी पकड़ वाली चप्पल पहनें।",
    audience: ["older"],
  },
  {
    key: "elder-pillbox",
    kind: "tip",
    topic: "elder",
    title: "Use a weekly pill box",
    titleHi: "हफ़्ते वाला पिल बॉक्स रखें",
    body: "A pill box with morning and night sections makes it easy to see if a dose was taken. Fill it once a week, with help if needed.",
    bodyHi:
      "सुबह और रात के ख़ानों वाले पिल बॉक्स से पता रहता है कि खुराक ली या नहीं। हफ़्ते में एक बार भरें, ज़रूरत हो तो किसी की मदद से।",
    audience: ["older"],
  },
  {
    key: "elder-move",
    kind: "tip",
    topic: "elder",
    title: "Gentle movement every day",
    titleHi: "रोज़ हल्की कसरत",
    body: "A daily walk and simple chair exercises keep muscles strong and balance good. Start small and stop if you feel chest pain or dizziness.",
    bodyHi:
      "रोज़ टहलना और कुर्सी पर बैठकर हल्के व्यायाम से मांसपेशियाँ मज़बूत और संतुलन अच्छा रहता है। थोड़ा शुरू करें और सीने में दर्द या चक्कर हो तो रुक जाएँ।",
    audience: ["older"],
  },
  // Women and men
  {
    key: "women-calcium",
    kind: "tip",
    topic: "food",
    title: "Calcium for strong bones",
    titleHi: "मज़बूत हड्डियों के लिए कैल्शियम",
    body: "Milk, curd, paneer, ragi and green leafy vegetables give calcium. Some time in the morning sun helps your body make vitamin D.",
    bodyHi:
      "दूध, दही, पनीर, रागी और हरी पत्तेदार सब्ज़ियों से कैल्शियम मिलता है। सुबह की धूप में थोड़ी देर रहने से शरीर विटामिन D बनाता है।",
    audience: ["women"],
  },
  {
    key: "men-checkup",
    kind: "tip",
    topic: "heart",
    title: "Don't skip check-ups",
    titleHi: "जाँच न टालें",
    body: "Many men skip check-ups until something hurts. High BP and sugar often have no signs. A quick yearly check is worth it.",
    bodyHi:
      "कई पुरुष तब तक जाँच नहीं करवाते जब तक तकलीफ़ न हो। बीपी और शुगर के अक्सर कोई लक्षण नहीं होते। साल में एक बार की जाँच ज़रूर करवाएँ।",
    audience: ["men"],
  },
  // Quizzes: the title is the statement, the body explains the answer.
  {
    key: "q-antibiotic-cold",
    kind: "quiz",
    topic: "medicine",
    title: "Antibiotics help a common cold get better faster.",
    titleHi: "एंटीबायोटिक से आम सर्दी जल्दी ठीक होती है।",
    answer: false,
    body: "Colds are caused by viruses, and antibiotics only work on bacteria. Rest, fluids and steam help while the cold runs its course.",
    bodyHi:
      "सर्दी वायरस से होती है और एंटीबायोटिक सिर्फ़ बैक्टीरिया पर काम करते हैं। आराम, तरल और भाप से आराम मिलता है जब तक सर्दी ठीक हो।",
  },
  {
    key: "q-bp-no-signs",
    kind: "quiz",
    topic: "heart",
    title: "High blood pressure can have no symptoms at all.",
    titleHi: "हाई बीपी के कोई लक्षण न हों, ऐसा हो सकता है।",
    answer: true,
    body: "That is why it's called a silent condition. Checking BP regularly is the only way to know.",
    bodyHi:
      "इसीलिए इसे चुपचाप रहने वाली बीमारी कहते हैं। नियमित बीपी नापना ही जानने का तरीका है।",
  },
  {
    key: "q-sugar-diabetes",
    kind: "quiz",
    topic: "sugar",
    title: "Only people who eat a lot of sweets get diabetes.",
    titleHi: "सिर्फ़ ज़्यादा मीठा खाने वालों को डायबिटीज़ होती है।",
    answer: false,
    body: "Family history, weight, less activity and age all matter. Anyone can get type 2 diabetes, so a yearly sugar test after 30 helps.",
    bodyHi:
      "परिवार में होना, वज़न, कम हलचल और उम्र, सब मायने रखते हैं। टाइप 2 डायबिटीज़ किसी को भी हो सकती है, इसलिए 30 के बाद साल में शुगर जाँच मदद करती है।",
  },
  {
    key: "q-water-thirst",
    kind: "quiz",
    topic: "water",
    title: "Older people may not feel thirsty even when they need water.",
    titleHi: "बुज़ुर्गों को पानी की ज़रूरत होने पर भी प्यास न लगे, ऐसा हो सकता है।",
    answer: true,
    body: "The sense of thirst gets weaker with age. Sipping water through the day, even without thirst, helps prevent dehydration.",
    bodyHi:
      "उम्र के साथ प्यास का एहसास कम हो जाता है। प्यास न लगे तब भी दिन भर घूँट-घूँट पानी पीने से पानी की कमी नहीं होती।",
  },
  {
    key: "q-dengue-day",
    kind: "quiz",
    topic: "season",
    title: "Dengue mosquitoes mostly bite at night.",
    titleHi: "डेंगू के मच्छर ज़्यादातर रात में काटते हैं।",
    answer: false,
    body: "The mosquito that spreads dengue bites mostly in the daytime, especially early morning and late afternoon. Cover up and empty standing water.",
    bodyHi:
      "डेंगू फैलाने वाला मच्छर ज़्यादातर दिन में काटता है, ख़ासकर सुबह और शाम से पहले। पूरे कपड़े पहनें और जमा पानी खाली करें।",
    months: MONSOON,
  },
  {
    key: "q-walk-sugar",
    kind: "quiz",
    topic: "move",
    title: "A short walk after meals can help lower blood sugar.",
    titleHi: "खाने के बाद थोड़ी सैर से शुगर कम करने में मदद मिलती है।",
    answer: true,
    body: "Muscles use sugar while you move. Even 10 to 15 minutes of easy walking after a meal makes a difference.",
    bodyHi:
      "चलते समय मांसपेशियाँ शुगर का इस्तेमाल करती हैं। खाने के बाद 10 से 15 मिनट हल्का टहलना भी फ़र्क डालता है।",
  },
  {
    key: "q-fever-cold-water",
    kind: "quiz",
    topic: "general",
    title: "Sponging with ice-cold water is best for a high fever.",
    titleHi: "तेज़ बुखार में बर्फ़ जैसे ठंडे पानी से पोंछना सबसे अच्छा है।",
    answer: false,
    body: "Very cold water can cause shivering, which raises body heat. Lukewarm water is better, along with the medicine your doctor advised.",
    bodyHi:
      "बहुत ठंडे पानी से कँपकँपी हो सकती है, जिससे शरीर की गर्मी बढ़ती है। गुनगुना पानी बेहतर है, साथ में डॉक्टर की बताई दवा।",
  },
  {
    key: "q-sleep-hours",
    kind: "quiz",
    topic: "sleep",
    title: "Most adults need 7 to 9 hours of sleep.",
    titleHi: "ज़्यादातर बड़ों को 7 से 9 घंटे की नींद चाहिए।",
    answer: true,
    body: "Regular short sleep is linked to weight gain, high BP and low mood. A steady bedtime helps.",
    bodyHi:
      "लगातार कम नींद से वज़न, बीपी और उदासी बढ़ सकती है। रोज़ एक ही समय सोना मदद करता है।",
  },
  {
    key: "q-brown-sugar",
    kind: "quiz",
    topic: "food",
    title: "Jaggery and brown sugar are safe in any amount with diabetes.",
    titleHi: "डायबिटीज़ में गुड़ और ब्राउन शुगर कितनी भी खा सकते हैं।",
    answer: false,
    body: "Jaggery, honey and brown sugar raise blood sugar much like white sugar. Keep all of them small.",
    bodyHi:
      "गुड़, शहद और ब्राउन शुगर भी सफ़ेद चीनी जैसी ही शुगर बढ़ाते हैं। सभी को थोड़ा ही लें।",
  },
  {
    key: "q-hand-wash",
    kind: "quiz",
    topic: "hygiene",
    title: "Washing hands with soap can prevent loose motions in children.",
    titleHi: "साबुन से हाथ धोने से बच्चों में दस्त रुक सकते हैं।",
    answer: true,
    body: "Handwashing before meals and after the toilet is one of the simplest ways to prevent stomach infections.",
    bodyHi:
      "खाने से पहले और शौच के बाद हाथ धोना पेट के संक्रमण से बचने का सबसे आसान तरीका है।",
  },
  {
    key: "q-heat-stroke",
    kind: "quiz",
    topic: "season",
    title: "Heat stroke is an emergency that needs a doctor at once.",
    titleHi: "लू लगना आपात स्थिति है, तुरंत डॉक्टर चाहिए।",
    answer: true,
    body: "Cool the person with water in the shade and get medical help straight away.",
    bodyHi: "व्यक्ति को छाँव में पानी से ठंडा करें और तुरंत डॉक्टर की मदद लें।",
    months: SUMMER,
  },
  {
    key: "q-bp-stop",
    kind: "quiz",
    topic: "heart",
    title: "Once BP readings are normal, you can stop the tablets.",
    titleHi: "बीपी सामान्य हो जाए तो दवा बंद कर सकते हैं।",
    answer: false,
    body: "Normal readings usually mean the tablets are working. Only change them with your doctor.",
    bodyHi:
      "सामान्य रीडिंग का मतलब अक्सर यह है कि दवा काम कर रही है। बदलाव सिर्फ़ डॉक्टर से पूछकर करें।",
    audience: ["hypertension"],
  },
];
