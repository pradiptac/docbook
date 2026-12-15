import type { MessageTree } from "./en";
import type { DeepPartial } from "./types";

/** Partial pa catalog — missing keys fall back to English. */
export const pa: DeepPartial<MessageTree> = {
  common: {
    loading: "ਲੋਡ ਹੋ ਰਿਹਾ ਹੈ…",
    back: "ਪਿੱਛੇ",
    continue: "ਅੱਗੇ",
    save: "ਸੇਵ",
    cancel: "ਰੱਦ",
    language: "ਭਾਸ਼ਾ",
    patientsAlwaysFree: "ਮਰੀਜ਼ਾਂ ਲਈ ਹਮੇਸ਼ਾ ਮੁਫ਼ਤ.",
  },
  nav: {
    findCare: "ਇਲਾਜ ਲੱਭੋ",
    signIn: "ਸਾਈਨ ਇਨ",
    startFree: "ਮੁਫ਼ਤ ਸ਼ੁਰੂ ਕਰੋ",
    visits: "ਮੁਲਾਕਾਤਾਂ",
    account: "ਖਾਤਾ",
    home: "ਹੋਮ",
    search: "ਖੋਜ",
  },
  home: {
    headline: "ਡਾਕਟਰ ਤੇ ਕਲੀਨਿਕ ਲੱਭੋ, ਫਿਰ ਬੁੱਕ ਕਰੋ",
    support: "ਮਰੀਜ਼ਾਂ ਲਈ ਹਮੇਸ਼ਾ ਮੁਫ਼ਤ। ਮਨਜ਼ੂਰਸ਼ੁਦਾ ਦੇਖਭਾਲ ਲੱਭੋ, ਸਲਾਟ ਚੁਣੋ ਤੇ ਬੁੱਕ ਕਰਦਿਆਂ ਸਾਈਨ ਇਨ ਕਰੋ।",
    loadingSearch: "ਖੋਜ ਲੋਡ ਹੋ ਰਹੀ ਹੈ…",
    practitionersJoin: "ਡਾਕਟਰ ਮੁਫ਼ਤ ਪਲਾਨ ਤੇ ਜੁੜਦੇ ਹਨ।",
    doctor: "ਡਾਕਟਰ",
    clinic: "ਕਲੀਨਿਕ",
    askAssistant: "ਸਹਾਇਕ ਨੂੰ ਪੁੱਛੋ",
  },
  auth: {
    welcomeBack: "ਵਾਪਸੀ ਤੇ ਸੁਆਗਤ",
    signInTitle: "ਸਾਈਨ ਇਨ",
    noAccount: "ਖਾਤਾ ਨਹੀਂ?",
    createOne: "ਬਣਾਓ",
    patientAccount: "ਮਰੀਜ਼ ਖਾਤਾ",
    registerTitle: "ਤੁਹਾਡਾ Docbook ਪ੍ਰੋਫਾਈਲ",
    alreadyRegistered: "ਪਹਿਲਾਂ ਤੋਂ ਰਜਿਸਟਰ?",
    fullName: "ਪੂਰਾ ਨਾਮ",
    email: "ਈਮੇਲ",
    password: "ਪਾਸਵਰਡ",
    createFreeAccount: "ਮੁਫ਼ਤ ਖਾਤਾ",
    continueGoogle: "Google ਨਾਲ ਜਾਰੀ ਰੱਖੋ",
    alreadyHaveAccount: "ਪਹਿਲਾਂ ਤੋਂ ਖਾਤਾ ਹੈ?",
  },
  patient: {
    goodToSeeYou: "ਤੁਹਾਨੂੰ ਵੇਖ ਕੇ ਖੁਸ਼ੀ ਹੋਈ",
    findCare: "ਇਲਾਜ ਲੱਭੋ",
    visits: "ਮੁਲਾਕਾਤਾਂ",
    accountTitle: "ਖਾਤਾ",
    language: "ਐਪ ਭਾਸ਼ਾ",
    signOut: "ਸਾਈਨ ਆਉਟ",
  },
};
