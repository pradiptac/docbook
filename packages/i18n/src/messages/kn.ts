import type { MessageTree } from "./en";
import type { DeepPartial } from "./types";

/** Partial kn catalog — missing keys fall back to English. */
export const kn: DeepPartial<MessageTree> = {
  common: {
    loading: "ಲೋಡ್ ಆಗುತ್ತಿದೆ…",
    back: "ಹಿಂದೆ",
    continue: "ಮುಂದುವರಿಸಿ",
    save: "ಉಳಿಸಿ",
    cancel: "ರದ್ದು",
    language: "ಭಾಷೆ",
    patientsAlwaysFree: "ರೋಗಿಗಳಿಗೆ ಯಾವಾಗಲೂ ಉಚಿತ.",
  },
  nav: {
    findCare: "ಆರೈಕೆ ಹುಡುಕಿ",
    signIn: "ಸೈನ್ ಇನ್",
    startFree: "ಉಚಿತವಾಗಿ ಪ್ರಾರಂಭಿಸಿ",
    visits: "ಭೇಟಿಗಳು",
    account: "ಖಾತೆ",
    home: "ಹೋಮ್",
    search: "ಹುಡುಕು",
  },
  home: {
    headline: "ವೈದ್ಯರು ಮತ್ತು ಕ್ಲಿನಿಕ್‌ಗಳನ್ನು ಹುಡುಕಿ, ನಂತರ ಬುಕ್ ಮಾಡಿ",
    support: "ರೋಗಿಗಳಿಗೆ ಯಾವಾಗಲೂ ಉಚಿತ. ಅನುಮೋದಿತ ಆರೈಕೆ ಹುಡುಕಿ, ಸ್ಲಾಟ್ ಆಯ್ಕೆಮಾಡಿ, ಬುಕ್ ಮಾಡುವಾಗ ಸೈನ್ ಇನ್ ಮಾಡಿ.",
    loadingSearch: "ಹುಡುಕಾಟ ಲೋಡ್ ಆಗುತ್ತಿದೆ…",
    practitionersJoin: "ವೈದ್ಯರು ಉಚಿತ ಯೋಜನೆಯಲ್ಲಿ ಸೇರುತ್ತಾರೆ.",
    doctor: "ವೈದ್ಯರು",
    clinic: "ಕ್ಲಿನಿಕ್",
    askAssistant: "ಸಹಾಯಕರನ್ನು ಕೇಳಿ",
  },
  auth: {
    welcomeBack: "ಮರಳಿ ಸ್ವಾಗತ",
    signInTitle: "ಸೈನ್ ಇನ್",
    noAccount: "ಖಾತೆ ಇಲ್ಲವೇ?",
    createOne: "ರಚಿಸಿ",
    patientAccount: "ರೋಗಿ ಖಾತೆ",
    registerTitle: "ನಿಮ್ಮ Docbook ಪ್ರೊಫೈಲ್",
    alreadyRegistered: "ಈಗಾಗಲೇ ನೋಂದಾಯಿಸಿದ್ದೀರಾ?",
    fullName: "ಪೂರ್ಣ ಹೆಸರು",
    email: "ಇಮೇಲ್",
    password: "ಪಾಸ್‌ವರ್ಡ್",
    createFreeAccount: "ಉಚಿತ ಖಾತೆ",
    continueGoogle: "Google ನೊಂದಿಗೆ ಮುಂದುವರಿಸಿ",
    alreadyHaveAccount: "ಈಗಾಗಲೇ ಖಾತೆ ಇದೆಯೇ?",
  },
  patient: {
    goodToSeeYou: "ನಿಮ್ಮನ್ನು ನೋಡಿ ಸಂತೋಷವಾಯಿತು",
    findCare: "ಆರೈಕೆ ಹುಡುಕಿ",
    visits: "ಭೇಟಿಗಳು",
    accountTitle: "ಖಾತೆ",
    language: "ಅಪ್ಲಿಕೇಶನ್ ಭಾಷೆ",
    signOut: "ಸೈನ್ ಔಟ್",
  },
};
