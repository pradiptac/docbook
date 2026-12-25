/**
 * Plan J1: starting points for common procedures. Every plan begins from one
 * of these and the doctor reviews and edits it before the patient sees it;
 * nothing here reaches a patient without the doctor sending it.
 */

export type ProcedureStepKind =
  | "food"
  | "drink"
  | "medicine"
  | "bring"
  | "companion"
  | "other";

export type ProcedureStep = {
  id: string;
  kind: ProcedureStepKind;
  text: string;
  textHi?: string | null;
  /** Hours before the procedure this applies from; 0 means no set time. */
  hoursBefore: number;
  /** Send the patient a reminder before that time. */
  remind: boolean;
};

/** Plan J2: what is normal on which days after the procedure. Day 0 is the day of the procedure. */
export type RecoveryNote = {
  id: string;
  fromDay: number;
  toDay: number;
  text: string;
  textHi?: string | null;
};

export type ReviewKind = "review" | "stitches" | "dressing" | "results";

type BaseTemplate = {
  key: string;
  title: string;
  titleHi: string;
  steps: ProcedureStep[];
  infoEn: string;
  infoHi: string;
};

export type ProcedureTemplate = BaseTemplate & {
  /** Days of daily recovery check-ins after the procedure (0 = none). */
  recoveryDays: number;
  /** Days after the procedure for a review, stitch removal or dressing change (null = none). */
  reviewAfterDays: number | null;
  reviewKind: ReviewKind | null;
  expect: RecoveryNote[];
};

const MED: ProcedureStep = {
  id: "med",
  kind: "medicine",
  text: "Tell the clinic if you take blood thinners (such as aspirin or clopidogrel) or diabetes medicines. Do not stop any medicine unless your doctor tells you to.",
  textHi:
    "अगर आप खून पतला करने की दवा (जैसे एस्पिरिन या क्लोपिडोग्रेल) या शुगर की दवा लेते हैं तो क्लिनिक को बताएँ। डॉक्टर के कहे बिना कोई दवा बंद न करें।",
  hoursBefore: 0,
  remind: false,
};

const BRING: ProcedureStep = {
  id: "bring",
  kind: "bring",
  text: "Bring your recent reports and the medicines you take, in their boxes.",
  textHi: "अपनी हाल की रिपोर्ट और जो दवाएँ आप लेते हैं, उनके डिब्बों के साथ लाएँ।",
  hoursBefore: 0,
  remind: false,
};

const ESCORT: ProcedureStep = {
  id: "escort",
  kind: "companion",
  text: "Come with an adult who can take you home. Do not drive yourself on this day.",
  textHi: "किसी बड़े व्यक्ति के साथ आएँ जो आपको घर ले जा सके। इस दिन ख़ुद गाड़ी न चलाएँ।",
  hoursBefore: 0,
  remind: false,
};

const FAST_FOOD = (hours: number): ProcedureStep => ({
  id: "food",
  kind: "food",
  text: "Stop eating solid food.",
  textHi: "ठोस खाना बंद कर दें।",
  hoursBefore: hours,
  remind: true,
});

const FAST_DRINK: ProcedureStep = {
  id: "drink",
  kind: "drink",
  text: "Stop drinking water and all other drinks.",
  textHi: "पानी और बाकी सभी पेय बंद कर दें।",
  hoursBefore: 2,
  remind: true,
};

const BASE: BaseTemplate[] = [
  {
    key: "cataract",
    title: "Cataract surgery",
    titleHi: "मोतियाबिंद का ऑपरेशन",
    steps: [
      {
        id: "face",
        kind: "other",
        text: "Wash your face. Do not use eye make-up or face cream on the day.",
        textHi: "चेहरा धो लें। उस दिन आँखों का मेकअप या फ़ेस क्रीम न लगाएँ।",
        hoursBefore: 0,
        remind: false,
      },
      FAST_FOOD(6),
      FAST_DRINK,
      MED,
      BRING,
      ESCORT,
    ],
    infoEn:
      "Cataract surgery replaces the cloudy lens in your eye with a clear artificial lens. It usually takes 15 to 30 minutes and you go home the same day. The eye is numbed with drops or an injection, so it should not hurt. Afterwards you wear an eye shield and use eye drops for a few weeks.\n\nCall the clinic at once if you have severe eye pain, sudden loss of vision, or the eye becomes very red.",
    infoHi:
      "मोतियाबिंद के ऑपरेशन में आँख के धुंधले लेंस को एक साफ़ कृत्रिम लेंस से बदला जाता है। इसमें आम तौर पर 15 से 30 मिनट लगते हैं और आप उसी दिन घर जाते हैं। आँख को ड्रॉप या इंजेक्शन से सुन्न किया जाता है, इसलिए दर्द नहीं होना चाहिए। बाद में कुछ हफ़्ते आँख पर शील्ड लगानी होती है और आई ड्रॉप डालनी होती हैं।\n\nअगर आँख में तेज़ दर्द हो, अचानक दिखना कम हो जाए या आँख बहुत लाल हो जाए तो तुरंत क्लिनिक को फ़ोन करें।",
  },
  {
    key: "endoscopy",
    title: "Endoscopy (food pipe and stomach)",
    titleHi: "एंडोस्कोपी (खाने की नली और पेट)",
    steps: [FAST_FOOD(8), FAST_DRINK, MED, BRING, ESCORT],
    infoEn:
      "An endoscopy uses a thin, flexible tube with a camera to look at your food pipe, stomach and the first part of the gut. It takes about 10 to 20 minutes. Your throat is numbed with a spray and you may get a medicine to relax you. Your throat may feel sore for a day.\n\nCall the clinic at once if you have severe chest or belly pain, vomit blood, pass black stools or get a high fever.",
    infoHi:
      "एंडोस्कोपी में कैमरे वाली एक पतली, मुड़ने वाली नली से खाने की नली, पेट और आँत के पहले हिस्से को देखा जाता है। इसमें लगभग 10 से 20 मिनट लगते हैं। गले को स्प्रे से सुन्न किया जाता है और आराम के लिए दवा दी जा सकती है। एक दिन तक गले में खराश रह सकती है।\n\nअगर सीने या पेट में तेज़ दर्द हो, खून की उल्टी हो, काला मल आए या तेज़ बुख़ार हो तो तुरंत क्लिनिक को फ़ोन करें।",
  },
  {
    key: "colonoscopy",
    title: "Colonoscopy",
    titleHi: "कोलोनोस्कोपी",
    steps: [
      {
        id: "liquids",
        kind: "food",
        text: "Have only clear liquids, such as clear soup, juice without pulp and water.",
        textHi: "सिर्फ़ साफ़ तरल लें, जैसे साफ़ सूप, बिना गूदे का जूस और पानी।",
        hoursBefore: 24,
        remind: true,
      },
      {
        id: "prep",
        kind: "medicine",
        text: "Start the bowel preparation exactly as your doctor prescribed.",
        textHi: "पेट साफ़ करने की दवा ठीक वैसे ही शुरू करें जैसे डॉक्टर ने लिखी है।",
        hoursBefore: 16,
        remind: true,
      },
      FAST_DRINK,
      MED,
      BRING,
      ESCORT,
    ],
    infoEn:
      "A colonoscopy uses a thin, flexible tube with a camera to look inside your large bowel. The bowel must be completely empty, so following the preparation is very important. It takes about 20 to 45 minutes and you usually get a medicine that makes you sleepy. You may feel bloated for a few hours.\n\nCall the clinic at once if you have severe belly pain, a lot of bleeding from the back passage or a high fever.",
    infoHi:
      "कोलोनोस्कोपी में कैमरे वाली एक पतली, मुड़ने वाली नली से बड़ी आँत के अंदर देखा जाता है। आँत पूरी तरह ख़ाली होनी चाहिए, इसलिए तैयारी ठीक से करना बहुत ज़रूरी है। इसमें लगभग 20 से 45 मिनट लगते हैं और आम तौर पर नींद लाने वाली दवा दी जाती है। कुछ घंटे पेट फूला हुआ लग सकता है।\n\nअगर पेट में तेज़ दर्द हो, मल के रास्ते से बहुत ख़ून आए या तेज़ बुख़ार हो तो तुरंत क्लिनिक को फ़ोन करें।",
  },
  {
    key: "minor_surgery",
    title: "Minor procedure (local anaesthesia)",
    titleHi: "छोटा ऑपरेशन (लोकल एनेस्थीसिया)",
    steps: [
      {
        id: "meal",
        kind: "food",
        text: "Have a light meal as usual before you come.",
        textHi: "आने से पहले रोज़ की तरह हल्का खाना खा लें।",
        hoursBefore: 0,
        remind: false,
      },
      {
        id: "bathe",
        kind: "other",
        text: "Bathe and wear loose, comfortable clothes.",
        textHi: "नहा लें और ढीले, आरामदायक कपड़े पहनें।",
        hoursBefore: 0,
        remind: false,
      },
      MED,
      BRING,
    ],
    infoEn:
      "A minor procedure is done with an injection that numbs only the area being treated, so you stay awake. Most take less than an hour and you go home the same day. You may feel some pain once the numbness wears off. Keep the dressing clean and dry until the doctor says otherwise.\n\nCall the clinic at once if you have heavy bleeding, redness or swelling that keeps growing, pus, or a fever.",
    infoHi:
      "छोटा ऑपरेशन ऐसे इंजेक्शन से किया जाता है जो सिर्फ़ उसी जगह को सुन्न करता है, इसलिए आप जागते रहते हैं। ज़्यादातर में एक घंटे से कम लगता है और आप उसी दिन घर जाते हैं। सुन्नपन ख़त्म होने पर थोड़ा दर्द हो सकता है। जब तक डॉक्टर न कहें, पट्टी को साफ़ और सूखा रखें।\n\nअगर बहुत ख़ून बहे, लाली या सूजन बढ़ती जाए, मवाद आए या बुख़ार हो तो तुरंत क्लिनिक को फ़ोन करें।",
  },
  {
    key: "tooth_extraction",
    title: "Tooth extraction",
    titleHi: "दाँत निकालना",
    steps: [
      {
        id: "meal",
        kind: "food",
        text: "Have a light meal before you come.",
        textHi: "आने से पहले हल्का खाना खा लें।",
        hoursBefore: 0,
        remind: false,
      },
      {
        id: "brush",
        kind: "other",
        text: "Brush your teeth gently on the day.",
        textHi: "उस दिन दाँत हल्के से ब्रश करें।",
        hoursBefore: 0,
        remind: false,
      },
      MED,
    ],
    infoEn:
      "A tooth extraction removes a tooth after the area is numbed with an injection. It usually takes 20 to 40 minutes. Afterwards you bite on a gauze pad to stop the bleeding. For the first day avoid spitting, using a straw, smoking and hot drinks.\n\nCall the clinic if bleeding does not stop after an hour of pressure, if swelling gets worse after 3 days, or if you get a fever.",
    infoHi:
      "दाँत निकालने में पहले उस जगह को इंजेक्शन से सुन्न किया जाता है। इसमें आम तौर पर 20 से 40 मिनट लगते हैं। बाद में ख़ून रोकने के लिए रुई का पैड दबाकर रखना होता है। पहले दिन थूकें नहीं, स्ट्रॉ का इस्तेमाल न करें, धूम्रपान न करें और गरम पेय न लें।\n\nअगर एक घंटे दबाने के बाद भी ख़ून न रुके, 3 दिन बाद सूजन बढ़े या बुख़ार हो तो क्लिनिक को फ़ोन करें।",
  },
  {
    key: "iud",
    title: "IUD (Copper-T) fitting",
    titleHi: "आईयूडी (कॉपर-टी) लगवाना",
    steps: [
      {
        id: "meal",
        kind: "food",
        text: "Have a normal meal before you come.",
        textHi: "आने से पहले सामान्य खाना खा लें।",
        hoursBefore: 0,
        remind: false,
      },
      {
        id: "pad",
        kind: "bring",
        text: "Bring a sanitary pad.",
        textHi: "एक सैनिटरी पैड साथ लाएँ।",
        hoursBefore: 0,
        remind: false,
      },
      {
        id: "preg",
        kind: "other",
        text: "Tell the doctor if there is any chance you might be pregnant.",
        textHi: "अगर गर्भवती होने की ज़रा भी संभावना हो तो डॉक्टर को बताएँ।",
        hoursBefore: 0,
        remind: false,
      },
    ],
    infoEn:
      "An IUD (Copper-T) is a small device placed inside the womb to prevent pregnancy. Fitting takes about 5 to 15 minutes in the clinic. You may have cramps like period pain and some spotting for a few days. Your doctor will show you how to check the threads.\n\nCall the clinic if you have severe belly pain, fever, unusual discharge or heavy bleeding.",
    infoHi:
      "आईयूडी (कॉपर-टी) गर्भ रोकने के लिए बच्चेदानी के अंदर लगाया जाने वाला एक छोटा उपकरण है। क्लिनिक में इसे लगाने में लगभग 5 से 15 मिनट लगते हैं। कुछ दिन माहवारी जैसा दर्द और हल्का ख़ून आ सकता है। डॉक्टर धागे जाँचने का तरीका बताएँगे।\n\nअगर पेट में तेज़ दर्द हो, बुख़ार हो, असामान्य स्राव हो या बहुत ख़ून आए तो क्लिनिक को फ़ोन करें।",
  },
  {
    key: "biopsy",
    title: "Biopsy",
    titleHi: "बायोप्सी",
    steps: [MED, BRING, ESCORT],
    infoEn:
      "A biopsy takes a small piece of tissue so it can be checked in a laboratory. The area is usually numbed first. It takes about 15 to 30 minutes, and results usually come in a few days to a week. The spot may be sore or bruised for a few days.\n\nCall the clinic if bleeding does not stop, pain or swelling keeps growing, or you get a fever.",
    infoHi:
      "बायोप्सी में ऊतक का एक छोटा टुकड़ा लेकर लैब में जाँचा जाता है। आम तौर पर पहले उस जगह को सुन्न किया जाता है। इसमें लगभग 15 से 30 मिनट लगते हैं और नतीजे कुछ दिनों से एक हफ़्ते में आते हैं। कुछ दिन वह जगह दुख सकती है या नीली पड़ सकती है।\n\nअगर ख़ून न रुके, दर्द या सूजन बढ़ती जाए या बुख़ार हो तो क्लिनिक को फ़ोन करें।",
  },
  {
    key: "custom",
    title: "Other procedure",
    titleHi: "दूसरी प्रक्रिया",
    steps: [MED, BRING],
    infoEn: "",
    infoHi: "",
  },
];

const RECOVERY: Record<
  string,
  Omit<ProcedureTemplate, keyof BaseTemplate>
> = {
  cataract: {
    recoveryDays: 7,
    reviewAfterDays: 1,
    reviewKind: "review",
    expect: [
      {
        id: "e1",
        fromDay: 0,
        toDay: 1,
        text: "Your vision may be blurry and the eye may feel gritty or watery. This is normal.",
        textHi: "नज़र धुंधली हो सकती है और आँख में किरकिराहट या पानी आ सकता है। यह सामान्य है।",
      },
      {
        id: "e2",
        fromDay: 2,
        toDay: 7,
        text: "Vision usually gets clearer day by day. Keep using the eye drops, wear the shield at night and do not rub the eye.",
        textHi: "नज़र आम तौर पर दिन-ब-दिन साफ़ होती जाती है। आई ड्रॉप डालते रहें, रात में शील्ड लगाएँ और आँख न मलें।",
      },
    ],
  },
  endoscopy: {
    recoveryDays: 2,
    reviewAfterDays: null,
    reviewKind: null,
    expect: [
      {
        id: "e1",
        fromDay: 0,
        toDay: 2,
        text: "A sore throat and some bloating are common and usually pass within a day.",
        textHi: "गले में खराश और पेट फूलना आम है और आम तौर पर एक दिन में ठीक हो जाता है।",
      },
    ],
  },
  colonoscopy: {
    recoveryDays: 2,
    reviewAfterDays: null,
    reviewKind: null,
    expect: [
      {
        id: "e1",
        fromDay: 0,
        toDay: 2,
        text: "Bloating and passing wind are common for a few hours. A small streak of blood is possible if a polyp was removed.",
        textHi: "कुछ घंटे पेट फूलना और गैस निकलना आम है। अगर पॉलिप निकाला गया हो तो मल में थोड़ा ख़ून दिख सकता है।",
      },
    ],
  },
  minor_surgery: {
    recoveryDays: 7,
    reviewAfterDays: 7,
    reviewKind: "stitches",
    expect: [
      {
        id: "e1",
        fromDay: 0,
        toDay: 2,
        text: "Some pain and mild swelling around the wound are normal. Keep the dressing clean and dry.",
        textHi: "घाव के आसपास थोड़ा दर्द और हल्की सूजन सामान्य है। पट्टी को साफ़ और सूखा रखें।",
      },
      {
        id: "e2",
        fromDay: 3,
        toDay: 7,
        text: "Pain and swelling should get less each day. The wound may itch as it heals.",
        textHi: "दर्द और सूजन हर दिन कम होनी चाहिए। भरते समय घाव में खुजली हो सकती है।",
      },
    ],
  },
  tooth_extraction: {
    recoveryDays: 3,
    reviewAfterDays: null,
    reviewKind: null,
    expect: [
      {
        id: "e1",
        fromDay: 0,
        toDay: 1,
        text: "Some oozing of blood and swelling of the cheek are normal. A cold pack on the cheek helps.",
        textHi: "थोड़ा ख़ून रिसना और गाल में सूजन सामान्य है। गाल पर ठंडी सिकाई से आराम मिलता है।",
      },
      {
        id: "e2",
        fromDay: 2,
        toDay: 3,
        text: "Swelling is often worst on day 2 or 3 and then settles. Eat soft food and rinse gently with warm salt water.",
        textHi: "सूजन अक्सर दूसरे या तीसरे दिन सबसे ज़्यादा होती है और फिर कम हो जाती है। नरम खाना खाएँ और गुनगुने नमक के पानी से हल्के से कुल्ला करें।",
      },
    ],
  },
  iud: {
    recoveryDays: 3,
    reviewAfterDays: 42,
    reviewKind: "review",
    expect: [
      {
        id: "e1",
        fromDay: 0,
        toDay: 3,
        text: "Cramps and light spotting are common for a few days. A painkiller your doctor advised and a hot water bag help.",
        textHi: "कुछ दिन ऐंठन और हल्का ख़ून आना आम है। डॉक्टर की बताई दर्द की दवा और गरम पानी की थैली से आराम मिलता है।",
      },
    ],
  },
  biopsy: {
    recoveryDays: 3,
    reviewAfterDays: 7,
    reviewKind: "results",
    expect: [
      {
        id: "e1",
        fromDay: 0,
        toDay: 3,
        text: "The spot may be sore or bruised for a few days. Keep it clean and dry.",
        textHi: "कुछ दिन वह जगह दुख सकती है या नीली पड़ सकती है। उसे साफ़ और सूखा रखें।",
      },
    ],
  },
  custom: { recoveryDays: 3, reviewAfterDays: null, reviewKind: null, expect: [] },
};

export const PROCEDURE_LIBRARY: ProcedureTemplate[] = BASE.map((t) => ({
  ...t,
  ...(RECOVERY[t.key] ?? RECOVERY.custom!),
}));

export function procedureTemplate(key: string): ProcedureTemplate | undefined {
  return PROCEDURE_LIBRARY.find((t) => t.key === key);
}
