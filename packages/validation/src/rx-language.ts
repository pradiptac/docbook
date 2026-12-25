/**
 * Plain instructions for the patient's copy of a prescription, in the
 * patient's language. Only the structured parts are translated (dose times,
 * before/after food, how long); the doctor's free-text note stays as written.
 */

export type RxPhraseSet = {
  heading: string;
  morning: string;
  noon: string;
  night: string;
  afterFood: string;
  beforeFood: string;
  withFood: string;
  emptyStomach: string;
  bedtime: string;
  whenNeeded: string;
  once: string;
  twice: string;
  thrice: string;
  weekly: string;
  day: [string, string];
  week: [string, string];
  month: [string, string];
};

export const RX_PHRASES: Record<string, RxPhraseSet> = {
  hi: {
    heading: "कैसे लें",
    morning: "सुबह",
    noon: "दोपहर",
    night: "रात",
    afterFood: "खाने के बाद",
    beforeFood: "खाने से पहले",
    withFood: "खाने के साथ",
    emptyStomach: "खाली पेट",
    bedtime: "सोने से पहले",
    whenNeeded: "ज़रूरत होने पर",
    once: "दिन में एक बार",
    twice: "दिन में दो बार",
    thrice: "दिन में तीन बार",
    weekly: "हफ़्ते में एक बार",
    day: ["दिन", "दिन"],
    week: ["हफ़्ता", "हफ़्ते"],
    month: ["महीना", "महीने"],
  },
  bn: {
    heading: "কীভাবে খাবেন",
    morning: "সকালে",
    noon: "দুপুরে",
    night: "রাতে",
    afterFood: "খাওয়ার পরে",
    beforeFood: "খাওয়ার আগে",
    withFood: "খাওয়ার সাথে",
    emptyStomach: "খালি পেটে",
    bedtime: "ঘুমানোর আগে",
    whenNeeded: "প্রয়োজন হলে",
    once: "দিনে একবার",
    twice: "দিনে দুবার",
    thrice: "দিনে তিনবার",
    weekly: "সপ্তাহে একবার",
    day: ["দিন", "দিন"],
    week: ["সপ্তাহ", "সপ্তাহ"],
    month: ["মাস", "মাস"],
  },
  mr: {
    heading: "कसे घ्यावे",
    morning: "सकाळी",
    noon: "दुपारी",
    night: "रात्री",
    afterFood: "जेवणानंतर",
    beforeFood: "जेवणापूर्वी",
    withFood: "जेवणासोबत",
    emptyStomach: "उपाशी पोटी",
    bedtime: "झोपण्यापूर्वी",
    whenNeeded: "गरज असल्यास",
    once: "दिवसातून एकदा",
    twice: "दिवसातून दोनदा",
    thrice: "दिवसातून तीनदा",
    weekly: "आठवड्यातून एकदा",
    day: ["दिवस", "दिवस"],
    week: ["आठवडा", "आठवडे"],
    month: ["महिना", "महिने"],
  },
  gu: {
    heading: "કેવી રીતે લેવી",
    morning: "સવારે",
    noon: "બપોરે",
    night: "રાત્રે",
    afterFood: "જમ્યા પછી",
    beforeFood: "જમ્યા પહેલાં",
    withFood: "જમવાની સાથે",
    emptyStomach: "ખાલી પેટે",
    bedtime: "સૂતા પહેલાં",
    whenNeeded: "જરૂર પડે ત્યારે",
    once: "દિવસમાં એક વાર",
    twice: "દિવસમાં બે વાર",
    thrice: "દિવસમાં ત્રણ વાર",
    weekly: "અઠવાડિયામાં એક વાર",
    day: ["દિવસ", "દિવસ"],
    week: ["અઠવાડિયું", "અઠવાડિયા"],
    month: ["મહિનો", "મહિના"],
  },
  pa: {
    heading: "ਕਿਵੇਂ ਲੈਣੀ ਹੈ",
    morning: "ਸਵੇਰੇ",
    noon: "ਦੁਪਹਿਰੇ",
    night: "ਰਾਤ ਨੂੰ",
    afterFood: "ਖਾਣੇ ਤੋਂ ਬਾਅਦ",
    beforeFood: "ਖਾਣੇ ਤੋਂ ਪਹਿਲਾਂ",
    withFood: "ਖਾਣੇ ਦੇ ਨਾਲ",
    emptyStomach: "ਖਾਲੀ ਪੇਟ",
    bedtime: "ਸੌਣ ਤੋਂ ਪਹਿਲਾਂ",
    whenNeeded: "ਲੋੜ ਪੈਣ 'ਤੇ",
    once: "ਦਿਨ ਵਿੱਚ ਇੱਕ ਵਾਰ",
    twice: "ਦਿਨ ਵਿੱਚ ਦੋ ਵਾਰ",
    thrice: "ਦਿਨ ਵਿੱਚ ਤਿੰਨ ਵਾਰ",
    weekly: "ਹਫ਼ਤੇ ਵਿੱਚ ਇੱਕ ਵਾਰ",
    day: ["ਦਿਨ", "ਦਿਨ"],
    week: ["ਹਫ਼ਤਾ", "ਹਫ਼ਤੇ"],
    month: ["ਮਹੀਨਾ", "ਮਹੀਨੇ"],
  },
  ta: {
    heading: "எப்படி எடுப்பது",
    morning: "காலை",
    noon: "மதியம்",
    night: "இரவு",
    afterFood: "சாப்பிட்ட பின்",
    beforeFood: "சாப்பிடும் முன்",
    withFood: "சாப்பாட்டுடன்",
    emptyStomach: "வெறும் வயிற்றில்",
    bedtime: "தூங்கும் முன்",
    whenNeeded: "தேவைப்படும்போது",
    once: "நாளுக்கு ஒரு முறை",
    twice: "நாளுக்கு இரண்டு முறை",
    thrice: "நாளுக்கு மூன்று முறை",
    weekly: "வாரத்திற்கு ஒரு முறை",
    day: ["நாள்", "நாட்கள்"],
    week: ["வாரம்", "வாரங்கள்"],
    month: ["மாதம்", "மாதங்கள்"],
  },
  te: {
    heading: "ఎలా వాడాలి",
    morning: "ఉదయం",
    noon: "మధ్యాహ్నం",
    night: "రాత్రి",
    afterFood: "భోజనం తర్వాత",
    beforeFood: "భోజనానికి ముందు",
    withFood: "భోజనంతో",
    emptyStomach: "ఖాళీ కడుపుతో",
    bedtime: "నిద్రపోయే ముందు",
    whenNeeded: "అవసరమైనప్పుడు",
    once: "రోజుకు ఒకసారి",
    twice: "రోజుకు రెండుసార్లు",
    thrice: "రోజుకు మూడుసార్లు",
    weekly: "వారానికి ఒకసారి",
    day: ["రోజు", "రోజులు"],
    week: ["వారం", "వారాలు"],
    month: ["నెల", "నెలలు"],
  },
  kn: {
    heading: "ಹೇಗೆ ತೆಗೆದುಕೊಳ್ಳಬೇಕು",
    morning: "ಬೆಳಿಗ್ಗೆ",
    noon: "ಮಧ್ಯಾಹ್ನ",
    night: "ರಾತ್ರಿ",
    afterFood: "ಊಟದ ನಂತರ",
    beforeFood: "ಊಟದ ಮೊದಲು",
    withFood: "ಊಟದೊಂದಿಗೆ",
    emptyStomach: "ಖಾಲಿ ಹೊಟ್ಟೆಯಲ್ಲಿ",
    bedtime: "ಮಲಗುವ ಮೊದಲು",
    whenNeeded: "ಅಗತ್ಯವಿದ್ದಾಗ",
    once: "ದಿನಕ್ಕೆ ಒಮ್ಮೆ",
    twice: "ದಿನಕ್ಕೆ ಎರಡು ಬಾರಿ",
    thrice: "ದಿನಕ್ಕೆ ಮೂರು ಬಾರಿ",
    weekly: "ವಾರಕ್ಕೆ ಒಮ್ಮೆ",
    day: ["ದಿನ", "ದಿನಗಳು"],
    week: ["ವಾರ", "ವಾರಗಳು"],
    month: ["ತಿಂಗಳು", "ತಿಂಗಳುಗಳು"],
  },
  ml: {
    heading: "എങ്ങനെ കഴിക്കണം",
    morning: "രാവിലെ",
    noon: "ഉച്ചയ്ക്ക്",
    night: "രാത്രി",
    afterFood: "ഭക്ഷണത്തിന് ശേഷം",
    beforeFood: "ഭക്ഷണത്തിന് മുമ്പ്",
    withFood: "ഭക്ഷണത്തോടൊപ്പം",
    emptyStomach: "വെറും വയറ്റിൽ",
    bedtime: "ഉറങ്ങുന്നതിന് മുമ്പ്",
    whenNeeded: "ആവശ്യമുള്ളപ്പോൾ",
    once: "ദിവസം ഒരു തവണ",
    twice: "ദിവസം രണ്ട് തവണ",
    thrice: "ദിവസം മൂന്ന് തവണ",
    weekly: "ആഴ്ചയിൽ ഒരു തവണ",
    day: ["ദിവസം", "ദിവസം"],
    week: ["ആഴ്ച", "ആഴ്ച"],
    month: ["മാസം", "മാസം"],
  },
};

const TIMING_KEY: Record<string, keyof RxPhraseSet> = {
  "after food": "afterFood",
  "before food": "beforeFood",
  "with food": "withFood",
  "empty stomach": "emptyStomach",
  "at bedtime": "bedtime",
  "when needed": "whenNeeded",
};

function doseText(frequency: string, p: RxPhraseSet): string | null {
  const f = frequency.trim();
  const upper = f.toUpperCase();
  if (upper === "OD") return p.once;
  if (upper === "BD" || upper === "BID") return p.twice;
  if (upper === "TDS" || upper === "TID") return p.thrice;
  if (upper === "SOS" || upper === "PRN") return p.whenNeeded;
  if (upper === "HS") return p.bedtime;
  if (upper === "ONCE A WEEK" || upper === "WEEKLY") return p.weekly;
  const parts = f.split("-").map((x) => x.trim());
  if (
    parts.length !== 3 ||
    !parts.every((x) => /^(\d+(\.\d+)?|½|1\/2)$/.test(x))
  )
    return null;
  const labels = [p.morning, p.noon, p.night];
  const out = parts
    .map((x, i) => (x === "0" ? null : `${labels[i]} ${x === "1/2" ? "½" : x}`))
    .filter(Boolean);
  return out.length ? out.join(", ") : null;
}

function durationText(duration: string, p: RxPhraseSet): string | null {
  const m = /^(\d+)\s*(day|days|week|weeks|month|months)$/i.exec(
    duration.trim(),
  );
  if (!m) return null;
  const n = Number(m[1]);
  const u = (m[2] ?? "").toLowerCase();
  const unit = u.startsWith("day")
    ? p.day
    : u.startsWith("week")
      ? p.week
      : p.month;
  return `${n} ${n === 1 ? unit[0] : unit[1]}`;
}

function timingText(
  timing: string | null | undefined,
  p: RxPhraseSet,
): string | null {
  const key = timing ? TIMING_KEY[timing.trim().toLowerCase()] : undefined;
  return key ? (p[key] as string) : null;
}

/**
 * The patient-language line for one medicine, e.g. Hindi "सुबह 1, रात 1 ·
 * खाने के बाद · 5 दिन". Null for English or when nothing could be translated.
 */
export function patientRxInstruction(
  item: {
    frequency?: string | null;
    timing?: string | null;
    duration?: string | null;
  },
  locale: string,
): string | null {
  const p = RX_PHRASES[locale];
  if (!p) return null;
  const parts = [
    item.frequency ? doseText(item.frequency, p) : null,
    timingText(item.timing, p),
    item.duration ? durationText(item.duration, p) : null,
  ].filter((x): x is string => Boolean(x));
  // Bedtime from HS and "At bedtime" timing would repeat.
  const unique = [...new Set(parts)];
  return unique.length ? unique.join(" · ") : null;
}

/** Plan H2: the food timing ("After food", "At bedtime"…) in the patient's language; English as written. */
export function rxTimingText(timing: string | null | undefined, locale: string): string | null {
  if (!timing?.trim()) return null;
  const p = RX_PHRASES[locale];
  return (p ? timingText(timing, p) : null) ?? timing.trim();
}
