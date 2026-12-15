import type { MessageTree } from "./en";
import type { DeepPartial } from "./types";

/** Partial mr catalog — missing keys fall back to English. */
export const mr: DeepPartial<MessageTree> = {
  common: {
    loading: "लोड होत आहे…",
    back: "मागे",
    continue: "पुढे",
    save: "जतन",
    cancel: "रद्द",
    language: "भाषा",
    patientsAlwaysFree: "रुग्णांसाठी नेहमी मोफत.",
  },
  nav: {
    findCare: "उपचार शोधा",
    signIn: "साइन इन",
    startFree: "मोफत सुरू करा",
    visits: "भेटी",
    account: "खाते",
    home: "होम",
    search: "शोध",
  },
  home: {
    headline: "डॉक्टर आणि क्लिनिक शोधा, मग बुक करा",
    support: "रुग्णांसाठी नेहमी मोफत. मंजूर काळजी शोधा, स्लॉट निवडा आणि बुक करताना साइन इन करा.",
    loadingSearch: "शोध लोड होत आहे…",
    practitionersJoin: "डॉक्टर मोफत प्लॅनवर सामील होतात.",
    doctor: "डॉक्टर",
    clinic: "क्लिनिक",
    askAssistant: "सहाय्यकाला विचारा",
  },
  auth: {
    welcomeBack: "पुन्हा स्वागत",
    signInTitle: "साइन इन",
    noAccount: "खाते नाही?",
    createOne: "तयार करा",
    patientAccount: "रुग्ण खाते",
    registerTitle: "तुमचे Docbook प्रोफाइल",
    alreadyRegistered: "आधीच नोंदणी केली?",
    fullName: "पूर्ण नाव",
    email: "ईमेल",
    password: "पासवर्ड",
    createFreeAccount: "मोफत खाते",
    continueGoogle: "Google ने सुरू ठेवा",
    alreadyHaveAccount: "आधीच खाते आहे?",
  },
  patient: {
    goodToSeeYou: "तुम्हाला पाहून आनंद झाला",
    findCare: "उपचार शोधा",
    visits: "भेटी",
    accountTitle: "खाते",
    language: "अॅप भाषा",
    signOut: "साइन आउट",
  },
};
