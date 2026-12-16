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
    associations: string;
    clinicAssociations: string;
    doctorAssociations: string;
    subscription: string;
    apiKeys: string;
    oauthClients: string;
    webhooks: string;
    analytics: string;
    prescriptions: string;
    staff: string;
    publicProfile: string;
    promoKit: string;
    specialities: string;
    locations: string;
    branches: string;
    backToDoctorDashboard: string;
    backToClinicDashboard: string;
    verificationStatus: string;
    doctorLabel: string;
    clinicLabel: string;
    doctorIntegrations: string;
    clinicIntegrations: string;
    doctorSubscription: string;
    clinicSubscription: string;
    dayQueueSupport: string;
    opdQueueSupport: string;
    associationsDoctorSupport: string;
    associationsClinicSupport: string;
    apiKeysSupport: string;
    oauthSupport: string;
    webhooksSupport: string;
    prescriptionsSupport: string;
    staffSupport: string;
    analyticsSupport: string;
    subscriptionFreeHint: string;
    bookingsPerDay: string;
    byStatus: string;
    byBranch: string;
    planMeters: string;
    entitlements: string;
    upgrade: string;
    upgradeHint: string;
    write: string;
    recent: string;
    members: string;
    invitations: string;
    inviteStaff: string;
    shareInviteToken: string;
    dateIst: string;
    branch: string;
    allBranches: string;
    apply: string;
    lobby: string;
    exportCsv: string;
    noPlan: string;
    statusLabel: string;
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
    associations: "Associations",
    clinicAssociations: "Clinic associations",
    doctorAssociations: "Doctor associations",
    subscription: "Subscription",
    apiKeys: "API keys",
    oauthClients: "OAuth clients",
    webhooks: "Webhooks",
    analytics: "Analytics",
    prescriptions: "Prescriptions",
    staff: "Staff",
    publicProfile: "Public profile",
    promoKit: "Promo kit",
    specialities: "Specialities",
    locations: "Locations",
    branches: "Branches",
    backToDoctorDashboard: "Back to doctor dashboard",
    backToClinicDashboard: "Back to clinic dashboard",
    verificationStatus: "Verification: {status}. Onboarding step: {step}.",
    doctorLabel: "Doctor",
    clinicLabel: "Clinic",
    doctorIntegrations: "Doctor integrations",
    clinicIntegrations: "Clinic integrations",
    doctorSubscription: "Doctor subscription",
    clinicSubscription: "Clinic subscription",
    dayQueueSupport:
      "Check in patients, run consults, and register walk-ins at your chambers.",
    opdQueueSupport:
      "Check in slot bookings, add walk-ins, and advance the day queue.",
    associationsDoctorSupport:
      "Accept clinic invites or request to join a branch.",
    associationsClinicSupport:
      "Invite doctors to branches and manage association status.",
    apiKeysSupport:
      "Issue Bearer keys for practice software. Secrets are shown once at creation.",
    oauthSupport:
      "Register OAuth clients for partner apps that act on behalf of your practice.",
    webhooksSupport:
      "Receive appointment and payment events at your HTTPS endpoints.",
    prescriptionsSupport:
      "Write visit prescriptions and review recent Rx history.",
    staffSupport:
      "Invite desk staff. They accept while signed in with the invited email.",
    analyticsSupport: "Booking volume, status mix, and plan meter usage.",
    subscriptionFreeHint:
      "Free plan entitlements apply until approval assigns a subscription.",
    bookingsPerDay: "Bookings / day",
    byStatus: "By status",
    byBranch: "By branch",
    planMeters: "Plan meters",
    entitlements: "Entitlements",
    upgrade: "Upgrade",
    upgradeHint:
      "Paid activation happens only after a verified payment webhook — never from a browser redirect alone.",
    write: "Write",
    recent: "Recent",
    members: "Members",
    invitations: "Invitations",
    inviteStaff: "Invite staff",
    shareInviteToken: "Share this invite token once:",
    dateIst: "Date (IST)",
    branch: "Branch",
    allBranches: "All branches",
    apply: "Apply",
    lobby: "Lobby, {name}",
    exportCsv: "Export CSV",
    noPlan: "No plan",
    statusLabel: "Status: {status}",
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
