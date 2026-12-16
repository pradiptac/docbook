export type MessageTree = {
  common: {
    brand: string;
    loading: string;
    back: string;
    continue: string;
    save: string;
    cancel: string;
    language: string;
    patientsAlwaysFree: string;
  };
  nav: {
    findCare: string;
    signIn: string;
    startFree: string;
    visits: string;
    account: string;
    home: string;
    search: string;
  };
  home: {
    headline: string;
    support: string;
    loadingSearch: string;
    practitionersJoin: string;
    doctor: string;
    clinic: string;
    askAssistant: string;
  };
  auth: {
    welcomeBack: string;
    signInTitle: string;
    signInSupport: string;
    noAccount: string;
    createOne: string;
    patientAccount: string;
    registerTitle: string;
    registerSupport: string;
    alreadyRegistered: string;
    fullName: string;
    email: string;
    mobileOptional: string;
    password: string;
    passwordHint: string;
    createFreeAccount: string;
    creating: string;
    stepOf: string; // "{current} of {total}"
    stepName: string;
    stepContact: string;
    stepPassword: string;
    enterFullName: string;
    enterValidEmail: string;
    registrationFailed: string;
    phoneOptional: string;
    continueGoogle: string;
    alreadyHaveAccount: string;
  };
  portal: {
    doctorDashboard: string;
    clinicDashboard: string;
    dayQueue: string;
    opdQueue: string;
    practice: string;
    schedule: string;
    editOnboarding: string;
  };
  patient: {
    goodToSeeYou: string;
    homeSupport: string;
    discover: string;
    findCare: string;
    findCareHint: string;
    assist: string;
    ask: string;
    askHint: string;
    schedule: string;
    visits: string;
    visitsHint: string;
    family: string;
    members: string;
    membersHint: string;
    care: string;
    rx: string;
    accountTitle: string;
    name: string;
    roles: string;
    familyMembers: string;
    familyMembersHint: string;
    becomeDoctor: string;
    becomeDoctorHint: string;
    doctorDashboard: string;
    doctorDashboardHint: string;
    language: string;
    languageHint: string;
    signOut: string;
  };
};

export const en: MessageTree = {
  common: {
    brand: "Docbook",
    loading: "Loading…",
    back: "Back",
    continue: "Continue",
    save: "Save",
    cancel: "Cancel",
    language: "Language",
    patientsAlwaysFree: "Patients are always free.",
  },
  nav: {
    findCare: "Find care",
    signIn: "Sign in",
    startFree: "Start free",
    visits: "Visits",
    account: "Account",
    home: "Home",
    search: "Search",
  },
  home: {
    headline: "Search doctors and clinics, then book",
    support:
      "Patients are always free. Find approved care, pick a slot, and sign in only when you book.",
    loadingSearch: "Loading search…",
    practitionersJoin: "Practitioners join on the free plan.",
    doctor: "Doctor",
    clinic: "Clinic",
    askAssistant: "Ask assistant",
  },
  auth: {
    welcomeBack: "Welcome back",
    signInTitle: "Sign in",
    signInSupport:
      "Patients are always free. Doctors and clinics share the same login — email, phone OTP, or Google when configured.",
    noAccount: "No account yet?",
    createOne: "Create one",
    patientAccount: "Patient account",
    registerTitle: "Create your Docbook profile",
    registerSupport:
      "Always free for patients. Search and book after you create your account, or browse first and sign in only when you book.",
    alreadyRegistered: "Already registered?",
    fullName: "Full name",
    email: "Email",
    mobileOptional: "Mobile (optional)",
    password: "Password",
    passwordHint: "Use at least 8 characters.",
    createFreeAccount: "Create free account",
    creating: "Creating…",
    stepOf: "Step {current} of {total}",
    stepName: "name",
    stepContact: "contact",
    stepPassword: "password",
    enterFullName: "Enter your full name.",
    enterValidEmail: "Enter a valid email.",
    registrationFailed: "Registration failed.",
    phoneOptional: "Phone (optional)",
    continueGoogle: "Continue with Google",
    alreadyHaveAccount: "Already have an account?",
  },
  portal: {
    doctorDashboard: "Doctor dashboard",
    clinicDashboard: "Clinic dashboard",
    dayQueue: "Day queue",
    opdQueue: "OPD queue",
    practice: "Practice",
    schedule: "Schedule",
    editOnboarding: "Edit / resume onboarding",
  },
  patient: {
    goodToSeeYou: "Good to see you",
    homeSupport: "Book care in a few taps — same trusted Docbook account.",
    discover: "Discover",
    findCare: "Find care",
    findCareHint: "Doctors & clinics near you",
    assist: "Assist",
    ask: "Ask",
    askHint: "Plain-language booking help",
    schedule: "Schedule",
    visits: "Visits",
    visitsHint: "Upcoming & past bookings",
    family: "Family",
    members: "Members",
    membersHint: "Book for dependents",
    care: "Care",
    rx: "Rx",
    accountTitle: "Account",
    name: "Name",
    roles: "Roles",
    familyMembers: "Family members",
    familyMembersHint: "Manage who you can book for",
    becomeDoctor: "Become a doctor",
    becomeDoctorHint: "Start doctor onboarding",
    doctorDashboard: "Doctor dashboard",
    doctorDashboardHint: "Practice, schedule, associations",
    language: "App language",
    languageHint: "Choose Hindi, Tamil, or other Indian languages",
    signOut: "Sign out",
  },
};
