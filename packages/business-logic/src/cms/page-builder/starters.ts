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

/** Patient questions for the home page, answered only with what the site already promises. */
export function homeFaqStarter(): Record<string, FieldValue> {
  return {
    title: { en: "Questions patients ask", hi: "मरीज़ों के सवाल" },
    items: [
      {
        _id: "q1",
        q: { en: "Do I pay to book?", hi: "क्या बुक करने के पैसे लगते हैं?" },
        a: {
          en: "No. Booking is free for patients. You pay the doctor's consultation fee, online or at the clinic.",
          hi: "नहीं। मरीज़ों के लिए बुकिंग मुफ़्त है। आप डॉक्टर की फ़ीस ऑनलाइन या क्लिनिक पर देते हैं।",
        },
      },
      {
        _id: "q2",
        q: { en: "Are the doctors verified?", hi: "क्या डॉक्टर वेरिफ़ाइड हैं?" },
        a: {
          en: "Yes. Doctors and clinics are verified before they are listed.",
          hi: "हाँ। डॉक्टर और क्लिनिक लिस्ट होने से पहले वेरिफ़ाई किए जाते हैं।",
        },
      },
      {
        _id: "q3",
        q: { en: "Can I see a doctor by video?", hi: "क्या मैं वीडियो पर डॉक्टर से बात कर सकता हूँ?" },
        a: {
          en: "Yes. Pick what's bothering you, pay once, and a verified doctor joins the chat in minutes.",
          hi: "हाँ। अपनी परेशानी चुनें, एक बार भुगतान करें, और कुछ ही मिनटों में वेरिफ़ाइड डॉक्टर चैट में जुड़ जाते हैं।",
        },
      },
      {
        _id: "q4",
        q: { en: "Do I need an account to search?", hi: "क्या खोजने के लिए अकाउंट चाहिए?" },
        a: {
          en: "No. Search and compare doctors freely. You sign in only when you book.",
          hi: "नहीं। डॉक्टर खोजें और तुलना करें। साइन इन सिर्फ़ बुक करते समय करना होता है।",
        },
      },
      {
        _id: "q5",
        q: { en: "Will I get a reminder before my visit?", hi: "क्या विज़िट से पहले रिमाइंडर मिलेगा?" },
        a: {
          en: "Many doctors and clinics send a reminder by SMS or WhatsApp before your visit. Your booking is always saved in your visits.",
          hi: "कई डॉक्टर और क्लिनिक विज़िट से पहले SMS या WhatsApp पर रिमाइंडर भेजते हैं। आपकी बुकिंग हमेशा आपकी विज़िट में सेव रहती है।",
        },
      },
      {
        _id: "q6",
        q: { en: "Is my health information private?", hi: "क्या मेरी स्वास्थ्य जानकारी निजी रहती है?" },
        a: {
          en: "Yes. Your health details stay private, and you can manage your privacy settings from your account.",
          hi: "हाँ। आपकी स्वास्थ्य जानकारी निजी रहती है, और आप अपने अकाउंट से प्राइवेसी सेटिंग बदल सकते हैं।",
        },
      },
    ],
  };
}

/** Four slides that each point to a part of the site that already exists. */
export function sliderStarter(): Record<string, FieldValue> {
  return {
    title: { en: "More ways we can help", hi: "हम और कैसे मदद कर सकते हैं" },
    slides: [
      {
        _id: "s1",
        image: { url: "/cms/slide-video-visit.webp", alt: "A mother and her daughter smile at a phone during a video visit", width: 1000, height: 750, focalX: 50, focalY: 40 },
        art: "video",
        motion: "videoCall",
        tone: "sky",
        eyebrow: { en: "From home", hi: "घर से" },
        title: { en: "See a doctor by video", hi: "वीडियो पर डॉक्टर से मिलें" },
        body: {
          en: "Pick what's bothering you, pay once, and a verified doctor joins the chat in minutes.",
          hi: "अपनी परेशानी चुनें, एक बार भुगतान करें, और कुछ ही मिनटों में वेरिफ़ाइड डॉक्टर चैट में जुड़ते हैं।",
        },
        cta: { label: { en: "Start a consultation", hi: "परामर्श शुरू करें" }, href: "/consult" },
      },
      {
        _id: "s2",
        image: { url: "/cms/slide-home-sample.webp", alt: "A lab technician greets a woman at her front door", width: 1000, height: 750, focalX: 50, focalY: 40 },
        art: "lab",
        motion: "labBubbles",
        tone: "mint",
        eyebrow: { en: "Lab tests", hi: "लैब टेस्ट" },
        title: { en: "Lab tests, report in your record", hi: "लैब टेस्ट, रिपोर्ट आपके रिकॉर्ड में" },
        body: {
          en: "Book tests and health packages, give the sample at home or at the lab, and get the report in your health record.",
          hi: "टेस्ट और हेल्थ पैकेज बुक करें, सैंपल घर पर या लैब में दें, और रिपोर्ट अपने हेल्थ रिकॉर्ड में पाएँ।",
        },
        cta: { label: { en: "Browse lab tests", hi: "लैब टेस्ट देखें" }, href: "/lab-tests" },
      },
      {
        _id: "s3",
        image: { url: "/cms/slide-tell-doctor.webp", alt: "A doctor listens while a patient explains a shoulder problem", width: 1000, height: 750, focalX: 50, focalY: 40 },
        art: "find",
        motion: "heartbeat",
        tone: "peach",
        eyebrow: { en: "Not sure who to see?", hi: "किससे मिलें, पता नहीं?" },
        title: { en: "Start from what you feel", hi: "जो महसूस हो रहा है, वहीं से शुरू करें" },
        body: {
          en: "Pick a problem or a part of the body and we'll show doctors who treat it.",
          hi: "कोई परेशानी या शरीर का हिस्सा चुनें, हम उसका इलाज करने वाले डॉक्टर दिखाएँगे।",
        },
        cta: { label: { en: "Find by problem", hi: "परेशानी से खोजें" }, href: "/find-by-problem" },
      },
      {
        _id: "s4",
        image: { url: "/cms/slide-read-together.webp", alt: "A couple read together on a tablet over tea", width: 1000, height: 750, focalX: 50, focalY: 40 },
        art: "library",
        motion: "brainCalm",
        tone: "mint",
        eyebrow: { en: "Health library", hi: "हेल्थ लाइब्रेरी" },
        title: { en: "Read before your visit", hi: "मिलने से पहले पढ़ें" },
        body: {
          en: "Clear, practical reading from verified doctors. No jargon, no scare stories.",
          hi: "वेरिफ़ाइड डॉक्टरों के साफ़, काम के लेख। न मुश्किल शब्द, न डराने वाली बातें।",
        },
        cta: { label: { en: "Open the library", hi: "लाइब्रेरी खोलें" }, href: "/health" },
      },
    ],
  };
}

/** Four animated cards, each pointing to a part of the site that already exists. */
export function motionCardsStarter(): Record<string, FieldValue> {
  return {
    items: [
      {
        _id: "m1",
        motion: "calendarBook",
        title: { en: "Live slots, booked in a minute", hi: "खुले स्लॉट, एक मिनट में बुकिंग" },
        body: {
          en: "See real open times in clinic or by video and pick the one that suits you.",
          hi: "क्लिनिक या वीडियो के असली खुले समय देखें और अपने हिसाब से चुनें।",
        },
        cta: { label: { en: "Find a doctor", hi: "डॉक्टर खोजें" }, href: "/search" },
      },
      {
        _id: "m2",
        motion: "heartbeat",
        title: { en: "Verified specialists", hi: "वेरिफ़ाइड विशेषज्ञ" },
        body: {
          en: "Doctors and clinics are verified before they are listed.",
          hi: "डॉक्टर और क्लिनिक लिस्ट होने से पहले वेरिफ़ाई किए जाते हैं।",
        },
        cta: { label: { en: "Browse specialities", hi: "विशेषज्ञताएँ देखें" }, href: "/specialities" },
      },
      {
        _id: "m3",
        motion: "brainCalm",
        title: { en: "Ask a doctor, free and private", hi: "डॉक्टर से पूछें, मुफ़्त और निजी" },
        body: {
          en: "Real questions from patients, answered by verified doctors.",
          hi: "मरीज़ों के असली सवाल, वेरिफ़ाइड डॉक्टरों के जवाब।",
        },
        cta: { label: { en: "Ask a question", hi: "सवाल पूछें" }, href: "/questions/ask" },
      },
      {
        _id: "m4",
        motion: "microscope",
        title: { en: "Reports in your health record", hi: "रिपोर्ट आपके हेल्थ रिकॉर्ड में" },
        body: {
          en: "Book a lab test, give the sample at home or at the lab, and find the report with your visits.",
          hi: "लैब टेस्ट बुक करें, सैंपल घर पर या लैब में दें, और रिपोर्ट अपनी विज़िट के साथ पाएँ।",
        },
        cta: { label: { en: "See lab tests", hi: "लैब टेस्ट देखें" }, href: "/lab-tests" },
      },
    ],
  };
}
