import type { MessageTree } from "./en";
import type { DeepPartial } from "./types";

/** Partial bn catalog — missing keys fall back to English. */
export const bn: DeepPartial<MessageTree> = {
  common: {
    loading: "লোড হচ্ছে…",
    back: "ফিরে যান",
    continue: "এগিয়ে যান",
    save: "সেভ",
    cancel: "বাতিল",
    language: "ভাষা",
    patientsAlwaysFree: "রোগীদের জন্য সবসময় বিনামূল্যে।",
  },
  nav: {
    findCare: "চিকিৎসা খুঁজুন",
    signIn: "সাইন ইন",
    startFree: "বিনামূল্যে শুরু",
    visits: "ভিজিট",
    account: "অ্যাকাউন্ট",
    home: "হোম",
    search: "অনুসন্ধান",
  },
  home: {
    headline: "ডাক্তার ও ক্লিনিক খুঁজে বুক করুন",
    support: "রোগীদের জন্য সবসময় বিনামূল্যে। অনুমোদিত কেয়ার খুঁজুন, স্লট বেছে নিন, বুক করার সময় সাইন ইন করুন।",
    loadingSearch: "সার্চ লোড হচ্ছে…",
    practitionersJoin: "চিকিৎসকেরা ফ্রি প্ল্যানে যোগ দেন।",
    doctor: "ডাক্তার",
    clinic: "ক্লিনিক",
    askAssistant: "সহায়ককে জিজ্ঞাসা",
  },
  auth: {
    welcomeBack: "ফিরে আসার স্বাগত জানাই",
    signInTitle: "সাইন ইন",
    noAccount: "অ্যাকাউন্ট নেই?",
    createOne: "তৈরি করুন",
    patientAccount: "রোগীর অ্যাকাউন্ট",
    registerTitle: "আপনার Docbook প্রোফাইল তৈরি করুন",
    alreadyRegistered: "আগেই নিবন্ধিত?",
    fullName: "পুরো নাম",
    email: "ইমেইল",
    password: "পাসওয়ার্ড",
    createFreeAccount: "বিনামূল্যে অ্যাকাউন্ট",
    continueGoogle: "Google দিয়ে চালিয়ে যান",
    alreadyHaveAccount: "আগে থেকে অ্যাকাউন্ট আছে?",
  },
  patient: {
    goodToSeeYou: "আপনাকে দেখে ভালো লাগল",
    findCare: "চিকিৎসা খুঁজুন",
    visits: "ভিজিট",
    accountTitle: "অ্যাকাউন্ট",
    language: "অ্যাপের ভাষা",
    signOut: "সাইন আউট",
  },
};
