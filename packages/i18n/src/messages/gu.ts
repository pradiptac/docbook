import type { MessageTree } from "./en";
import type { DeepPartial } from "./types";

/** Partial gu catalog — missing keys fall back to English. */
export const gu: DeepPartial<MessageTree> = {
  common: {
    loading: "લોડ થઈ રહ્યું છે…",
    back: "પાછા",
    continue: "આગળ",
    save: "સેવ",
    cancel: "રદ",
    language: "ભાષા",
    patientsAlwaysFree: "દર્દીઓ માટે હંમેશા મફત.",
  },
  nav: {
    findCare: "સારવાર શોધો",
    signIn: "સાઇન ઇન",
    startFree: "મફત શરૂ કરો",
    visits: "મુલાકાતો",
    account: "એકાઉન્ટ",
    home: "હોમ",
    search: "શોધ",
  },
  home: {
    headline: "ડૉક્ટર અને ક્લિનિક શોધો, પછી બુક કરો",
    support: "દર્દીઓ માટે હંમેશા મફત. મંજૂર સંભાળ શોધો, સ્લોટ પસંદ કરો અને બુક કરતી વખતે સાઇન ઇન કરો.",
    loadingSearch: "શોધ લોડ થઈ રહી છે…",
    practitionersJoin: "ડૉક્ટરો મફત પ્લાન પર જોડાય છે.",
    doctor: "ડૉક્ટર",
    clinic: "ક્લિનિક",
    askAssistant: "સહાયકને પૂછો",
  },
  auth: {
    welcomeBack: "ફરી સ્વાગત",
    signInTitle: "સાઇન ઇન",
    noAccount: "એકાઉન્ટ નથી?",
    createOne: "બનાવો",
    patientAccount: "દર્દી એકાઉન્ટ",
    registerTitle: "તમારી Docbook પ્રોફાઇલ",
    alreadyRegistered: "પહેલેથી નોંધાયેલ?",
    fullName: "પૂરું નામ",
    email: "ઈમેઇલ",
    password: "પાસવર્ડ",
    createFreeAccount: "મફત એકાઉન્ટ",
    continueGoogle: "Google સાથે ચાલુ રાખો",
    alreadyHaveAccount: "પહેલેથી એકાઉન્ટ છે?",
  },
  patient: {
    goodToSeeYou: "તમને જોઈને આનંદ થયો",
    findCare: "સારવાર શોધો",
    visits: "મુલાકાતો",
    accountTitle: "એકાઉન્ટ",
    language: "એપ ભાષા",
    signOut: "સાઇન આઉટ",
  },
};
