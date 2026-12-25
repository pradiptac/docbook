/**
 * Plan F3: built-in patient leaflets in English and Hindi. Plain, general
 * advice that most doctors in India would give; the doctor chooses which to
 * hand out and can write their own. Bodies use the light handout format:
 * "## " heading lines, "- " bullet lines, other lines are paragraphs.
 */

export type BuiltinHandout = {
  key: string;
  title: string;
  titleHi: string;
  /** Lower-case words matched against the diagnosis to suggest the leaflet. */
  tags: string[];
  bodyEn: string;
  bodyHi: string;
};

export const BUILTIN_HANDOUTS: BuiltinHandout[] = [
  {
    key: "fever",
    title: "Fever: care at home",
    titleHi: "बुखार: घर पर देखभाल",
    tags: ["fever", "pyrexia", "viral", "febrile", "bukhar"],
    bodyEn: `Most fevers are caused by viral infections and settle in 3 to 5 days.
## What helps
- Drink plenty of fluids: water, ORS, soups, coconut water, buttermilk.
- Rest. Wear light cotton clothes and keep the room airy.
- Sponge with lukewarm (not cold) water if you feel very hot.
- Take paracetamol only in the dose your doctor wrote. Keep at least 4 to 6 hours between doses.
- Do not start antibiotics on your own.
## See a doctor again if
- Fever lasts more than 3 days, or goes above 103 °F (39.4 °C).
- There is a rash, bleeding from gums or nose, or black stools.
- There is severe headache, stiff neck, confusion or a fit.
- Breathing is fast or difficult, or there is chest pain.
- Very little urine, or unable to keep fluids down.
- In a baby under 3 months, any fever needs a doctor the same day.`,
    bodyHi: `ज़्यादातर बुखार वायरल संक्रमण से होते हैं और 3 से 5 दिन में उतर जाते हैं।
## क्या करें
- खूब तरल पिएँ: पानी, ORS, सूप, नारियल पानी, छाछ।
- आराम करें। हल्के सूती कपड़े पहनें और कमरे में हवा आने दें।
- बहुत गर्मी लगे तो गुनगुने (ठंडे नहीं) पानी से शरीर पोंछें।
- पैरासिटामोल सिर्फ़ उतनी मात्रा में लें जितनी डॉक्टर ने लिखी है। दो खुराकों के बीच कम से कम 4 से 6 घंटे रखें।
- अपने आप एंटीबायोटिक शुरू न करें।
## फिर से डॉक्टर को दिखाएँ अगर
- बुखार 3 दिन से ज़्यादा रहे, या 103 °F (39.4 °C) से ऊपर जाए।
- शरीर पर दाने हों, मसूड़ों या नाक से खून आए, या मल काला हो।
- तेज़ सिरदर्द, गर्दन में अकड़न, भ्रम या दौरा हो।
- साँस तेज़ चले या लेने में तकलीफ़ हो, या सीने में दर्द हो।
- पेशाब बहुत कम हो, या कुछ भी पीने पर उल्टी हो जाए।
- 3 महीने से छोटे बच्चे को कोई भी बुखार हो तो उसी दिन डॉक्टर को दिखाएँ।`,
  },
  {
    key: "diarrhoea_ors",
    title: "Loose motions and ORS",
    titleHi: "दस्त और ORS",
    tags: [
      "diarrhoea",
      "diarrhea",
      "loose motion",
      "gastroenteritis",
      "dehydration",
      "vomiting",
      "ors",
    ],
    bodyEn: `The biggest danger with loose motions is losing too much water. ORS replaces it.
## How to make ORS
- Wash your hands. Empty one ORS packet into 1 litre of clean drinking water (boiled and cooled).
- Stir well. Use it within 24 hours, then make fresh.
- Sip slowly and often. After every loose motion, an adult takes 1 to 2 glasses; a child takes half to 1 glass.
- If there is vomiting, wait 10 minutes and then give small sips again.
## Food
- Keep eating: khichdi, curd rice, banana, dal water, idli, boiled potato.
- Keep breastfeeding babies.
- Avoid fried food, very sweet drinks and packaged juices.
- For children, zinc tablets for 14 days if your doctor prescribed them.
## See a doctor again if
- Blood in the stool.
- Very little or no urine for 6 to 8 hours, a dry mouth, or sunken eyes.
- Constant vomiting, or unable to drink.
- High fever, severe belly pain, or unusual sleepiness.
- Loose motions continue beyond 3 days.`,
    bodyHi: `दस्त में सबसे बड़ा ख़तरा शरीर से बहुत ज़्यादा पानी निकल जाना है। ORS उसकी भरपाई करता है।
## ORS कैसे बनाएँ
- हाथ धोएँ। ORS का एक पैकेट 1 लीटर साफ़ पीने के पानी (उबालकर ठंडा किया हुआ) में डालें।
- अच्छी तरह घोलें। 24 घंटे में इस्तेमाल करें, फिर नया बनाएँ।
- धीरे-धीरे और बार-बार घूँट लें। हर दस्त के बाद बड़े 1 से 2 गिलास और बच्चे आधा से 1 गिलास लें।
- उल्टी हो तो 10 मिनट रुकें, फिर थोड़ा-थोड़ा दोबारा दें।
## खाना
- खाना जारी रखें: खिचड़ी, दही-चावल, केला, दाल का पानी, इडली, उबला आलू।
- स्तनपान करने वाले बच्चों को दूध पिलाते रहें।
- तली चीज़ें, बहुत मीठे पेय और पैकेट वाले जूस न लें।
- बच्चों को ज़िंक की गोली 14 दिन तक, अगर डॉक्टर ने लिखी हो।
## फिर से डॉक्टर को दिखाएँ अगर
- मल में खून आए।
- 6 से 8 घंटे तक पेशाब बहुत कम या बिल्कुल न हो, मुँह सूखे, या आँखें धँसी लगें।
- लगातार उल्टी हो, या कुछ पी न सकें।
- तेज़ बुखार, पेट में तेज़ दर्द, या असामान्य सुस्ती हो।
- दस्त 3 दिन से ज़्यादा चलें।`,
  },
  {
    key: "dengue",
    title: "Dengue: care at home and warning signs",
    titleHi: "डेंगू: घर पर देखभाल और ख़तरे के संकेत",
    tags: ["dengue", "platelet", "ns1"],
    bodyEn: `Dengue usually gets better in about a week. The most careful time is when the fever comes down (often days 3 to 7).
## What helps
- Drink at least 2.5 to 3 litres a day: water, ORS, coconut water, soups, juices.
- Rest completely.
- For fever and pain, take only paracetamol, as your doctor advised.
- Do not take aspirin, ibuprofen or other pain killers: they can increase bleeding.
- Get the blood tests done on the days your doctor asked.
- Use mosquito nets and repellent so others at home are not bitten.
## Go to the hospital at once if
- Severe belly pain or repeated vomiting.
- Bleeding from gums or nose, blood in vomit or urine, or black stools.
- Cold, clammy hands and feet, or feeling faint.
- Restlessness, drowsiness or confusion.
- Very little urine, or difficulty breathing.`,
    bodyHi: `डेंगू आमतौर पर लगभग एक हफ़्ते में ठीक हो जाता है। सबसे ज़्यादा सावधानी तब चाहिए जब बुखार उतरता है (अक्सर तीसरे से सातवें दिन)।
## क्या करें
- दिन में कम से कम 2.5 से 3 लीटर पिएँ: पानी, ORS, नारियल पानी, सूप, जूस।
- पूरा आराम करें।
- बुखार और दर्द के लिए सिर्फ़ पैरासिटामोल लें, जैसा डॉक्टर ने बताया है।
- एस्पिरिन, आइबुप्रोफ़ेन या दूसरी दर्द की दवाएँ न लें: इनसे खून बहना बढ़ सकता है।
- खून की जाँच उन्हीं दिनों कराएँ जब डॉक्टर ने कहा है।
- मच्छरदानी और मच्छर भगाने वाली क्रीम लगाएँ, ताकि घर के दूसरे लोगों को मच्छर न काटें।
## तुरंत अस्पताल जाएँ अगर
- पेट में तेज़ दर्द या बार-बार उल्टी हो।
- मसूड़ों या नाक से खून, उल्टी या पेशाब में खून, या मल काला हो।
- हाथ-पैर ठंडे और चिपचिपे लगें, या चक्कर आए।
- बेचैनी, ज़्यादा नींद या भ्रम हो।
- पेशाब बहुत कम हो, या साँस लेने में तकलीफ़ हो।`,
  },
  {
    key: "diabetes_diet",
    title: "Eating well with diabetes",
    titleHi: "डायबिटीज़ में सही खान-पान",
    tags: [
      "diabetes",
      "diabetic",
      "sugar",
      "dm",
      "t2dm",
      "hyperglycaemia",
      "hba1c",
      "prediabetes",
    ],
    bodyEn: `Food, activity and medicines together keep sugar in control.
## The plate
- Half the plate: vegetables and salad.
- A quarter: protein such as dal, chana, rajma, paneer, curd, egg, fish or chicken.
- A quarter: whole grains such as roti from whole wheat, millets (jowar, bajra, ragi), brown rice. Keep rice and roti portions small.
## Every day
- Eat at regular times. Do not skip meals, especially if you take insulin or sugar tablets.
- Choose whole fruit (guava, apple, orange, papaya) over juice. One or two servings a day.
- Avoid sugar, sweets, sweetened drinks, maida, fried snacks and bakery items.
- Walk at least 30 minutes on most days.
- Check your sugar as your doctor advised and bring the readings to your visit.
- Look at your feet daily for cuts or blisters.
## Low sugar (hypo): shaking, sweating, confusion
- Take 3 to 4 teaspoons of sugar or glucose in water, or a glass of juice, at once.
- Check again after 15 minutes. Then eat a proper snack or meal.
- Tell your doctor if this happens.`,
    bodyHi: `खाना, व्यायाम और दवाएँ मिलकर शुगर को काबू में रखते हैं।
## थाली
- आधी थाली: सब्ज़ियाँ और सलाद।
- एक चौथाई: प्रोटीन जैसे दाल, चना, राजमा, पनीर, दही, अंडा, मछली या चिकन।
- एक चौथाई: साबुत अनाज जैसे आटे की रोटी, मोटे अनाज (ज्वार, बाजरा, रागी), ब्राउन चावल। चावल और रोटी की मात्रा कम रखें।
## रोज़ाना
- तय समय पर खाएँ। खाना न छोड़ें, ख़ासकर अगर इंसुलिन या शुगर की गोलियाँ लेते हैं।
- जूस के बजाय साबुत फल (अमरूद, सेब, संतरा, पपीता) लें। दिन में एक या दो बार।
- चीनी, मिठाई, मीठे पेय, मैदा, तले नाश्ते और बेकरी की चीज़ों से बचें।
- ज़्यादातर दिनों में कम से कम 30 मिनट टहलें।
- डॉक्टर के बताए अनुसार शुगर जाँचें और रीडिंग अगली विज़िट पर लाएँ।
- रोज़ पैरों में कटने या छाले की जाँच करें।
## शुगर कम होना (हाइपो): काँपना, पसीना, भ्रम
- तुरंत 3 से 4 चम्मच चीनी या ग्लूकोज़ पानी में, या एक गिलास जूस लें।
- 15 मिनट बाद फिर जाँचें। फिर ठीक से नाश्ता या खाना खाएँ।
- ऐसा हो तो डॉक्टर को बताएँ।`,
  },
  {
    key: "high_bp",
    title: "Living with high blood pressure",
    titleHi: "हाई ब्लड प्रेशर के साथ जीना",
    tags: ["hypertension", "high bp", "blood pressure", "htn", "bp"],
    bodyEn: `High blood pressure often causes no symptoms, but over years it can harm the heart, brain and kidneys. Keeping it controlled protects them.
## Medicines
- Take your BP medicines every day at the same time, even when you feel well.
- Do not stop or change them without asking your doctor.
## Daily habits
- Less salt: no extra salt at the table; cut down pickles, papad, chips, namkeen and processed food.
- Eat more vegetables, fruit, dal and whole grains.
- Walk or exercise for 30 minutes on most days.
- Stop smoking and tobacco. Limit alcohol.
- Keep a healthy weight and sleep 7 to 8 hours.
## Checking at home
- Sit quietly for 5 minutes, arm resting at heart level, before measuring.
- Write down the readings with the date and time and bring them to your visit.
## Get help at once if
- BP is above 180/120 with headache, chest pain, breathlessness, weakness of one side, or difficulty speaking.`,
    bodyHi: `हाई ब्लड प्रेशर में अक्सर कोई लक्षण नहीं होते, पर सालों में यह दिल, दिमाग़ और किडनी को नुकसान पहुँचा सकता है। इसे काबू में रखना इन्हें बचाता है।
## दवाएँ
- BP की दवा रोज़ एक ही समय पर लें, तब भी जब आप ठीक महसूस करें।
- डॉक्टर से पूछे बिना दवा बंद या बदलें नहीं।
## रोज़ की आदतें
- नमक कम: खाने में ऊपर से नमक न डालें; अचार, पापड़, चिप्स, नमकीन और पैकेट वाला खाना कम करें।
- ज़्यादा सब्ज़ियाँ, फल, दाल और साबुत अनाज खाएँ।
- ज़्यादातर दिनों में 30 मिनट टहलें या व्यायाम करें।
- धूम्रपान और तंबाकू छोड़ें। शराब कम करें।
- वज़न ठीक रखें और 7 से 8 घंटे सोएँ।
## घर पर जाँच
- नापने से पहले 5 मिनट शांत बैठें, बाँह दिल की ऊँचाई पर टिकी रहे।
- रीडिंग तारीख़ और समय के साथ लिखें और विज़िट पर लाएँ।
## तुरंत मदद लें अगर
- BP 180/120 से ऊपर हो और साथ में सिरदर्द, सीने में दर्द, साँस फूलना, एक तरफ़ कमज़ोरी या बोलने में दिक्कत हो।`,
  },
  {
    key: "inhaler",
    title: "Using your inhaler correctly",
    titleHi: "इनहेलर सही तरीके से लेना",
    tags: [
      "asthma",
      "copd",
      "inhaler",
      "wheeze",
      "bronchitis",
      "bronchospasm",
      "mdi",
    ],
    bodyEn: `An inhaler works only if the medicine reaches the lungs. The right technique matters more than the dose.
## With a spacer (best for most people)
- Shake the inhaler and fit it into the spacer.
- Breathe out fully, away from the spacer.
- Seal your lips around the mouthpiece and press the inhaler once.
- Breathe in slowly and deeply, then hold your breath for about 10 seconds (or take 4 to 6 normal breaths through the spacer).
- Wait 30 to 60 seconds before a second puff.
## After a steroid (preventer) inhaler
- Rinse your mouth with water and spit it out.
## Remember
- Use the preventer every day, even when you feel well. Carry the reliever with you.
- Check the counter or the expiry date. Wash the spacer once a week in warm soapy water and let it air-dry.
## Get help at once if
- The reliever does not help, or you need it more than every 4 hours.
- You cannot speak a full sentence, or lips look blue.`,
    bodyHi: `इनहेलर तभी काम करता है जब दवा फेफड़ों तक पहुँचे। सही तरीका खुराक से भी ज़्यादा ज़रूरी है।
## स्पेसर के साथ (ज़्यादातर लोगों के लिए सबसे अच्छा)
- इनहेलर हिलाएँ और उसे स्पेसर में लगाएँ।
- स्पेसर से दूर मुँह करके पूरी साँस बाहर छोड़ें।
- होंठ माउथपीस पर कसकर रखें और इनहेलर एक बार दबाएँ।
- धीरे-धीरे गहरी साँस अंदर लें, फिर लगभग 10 सेकंड साँस रोकें (या स्पेसर से 4 से 6 सामान्य साँसें लें)।
- दूसरे पफ़ से पहले 30 से 60 सेकंड रुकें।
## स्टेरॉयड (प्रिवेंटर) इनहेलर के बाद
- पानी से कुल्ला करें और थूक दें।
## याद रखें
- प्रिवेंटर रोज़ लें, तब भी जब ठीक महसूस करें। रिलीवर हमेशा साथ रखें।
- काउंटर या एक्सपायरी तारीख़ देखें। स्पेसर को हफ़्ते में एक बार गुनगुने साबुन वाले पानी से धोकर हवा में सुखाएँ।
## तुरंत मदद लें अगर
- रिलीवर से आराम न मिले, या हर 4 घंटे से पहले ज़रूरत पड़े।
- पूरा वाक्य न बोल पाएँ, या होंठ नीले दिखें।`,
  },
  {
    key: "cough_cold",
    title: "Cough and cold",
    titleHi: "खाँसी और ज़ुकाम",
    tags: [
      "cough",
      "cold",
      "urti",
      "coryza",
      "pharyngitis",
      "sore throat",
      "rhinitis",
      "common cold",
    ],
    bodyEn: `Most coughs and colds are viral. They get better on their own in 7 to 10 days; a cough can last up to 3 weeks. Antibiotics do not help a viral cold.
## What helps
- Warm fluids: water, soups, tea with ginger or tulsi.
- Steam inhalation twice a day (keep children away from hot water).
- Saline nose drops for a blocked nose, especially in children.
- Honey for cough in adults and children over 1 year. Never give honey to babies under 1.
- Salt water gargles for a sore throat.
- Rest, and cover your mouth when you cough. Wash hands often.
## See a doctor again if
- Fever beyond 3 days, or breathing is fast or noisy.
- Chest pain, or coughing up blood.
- Ear pain or discharge.
- A cough lasting more than 3 weeks.
- A child is unusually sleepy, or not feeding.`,
    bodyHi: `ज़्यादातर खाँसी-ज़ुकाम वायरल होते हैं। ये 7 से 10 दिन में अपने आप ठीक होते हैं; खाँसी 3 हफ़्ते तक रह सकती है। वायरल ज़ुकाम में एंटीबायोटिक से फ़ायदा नहीं होता।
## क्या करें
- गर्म तरल: पानी, सूप, अदरक या तुलसी वाली चाय।
- दिन में दो बार भाप लें (बच्चों को गर्म पानी से दूर रखें)।
- नाक बंद हो तो सलाइन नेज़ल ड्रॉप, ख़ासकर बच्चों में।
- खाँसी के लिए शहद, बड़ों और 1 साल से बड़े बच्चों को। 1 साल से छोटे बच्चे को कभी शहद न दें।
- गले में खराश हो तो नमक के पानी से गरारे करें।
- आराम करें, और खाँसते समय मुँह ढकें। बार-बार हाथ धोएँ।
## फिर से डॉक्टर को दिखाएँ अगर
- बुखार 3 दिन से ज़्यादा रहे, या साँस तेज़ या आवाज़ के साथ चले।
- सीने में दर्द हो, या खाँसी में खून आए।
- कान में दर्द हो या कान बहे।
- खाँसी 3 हफ़्ते से ज़्यादा रहे।
- बच्चा असामान्य रूप से सुस्त हो, या दूध/खाना न ले।`,
  },
  {
    key: "acidity",
    title: "Acidity and heartburn",
    titleHi: "एसिडिटी और सीने में जलन",
    tags: [
      "acidity",
      "gerd",
      "reflux",
      "heartburn",
      "gastritis",
      "dyspepsia",
      "acid peptic",
    ],
    bodyEn: `Acidity happens when stomach acid rises into the food pipe. Small changes help a lot.
## What helps
- Eat smaller meals at regular times. Do not skip breakfast.
- Finish dinner at least 2 to 3 hours before lying down.
- Raise the head end of the bed by 6 inches, or sleep on your left side.
- Cut down tea, coffee, fizzy drinks, spicy, oily and fried food.
- Stop smoking and limit alcohol.
- Lose weight if you are overweight; avoid tight belts.
- Take acidity medicines before food, as your doctor wrote. Avoid pain killers on an empty stomach.
## See a doctor soon if
- Difficulty or pain while swallowing.
- Vomiting blood, or black stools.
- Weight loss without trying.
- Chest pain with sweating or breathlessness: this can be the heart, go to the hospital at once.`,
    bodyHi: `एसिडिटी तब होती है जब पेट का एसिड खाने की नली में ऊपर आता है। छोटे बदलाव बहुत मदद करते हैं।
## क्या करें
- थोड़ा-थोड़ा और तय समय पर खाएँ। नाश्ता न छोड़ें।
- लेटने से कम से कम 2 से 3 घंटे पहले रात का खाना खा लें।
- पलंग का सिरहाना 6 इंच ऊँचा करें, या बाईं करवट सोएँ।
- चाय, कॉफ़ी, कोल्ड ड्रिंक, मसालेदार, तैलीय और तला खाना कम करें।
- धूम्रपान छोड़ें और शराब कम करें।
- वज़न ज़्यादा है तो घटाएँ; कसी बेल्ट न पहनें।
- एसिडिटी की दवा खाने से पहले लें, जैसा डॉक्टर ने लिखा है। ख़ाली पेट दर्द की दवा न लें।
## जल्दी डॉक्टर को दिखाएँ अगर
- निगलने में दिक्कत या दर्द हो।
- उल्टी में खून आए, या मल काला हो।
- बिना कोशिश के वज़न घटे।
- पसीने या साँस फूलने के साथ सीने में दर्द: यह दिल की समस्या हो सकती है, तुरंत अस्पताल जाएँ।`,
  },
  {
    key: "back_pain",
    title: "Lower back pain: what helps",
    titleHi: "कमर के निचले हिस्से में दर्द: क्या मदद करता है",
    tags: [
      "back pain",
      "backache",
      "lumbago",
      "low back",
      "lbp",
      "sciatica",
      "muscle strain",
    ],
    bodyEn: `Most back pain comes from muscles and gets better in a few weeks. Staying gently active helps it heal faster than bed rest.
## What helps
- Keep moving: short walks several times a day. Avoid long bed rest.
- A hot water bag for 15 to 20 minutes, 2 to 3 times a day.
- Take pain medicines only as your doctor advised.
- Sit with your back supported and feet flat on the floor. Get up every 30 to 45 minutes.
- Lift by bending your knees, keeping the load close to your body. Do not twist while lifting.
- Once the worst pain settles, do the exercises your doctor or physiotherapist showed you.
## See a doctor at once if
- Numbness around the private parts or buttocks, or trouble passing urine or stool.
- Weakness in a leg, or the leg pain is getting worse.
- Back pain after a fall or injury.
- Fever or weight loss along with the pain, or pain that is worse at night.`,
    bodyHi: `ज़्यादातर कमर दर्द मांसपेशियों से होता है और कुछ हफ़्तों में ठीक हो जाता है। बिस्तर पर आराम के बजाय हल्का-फुल्का चलते-फिरते रहने से जल्दी ठीक होता है।
## क्या करें
- चलते रहें: दिन में कई बार थोड़ा टहलें। लंबे समय तक बिस्तर पर न रहें।
- दिन में 2 से 3 बार 15 से 20 मिनट गर्म पानी की थैली से सिकाई करें।
- दर्द की दवा सिर्फ़ डॉक्टर के बताए अनुसार लें।
- पीठ को सहारा देकर बैठें, पैर ज़मीन पर सीधे रखें। हर 30 से 45 मिनट में उठें।
- वज़न उठाते समय घुटने मोड़ें और सामान शरीर के पास रखें। उठाते समय मुड़ें नहीं।
- सबसे तेज़ दर्द कम हो जाए तो वे व्यायाम करें जो डॉक्टर या फ़िज़ियोथेरेपिस्ट ने बताए हैं।
## तुरंत डॉक्टर को दिखाएँ अगर
- गुप्तांगों या कूल्हों के आसपास सुन्नपन हो, या पेशाब या मल त्यागने में दिक्कत हो।
- पैर में कमज़ोरी हो, या पैर का दर्द बढ़ता जाए।
- गिरने या चोट के बाद कमर दर्द हो।
- दर्द के साथ बुखार या वज़न घटना हो, या दर्द रात में ज़्यादा हो।`,
  },
  {
    key: "uti",
    title: "Urine infection (UTI)",
    titleHi: "पेशाब का संक्रमण (UTI)",
    tags: [
      "uti",
      "urinary",
      "cystitis",
      "dysuria",
      "burning micturition",
      "urine infection",
    ],
    bodyEn: `A urine infection causes burning, frequent urination or lower belly pain. It usually clears with the right antibiotic.
## What helps
- Finish the full course of antibiotics, even if you feel better in a day or two.
- Drink 2.5 to 3 litres of water a day unless your doctor said otherwise.
- Do not hold urine; pass it when you feel the urge and after intercourse.
- Wipe from front to back after using the toilet.
- Wear cotton underwear and keep the area clean and dry.
## See a doctor again if
- Fever with chills, back or side pain, or vomiting.
- Blood in the urine.
- No improvement after 2 days of antibiotics.
- You are pregnant, or this keeps coming back.`,
    bodyHi: `पेशाब के संक्रमण में जलन, बार-बार पेशाब आना या पेट के निचले हिस्से में दर्द होता है। सही एंटीबायोटिक से यह आमतौर पर ठीक हो जाता है।
## क्या करें
- एंटीबायोटिक का पूरा कोर्स करें, भले एक-दो दिन में ठीक लगने लगे।
- दिन में 2.5 से 3 लीटर पानी पिएँ, जब तक डॉक्टर ने कुछ और न कहा हो।
- पेशाब रोकें नहीं; ज़रूरत लगते ही और संबंध के बाद पेशाब करें।
- शौच के बाद आगे से पीछे की ओर साफ़ करें।
- सूती अंडरवियर पहनें और उस जगह को साफ़ और सूखा रखें।
## फिर से डॉक्टर को दिखाएँ अगर
- ठंड लगकर बुखार, कमर या बगल में दर्द, या उल्टी हो।
- पेशाब में खून आए।
- एंटीबायोटिक के 2 दिन बाद भी आराम न हो।
- आप गर्भवती हैं, या यह बार-बार होता है।`,
  },
  {
    key: "antibiotics",
    title: "Taking antibiotics the right way",
    titleHi: "एंटीबायोटिक सही तरीके से लेना",
    tags: [
      "antibiotic",
      "bacterial",
      "infection",
      "amoxicillin",
      "azithromycin",
      "tonsillitis",
      "cellulitis",
    ],
    bodyEn: `Antibiotics kill bacteria. Used wrongly, they stop working, for you and for everyone.
## Do
- Take every dose at the times written, for the full number of days.
- Keep the gaps even (for example every 8 hours for three times a day).
- If you miss a dose, take it when you remember, unless the next dose is near. Never double up.
- Tell your doctor about any earlier allergy to a medicine.
## Don't
- Don't stop early because you feel better.
- Don't keep leftover tablets or share them with others.
- Don't take antibiotics for a cold or viral fever unless a doctor prescribed them.
## Common side effects
- Mild loose motions or nausea: take with food unless told otherwise; curd may help.
## Stop and get help at once if
- Rash, itching, swelling of lips or face, or difficulty breathing.
- Severe or bloody diarrhoea.`,
    bodyHi: `एंटीबायोटिक बैक्टीरिया को मारते हैं। ग़लत तरीके से लेने पर ये असर करना बंद कर देते हैं, आपके लिए भी और सबके लिए भी।
## करें
- हर खुराक लिखे गए समय पर, पूरे दिनों तक लें।
- खुराकों के बीच बराबर अंतर रखें (जैसे दिन में तीन बार हो तो हर 8 घंटे)।
- खुराक छूट जाए तो याद आते ही लें, जब तक अगली खुराक का समय पास न हो। कभी दो खुराक एक साथ न लें।
- किसी दवा से पहले हुई एलर्जी के बारे में डॉक्टर को बताएँ।
## न करें
- ठीक लगने पर बीच में बंद न करें।
- बची हुई गोलियाँ न रखें और किसी और को न दें।
- ज़ुकाम या वायरल बुखार में एंटीबायोटिक न लें, जब तक डॉक्टर ने न लिखी हो।
## आम दुष्प्रभाव
- हल्के दस्त या जी मिचलाना: जब तक मना न किया हो, खाने के साथ लें; दही से मदद मिल सकती है।
## दवा रोकें और तुरंत मदद लें अगर
- दाने, खुजली, होंठ या चेहरे पर सूजन, या साँस लेने में तकलीफ़ हो।
- तेज़ या खून वाले दस्त हों।`,
  },
  {
    key: "pregnancy_diet",
    title: "Eating well in pregnancy",
    titleHi: "गर्भावस्था में सही खान-पान",
    tags: [
      "pregnancy",
      "pregnant",
      "antenatal",
      "anc",
      "gravida",
      "anaemia in pregnancy",
    ],
    bodyEn: `Good food in pregnancy helps the baby grow and keeps you strong. You do not need to eat for two, just a little more and better.
## Every day
- Dal, pulses, milk, curd, paneer, eggs, fish or chicken for protein.
- Green leafy vegetables, beans and seasonal fruit.
- Whole grains: roti, millets, rice, poha, upma.
- Iron-rich foods: spinach, chana, jaggery, dates, rajma. Have something with vitamin C (lemon, amla, orange) to absorb it.
- Take iron, folic acid and calcium tablets as your doctor advised. Take iron and calcium at different times, and not with tea.
- Drink 8 to 10 glasses of water.
## Avoid
- Alcohol, smoking and tobacco in any form.
- Raw or half-cooked eggs, meat or fish, and unpasteurised milk.
- Too much tea or coffee (keep to 1 to 2 cups a day).
- Any medicine or herbal remedy your doctor has not approved.
## For nausea
- Small, frequent dry snacks (toast, khakhra, biscuits); ginger or lemon water.`,
    bodyHi: `गर्भावस्था में अच्छा खाना बच्चे को बढ़ने में मदद करता है और आपको ताक़त देता है। दो लोगों जितना खाने की ज़रूरत नहीं, बस थोड़ा ज़्यादा और बेहतर।
## रोज़ाना
- प्रोटीन के लिए दाल, दलहन, दूध, दही, पनीर, अंडे, मछली या चिकन।
- हरी पत्तेदार सब्ज़ियाँ, फलियाँ और मौसमी फल।
- साबुत अनाज: रोटी, मोटे अनाज, चावल, पोहा, उपमा।
- आयरन वाले खाने: पालक, चना, गुड़, खजूर, राजमा। इन्हें विटामिन C (नींबू, आँवला, संतरा) के साथ लें ताकि आयरन शरीर में लगे।
- आयरन, फ़ोलिक एसिड और कैल्शियम की गोलियाँ डॉक्टर के बताए अनुसार लें। आयरन और कैल्शियम अलग-अलग समय पर लें, और चाय के साथ नहीं।
- 8 से 10 गिलास पानी पिएँ।
## इनसे बचें
- शराब, धूम्रपान और किसी भी रूप में तंबाकू।
- कच्चे या अधपके अंडे, मांस या मछली, और बिना उबला दूध।
- ज़्यादा चाय या कॉफ़ी (दिन में 1 से 2 कप तक रखें)।
- कोई भी दवा या जड़ी-बूटी जो डॉक्टर ने न बताई हो।
## जी मिचलाने पर
- थोड़ी-थोड़ी देर में सूखा नाश्ता (टोस्ट, खाखरा, बिस्किट); अदरक या नींबू पानी।`,
  },
];

export type HandoutBlock = { kind: "h" | "li" | "p"; text: string };

/** Parse the light handout format into blocks for any renderer. */
export function parseHandout(body: string): HandoutBlock[] {
  const out: HandoutBlock[] = [];
  for (const raw of body.split(/\r?\n/)) {
    const line = raw.trim();
    if (!line) continue;
    if (line.startsWith("## "))
      out.push({ kind: "h", text: line.slice(3).trim() });
    else if (/^[-*•] /.test(line))
      out.push({ kind: "li", text: line.slice(2).trim() });
    else out.push({ kind: "p", text: line });
  }
  return out;
}
