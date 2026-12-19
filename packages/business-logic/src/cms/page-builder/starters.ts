// Starter content for the "care needs" and "for providers" sections.
import type { FieldValue } from "./types";

const en = (text: string) => ({ en: text });

/** Everyday reasons to see a doctor, each mapped to a speciality (titles in all 10 languages). */
export function careNeedsStarter(): Record<string, FieldValue> {
  return {
    items: [
      { _id: "n1", icon: "thermometer", speciality: "general-physician", title: {"en": "Fever, cold & cough", "hi": "बुखार, सर्दी और खांसी", "bn": "জ্বর, সর্দি ও কাশি", "ta": "காய்ச்சல், சளி & இருமல்", "te": "జ్వరం, జలుబు & దగ్గు", "mr": "ताप, सर्दी आणि खोकला", "gu": "તાવ, શરદી અને ખાંસી", "kn": "ಜ್ವರ, ಶೀತ ಮತ್ತು ಕೆಮ್ಮು", "ml": "പനി, ജലദോഷം, ചുമ", "pa": "ਬੁਖ਼ਾਰ, ਜ਼ੁਕਾਮ ਤੇ ਖੰਘ"} },
      { _id: "n2", icon: "baby", speciality: "pediatrics", title: {"en": "Child's health", "hi": "बच्चों का स्वास्थ्य", "bn": "শিশুর স্বাস্থ্য", "ta": "குழந்தை நலம்", "te": "పిల్లల ఆరోగ్యం", "mr": "मुलांचे आरोग्य", "gu": "બાળકનું આરોગ્ય", "kn": "ಮಕ್ಕಳ ಆರೋಗ್ಯ", "ml": "കുട്ടികളുടെ ആരോഗ്യം", "pa": "ਬੱਚਿਆਂ ਦੀ ਸਿਹਤ"} },
      { _id: "n3", icon: "sparkles", speciality: "dermatology", title: {"en": "Skin, hair & nails", "hi": "त्वचा, बाल और नाखून", "bn": "ত্বক, চুল ও নখ", "ta": "தோல், முடி & நகம்", "te": "చర్మం, జుట్టు & గోళ్లు", "mr": "त्वचा, केस आणि नखे", "gu": "ત્વચા, વાળ અને નખ", "kn": "ಚರ್ಮ, ಕೂದಲು ಮತ್ತು ಉಗುರು", "ml": "ചർമ്മം, മുടി, നഖം", "pa": "ਚਮੜੀ, ਵਾਲ ਤੇ ਨਹੁੰ"} },
      { _id: "n4", icon: "flower", speciality: "gynecology", title: {"en": "Women's health", "hi": "महिलाओं का स्वास्थ्य", "bn": "নারীর স্বাস্থ্য", "ta": "பெண்கள் நலம்", "te": "మహిళల ఆరోగ్యం", "mr": "महिलांचे आरोग्य", "gu": "મહિલા આરોગ્ય", "kn": "ಮಹಿಳೆಯರ ಆರೋಗ್ಯ", "ml": "സ്ത്രീകളുടെ ആരോഗ്യം", "pa": "ਔਰਤਾਂ ਦੀ ਸਿਹਤ"} },
      { _id: "n5", icon: "smile", speciality: "dentistry", title: {"en": "Tooth & gum pain", "hi": "दांत और मसूड़ों का दर्द", "bn": "দাঁত ও মাড়ির ব্যথা", "ta": "பல் & ஈறு வலி", "te": "పంటి & చిగుళ్ల నొప్పి", "mr": "दात व हिरड्यांचे दुखणे", "gu": "દાંત અને પેઢાનો દુખાવો", "kn": "ಹಲ್ಲು ಮತ್ತು ವಸಡು ನೋವು", "ml": "പല്ലുവേദന, മോണവേദന", "pa": "ਦੰਦ ਤੇ ਮਸੂੜਿਆਂ ਦਾ ਦਰਦ"} },
      { _id: "n6", icon: "bone", speciality: "orthopedics", title: {"en": "Back & joint pain", "hi": "कमर और जोड़ों का दर्द", "bn": "পিঠ ও গাঁটের ব্যথা", "ta": "முதுகு & மூட்டு வலி", "te": "వెన్ను & కీళ్ల నొప్పి", "mr": "पाठ व सांधेदुखी", "gu": "કમર અને સાંધાનો દુખાવો", "kn": "ಬೆನ್ನು ಮತ್ತು ಕೀಲು ನೋವು", "ml": "നടുവേദന, സന്ധിവേദന", "pa": "ਕਮਰ ਤੇ ਜੋੜਾਂ ਦਾ ਦਰਦ"} },
      { _id: "n7", icon: "eye", speciality: "ophthalmology", title: {"en": "Eyes & vision", "hi": "आँखें और दृष्टि", "bn": "চোখ ও দৃষ্টি", "ta": "கண் & பார்வை", "te": "కళ్లు & చూపు", "mr": "डोळे व दृष्टी", "gu": "આંખો અને દ્રષ્ટિ", "kn": "ಕಣ್ಣು ಮತ್ತು ದೃಷ್ಟಿ", "ml": "കണ്ണും കാഴ്ചയും", "pa": "ਅੱਖਾਂ ਤੇ ਨਜ਼ਰ"} },
      { _id: "n8", icon: "brain", speciality: "psychiatry", title: {"en": "Stress, sleep & mood", "hi": "तनाव, नींद और मन", "bn": "মানসিক চাপ, ঘুম ও মন", "ta": "மன அழுத்தம், தூக்கம் & மனநிலை", "te": "ఒత్తిడి, నిద్ర & మనస్థితి", "mr": "ताण, झोप आणि मनःस्थिती", "gu": "તણાવ, ઊંઘ અને મૂડ", "kn": "ಒತ್ತಡ, ನಿದ್ರೆ ಮತ್ತು ಮನಸ್ಥಿತಿ", "ml": "സമ്മർദ്ദം, ഉറക്കം, മാനസികാവസ്ഥ", "pa": "ਤਣਾਅ, ਨੀਂਦ ਤੇ ਮੂਡ"} },
    ],
  };
}

export function providerBandStarter(): Record<string, FieldValue> {
  return {
    doctorTitle: en("For doctors"),
    doctorBody: en("A booking page with your own link, an online calendar and reminders that keep patients coming."),
    doctorPoints: en("Free verified profile at your own address\nPatients book live slots, in clinic or by video\nSMS and WhatsApp reminders cut no-shows"),
    doctorCta: { label: en("Join as a doctor"), href: "/for-doctors" },
    clinicTitle: en("For clinics and hospitals"),
    clinicBody: en("Every doctor, branch and front desk on one calm system that patients can book into."),
    clinicPoints: en("All your doctors and branches on one page\nOPD queue, counters and staff roles\nReports on bookings, revenue and no-shows"),
    clinicCta: { label: en("Register your clinic"), href: "/for-clinics" },
  };
}
