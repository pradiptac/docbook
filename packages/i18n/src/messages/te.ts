import type { MessageTree } from "./en";
import type { DeepPartial } from "./types";

/** Partial te catalog — missing keys fall back to English. */
export const te: DeepPartial<MessageTree> = {
  common: {
    loading: "లోడ్ అవుతోంది…",
    back: "వెనుకకు",
    continue: "కొనసాగించు",
    save: "సేవ్",
    cancel: "రద్దు",
    language: "భాష",
    patientsAlwaysFree: "రోగులకు ఎల్లప్పుడూ ఉచితం.",
  },
  nav: {
    findCare: "వైద్యం వెతకండి",
    signIn: "సైన్ ఇన్",
    startFree: "ఉచితంగా ప్రారంభించండి",
    visits: "విజిట్లు",
    account: "ఖాతా",
    home: "హోమ్",
    search: "శోధన",
  },
  home: {
    headline: "డాక్టర్లు, క్లినిక్‌లు వెతికి బుక్ చేయండి",
    support: "రోగులకు ఎల్లప్పుడూ ఉచితం. ఆమోదిత కేర్ కనుగొని, స్లాట్ ఎంచుకుని, బుక్ చేసేటప్పుడు సైన్ ఇన్ చేయండి.",
    loadingSearch: "శోధన లోడ్ అవుతోంది…",
    practitionersJoin: "వైద్యులు ఉచిత ప్లాన్‌లో చేరతారు.",
    doctor: "డాక్టర్",
    clinic: "క్లినిక్",
    askAssistant: "సహాయకుడిని అడగండి",
  },
  auth: {
    welcomeBack: "తిరిగి స్వాగతం",
    signInTitle: "సైన్ ఇన్",
    noAccount: "ఖాతా లేదా?",
    createOne: "సృష్టించండి",
    patientAccount: "రోగి ఖాతా",
    registerTitle: "మీ Docbook ప్రొఫైల్",
    alreadyRegistered: "ఇప్పటికే నమోదైనారా?",
    fullName: "పూర్తి పేరు",
    email: "ఇమెయిల్",
    password: "పాస్‌వర్డ్",
    createFreeAccount: "ఉచిత ఖాతా",
    continueGoogle: "Googleతో కొనసాగించు",
    alreadyHaveAccount: "ఇప్పటికే ఖాతా ఉందా?",
  },
  patient: {
    goodToSeeYou: "మిమ్మల్ని చూసి సంతోషం",
    findCare: "వైద్యం వెతకండి",
    visits: "విజిట్లు",
    accountTitle: "ఖాతా",
    language: "యాప్ భాష",
    signOut: "సైన్ అవుట్",
  },
};
