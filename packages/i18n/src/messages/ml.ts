import type { MessageTree } from "./en";
import type { DeepPartial } from "./types";

/** Partial ml catalog — missing keys fall back to English. */
export const ml: DeepPartial<MessageTree> = {
  common: {
    loading: "ലോഡ് ചെയ്യുന്നു…",
    back: "തിരികെ",
    continue: "തുടരുക",
    save: "സേവ്",
    cancel: "റദ്ദാക്കുക",
    language: "ഭാഷ",
    patientsAlwaysFree: "രോഗികൾക്ക് എല്ലായ്പ്പോഴും സൗജന്യം.",
  },
  nav: {
    findCare: "ചികിത്സ തിരയുക",
    signIn: "സൈൻ ഇൻ",
    startFree: "സൗജന്യമായി ആരംഭിക്കുക",
    visits: "സന്ദർശനങ്ങൾ",
    account: "അക്കൗണ്ട്",
    home: "ഹോം",
    search: "തിരയൽ",
  },
  home: {
    headline: "ഡോക്ടർമാരെയും ക്ലിനിക്കുകളെയും തിരഞ്ഞ് ബുക്ക് ചെയ്യുക",
    support: "രോഗികൾക്ക് എല്ലായ്പ്പോഴും സൗജന്യം. അംഗീകൃത പരിചരണം കണ്ടെത്തി സ്ലോട്ട് തിരഞ്ഞെടുക്കുക; ബുക്ക് ചെയ്യുമ്പോൾ സൈൻ ഇൻ ചെയ്യുക.",
    loadingSearch: "തിരയൽ ലോഡ് ചെയ്യുന്നു…",
    practitionersJoin: "ഡോക്ടർമാർ സൗജന്യ പ്ലാനിൽ ചേരുന്നു.",
    doctor: "ഡോക്ടർ",
    clinic: "ക്ലിനിക്ക്",
    askAssistant: "സഹായിയോട് ചോദിക്കുക",
  },
  auth: {
    welcomeBack: "വീണ്ടും സ്വാഗതം",
    signInTitle: "സൈൻ ഇൻ",
    noAccount: "അക്കൗണ്ട് ഇല്ലേ?",
    createOne: "സൃഷ്ടിക്കുക",
    patientAccount: "രോഗി അക്കൗണ്ട്",
    registerTitle: "നിങ്ങളുടെ Docbook പ്രൊഫൈൽ",
    alreadyRegistered: "നേരത്തെ രജിസ്റ്റർ ചെയ്തോ?",
    fullName: "പൂർണ്ണ നാമം",
    email: "ഇമെയിൽ",
    password: "പാസ്‌വേഡ്",
    createFreeAccount: "സൗജന്യ അക്കൗണ്ട്",
    continueGoogle: "Google ഉപയോഗിച്ച് തുടരുക",
    alreadyHaveAccount: "ഇതിനകം അക്കൗണ്ടുണ്ടോ?",
  },
  patient: {
    goodToSeeYou: "നിങ്ങളെ കണ്ടതിൽ സന്തോഷം",
    findCare: "ചികിത്സ തിരയുക",
    visits: "സന്ദർശനങ്ങൾ",
    accountTitle: "അക്കൗണ്ട്",
    language: "ആപ്പ് ഭാഷ",
    signOut: "സൈൻ ഔട്ട്",
  },
};
