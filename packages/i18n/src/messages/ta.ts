import type { MessageTree } from "./en";
import type { DeepPartial } from "./types";

/** Partial ta catalog — missing keys fall back to English. */
export const ta: DeepPartial<MessageTree> = {
  common: {
    loading: "ஏற்றுகிறது…",
    back: "பின்செல்",
    continue: "தொடரவும்",
    save: "சேமி",
    cancel: "ரத்து",
    language: "மொழி",
    patientsAlwaysFree: "நோயாளிகளுக்கு எப்போதும் இலவசம்.",
  },
  nav: {
    findCare: "மருத்துவம் தேடு",
    signIn: "உள்நுழை",
    startFree: "இலவசமாக தொடங்கு",
    visits: "வருகைகள்",
    account: "கணக்கு",
    home: "முகப்பு",
    search: "தேடல்",
  },
  home: {
    headline: "மருத்துவர்கள் மற்றும் கிளினிக்குகளைத் தேடி முன்பதிவு செய்யுங்கள்",
    support: "நோயாளிகளுக்கு எப்போதும் இலவசம். அனுமதிக்கப்பட்ட பராமரிப்பைக் கண்டுபிடித்து, நேரம் தேர்ந்தெடுத்து, முன்பதிவு செய்யும்போது உள்நுழையுங்கள்.",
    loadingSearch: "தேடல் ஏற்றப்படுகிறது…",
    practitionersJoin: "மருத்துவர்கள் இலவச திட்டத்தில் சேர்கிறார்கள்.",
    doctor: "மருத்துவர்",
    clinic: "கிளினிக்",
    askAssistant: "உதவியாளரிடம் கேள்",
  },
  auth: {
    welcomeBack: "மீண்டும் வரவேற்கிறோம்",
    signInTitle: "உள்நுழை",
    noAccount: "கணக்கு இல்லையா?",
    createOne: "உருவாக்கு",
    patientAccount: "நோயாளி கணக்கு",
    registerTitle: "உங்கள் Docbook சுயவிவரம்",
    alreadyRegistered: "ஏற்கனவே பதிவு செய்துள்ளீர்களா?",
    fullName: "முழு பெயர்",
    email: "மின்னஞ்சல்",
    password: "கடவுச்சொல்",
    createFreeAccount: "இலவச கணக்கு உருவாக்கு",
    continueGoogle: "Google மூலம் தொடரவும்",
    alreadyHaveAccount: "ஏற்கனவே கணக்கு உள்ளதா?",
  },
  patient: {
    goodToSeeYou: "உங்களைப் பார்த்ததில் மகிழ்ச்சி",
    findCare: "மருத்துவம் தேடு",
    visits: "வருகைகள்",
    accountTitle: "கணக்கு",
    language: "ஆப் மொழி",
    signOut: "வெளியேறு",
  },
};
