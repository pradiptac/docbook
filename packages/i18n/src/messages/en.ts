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
    forProviders: string;
    visits: string;
    account: string;
    home: string;
    search: string;
    quickAdd: string;
    quickAddClose: string;
    quickActions: string;
    nextUp: string;
    qaBookVisit: string;
    qaAddReading: string;
    qaAddMedicine: string;
    qaEmergencyCard: string;
    qaWalkIn: string;
    qaWriteRx: string;
    qaSchedule: string;
    qaPatients: string;
    qaMessages: string;
    qaSugarCare: string;
    qaJointCare: string;
    qaFrontDesk: string;
    qaDayClose: string;
    qaReports: string;
    qaDoctors: string;
    qaStaff: string;
    qaAppointments: string;
  };
  testGuide: {
    navLabel: string;
    intro: string;
    allTopics: string;
    sample: string;
    prepare: string;
    measures: string;
    why: string;
    ranges: string;
    rangesNote: string;
    high: string;
    low: string;
    positive: string;
    negative: string;
    seeDoctor: string;
    alsoCalled: string;
    bookTest: string;
    findDoctor: string;
    trackResult: string;
    related: string;
    sources: string;
    reviewedBy: string;
    notReviewed: string;
    disclaimer: string;
    englishOnly: string;
    empty: string;
  };
  home: {
    headline: string;
    support: string;
    loadingSearch: string;
    practitionersJoin: string;
    doctor: string;
    clinic: string;
    askAssistant: string;
    heroTitle: string;
    searchWhat: string;
    searchWhatPlaceholder: string;
    searchWhere: string;
    searchWherePlaceholder: string;
    searchCta: string;
    popularSpecialities: string;
    topCities: string;
    viewAll: string;
    howItWorks: string;
    step1Title: string;
    step1Body: string;
    step2Title: string;
    step2Body: string;
    step3Title: string;
    step3Body: string;
    trustVerified: string;
    trustRealtime: string;
    trustPrivate: string;
    ctaTitle: string;
    ctaBody: string;
    ctaFindDoctor: string;
    ctaRegisterClinic: string;
    needsTitle: string;
    needsSupport: string;
    needsVideoTitle: string;
    needsVideoBody: string;
    needsVideoCta: string;
    ctaBodyPatients: string;
    ctaVideo: string;
    providersTitle: string;
    footerTagline: string;
    footerPatients: string;
    footerProviders: string;
    footerHelp: string;
    getTheApp: string;
    appPromoTitle: string;
    appPromoBody: string;
    appPromoClose: string;
    searchTry: string;
    moreSpecialities: string;
    pauseTicker: string;
    pauseScene: string;
    playScene: string;
    pauseSlides: string;
    playSlides: string;
    goToSlide: string;
    bandTitle: string;
    bandSupport: string;
    motionTitle: string;
    motionSupport: string;
    locTitle: string;
    locBody: string;
    locUse: string;
    locNotNow: string;
    locFinding: string;
    locFound: string;
    locDenied: string;
    locChange: string;
    playTicker: string;
    statsTitle: string;
    statDoctors: string;
    statClinics: string;
    statCities: string;
    statAppointments: string;
    chipVerified: string;
    chipLiveSlots: string;
    chipFree: string;
    previewSpeciality: string;
    previewVisit: string;
    previewMorning: string;
    previewEvening: string;
    previewBooked: string;
    previewBookedBody: string;
    previewReminder: string;
    journeyTitle: string;
    journeySupport: string;
    journey1Title: string;
    journey1Body: string;
    journey2Title: string;
    journey2Body: string;
    journey3Title: string;
    journey3Body: string;
    journey4Title: string;
    journey4Body: string;
    journeyLink: string;
    closeBanner: string;
    playVideo: string;
    leadName: string;
    leadPhone: string;
    leadEmail: string;
    leadCity: string;
    leadMessage: string;
    leadSubmit: string;
    leadSending: string;
    leadThanks: string;
    leadError: string;
    leadPrivacy: string;
    testimonialsTitle: string;
    pricingTitle: string;
    logoWallTitle: string;
    perMonth: string;
    perYear: string;
    mostPopular: string;
    planFree: string;
    prevItem: string;
    nextItem: string;
    meetDoctors: string;
    featured: string;
    yearsExperience: string;
    reviewsCount: string;
    bookNow: string;
    prevDoctors: string;
    nextDoctors: string;
    supportLink: string;
    privacyPolicy: string;
    apiDocs: string;
    rights: string;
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
    enterValidPhone: string;
    registrationFailed: string;
    phoneTaken: string;
    emailCode: string;
    mobileCode: string;
    codesHint: string;
    resendCodes: string;
    codesSentAgain: string;
    forgotPassword: string;
    resetTitle: string;
    resetSupport: string;
    emailOrMobile: string;
    resetCodeSent: string;
    newPassword: string;
    savePassword: string;
    passwordChanged: string;
    noAccountYet: string;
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
    wizard: {
      shared: {
        saveContinue: string;
        selectPlaceholder: string;
        optionalPlaceholder: string;
        saving: string;
        submitting: string;
        saveFailed: string;
        uploadFailed: string;
        submitFailed: string;
        failedToLoad: string;
        empty: string;
        addressLine1: string;
        addressLine2: string;
        city: string;
        stateUt: string;
        contactPhone: string;
        contactEmail: string;
        registrationNumber: string;
        submitForVerification: string;
        daySun: string;
        dayMon: string;
        dayTue: string;
        dayWed: string;
        dayThu: string;
        dayFri: string;
        daySat: string;
        pinCode: string;
        name: string;
        startOnboarding: string;
        startOnboardingHint: string;
      };
      doctor: {
        stepProfessional: string;
        stepPractice: string;
        stepConsultation: string;
        stepAvailability: string;
        stepDocuments: string;
        stepReview: string;
        preparingProfile: string;
        couldNotStart: string;
        couldNotLoad: string;
        selectLanguage: string;
        mapsRequired: string;
        displayName: string;
        gender: string;
        genderUnspecified: string;
        genderFemale: string;
        genderMale: string;
        genderOther: string;
        specialization: string;
        department: string;
        qualification: string;
        institution: string;
        graduationYear: string;
        registrationCouncil: string;
        registrationYear: string;
        yearsExperience: string;
        languagesSpoken: string;
        bio: string;
        practiceName: string;
        chamberMapsLabel: string;
        consultationFee: string;
        followUpFee: string;
        appointmentDuration: string;
        bookingNotice: string;
        advanceBooking: string;
        availabilityHint: string;
        day: string;
        startTime: string;
        endTime: string;
        medicalRegProof: string;
        profilePhotoOptional: string;
        submittedAwaiting: string;
        approved: string;
        viewPublicProfile: string;
        goToDashboard: string;
      };
      clinic: {
        stepOrganization: string;
        stepBranches: string;
        stepDocuments: string;
        stepReview: string;
        couldNotStart: string;
        couldNotLoad: string;
        selectDepartment: string;
        mapsRequired: string;
        clinicName: string;
        departmentsOffered: string;
        legalName: string;
        description: string;
        gstin: string;
        website: string;
        branchN: string;
        branchMapsLabel: string;
        phone: string;
        primaryBranch: string;
        removeBranch: string;
        addBranch: string;
        documentType: string;
        docGst: string;
        docTradeLicense: string;
        docClinicPhoto: string;
        docLogo: string;
        docOther: string;
        uploadFileHint: string;
        documentsSupport: string;
        reviewName: string;
        reviewBranches: string;
        reviewDocuments: string;
        submittedPendingApproval: string;
        openDashboard: string;
      };
    };
  };
  theme: {
    title: string;
    change: string;
    teal: string;
    tealDesc: string;
    mono: string;
    monoDesc: string;
    indigo: string;
    indigoDesc: string;
    sage: string;
    sageDesc: string;
    dark: string;
    darkDesc: string;
    colourTitle: string;
    colourHint: string;
    cTeal: string;
    cWhite: string;
    cPeach: string;
    cCharcoal: string;
    cBlue: string;
    cGreen: string;
    cBeige: string;
  };
  table: {
    search: string;
    searchUsers: string;
    rows: string;
    showing: string;
    empty: string;
    emptyBody: string;
    previousPage: string;
    nextPage: string;
    columns: string;
    export: string;
    perPage: string;
    cardsView: string;
    tableView: string;
    noMatch: string;
    exportNote: string;
    colAmount: string;
    colAddedBy: string;
    colResult: string;
    colShared: string;
    colActions: string;
    colDosesLeft: string;
    colReceived: string;
    colStatus: string;
    colPatient: string;
    colFlags: string;
    colAsked: string;
    colListed: string;
    colReadMin: string;
    colUpdated: string;
    colAnswers: string;
    colViewsBought: string;
    colClicks: string;
  };
  admin: {
    users: {
      tabAll: string;
      tabPatients: string;
      tabDoctors: string;
      tabClinicOwners: string;
      tabClinicStaff: string;
      tabSuperAdmins: string;
      tabTourismCoordinators: string;
      tabTourismPartners: string;
      typeTabs: string;
      multiRoleHint: string;
    };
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
    editName: string;
    nameInvalid: string;
    mobileNumber: string;
    emailAddress: string;
    contactNone: string;
    contactVerified: string;
    contactUnverified: string;
    contactVerify: string;
    contactChange: string;
    contactAdd: string;
    contactSendCode: string;
    contactCode: string;
    contactCodeSent: string;
    contactFailed: string;
    password: string;
    passwordHint: string;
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
  engage: {
    notifications: string;
    inboxSupport: string;
    markAllRead: string;
    inboxEmpty: string;
    inboxEmptyHint: string;
    seeAll: string;
    prefsTitle: string;
    prefsSupport: string;
    chEmail: string;
    chSms: string;
    chPush: string;
    chWhatsapp: string;
    quietHours: string;
    quietHoursHint: string;
    quietFrom: string;
    quietTo: string;
    save: string;
    savedOk: string;
    yourDoctors: string;
    yourDoctorsHint: string;
    bookAgain: string;
    lastVisit: string;
    saveDoctor: string;
    doctorSaved: string;
    followUpsTitle: string;
    followUpAround: string;
    bookFollowUp: string;
    dismiss: string;
    overdue: string;
    replyFrom: string;
    runningLate: string;
    menuHome: string;
    menuMyCare: string;
    menuAccount: string;
    appointments: string;
    videoVisits: string;
    prescriptions: string;
    invoices: string;
    family: string;
    reviews: string;
    waitlist: string;
    healthId: string;
    privacy: string;
    loadMore: string;
    saveFailed: string;
    healthRecord: string;
    healthRecordHint: string;
    healthTileHint: string;
    medicines: string;
    medicinesHint: string;
    medicinesTileHint: string;
    prescriptionsTileHint: string;
    delete: string;
    backToVisits: string;
    forName: string;
    hMe: string;
    hEveryone: string;
    hWhose: string;
    hTab_timeline: string;
    hTab_files: string;
    hTab_vitals: string;
    hStorage: string;
    hTimelineEmpty: string;
    hFilesEmpty: string;
    hAddFile: string;
    hFile: string;
    hFileHint: string;
    hTitle: string;
    hTitlePlaceholder: string;
    hKind: string;
    hKind_lab_report: string;
    hKind_scan: string;
    hKind_prescription: string;
    hKind_bill: string;
    hKind_discharge: string;
    hKind_other: string;
    hDate: string;
    hFor: string;
    hUpload: string;
    hUploading: string;
    hOpen: string;
    hFromClinic: string;
    hShareDoctors: string;
    hDeleteConfirm: string;
    vReading: string;
    vValue: string;
    vSystolic: string;
    vDiastolic: string;
    vWhen: string;
    vFasting: string;
    vAfterMeal: string;
    vRandom: string;
    vLog: string;
    vEmpty: string;
    vHistory: string;
    v_bp: string;
    v_sugar: string;
    v_weight: string;
    v_pulse: string;
    v_temp: string;
    v_spo2: string;
    v_ctx_fasting: string;
    v_ctx_after_meal: string;
    v_ctx_random: string;
    mToday: string;
    mTodayEmpty: string;
    mTakenOf: string;
    mTake: string;
    mTaken: string;
    mSkip: string;
    mSkipped: string;
    mUndo: string;
    mAdherence: string;
    mAdherenceNone: string;
    mReminders: string;
    mAdd: string;
    mName: string;
    mDose: string;
    mDosePlaceholder: string;
    mWhen: string;
    mAddTime: string;
    mDays: string;
    mDaysPlaceholder: string;
    mSave: string;
    mEmpty: string;
    mPaused: string;
    mOngoing: string;
    mEnded: string;
    mDaysLeft: string;
    mPause: string;
    mResume: string;
    mDeleteConfirm: string;
    mRemindMe: string;
    mRemindersOn: string;
    presetMorning: string;
    presetTwice: string;
    presetThrice: string;
    presetNight: string;
    ciOpen: string;
    ciTitle: string;
    ciFor: string;
    ciHint: string;
    ciSymptoms: string;
    ciSymptomsPlaceholder: string;
    ciSince: string;
    sinceToday: string;
    since2to3: string;
    sinceWeek: string;
    sinceMonth: string;
    sinceLonger: string;
    ciAllergies: string;
    ciAllergiesPlaceholder: string;
    ciMedicines: string;
    ciMedicinesPlaceholder: string;
    ciNotes: string;
    ciSend: string;
    ciUpdate: string;
    ciSent: string;
    ciClosed: string;
    qNext: string;
    qAhead: string;
    qEta: string;
    qLate: string;
    qWithDoctor: string;
    qCheckIn: string;
    qMissed: string;
    qBreak: string;
    qBreakOpen: string;
    qServing: string;
    qAround: string;
    sHello: string;
    sAsk: string;
    sBook: string;
    sBookHint: string;
    sMeds: string;
    sMedsLeft: string;
    sMedsNext: string;
    sMedsDone: string;
    sMedsNone: string;
    sNext: string;
    sNextNone: string;
    sCall: string;
    sCallNone: string;
    sTurnOff: string;
    sTitle: string;
    sHint: string;
    sByHelper: string;
    sTextSize: string;
    sTextHint: string;
    sNormal: string;
    sLarge: string;
    sLarger: string;
    sForParent: string;
    sForParentHint: string;
    tipTitle: string;
    tipFrom: string;
    tipHelpful: string;
    tipNotHelpful: string;
    tipThanks: string;
    quizTitle: string;
    quizAsk: string;
    quizTrue: string;
    quizFalse: string;
    quizRight: string;
    quizWrong: string;
    quizPoints: string;
    quizNext: string;
    chTitle: string;
    chHint: string;
    chToday: string;
    chDone: string;
    chYesterday: string;
    chUndo: string;
    chStreak: string;
    chProgress: string;
    chFinished: string;
    chStart: string;
    chDays: string;
    chJoin: string;
    chJoinCode: string;
    chCode: string;
    chInvite: string;
    chInviteHint: string;
    chMembers: string;
    chCheer: string;
    chCheered: string;
    chLeave: string;
    chFromClinic: string;
    chYours: string;
    chNew: string;
    chBadges: string;
    chPoints: string;
    chNone: string;
    chRank: string;
    chEnds: string;
    chStarts: string;
    chOpen: string;
    chBFirst: string;
    chBStreak: string;
    chBFinish: string;
    chB21: string;
    chBTeam: string;
    chBCheer: string;
    chFull: string;
    chPast: string;
    mTitle: string;
    mClose: string;
    mOpen: string;
    mPoints: string;
    ckTitle: string;
    ckHint: string;
    ckDue: string;
    ckDone: string;
    ckNext: string;
    ckMark: string;
    ckUndo: string;
    ckFind: string;
    ckEvery: string;
    ckYearly: string;
    ckAge: string;
    ckNeedDob: string;
    ckNeedSex: string;
    ckAddDetails: string;
    ckAllDone: string;
    ckYou: string;
    wkTitle: string;
    wkThis: string;
    wkLast: string;
    wkDiary: string;
    wkDoses: string;
    wkChallenge: string;
    wkQuiz: string;
    wkQuizDone: string;
    wkQuizNot: string;
    wkTips: string;
    wkPoints: string;
    wkVisits: string;
    wkCheckups: string;
    wkWin: string;
    wkNext: string;
    wkNoWin: string;
    wkNextVisit: string;
    wkHomePlans: string;
    wkPlanDays: string;
    imokTitle: string;
    imokAsk: string;
    imokOk: string;
    imokOkHint: string;
    imokUnwell: string;
    imokPick: string;
    imokNote: string;
    imokSend: string;
    imokDoneOk: string;
    imokDoneUnwell: string;
    imokBy: string;
    imokChange: string;
    imokStreak: string;
    imokDays: string;
    imokDue: string;
    imokUrgent: string;
    imokTold: string;
    imokNoHelpers: string;
    imokSetup: string;
    imokSetupHint: string;
    imokTime: string;
    imokTurnOn: string;
    imokTurnOff: string;
    imokSave: string;
    imokOff: string;
    imokHomeDue: string;
    imokHomeDone: string;
    imokSetBy: string;
    imokLegendOk: string;
    imokLegendUnwell: string;
    imokLegendMissed: string;
    imokFtired: string;
    imokFdizzy: string;
    imokFpain: string;
    imokFfever: string;
    imokFbreathless: string;
    imokFchest: string;
    imokFlow: string;
    imokFsleep: string;
    imokFfall: string;
    fallsTitle: string;
    fallsIntro: string;
    fallsLog: string;
    fallsLogHint: string;
    fallsWhen: string;
    fallsTime: string;
    fallsWhere: string;
    fallsHurt: string;
    fallsGotUp: string;
    fallsNote: string;
    fallsSave: string;
    fallsCancel: string;
    fallsNoneYet: string;
    fallsList: string;
    fallsYear: string;
    fallsBy: string;
    fallsStuck: string;
    fallsRemove: string;
    fallsUrgent: string;
    fallsPbathroom: string;
    fallsPbedroom: string;
    fallsPstairs: string;
    fallsPkitchen: string;
    fallsPliving: string;
    fallsPoutside: string;
    fallsPother: string;
    fallsHnone: string;
    fallsHminor: string;
    fallsHcare: string;
    fallsSafety: string;
    fallsSafetyHint: string;
    fallsSafetyCount: string;
    fallsYes: string;
    fallsNo: string;
    fallsNa: string;
    fallsToFix: string;
    fallsSaveList: string;
    fallsSaved: string;
    fallsRisk: string;
    fallsRiskHint: string;
    fallsRiskStart: string;
    fallsRiskDue: string;
    fallsRiskNext: string;
    fallsRiskLast: string;
    fallsRiskHigh: string;
    fallsRiskLow: string;
    fallsRiskSubmit: string;
    fallsBalance: string;
    fallsBalanceHint: string;
    fallsBalanceOpen: string;
    fallsBook: string;
    fallsWhoTold: string;
    fallsFromCheckin: string;
    fallsAnswerNo: string;
    quitTitle: string;
    quitIntro: string;
    quitSetup: string;
    quitSetupHint: string;
    quitWhat: string;
    quitPcigarette: string;
    quitPbidi: string;
    quitPsmokeless: string;
    quitPpaan: string;
    quitPerDay: string;
    quitCost: string;
    quitDate: string;
    quitWhy: string;
    quitRfamily: string;
    quitRchild: string;
    quitRmoney: string;
    quitRbreath: string;
    quitRheart: string;
    quitRmouth: string;
    quitRfitness: string;
    quitRdoctor: string;
    quitStart: string;
    quitDaysToGo: string;
    quitFreeDays: string;
    quitSaved: string;
    quitNotUsed: string;
    quitStreak: string;
    quitNext: string;
    quitAsk: string;
    quitAskYesterday: string;
    quitTickYesterday: string;
    quitSfree: string;
    quitSslip: string;
    quitSused: string;
    quitCravings: string;
    quitC0: string;
    quitC1: string;
    quitC2: string;
    quitC3: string;
    quitTriggers: string;
    quitTtea: string;
    quitTmeals: string;
    quitTwaking: string;
    quitTstress: string;
    quitTfriends: string;
    quitTalcohol: string;
    quitTboredom: string;
    quitTwork: string;
    quitNote: string;
    quitSave: string;
    quitDoneFree: string;
    quitDoneSlip: string;
    quitDoneUsed: string;
    quitChange: string;
    quitLast14: string;
    quitLegendBlank: string;
    quitTop: string;
    quitHelp: string;
    quitHelpHint: string;
    quitBreathe: string;
    quitBreatheIn: string;
    quitBreatheOut: string;
    quitBreatheDone: string;
    quitD1: string;
    quitD2: string;
    quitD3: string;
    quitD4: string;
    quitLine: string;
    quitCall: string;
    quitBody: string;
    quitReached: string;
    quitYourWhy: string;
    quitFamily: string;
    quitFamilyNotes: string;
    quitSlipAlerts: string;
    quitNoHelpers: string;
    quitRestart: string;
    quitRestartSave: string;
    quitEnd: string;
    quitEnded: string;
    quitEdit: string;
    quitCancel: string;
    quitStay6: string;
    quitStay12: string;
    quitStayAsk: string;
    quitStayFree: string;
    quitStaySlips: string;
    quitStayUsing: string;
    quitStayThanks: string;
    quitStayUsingHint: string;
    quitStayAt6: string;
    quitStayAt12: string;
    quitCertReady: string;
    quitCertSee: string;
    quitShare: string;
    quitShareHint: string;
    quitShareDownload: string;
    quitPoints: string;
    quitCertTitle: string;
    quitCertHeading: string;
    quitCertBody: string;
    quitCertSaved: string;
    quitCertSupport: string;
    quitCertPrint: string;
    quitCertBack: string;
    quitCertNote: string;
    quitCertBy: string;
    breatheTitle: string;
    breatheIntro: string;
    breatheSetup: string;
    breatheSetupHint: string;
    breatheCondition: string;
    breatheCasthma: string;
    breatheCcopd: string;
    breatheCother: string;
    breatheReliever: string;
    breathePreventer: string;
    breatheDose: string;
    breatheInhaler: string;
    breatheImdi: string;
    breatheIspacer: string;
    breatheIdpi: string;
    breatheInebuliser: string;
    breatheBest: string;
    breatheBestHint: string;
    breatheKnown: string;
    breatheTdust: string;
    breatheTsmoke: string;
    breatheTcold: string;
    breatheTexercise: string;
    breatheTpollen: string;
    breatheTcold_virus: string;
    breatheTsmells: string;
    breatheTpets: string;
    breatheAmberNote: string;
    breatheRedNote: string;
    breatheDoctorPhone: string;
    breatheSave: string;
    breatheZgreen: string;
    breatheZamber: string;
    breatheZred: string;
    breathePlanTitle: string;
    breatheDoctorSays: string;
    breatheToday: string;
    breatheFfine: string;
    breatheFtight: string;
    breatheFbad: string;
    breathePuffs: string;
    breatheNight: string;
    breathePeak: string;
    breatheFlags: string;
    breatheRnot_helping: string;
    breatheRhard_to_talk: string;
    breatheRblue_lips: string;
    breatheRbreathless_rest: string;
    breatheWhat: string;
    breatheNote: string;
    breatheDoneGreen: string;
    breatheDoneAmber: string;
    breatheDoneRed: string;
    breatheCall108: string;
    breatheCallDoctor: string;
    breatheChange: string;
    breatheYesterday: string;
    breatheYesterdayAdd: string;
    breatheForYesterday: string;
    breatheWeek: string;
    breatheWeekGreen: string;
    breatheWeekReliever: string;
    breatheWeekPuffs: string;
    breatheWeekNights: string;
    breatheReview: string;
    breatheLast14: string;
    breatheNotNoted: string;
    breatheTopTriggers: string;
    breatheTechnique: string;
    breatheTechniqueHint: string;
    breatheTechniqueSave: string;
    breatheTechniqueLast: string;
    breatheTechniqueMissed: string;
    breatheTechniqueAll: string;
    breatheTechniqueDue: string;
    breatheControl: string;
    breatheControlHint: string;
    breatheQday: string;
    breatheQnight: string;
    breatheQreliever: string;
    breatheQlimit: string;
    breatheYes: string;
    breatheNo: string;
    breatheControlSave: string;
    breatheControlAgain: string;
    breatheLwell: string;
    breatheLpartly: string;
    breatheLpoor: string;
    breatheLwellHint: string;
    breatheLpartlyHint: string;
    breatheLpoorHint: string;
    breatheFamily: string;
    breatheFamilyHint: string;
    breatheEdit: string;
    breatheStop: string;
    breatheEnded: string;
    breatheRestart: string;
    breatheNotAdvice: string;
    breatheCardLink: string;
    breatheCardTitle: string;
    breatheCardFor: string;
    breatheCardPrint: string;
    breatheCardBack: string;
    breatheCardMeds: string;
    breatheCardReliever: string;
    breatheCardPreventer: string;
    breatheCardPeak: string;
    breatheCardDoctor: string;
    breatheCardReviewed: string;
    breatheCardNone: string;
    breatheCardKeep: string;
    breatheEmergencyHint: string;
    breathePointsHint: string;
    mindTitle: string;
    mindIntro: string;
    mindToday: string;
    mindM1: string;
    mindM2: string;
    mindM3: string;
    mindM4: string;
    mindM5: string;
    mindTagsLabel: string;
    mindTwork: string;
    mindTfamily: string;
    mindThealth: string;
    mindTmoney: string;
    mindTsleep: string;
    mindTstudy: string;
    mindTfriends: string;
    mindTlonely: string;
    mindNote: string;
    mindSleep: string;
    mindBed: string;
    mindWake: string;
    mindRestedLabel: string;
    mindRtired: string;
    mindRokay: string;
    mindRfresh: string;
    mindSave: string;
    mindSaved: string;
    mindSlept: string;
    mindHours: string;
    mindChange: string;
    mindCancel: string;
    mindYesterday: string;
    mindYesterdayAdd: string;
    mindForYesterday: string;
    mindWeek: string;
    mindWeekMood: string;
    mindWeekLow: string;
    mindWeekSleep: string;
    mindWeekBed: string;
    mindRegularYes: string;
    mindRegularNo: string;
    mindLast30: string;
    mindNotNoted: string;
    mindTopTags: string;
    mindCheck: string;
    mindCheckHint: string;
    mindQphq1: string;
    mindQphq2: string;
    mindQgad1: string;
    mindQgad2: string;
    mindA0: string;
    mindA1: string;
    mindA2: string;
    mindA3: string;
    mindCheckSave: string;
    mindCheckAgain: string;
    mindCheckDue: string;
    mindCheckLast: string;
    mindLfine: string;
    mindLfineHint: string;
    mindLmood: string;
    mindLworry: string;
    mindLboth: string;
    mindLvisitHint: string;
    mindBook: string;
    mindHelpTitle: string;
    mindHelpveryLow: string;
    mindHelplowRun: string;
    mindHelpcheck: string;
    mindHelpLine: string;
    mindCallLine: string;
    mindHelpAlways: string;
    mindTools: string;
    mindBreath: string;
    mindBbox: string;
    mindB478: string;
    mindIn: string;
    mindHold: string;
    mindOut: string;
    mindStart: string;
    mindStop: string;
    mindRounds: string;
    mindGround: string;
    mindGroundHint: string;
    mindNext: string;
    mindDone: string;
    mindAgain: string;
    mindTips: string;
    mindReminder: string;
    mindReminderHint: string;
    mindReminderOff: string;
    mindFamily: string;
    mindFamilyHint: string;
    mindShare: string;
    mindShareHint: string;
    mindShareFamily: string;
    mindShareFamilyHint: string;
    mindPointsHint: string;
    mindPrintDiary: string;
    mindDiaryTitle: string;
    mindDiaryFor: string;
    mindDiaryRange: string;
    mindDiaryWeek: string;
    mindDiaryAvg: string;
    mindDiaryDate: string;
    mindDiaryHours: string;
    mindDiaryRested: string;
    mindDiaryMood: string;
    mindDiaryBack: string;
    mindDiaryNone: string;
    mindDiaryTip: string;
    sgTitle: string;
    sgIntro: string;
    sgSetupTitle: string;
    sgSetupHint: string;
    sgCdiabetes: string;
    sgCbp: string;
    sgLowRisk: string;
    sgStart: string;
    sgStopped: string;
    sgRestart: string;
    sgStop: string;
    sgLog: string;
    sgSugar: string;
    sgBp: string;
    sgXfasting: string;
    sgXafter_meal: string;
    sgXrandom: string;
    sgValue: string;
    sgSys: string;
    sgDia: string;
    sgSave: string;
    sgSaved: string;
    sgToday: string;
    sgNoneToday: string;
    sgLin: string;
    sgLhigh: string;
    sgLlow: string;
    sgLcheck: string;
    sgAlowSugarTitle: string;
    sgAlowSugarHint: string;
    sgAhighSugarTitle: string;
    sgAhighSugarHint: string;
    sgAhighBpTitle: string;
    sgAhighBpHint: string;
    sgAlowBpTitle: string;
    sgAlowBpHint: string;
    sgCall108: string;
    sgWeek: string;
    sgWeekSugarIn: string;
    sgWeekBpIn: string;
    sgWeekFasting: string;
    sgWeekAfter: string;
    sgWeekBp: string;
    sgWeekLows: string;
    sgWeekDays: string;
    sgOfReadings: string;
    sgLast30: string;
    sgChartSugar: string;
    sgChartBp: string;
    sgTargetBand: string;
    sgNoChart: string;
    sgTargets: string;
    sgTargetFasting: string;
    sgTargetAfter: string;
    sgTargetBp: string;
    sgTargetsBy: string;
    sgTargetsDefault: string;
    sgEdit: string;
    sgCancel: string;
    sgA1c: string;
    sgA1cHint: string;
    sgA1cLast: string;
    sgA1cNone: string;
    sgA1cDue: string;
    sgA1cNext: string;
    sgA1cAdd: string;
    sgA1cValue: string;
    sgA1cDate: string;
    sgFoot: string;
    sgFootOk: string;
    sgFootConcern: string;
    sgFootLast: string;
    sgFootDue: string;
    sgFootConcernHint: string;
    sgEye: string;
    sgEyeHint: string;
    sgEyeLast: string;
    sgEyeDue: string;
    sgEyeDone: string;
    sgSwaps: string;
    sgSettings: string;
    sgReminder: string;
    sgReminderHint: string;
    sgReminderOff: string;
    sgFamily: string;
    sgFamilyHint: string;
    sgNoFamily: string;
    sgPrivate: string;
    sgNotAdvice: string;
    sgRecord: string;
    sgDone: string;
    sgShareNums: string;
    sgShareNumsHint: string;
    sgPrintLog: string;
    sgLogTitle: string;
    sgLogBack: string;
    sgLogPrint: string;
    sgLogNone: string;
    sgLogFor: string;
    sgLogEmpty: string;
    sgLogTime: string;
    sgLogReading: string;
    sgLogLowRisk: string;
    sgLogReadings: string;
    sgLogA1c: string;
    sgPointsHint: string;
    jtTitle: string;
    jtIntro: string;
    jtSetupTitle: string;
    jtSetupHint: string;
    jtWhere: string;
    jtWorse: string;
    jtStart: string;
    jtStopped: string;
    jtRestart: string;
    jtStop: string;
    jtEdit: string;
    jtAtodayTitle: string;
    jtAtodayHint: string;
    jtAsoonTitle: string;
    jtAsoonHint: string;
    jtFindDoctor: string;
    jtTodayTitle: string;
    jtTodayHint: string;
    jtWhichDay: string;
    jtToday: string;
    jtYesterday: string;
    jtPainScale: string;
    jtPainAria: string;
    jtBandmild: string;
    jtBandmoderate: string;
    jtBandsevere: string;
    jtStiff: string;
    jtStiffnone: string;
    jtStiffshort: string;
    jtStifflong: string;
    jtWalkLabel: string;
    jtWalkeasy: string;
    jtWalksome: string;
    jtWalkhard: string;
    jtFlags: string;
    jtFlagsHint: string;
    jtFlare: string;
    jtFlareHint: string;
    jtSave: string;
    jtSaved: string;
    jtNotedAlready: string;
    jtFlareTitle: string;
    jtFlareIntro: string;
    jtExTitle: string;
    jtExHint: string;
    jtExDone: string;
    jtExDoneYes: string;
    jtExUndo: string;
    jtDoctorPlan: string;
    jtDoctorPlanHint: string;
    jtWeekTitle: string;
    jtWeekHint: string;
    jtAvgPain: string;
    jtOf10: string;
    jtBestDay: string;
    jtHardDay: string;
    jtPainN: string;
    jtExDays: string;
    jtFlareDays: string;
    jtTrendLabel: string;
    jtTrendbetter: string;
    jtTrendsame: string;
    jtTrendworse: string;
    jtTrendNone: string;
    jtLastWeekAvg: string;
    jtLast14: string;
    jtLegendNone: string;
    jtLegendEx: string;
    jtChartTitle: string;
    jtChartEmpty: string;
    jtTipsTitle: string;
    jtSettingsTitle: string;
    jtExTime: string;
    jtExTimeHint: string;
    jtReminderOff: string;
    jtFamily: string;
    jtFamilyHint: string;
    jtNoFamily: string;
    jtPrivate: string;
    jtNotAdvice: string;
    jtSince: string;
    jtReviewOn: string;
    jtStartedBy: string;
    jtShareNums: string;
    jtShareNumsHint: string;
    jtPrintDiary: string;
    jtPointsHint: string;
    jtDiaryBack: string;
    jtDiaryPrint: string;
    jtDiaryTitle: string;
    jtDiaryNone: string;
    jtDiaryFor: string;
    jtDiaryEmpty: string;
    jtDiaryDays: string;
    jtDiaryMix: string;
    jtDiaryWarnDays: string;
    jtDiaryAreas: string;
    jtDiaryWorse: string;
    jtDiaryPain: string;
    jtDiaryStiff: string;
    jtDiaryWalk: string;
    jtDiaryEx: string;
    jtDiaryNotes: string;
    jtDiaryFlare: string;
    jtDiaryExYes: string;
    jtDiaryExNo: string;
    mindPrivate: string;
    mindNotAdvice: string;
    wkVs: string;
    wkOpen: string;
    hcTitle: string;
    hcIntro: string;
    hcNotDiagnosis: string;
    hcTake: string;
    hcAgain: string;
    hcMinutes: string;
    hcLast: string;
    hcDueAgain: string;
    hcNever: string;
    hcSubmit: string;
    hcCancel: string;
    hcAnswerAll: string;
    hcScore: string;
    hcShare: string;
    hcShareHint: string;
    hcPrivate: string;
    hcHistory: string;
    hcNextStep: string;
    hcHelpTitle: string;
    hcHelpBody: string;
    hcHelpCall: string;
    hcEmergency: string;
    hcBody: string;
    hcBodyIntro: string;
    hcBpAvg: string;
    hcBpNone: string;
    hcLogReading: string;
    hcWeightNone: string;
    hcHeight: string;
    hcSave: string;
    hcHeightNeeded: string;
    hcBmi: string;
    hcLatest: string;
    hcDue: string;
    vmTitle: string;
    vmHint: string;
    vmNew: string;
    prTitle: string;
    prIntro: string;
    prEmpty: string;
    exTitle: string;
    exIntro: string;
    exEmpty: string;
    dtTitle: string;
    dtIntro: string;
    dtEmpty: string;
    evTitle: string;
    evIntro: string;
    evEmpty: string;
    evNav: string;
    wkWchallenge: string;
    wkWdoses: string;
    wkWdiary7: string;
    wkWdiaryUp: string;
    wkWcheckups: string;
    wkWchallengeDays: string;
    wkWvisit: string;
    wkWpoints: string;
    wkNdoses: string;
    wkNdiary: string;
    wkNchallenge: string;
    wkNcheckups: string;
    wkNquiz: string;
    wkNkeep: string;
    dcTitle: string;
    dcOpen: string;
    dcMorning: string;
    dcAfternoon: string;
    dcEvening: string;
    dcNight: string;
    dcWhenNeeded: string;
    dcWeekly: string;
    dcTick: string;
    dcDays: string;
    dcOngoing: string;
    dcFrom: string;
    dcPrint: string;
    dcBack: string;
    raListen: string;
    raPause: string;
    raResume: string;
    raStop: string;
    raSlower: string;
    raNoVoice: string;
    raSummary: string;
    raMeds: string;
    offTitle: string;
    offBack: string;
    offBody: string;
    visitSummary: string;
    visitNotDone: string;
    visitNotes: string;
    visitComplaint: string;
    visitAssessment: string;
    visitPlan: string;
    followUpBy: string;
    feelQuestion: string;
    feel_better: string;
    feel_same: string;
    feel_worse: string;
    feelThanks: string;
    feelWorseThanks: string;
    reviewPrompt: string;
    reviewPromptHint: string;
    mMissed: string;
    fbTitle: string;
    fbFor: string;
    fbQuestion: string;
    fbNot: string;
    fbVery: string;
    fbComment: string;
    fbCommentPh: string;
    fbSend: string;
    fbUpdate: string;
    fbThanks: string;
    fbLowNote: string;
    fbPrivate: string;
    fbPick: string;
    fbError: string;
    fbReviewCta: string;
    vaccines: string;
    vxTitle: string;
    vxHint: string;
    vxEmpty: string;
    vxAddChild: string;
    vxNeedDob: string;
    vxBorn: string;
    vxOverdue: string;
    vxDue: string;
    vxUpcoming: string;
    vxGiven: string;
    vxDueOn: string;
    vxGivenOn: string;
    vxMarkGiven: string;
    vxUndo: string;
    vxSave: string;
    vxDate: string;
    vxSummary: string;
    vxRemind: string;
    vxShowAll: string;
    vxShowLess: string;
    vxAgeBirth: string;
    vxWeeks: string;
    vxMonths: string;
    vxYears: string;
    msgTitle: string;
    msgHint: string;
    msgReplyHours: string;
    msgPlaceholder: string;
    msgSend: string;
    msgClosed: string;
    msgWaiting: string;
    msgLimit: string;
    msgOpenUntil: string;
    msgYou: string;
    msgError: string;
    prefAnnouncements: string;
    vxTileHint: string;
    vcReschedule: string;
    visitAttended: string;
    visitMissed: string;
    visitNotMarked: string;
    vcCancel: string;
    vcKeep: string;
    vcPickTime: string;
    vcMoveTo: string;
    vcMoved: string;
    vcCancelled: string;
    vcRefundStarted: string;
    vcFreeUntil: string;
    vcLateRefund: string;
    vcFreeChange: string;
    vcBlockPolicy: string;
    vcBlockCutoff: string;
    vcBlockLimit: string;
    vcCancelAsk: string;
    vcRefundAmount: string;
    vcNothingPaid: string;
    vcNoRefund: string;
    vcReason: string;
    vcLoading: string;
    vcNone: string;
    vcLoadError: string;
    vcMorning: string;
    vcAfternoon: string;
    vcEvening: string;
    vcSaving: string;
    vcFailed: string;
    vcClose: string;
  };
  discover: {
    trustTitle: string;
    trustSubtitle: string;
    trustDoctors: string;
    trustVisits: string;
    trustCities: string;
    trustRating: string;
    findByProblem: string;
    findTitle: string;
    findSubtitle: string;
    findProblems: string;
    findBodyAreas: string;
    findTypeHint: string;
    findSeeDoctors: string;
    allCities: string;
    howItWorks: string;
  };
  consult: {
    eyebrow: string;
    tilesTitle: string;
    tilesSubtitle: string;
    landingTitle: string;
    landingSubtitle: string;
    doctorsOnline: string;
    noneOnline: string;
    consultFor: string;
    pickConcern: string;
    pickSpeciality: string;
    step1: string;
    step2: string;
    step2Free: string;
    step3: string;
    step4: string;
    startTitle: string;
    topic: string;
    whoFor: string;
    myself: string;
    describe: string;
    describePlaceholder: string;
    payAndStart: string;
    startFree: string;
    signInToStart: string;
    emergency: string;
    alreadyOpen: string;
    openIt: string;
    consultNow: string;
    myConsults: string;
    waitingTitle: string;
    waitingBody: string;
    refundBy: string;
    closesBy: string;
    cancel: string;
    cancelFree: string;
    pendingPayment: string;
    completePayment: string;
    expiredTitle: string;
    expiredBody: string;
    expiredFree: string;
    cancelledTitle: string;
    tryAgain: string;
    withDoctor: string;
    live: string;
    joinCall: string;
    typeMessage: string;
    send: string;
    attach: string;
    uploading: string;
    sendFailed: string;
    you: string;
    followUpOpen: string;
    followUpClosed: string;
    bookFollowUp: string;
    summary: string;
    prescription: string;
    savedToRecord: string;
    consultsDone: string;
    respondsIn: string;
    statusQueued: string;
    statusActive: string;
    statusCompleted: string;
    statusExpired: string;
    statusExpiredFree: string;
    statusCancelled: string;
    statusPending: string;
    noConsults: string;
    dTitle: string;
    dIntro: string;
    dOnline: string;
    dOffline: string;
    dGoOnline: string;
    dGoOffline: string;
    dUntil: string;
    dQueue: string;
    dQueueEmpty: string;
    dAccept: string;
    dActive: string;
    dFollowUps: string;
    dEnd: string;
    dAudio: string;
    dVideo: string;
    dSummary: string;
    dAdvice: string;
    dAddMedicine: string;
    dEndAndSend: string;
    dOptIn: string;
    dMinFee: string;
    dAnyPrice: string;
    dHours: string;
    dAnyTime: string;
    dFollowUpDays: string;
    dDays: string;
    dOff: string;
    dEarn: string;
    dCloses: string;
    dTaken: string;
    dNeedsApproval: string;
    dPatientAdded: string;
  };
  qa: {
    navLabel: string;
    eyebrow: string;
    crumb: string;
    noticeLabel: string;
    notConsultation: string;
    emergencyLine: string;
    emergencyTitle: string;
    emergencyBody: string;
    callNow: string;
    selfHarmBody: string;
    listTitle: string;
    listTitleIn: string;
    listSubtitle: string;
    askCta: string;
    heroNote: string;
    step1: string;
    step2: string;
    step3: string;
    searchPlaceholder: string;
    search: string;
    fSpeciality: string;
    allSpecialities: string;
    results: string;
    oneAnswer: string;
    answersCount: string;
    answeredBy: string;
    empty: string;
    emptyHint: string;
    prev: string;
    next: string;
    gFemale: string;
    gMale: string;
    gOther: string;
    gUndisclosed: string;
    age: string;
    forSomeone: string;
    askedBy: string;
    askedAnon: string;
    verifiedDoctor: string;
    yearsExp: string;
    answeredOn: string;
    bookWith: string;
    viewProfile: string;
    haveQuestion: string;
    haveQuestionHint: string;
    related: string;
    askTitle: string;
    askSubtitle: string;
    tipsTitle: string;
    tip1: string;
    tip2: string;
    tip3: string;
    privacyNote: string;
    myQuestions: string;
    seeAll: string;
    sendFailed: string;
    sentTitle: string;
    sentBody: string;
    browse: string;
    chars: string;
    fTitle: string;
    fTitlePh: string;
    fDetails: string;
    fDetailsPh: string;
    fChoose: string;
    fConcern: string;
    fNoConcerns: string;
    fWho: string;
    fMe: string;
    fSomeone: string;
    fAge: string;
    fGender: string;
    fAnon: string;
    fAnonHint: string;
    paused: string;
    fSending: string;
    fSubmit: string;
    signInToAsk: string;
    signInHint: string;
    sPending: string;
    sApproved: string;
    sAnswered: string;
    sRejected: string;
    myIntro: string;
    noMine: string;
    reason: string;
    viewAnswer: string;
    dTitle: string;
    dIntro: string;
    dOpen: string;
    dAnswered: string;
    dSpecs: string;
    dNotVerified: string;
    dEmpty: string;
    dNoneAnswered: string;
    anonymous: string;
    dEmergencyFlag: string;
    dHidden: string;
    dYourAnswer: string;
    dAnswerPh: string;
    dAnswerHint: string;
    dUpdate: string;
    dPost: string;
    dCancel: string;
    dEdit: string;
    dAnswer: string;
    dViewPublic: string;
  };
  articles: {
    navLabel: string;
    crumb: string;
    eyebrow: string;
    listTitle: string;
    listTitleIn: string;
    listSubtitle: string;
    searchPlaceholder: string;
    fAge: string;
    allAges: string;
    fTopic: string;
    allTopics: string;
    results: string;
    clear: string;
    minRead: string;
    reviewed: string;
    reviewedBy: string;
    by: string;
    editorial: string;
    empty: string;
    emptyHint: string;
    writeForUs: string;
    writeForUsHint: string;
    pCta: string;
    publishedOn: string;
    updatedOn: string;
    aboutAuthor: string;
    related: string;
    disclaimer: string;
    topics: string;
    findDoctor: string;
    ageAll: string;
    ageChildren: string;
    ageTeens: string;
    ageAdults: string;
    ageSeniors: string;
    ageWomen: string;
    pTitle: string;
    pSubtitle: string;
    pWhy1: string;
    pWhy2: string;
    pWhy3: string;
    pDoctors: string;
    pName: string;
    pEmail: string;
    pCreds: string;
    pCredsPh: string;
    pAnySpeciality: string;
    pWorkingTitle: string;
    pWorkingTitlePh: string;
    pOutline: string;
    pOutlinePh: string;
    pPrivacy: string;
    pSend: string;
    pSentTitle: string;
    pSent: string;
    backToLibrary: string;
    dTitle: string;
    dIntro: string;
    dNew: string;
    dNewIntro: string;
    dEditTitle: string;
    dEmpty: string;
    dEmptyHint: string;
    open: string;
    view: string;
    back: string;
    sDraft: string;
    sSubmitted: string;
    sChanges: string;
    sPublished: string;
    sArchived: string;
    notVerified: string;
    editorNote: string;
    lockedReview: string;
    lockedLive: string;
    fTitle: string;
    fTitlePh: string;
    fSummary: string;
    fSummaryPh: string;
    fBody: string;
    fBodyPh: string;
    fBodyHint: string;
    words: string;
    save: string;
    saved: string;
    submit: string;
    submittedNotice: string;
    submitHint: string;
    withdraw: string;
    delete: string;
    deleteConfirm: string;
    publish: string;
    publishedNotice: string;
    requestChanges: string;
    notePh: string;
    sendBack: string;
    unpublish: string;
    archive: string;
    fCover: string;
    fCoverUpload: string;
    fCoverReplace: string;
    fCoverRemove: string;
    fCoverAlt: string;
    fAges: string;
    fTopics: string;
    fAddTopic: string;
    fTopicsHint: string;
    fAuthor: string;
    fEditorial: string;
    fReviewer: string;
    fNoReviewer: string;
    fReviewerHint: string;
  };
  newsletter: {
    title: string;
    emailLabel: string;
    placeholder: string;
    cta: string;
    providers: string;
    privacy: string;
    sent: string;
    error: string;
    confirmTitle: string;
    confirmBody: string;
    confirmCta: string;
    confirmedTitle: string;
    confirmedBody: string;
    invalidTitle: string;
    invalid: string;
    unsubTitle: string;
    unsubBody: string;
    unsubCta: string;
    unsubDone: string;
    unsubDoneBody: string;
    backHome: string;
  };
  offers: {
    myPlan: string;
    referTitle: string;
    fee: string;
    platformFee: string;
    discount: string;
    creditUsed: string;
    youPay: string;
    inclGst: string;
    couponLabel: string;
    couponPlaceholder: string;
    apply: string;
    remove: string;
    couponApplied: string;
    useCredit: string;
    creditNoCombine: string;
    errGeneric: string;
    errNotFound: string;
    errExpired: string;
    errNotStarted: string;
    errNotApplicable: string;
    errLimit: string;
    errUserLimit: string;
    errFirstVisit: string;
    planTitle: string;
    planIntro: string;
    perMonth: string;
    perQuarter: string;
    perYear: string;
    planConsultsMonth: string;
    planConsultsDay: string;
    planMembersSelf: string;
    planMembersN: string;
    planAllSpecialities: string;
    planCoversList: string;
    planBuy: string;
    planChoose: string;
    planFinePrint: string;
    planNone: string;
    planActive: string;
    planEnding: string;
    planRenews: string;
    planEnds: string;
    planUsageMonth: string;
    planUsageDay: string;
    usedOf: string;
    planStartConsult: string;
    planCancel: string;
    planKeep: string;
    planCancelConfirm: string;
    planCancelDone: string;
    planMembersTitle: string;
    planMembersHint: string;
    planMembersSelfOnly: string;
    planMembersSaved: string;
    planNoFamily: string;
    planAddFamily: string;
    planRecent: string;
    planNoRecent: string;
    planPaidBanner: string;
    planCovers: string;
    useMyPlan: string;
    startWithPlan: string;
    planLimitDay: string;
    planLimitMonth: string;
    planNotForTopic: string;
    planNotForMember: string;
    payPlanTitle: string;
    payPlanDone: string;
    openMyPlan: string;
    referIntro: string;
    referOff: string;
    yourCode: string;
    copyCode: string;
    copyLink: string;
    copied: string;
    inviteLink: string;
    share: string;
    shareWhatsapp: string;
    shareText: string;
    step1: string;
    step2: string;
    step3: string;
    termsNoCombine: string;
    termsCombine: string;
    claimTitle: string;
    claimHint: string;
    claimPlaceholder: string;
    claimDone: string;
    errSelfReferral: string;
    errAlreadyReferred: string;
    errNotNew: string;
    errReferralNotFound: string;
    friends: string;
    friendsCount: string;
    friendsNone: string;
    invitePending: string;
    inviteRewarded: string;
    inviteBlocked: string;
    inviteReversed: string;
    walletTitle: string;
    walletExpiry: string;
    walletHint: string;
    ledgerTitle: string;
    ledgerNone: string;
    ledgerEarn: string;
    ledgerSpend: string;
    ledgerExpire: string;
    ledgerReverse: string;
    inviteApplied: string;
    appSmsLabel: string;
    appSmsPlaceholder: string;
    appSmsCta: string;
    appSmsHint: string;
    appSmsSent: string;
    appSmsLimit: string;
    appSmsInvalid: string;
    couponTitle: string;
    creditBalance: string;
    groupTitle: string;
  };
  labs: {
    title: string;
    healthCheckups: string;
    eyebrow: string;
    subtitle: string;
    searchLabel: string;
    searchPlaceholder: string;
    searchCta: string;
    city: string;
    allCities: string;
    byConcern: string;
    allConcerns: string;
    allTests: string;
    testsFor: string;
    resultCount: string;
    kindFilter: string;
    kindAll: string;
    kindTests: string;
    kindPackages: string;
    kindTest: string;
    package: string;
    includesCount: string;
    includes: string;
    noResults: string;
    pages: string;
    prev: string;
    next: string;
    disclaimer: string;
    sample: string;
    sampleBlood: string;
    sampleUrine: string;
    sampleStool: string;
    sampleSwab: string;
    sampleSaliva: string;
    sampleImaging: string;
    sampleOther: string;
    turnaround: string;
    reportInHours: string;
    reportInDays: string;
    homeCollection: string;
    homeYesFee: string;
    homeYesFree: string;
    homeNo: string;
    labOnly: string;
    preparation: string;
    noPreparation: string;
    helpsWith: string;
    price: string;
    payFirstNote: string;
    moreFromLab: string;
    addToCart: string;
    inCart: string;
    viewCart: string;
    otherLabInCart: string;
    replaceCart: string;
    keepCart: string;
    cartCount: string;
    cartTitle: string;
    cartIntro: string;
    cartEmpty: string;
    browseTests: string;
    fromLab: string;
    addMore: string;
    removeTest: string;
    howSample: string;
    modeHome: string;
    modeHomeHint: string;
    modeHomeOff: string;
    modeVisit: string;
    modeVisitHint: string;
    address: string;
    addressPlaceholder: string;
    pincode: string;
    check: string;
    pinHint: string;
    pinOk: string;
    pinNo: string;
    visitAt: string;
    contactPhone: string;
    contactPhoneHint: string;
    whenHome: string;
    whenVisit: string;
    pickDay: string;
    spotsLeft: string;
    noSlots: string;
    testsTotal: string;
    collectionFee: string;
    payAndBook: string;
    cancelNote: string;
    errPickSlot: string;
    errAddress: string;
    errPincode: string;
    errGeneric: string;
    suggestedBy: string;
    suggestionSomeGone: string;
    suggestionBooked: string;
    suggestionMissing: string;
    payLabTitle: string;
    payReachTitle: string;
    payDone: string;
    payOpen: string;
    myTitle: string;
    myIntro: string;
    myEmpty: string;
    bookTests: string;
    paidBanner: string;
    progress: string;
    stPending: string;
    stBooked: string;
    stCollected: string;
    stProcessing: string;
    stReport: string;
    stCompleted: string;
    stCancelled: string;
    openReport: string;
    reportSaved: string;
    testsHeading: string;
    couponLine: string;
    total: string;
    refunded: string;
    collectionAddress: string;
    labAddress: string;
    payNow: string;
    cancelOrder: string;
    keepOrder: string;
    cancelRefund: string;
    cancelUnpaid: string;
    portalTitle: string;
    portalIntro: string;
    portalNotLab: string;
    portalEmpty: string;
    filterStatus: string;
    actCollected: string;
    actProcessing: string;
    actComplete: string;
    actUploadReport: string;
    actReplaceReport: string;
    cancelReason: string;
    cancelReasonHint: string;
    cancelFullRefund: string;
    catalogueTitle: string;
    catalogueIntro: string;
    addTest: string;
    editTest: string;
    close: string;
    fName: string;
    fKind: string;
    fPrice: string;
    fPrepHint: string;
    fDescription: string;
    fIncludes: string;
    fConcerns: string;
    fHome: string;
    fActive: string;
    save: string;
    saved: string;
    off: string;
    noTestsYet: string;
    homeSettings: string;
    pincodesLabel: string;
    pincodesHint: string;
    feeLabel: string;
    noticeLabel: string;
    noticeNone: string;
    noticeHours: string;
    windowsTitle: string;
    windowsHint: string;
    windowsNone: string;
    winMode: string;
    winDay: string;
    winCapacity: string;
    winAdd: string;
    winRemove: string;
    wdSun: string;
    wdMon: string;
    wdTue: string;
    wdWed: string;
    wdThu: string;
    wdFri: string;
    wdSat: string;
    suggestTitle: string;
    suggestIntro: string;
    suggestVisit: string;
    suggestLab: string;
    suggestTests: string;
    suggestFilter: string;
    suggestNote: string;
    suggestNoteHint: string;
    suggestSend: string;
    suggestSent: string;
    suggestPickTests: string;
    suggestNoVisits: string;
    suggestNoLabs: string;
    suggestBooked: string;
    suggestWaiting: string;
    copyLink: string;
    embedTitle: string;
    embedIntro: string;
    embedSnippet: string;
    embedSnippetHint: string;
    embedNotApproved: string;
    copySnippet: string;
    copied: string;
    embedPreview: string;
    embedDomains: string;
    embedDomainsHint: string;
    embedAddDomain: string;
    embedRemove: string;
    embedNoDomains: string;
    embedBadDomain: string;
    embedNoSlots: string;
    embedMoreTimes: string;
    embedFooter: string;
    embedAnalytics: string;
    embedAnalyticsHint: string;
    sponsored: string;
    sponsoredTitle: string;
    featured: string;
    featuredTitle: string;
    reachTitle: string;
    reachIntro: string;
    reachPaid: string;
    reachDelivered: string;
    reachRemaining: string;
    reachClicks30: string;
    reachCtr: string;
    reachChart: string;
    reachChartAlt: string;
    reachSplit: string;
    reachCampaigns: string;
    reachActive: string;
    reachDone: string;
    reachEverywhere: string;
    reachUntil: string;
    reachProgress: string;
    reachBuy: string;
    reachBuyHint: string;
    reachNotApproved: string;
    reachViews: string;
    reachValidity: string;
    reachBuyCta: string;
    reachNoPackages: string;
    reachFairNote: string;
    wellTitle: string;
    wellIntro: string;
    wellWater: string;
    wellWaterHint: string;
    wellMove: string;
    wellMoveHint: string;
    wellCheckup: string;
    wellCheckupDue: string;
    wellCheckupNoVisit: string;
    wellCheckupEvery: string;
    months: string;
    wellEvery: string;
    everyMin: string;
    everyHours: string;
    wellDay: string;
    wellDayHint: string;
    wellFrom: string;
    wellTo: string;
    wellQuiet: string;
    wellQuietHint: string;
    wellSave: string;
    wellSaved: string;
    wellPushNote: string;
    wellPushLink: string;
    navMyLabs: string;
    navWellness: string;
    navLabPortal: string;
    navReach: string;
    navWidget: string;
  };
  privacyPage: {
    title: string;
    intro: string;
    copyTitle: string;
    copyBody: string;
    copyNot: string;
    copyAsk: string;
    copyAsked: string;
    copySent: string;
    ready: string;
    over: string;
    download: string;
    private: string;
    downloadFailed: string;
    eraseTitle: string;
    eraseBody: string;
    eraseAsk: string;
    eraseAsked: string;
    eraseConfirmTitle: string;
    eraseConfirmBody: string;
    eraseYes: string;
    keepData: string;
    eraseSent: string;
    removed: string;
    removed1: string;
    removed2: string;
    removed3: string;
    removed4: string;
    removed5: string;
    removed6: string;
    kept: string;
    kept1: string;
    kept2: string;
    kept3: string;
    kept4: string;
    requests: string;
    none: string;
    typeExport: string;
    typeErasure: string;
    received: string;
    working: string;
    done: string;
    declined: string;
    failed: string;
    askedOn: string;
    doneOn: string;
    declinedOn: string;
    askAgain: string;
    sendFailed: string;
    back: string;
  };
  tourism: {
    nav: string;
    title: string;
    intro: string;
    homeHint: string;
    about: string;
    emptyTitle: string;
    emptyHint: string;
    weDo: string;
    do1: string;
    do2: string;
    do3: string;
    weDont: string;
    dont1: string;
    dont2: string;
    dont3: string;
    start: string;
    yourRequests: string;
    helping: string;
    careNotice: string;
    emergencyNotice: string;
    call112: string;
    received: string;
    progress: string;
    stepOf: string;
    status: {
      SUBMITTED: string;
      TRIAGE: string;
      PROVIDER_MATCHING: string;
      OPTIONS_READY: string;
      CONFIRMED: string;
      IN_PROGRESS: string;
      CLOSED: string;
      PAUSED: string;
      CANCELLED: string;
    };
    next: {
      SUBMITTED: string;
      TRIAGE: string;
      PROVIDER_MATCHING: string;
      OPTIONS_READY: string;
      CONFIRMED: string;
      IN_PROGRESS: string;
      CLOSED: string;
      PAUSED: string;
      CANCELLED: string;
    };
    newTitle: string;
    newHint: string;
    onlyPatientForm: string;
    editTitle: string;
    step: {
      care: string;
      trip: string;
      contact: string;
      more: string;
    };
    optional: string;
    choose: string;
    fTreatment: string;
    fTreatmentHint: string;
    fCity: string;
    fCityHint: string;
    cityUnsure: string;
    fFrom: string;
    fTo: string;
    fTravellers: string;
    fTravellersHint: string;
    fLanguage: string;
    fCountry: string;
    contactHint: string;
    fPhone: string;
    fPhoneHint: string;
    fEmail: string;
    fSummary: string;
    fSummaryHint: string;
    fNeeds: string;
    fNeedsHint: string;
    close: string;
    back: string;
    continue: string;
    send: string;
    saving: string;
    save: string;
    eTreatment: string;
    eCity: string;
    eDatePast: string;
    eDateOrder: string;
    ePhone: string;
    eEmail: string;
    eContact: string;
    eGeneric: string;
    eRate: string;
    eChanged: string;
    eRefundChanged: string;
    eCheck: string;
    eTooManyCases: string;
    eCityClosed: string;
    intakeFull: string;
    eTooManyHelpers: string;
    eTooManyLinks: string;
    eIndianMobile: string;
    nextStep: string;
    details: string;
    edit: string;
    timeline: string;
    coordinator: string;
    noCoordinator: string;
    dTreatment: string;
    dCity: string;
    dDates: string;
    dTravellers: string;
    dLanguage: string;
    dCountry: string;
    dHealth: string;
    notGiven: string;
    fromDate: string;
    untilDate: string;
    reason: string;
    helpingTitle: string;
    memberIntro: string;
    memberHealth: string;
    pause: string;
    pauseTitle: string;
    pauseBody: string;
    resume: string;
    resumeTitle: string;
    resumeBody: string;
    cancel: string;
    cancelTitle: string;
    cancelBody: string;
    keepIt: string;
    consent: {
      title: string;
      hint: string;
      empty: string;
      add: string;
      who: string;
      doctor: string;
      clinic: string;
      search: string;
      searchHint: string;
      noMatch: string;
      change: string;
      verifiedDoctors: string;
      which: string;
      whichHint: string;
      noRecords: string;
      addFile: string;
      what: string;
      until: string;
      days: string;
      review: string;
      textDoctor: string;
      textClinic: string;
      textRecords: string;
      textPurpose: string;
      textUntil: string;
      textStop: string;
      agree: string;
      submit: string;
      done: string;
      onHold: string;
      opened: string;
      moreOpenings: string;
      notOpened: string;
      deleted: string;
      stop: string;
      stopTitle: string;
      stopBody: string;
      count: string;
      past: string;
      liveTitle: string;
      liveHint: string;
      staffTitle: string;
      staffHint: string;
      staffNone: string;
      docNav: string;
      docIntro: string;
      docNeutral: string;
      docEmpty: string;
      via: string;
      openFile: string;
      aDoctor: string;
      tooMany: string;
      already: string;
      purpose: {
        treatment_options: string;
        treatment_planning: string;
        follow_up: string;
      };
      state: {
        active: string;
        on_hold: string;
        ended: string;
        stopped: string;
      };
    };
    partner: {
      type: {
        TRAVEL_AGENT: string;
        HOTEL: string;
        TRANSPORT: string;
        LOCAL_HELPER: string;
        INTERPRETER: string;
      };
      state: {
        DRAFT: string;
        SUBMITTED: string;
        APPROVED: string;
        REFUSED: string;
        SUSPENDED: string;
      };
      docKind: {
        registration: string;
        licence: string;
        identity: string;
        other: string;
      };
      progress: {
        CONFIRMED: string;
        IN_PROGRESS: string;
        DONE: string;
        CANNOT: string;
      };
      nav: string;
      navRequests: string;
      navBusiness: string;
      applyTitle: string;
      applyHint: string;
      apply: string;
      bizTitle: string;
      bizIntro: string;
      fType: string;
      fName: string;
      fContact: string;
      fCities: string;
      fLanguages: string;
      fAbout: string;
      fRegistration: string;
      checkedHint: string;
      closedType: string;
      docs: string;
      docsHint: string;
      fDoc: string;
      addDoc: string;
      download: string;
      noDocs: string;
      submit: string;
      submitHint: string;
      needDoc: string;
      waiting: string;
      approvedHint: string;
      refusedHint: string;
      suspendedHint: string;
      takeBackApp: string;
      deleteApp: string;
      deleteTitle: string;
      deleteBody: string;
      saved: string;
      eFile: string;
      eBig: string;
      eDocs: string;
      eSubmissions: string;
      eAdmin: string;
      intro: string;
      neutral: string;
      service: string;
      giveQuote: string;
      yourQuote: string;
      sendQuote: string;
      total: string;
      from: string;
      to: string;
      cancellation: string;
      withdrawTitle: string;
      choseYou: string;
      phone: string;
      noPhone: string;
      doConfirm: string;
      bookingRef: string;
      doStart: string;
      doDone: string;
      doCannot: string;
      cannotWhy: string;
      pastHint: string;
      title: string;
      hint: string;
      textTo: string;
      textOnly: string;
      textNot: string;
      textUntil: string;
      textStop: string;
      addNeeds: string;
      agree: string;
      compare: string;
      compareHint: string;
      refuseTitle: string;
      quoteReceived: string;
      quoteSent: string;
      chosenHint: string;
      phoneShare: string;
      phoneTo: string;
      phoneEnds: string;
      phoneStop: string;
      phoneAgree: string;
      phoneDo: string;
      phoneOff: string;
      phoneMissing: string;
      phoneStaff: string;
      anyCity: string;
      anyLanguage: string;
      noMatch: string;
      writeHint: string;
      ePrivate: string;
      eMax: string;
      statusFirst: string;
      reviewIntro: string;
      noneHere: string;
      approve: string;
      doRefuse: string;
      suspend: string;
      reinstate: string;
      reasonHint: string;
      suspendTitle: string;
      suspendBody: string;
      appliedBy: string;
    };
    plan: {
      type: {
        TRAVEL: string;
        STAY: string;
        TRANSPORT: string;
        APPOINTMENT: string;
        HELPER: string;
        OTHER: string;
      };
      status: {
        PLANNED: string;
        CONFIRMED: string;
        DONE: string;
        CANCELLED: string;
      };
      title: string;
      hint: string;
      empty: string;
      add: string;
      printView: string;
      print: string;
      fType: string;
      fTitle: string;
      fPlace: string;
      fStatus: string;
      start: string;
      end: string;
      addEnd: string;
      removeEnd: string;
      date: string;
      time: string;
      zone: string;
      service: string;
      none: string;
      helperHint: string;
      twice: string;
      first: string;
      second: string;
      eSkipped: string;
      eEnd: string;
      eMax: string;
      overlap: string;
      live: string;
      removeTitle: string;
      removeBody: string;
      serviceGone: string;
    };
    fee: {
      title: string;
      textWhat: string;
      textChoice: string;
      refundTitle: string;
      stageNew: string;
      stagePlanning: string;
      stageConfirmed: string;
      textTeam: string;
      textClosed: string;
      agree: string;
      price: string;
      gst: string;
      pay: string;
      paidOn: string;
      receipt: string;
      back: string;
      notPaid: string;
      staffHint: string;
      cancelBack: string;
      cancelNone: string;
      deskCancelBack: string;
      status: {
        PAID: string;
        REFUND_ON_WAY: string;
        REFUND_CHECK: string;
        PARTLY_REFUNDED: string;
        REFUNDED: string;
      };
    };
    req: {
      title: string;
      hint: string;
      empty: string;
      clinic: string;
      doctor: string;
      lab: string;
      toRead: string;
      willSee: string;
      reference: string;
      message: string;
      textDoctor: string;
      textClinic: string;
      textOnly: string;
      textNot: string;
      textUntil: string;
      textStop: string;
      agree: string;
      send: string;
      dontSend: string;
      recordsAsk: string;
      recordsShared: string;
      recordsNotYet: string;
      asks: string;
      question: string;
      answer: string;
      answerHint: string;
      sendAnswer: string;
      compare: string;
      compareHint: string;
      estimate: string;
      service: string;
      price: string;
      included: string;
      notIncluded: string;
      earliest: string;
      stay: string;
      validUntil: string;
      note: string;
      choose: string;
      refuse: string;
      refuseTitle: string;
      refuseBody: string;
      chosen: string;
      chosenHint: string;
      undo: string;
      expired: string;
      unavailable: string;
      takeBackTitle: string;
      takeBackBody: string;
      past: string;
      bookWith: string;
      bookDoctor: string;
      bookTest: string;
      noPages: string;
      addBooking: string;
      noBookings: string;
      add: string;
      bookings: string;
      bookingsHint: string;
      noLinks: string;
      remove: string;
      removeTitle: string;
      removeBody: string;
      openBooking: string;
      write: string;
      staffHint: string;
      staffEmpty: string;
      statusFirst: string;
      who: string;
      searchHint: string;
      writeHint: string;
      addDates: string;
      addLanguage: string;
      needRecords: string;
      askPatient: string;
      asked: string;
      eAsked: string;
      eMax: string;
      eExpired: string;
      eChosen: string;
      eLinked: string;
      eBooking: string;
      eQuestions: string;
      nav: string;
      intro: string;
      neutral: string;
      none: string;
      untitled: string;
      seeUntil: string;
      yourEstimate: string;
      giveEstimate: string;
      sendEstimate: string;
      withdrawTitle: string;
      withdrawBody: string;
      ask: string;
      askHint: string;
      sendQuestion: string;
      noAnswer: string;
      decline: string;
      declineTitle: string;
      declineBody: string;
      choseYou: string;
      minPrice: string;
      maxPrice: string;
      optional: string;
      seeRecords: string;
      sent: string;
      eGone: string;
      status: {
        AWAITING_APPROVAL: string;
        REFUSED: string;
        SENT: string;
        QUESTION: string;
        OPTION: string;
        CHOSEN: string;
        NOT_CHOSEN: string;
        DECLINED: string;
        WITHDRAWN: string;
        CLOSED: string;
        over: string;
        answering: string;
        asked: string;
        answered: string;
      };
      visit: {
        HELD: string;
        PENDING_CONFIRMATION: string;
        CONFIRMED: string;
        CHECKED_IN: string;
        IN_CONSULTATION: string;
        CANCELLED: string;
        EXPIRED: string;
        COMPLETED: string;
        NO_SHOW: string;
      };
    };
    event: {
      created: string;
      status_changed: string;
      coordinator_assigned: string;
      member_invited: string;
      member_accepted: string;
      member_declined: string;
      member_removed: string;
      member_access_changed: string;
      invite_link_created: string;
      invite_link_withdrawn: string;
      details_updated: string;
      next_step_updated: string;
      urgent_changed: string;
      note_added: string;
      consent_granted: string;
      consent_revoked: string;
      record_opened: string;
      request_created: string;
      request_approved: string;
      request_refused: string;
      request_withdrawn: string;
      request_taken_back: string;
      requests_closed: string;
      request_asked: string;
      request_answered: string;
      request_declined: string;
      option_sent: string;
      option_changed: string;
      option_withdrawn: string;
      option_chosen: string;
      option_refused: string;
      option_unchosen: string;
      booking_linked: string;
      booking_unlinked: string;
      partner_created: string;
      partner_approved: string;
      partner_refused: string;
      partner_withdrawn: string;
      partner_taken_back: string;
      partner_requests_closed: string;
      partner_asked: string;
      partner_answered: string;
      partner_declined: string;
      partner_quote_sent: string;
      partner_quote_changed: string;
      partner_quote_withdrawn: string;
      partner_quote_chosen: string;
      partner_quote_refused: string;
      partner_phone_shared: string;
      partner_phone_stopped: string;
      partner_progress: string;
      itinerary_added: string;
      itinerary_changed: string;
      itinerary_removed: string;
      fee_paid: string;
      fee_refunded: string;
      fee_refund_failed: string;
      details_erased: string;
    };
    byYou: string;
    byTeam: string;
    staffOnly: string;
    role: {
      COMPANION: string;
      CAREGIVER: string;
    };
    helpers: string;
    helpersHint: string;
    noHelpers: string;
    joined: string;
    removedOn: string;
    remove: string;
    removeTitle: string;
    removeBody: string;
    shareHealth: string;
    addHelper: string;
    byLink: string;
    byPhone: string;
    helperRole: string;
    linkHint: string;
    createLink: string;
    copyLink: string;
    copied: string;
    linkOnce: string;
    openLinks: string;
    withdraw: string;
    indianMobile: string;
    sendInvite: string;
    takeBack: string;
    phoneSent: string;
    phoneWithdrawn: string;
    invitations: string;
    inviteFrom: string;
    seesHealth: string;
    seesTravel: string;
    accept: string;
    decline: string;
    retry: string;
    offTitle: string;
    offBody: string;
    goHome: string;
    inviteTitle: string;
    inviteBody: string;
    checking: string;
    signIn: string;
    register: string;
    inviteSee: string;
    inviteHealth: string;
    notNow: string;
    goneTitle: string;
    goneBody: string;
    ownTitle: string;
    ownBody: string;
    deskNavGroup: string;
    deskNav: string;
    deskIntroOps: string;
    deskIntro: string;
    deskOffTitle: string;
    deskOffBody: string;
    view: {
      unassigned: string;
      mine: string;
      urgent: string;
      overdue: string;
      open: string;
      closed: string;
    };
    searchLabel: string;
    search: string;
    searchFor: string;
    clear: string;
    noCases: string;
    noCasesHint: string;
    more: string;
    needsReassignment: string;
    moveTo: string;
    moveHint: string;
    moveTitle: string;
    endBody: string;
    reasonLabel: string;
    nextStepHint: string;
    due: string;
    markUrgent: string;
    coordinatorStaff: string;
    openCount: string;
    assign: string;
    notes: string;
    notesHint: string;
    newNote: string;
    addNote: string;
    noNotes: string;
    erased: string;
    helpersStaff: string;
    member: {
      INVITED: string;
      ACCEPTED: string;
      DECLINED: string;
      REMOVED: string;
    };
    unverified: string;
  };
  server: {
    wellWaterTitle: string;
    wellWaterBody: string;
    wellMoveTitle: string;
    wellMoveBody: string;
    wellCheckupTitle: string;
    wellCheckupBody: string;
    reachSubject: string;
    reachHello: string;
    reachSponsored: string;
    reachFeatured: string;
    reachPackages: string;
    reachPackage: string;
    reachPackageDone: string;
    reachNote: string;
    reachMore: string;
    reachInboxTitle: string;
    reachInboxBody: string;
    tourismCoordinatorTitle: string;
    tourismCoordinatorBody: string;
    tourismAssignedTitle: string;
    tourismAssignedBody: string;
    tourismStatusTitle: string;
    tourismStatusBody: string;
    tourismJoinedTitle: string;
    tourismJoinedBody: string;
    tourismSharedTitle: string;
    tourismSharedBody: string;
    tourismApproveTitle: string;
    tourismApproveBody: string;
    tourismAnswerTitle: string;
    tourismAnswerBody: string;
    tourismChoiceTitle: string;
    tourismChoiceBody: string;
    tourismRequestTitle: string;
    tourismRequestBody: string;
    tourismPartnerAskTitle: string;
    tourismPartnerAskBody: string;
    tourismPartnerNewsTitle: string;
    tourismPartnerNewsBody: string;
    tourismPartnerReviewTitle: string;
    tourismPartnerReviewBody: string;
    tourismSharingTitle: string;
    tourismFeePaidTitle: string;
    tourismFeeStaffTitle: string;
    tourismFeeRefundTitle: string;
    tourismFeeRefundBody: string;
    tourismFeeCheckTitle: string;
    tourismFeeCheckBody: string;
    tourismEndedTitle: string;
    tourismBookingTitle: string;
    tourismPlanTitle: string;
    tourismWaitingTitle: string;
    tourismWaitingBody: string;
    tourismLateTitle: string;
    tourismNextTitle: string;
    tourismSoonTitle: string;
    tourismSoonBody: string;
    tourismDayTitle: string;
    tourismAfterTitle: string;
    tourismAfterBody: string;
    tourismDueTitle: string;
    tourismDueBody: string;
    tourismApplicationTitle: string;
    tourismApplicationBody: string;
    privacyRequestTitle: string;
    privacyRequestBody: string;
    dataCopyReadyTitle: string;
    dataCopyReadyBody: string;
    privacyDeclinedTitle: string;
    privacyDeclinedBody: string;
  };
  activity: {
    title: string;
    hint: string;
    me: string;
    forWhom: string;
    lastDays: string;
    stepsToday: string;
    avgSteps: string;
    activeMinutes: string;
    activeDays: string;
    ofDays: string;
    compared: string;
    addDay: string;
    addWorkout: string;
    date: string;
    steps: string;
    distance: string;
    calories: string;
    workout: string;
    minutes: string;
    effort: string;
    easy: string;
    medium: string;
    hard: string;
    save: string;
    saved: string;
    failed: string;
    noDays: string;
    noWorkouts: string;
    readings: string;
    noReadings: string;
    goals: string;
    startGoal: string;
    goalSteps: string;
    goalActive: string;
    goalWhy: string;
    allGoals: string;
    daysList: string;
    workoutsList: string;
    remove: string;
    removeAsk: string;
    goalLine: string;
    note: string;
    phone: string;
    phoneIntro: string;
    phoneOpenApp: string;
    phoneConnect: string;
    phoneReads: string;
    phoneUpdated: string;
    phoneNotYet: string;
    phoneUpdate: string;
    phoneStop: string;
    phoneStopAsk: string;
    phoneDelete: string;
    phoneDeleteAsk: string;
    fromPhone: string;
    phoneNone: string;
    phoneInstall: string;
    phoneDenied: string;
    phoneOther: string;
    heart: string;
    resting: string;
    sleep: string;
    highest: string;
    lowest: string;
    hours: string;
    share: string;
    shareIntro: string;
    shareNone: string;
    targetFrom: string;
    targetRemove: string;
    targetRemoveAsk: string;
    restingUp: string;
    bpTop: string;
    bpBottom: string;
    w_walk: string;
    w_run: string;
    w_cycle: string;
    w_yoga: string;
    w_gym: string;
    w_swim: string;
    w_dance: string;
    w_sport: string;
  };
};

export const en: MessageTree = {
  common: {
    brand: "DoctorX",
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
    forProviders: "For doctors & clinics",
    visits: "Visits",
    account: "Account",
    home: "Home",
    search: "Search",
    quickAdd: "Quick add",
    quickAddClose: "Close quick add",
    quickActions: "Quick actions",
    nextUp: "Next up",
    qaBookVisit: "Book a visit",
    qaAddReading: "Add a reading",
    qaAddMedicine: "Add a medicine",
    qaEmergencyCard: "Emergency card",
    qaWalkIn: "New walk-in",
    qaWriteRx: "Write prescription",
    qaSchedule: "Schedule",
    qaPatients: "Patients",
    qaMessages: "Messages",
    qaSugarCare: "Sugar care",
    qaJointCare: "Joint care",
    qaFrontDesk: "Front desk",
    qaDayClose: "Day close",
    qaReports: "Reports",
    qaDoctors: "Doctors",
    qaStaff: "Staff",
    qaAppointments: "Appointments",
  },
  testGuide: {
    navLabel: "Lab test guide",
    intro: "What each test measures, how to prepare, and what a result can mean.",
    allTopics: "All topics",
    sample: "Sample",
    prepare: "How to prepare",
    measures: "What it measures",
    why: "Why it is done",
    ranges: "Usual range",
    rangesNote: "Every lab sets its own range, so go by the one on your report. Children, pregnant women and older people can have different ranges.",
    high: "If it is high",
    low: "If it is low",
    positive: "If it is positive",
    negative: "If it is negative",
    seeDoctor: "When to see a doctor",
    alsoCalled: "Also called",
    bookTest: "Book a test",
    findDoctor: "Find a doctor",
    trackResult: "Save my result",
    related: "Related tests",
    sources: "Checked against",
    reviewedBy: "Reviewed by {name} on {date}",
    notReviewed: "Not yet reviewed by a DoctorX doctor",
    disclaimer: "This page is for information. It does not replace advice from your doctor.",
    englishOnly: "The test details are in English for now.",
    empty: "No tests found.",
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
    heroTitle: "Find a **trusted doctor** near you and **book in minutes**.",
    searchWhat: "Speciality or doctor",
    searchWhatPlaceholder: "Dermatologist, Dr. Rao…",
    searchWhere: "City or PIN",
    searchWherePlaceholder: "Bengaluru or 560001",
    searchCta: "Search",
    popularSpecialities: "Popular specialities",
    topCities: "Top cities",
    viewAll: "View all",
    howItWorks: "How it works",
    step1Title: "Search",
    step1Body: "Find approved doctors and clinics by speciality, name or city.",
    step2Title: "Pick a time",
    step2Body: "See open slots for the next two weeks and choose one that suits you.",
    step3Title: "Visit",
    step3Body: "Confirm in a minute, then pay online or at the clinic.",
    trustVerified: "Doctors and clinics are verified before they are listed",
    trustRealtime: "Live slots from the doctor's own schedule",
    trustPrivate: "Your health details stay private",
    ctaTitle: "Your next visit starts here",
    ctaBody: "Book a doctor today, or bring your practice to {brand} on the free plan.",
    ctaFindDoctor: "Find a doctor",
    ctaRegisterClinic: "Register your clinic",
    needsTitle: "What do you need **help** with?",
    needsSupport: "Pick what's bothering you and we'll show doctors who treat it.",
    needsVideoTitle: "Talk to a doctor by video",
    needsVideoBody: "Consult from home. No travel, no waiting room.",
    needsVideoCta: "See video doctors",
    ctaBodyPatients: "Book a trusted doctor today. Patients never pay to book.",
    ctaVideo: "Consult by video",
    providersTitle: "Are you a **doctor** or run a **clinic**?",
    footerTagline: "Doctor and clinic booking across India.",
    footerPatients: "Patients",
    footerProviders: "Doctors and clinics",
    footerHelp: "Help",
    getTheApp: "Get the app",
    appPromoTitle: "Get the {brand} app",
    appPromoBody: "Book faster, get visit reminders and keep every appointment in your pocket.",
    appPromoClose: "Close",
    searchTry: "Try “{term}”",
    moreSpecialities: "More specialities",
    pauseTicker: "Pause scrolling",
    pauseScene: "Pause movement",
    playScene: "Play movement",
    pauseSlides: "Pause slides",
    playSlides: "Play slides",
    goToSlide: "Go to slide {n}",
    bandTitle: "From check-ups to tests, head to toe",
    bandSupport: "Stethoscopes, lab tests, scans and the doctors who read them, for every part of you.",
    motionTitle: "Care that keeps moving with you",
    motionSupport: "From booking to reports, here is what happens behind each step.",
    locTitle: "Find doctors near you",
    locBody: "Share your location and we'll fill in your city.",
    locUse: "Use my location",
    locNotNow: "Not now",
    locFinding: "Finding your city…",
    locFound: "Showing care near {city}",
    locDenied: "Location is off. Type your city in the search instead.",
    locChange: "Change",
    playTicker: "Play scrolling",
    statsTitle: "{brand} in numbers",
    statDoctors: "Verified doctors",
    statClinics: "Partner clinics",
    statCities: "Cities",
    statAppointments: "Appointments booked",
    chipVerified: "Verified doctors",
    chipLiveSlots: "Live slots",
    chipFree: "Free for patients",
    previewSpeciality: "General physician",
    previewVisit: "Clinic visit · Indiranagar",
    previewMorning: "Morning",
    previewEvening: "Evening",
    previewBooked: "Slot booked",
    previewBookedBody: "Today, 11:30 am · Pay at the clinic",
    previewReminder: "Saved to your visits",
    journeyTitle: "Care that **continues after you book**",
    journeySupport: "{brand} stays with you from the booking to the follow-up.",
    journey1Title: "Saved in your visits",
    journey1Body: "Your booking sits in your visits, and many doctors send an SMS or WhatsApp reminder before you go.",
    journey2Title: "Your place in the queue",
    journey2Body: "When the clinic runs its queue on {brand}, see how many patients are ahead of you.",
    journey3Title: "Prescriptions and medicines",
    journey3Body: "Prescriptions written on {brand} stay in your account, with a dose log you can tick off.",
    journey4Title: "Follow-ups and records",
    journey4Body: "Book the follow-up your doctor suggests and keep reports, vaccines and past visits in one place.",
    journeyLink: "See how it works",
    closeBanner: "Close",
    playVideo: "Play video",
    leadName: "Your name",
    leadPhone: "Phone number",
    leadEmail: "Email",
    leadCity: "City",
    leadMessage: "Message",
    leadSubmit: "Request a call back",
    leadSending: "Sending…",
    leadThanks: "Thank you! Our team will call you soon.",
    leadError: "Something went wrong. Please try again.",
    leadPrivacy: "We only use these details to contact you about this enquiry.",
    testimonialsTitle: "What patients say about care on {brand}",
    pricingTitle: "Simple plans for every practice",
    logoWallTitle: "Trusted by clinics across India",
    perMonth: "/month",
    perYear: "/year",
    mostPopular: "Most popular",
    planFree: "Free",
    prevItem: "Previous",
    nextItem: "Next",
    meetDoctors: "Meet our doctors",
    featured: "Featured",
    yearsExperience: "{n} yrs experience",
    reviewsCount: "{n} reviews",
    bookNow: "Book",
    prevDoctors: "Previous doctors",
    nextDoctors: "Next doctors",
    supportLink: "Support",
    privacyPolicy: "Privacy policy",
    apiDocs: "API docs",
    rights: "© DoctorX",
  },
  auth: {
    welcomeBack: "Welcome back",
    signInTitle: "Sign in",
    signInSupport:
      "Patients are always free. Doctors and clinics share the same login — email, phone OTP, or Google when configured.",
    noAccount: "No account yet?",
    createOne: "Create one",
    patientAccount: "Patient account",
    registerTitle: "Create your {brand} profile",
    registerSupport:
      "Always free for patients. Search and book after you create your account, or browse first and sign in only when you book.",
    alreadyRegistered: "Already registered?",
    fullName: "Full name",
    email: "Email",
    mobileOptional: "Mobile (optional)",
    password: "Password",
    passwordHint: "Use at least 8 characters with a letter and a number.",
    createFreeAccount: "Create free account",
    creating: "Creating…",
    stepOf: "Step {current} of {total}",
    stepName: "name",
    stepContact: "contact",
    stepPassword: "password",
    enterFullName: "Enter your full name.",
    enterValidEmail: "Enter a valid email.",
    enterValidPhone:
      "Enter a valid 10-digit Indian mobile (starts with 6–9), or leave it blank.",
    registrationFailed: "Registration failed.",
    phoneTaken: "This mobile number is already used by another account. Sign in to that account, use a different number, or leave it blank.",
    emailCode: "Code from your email",
    mobileCode: "Code from your mobile",
    codesHint: "We sent a 6-digit code to {to}. Codes work for 10 minutes.",
    resendCodes: "Send the codes again",
    codesSentAgain: "New codes are on their way.",
    forgotPassword: "Forgot password?",
    resetTitle: "Set a new password",
    resetSupport: "We send a code to your email or verified mobile number.",
    emailOrMobile: "Email or mobile number",
    resetCodeSent: "Enter the code we sent to {to} and choose a new password.",
    newPassword: "New password",
    savePassword: "Save new password",
    passwordChanged: "Your password is changed and every device is signed out. Sign in with the new one.",
    noAccountYet: "There is no account for {who} yet.",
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
    wizard: {
      shared: {
        saveContinue: "Save & continue",
        selectPlaceholder: "Select…",
        optionalPlaceholder: "Optional…",
        saving: "Saving…",
        submitting: "Submitting…",
        saveFailed: "Save failed",
        uploadFailed: "Upload failed",
        submitFailed: "Submit failed",
        failedToLoad: "Failed to load",
        empty: "—",
        addressLine1: "Address line 1",
        addressLine2: "Address line 2",
        city: "City",
        stateUt: "State / UT",
        contactPhone: "Contact phone",
        contactEmail: "Contact email",
        registrationNumber: "Registration number",
        submitForVerification: "Submit for verification",
        daySun: "Sun",
        dayMon: "Mon",
        dayTue: "Tue",
        dayWed: "Wed",
        dayThu: "Thu",
        dayFri: "Fri",
        daySat: "Sat",
        pinCode: "PIN code",
        name: "Name",
        startOnboarding: "Start onboarding",
        startOnboardingHint: "Create your profile only when you are ready to continue. This assigns the role and opens the wizard.",
      },
      doctor: {
        stepProfessional: "Professional",
        stepPractice: "Practice",
        stepConsultation: "Consultation",
        stepAvailability: "Availability",
        stepDocuments: "Documents",
        stepReview: "Review",
        preparingProfile: "Preparing your profile…",
        couldNotStart: "Could not start doctor profile",
        couldNotLoad: "Could not load doctor profile",
        selectLanguage: "Select at least one language.",
        mapsRequired:
          "Add a Google Maps location so patients can get directions.",
        displayName: "Display name",
        gender: "Gender",
        genderUnspecified: "Prefer not to say",
        genderFemale: "Female",
        genderMale: "Male",
        genderOther: "Other",
        specialization: "Specialization",
        department: "Department",
        qualification: "Qualification",
        institution: "Institution",
        graduationYear: "Graduation year",
        registrationCouncil: "Registration council",
        registrationYear: "Registration year",
        yearsExperience: "Years of experience",
        languagesSpoken: "Languages spoken",
        bio: "Bio",
        practiceName: "Practice / chamber name",
        chamberMapsLabel: "Chamber Google Maps location",
        consultationFee: "Consultation fee (₹)",
        followUpFee: "Follow-up fee (₹)",
        appointmentDuration: "Appointment duration (min)",
        bookingNotice: "Booking notice (hours)",
        advanceBooking: "Advance booking (days)",
        availabilityHint:
          "Add at least one weekly slot for now. Full calendar rules expand in a later phase.",
        day: "Day",
        startTime: "Start (HH:MM)",
        endTime: "End (HH:MM)",
        medicalRegProof: "Medical registration proof (PDF/image)",
        profilePhotoOptional: "Profile photo (optional)",
        submittedAwaiting: "Submitted — awaiting review.",
        approved: "Approved.",
        viewPublicProfile: "View public profile",
        goToDashboard: "Go to doctor dashboard",
      },
      clinic: {
        stepOrganization: "Organization",
        stepBranches: "Branches",
        stepDocuments: "Documents",
        stepReview: "Review",
        couldNotStart: "Could not start clinic profile",
        couldNotLoad: "Could not load clinic profile",
        selectDepartment: "Select at least one department.",
        mapsRequired:
          "Every branch needs a Google Maps location for patient directions.",
        clinicName: "Clinic name",
        departmentsOffered: "Departments offered",
        legalName: "Legal name",
        description: "Description",
        gstin: "GSTIN",
        website: "Website",
        branchN: "Branch {n}",
        branchMapsLabel: "Branch {n} Google Maps location",
        phone: "Phone",
        primaryBranch: "Primary branch",
        removeBranch: "Remove branch",
        addBranch: "Add another branch",
        documentType: "Document type",
        docGst: "GST certificate",
        docTradeLicense: "Trade license",
        docClinicPhoto: "Clinic photo",
        docLogo: "Logo",
        docOther: "Other",
        uploadFileHint: "Upload file (JPEG/PNG/WebP/PDF, max 5MB)",
        documentsSupport:
          "Upload at least a GST certificate or trade license. After upload you can review and submit.",
        reviewName: "Name",
        reviewBranches: "Branches",
        reviewDocuments: "Documents",
        submittedPendingApproval:
          "Submitted. Public profile appears after approval.",
        openDashboard: "Open clinic dashboard",
      },
    },
  },
  theme: {
    title: "Theme",
    change: "Change theme",
    teal: "DoctorX Teal",
    tealDesc: "Clinical teal accent on neutral surfaces",
    mono: "Astryx Mono",
    monoDesc: "Near-black accent, monochrome chrome",
    indigo: "Clinical Indigo",
    indigoDesc: "Crisp indigo accents on cool clinical paper",
    sage: "Warm Sage",
    sageDesc: "Sage accents on warm sand surfaces",
    dark: "Midnight Dark",
    darkDesc: "Deep charcoal surfaces with a cyan accent",
    colourTitle: "Colour theme",
    colourHint: "Pick the colours you like. Saved to your account and used in the app too.",
    cTeal: "DoctorX Teal",
    cWhite: "Minimal White",
    cPeach: "Pastel Peach",
    cCharcoal: "Sleek Charcoal",
    cBlue: "Calm Blue",
    cGreen: "Soft Green",
    cBeige: "Neutral Beige",
  },
  table: {
    search: "Search…",
    searchUsers: "Search name, email, or phone",
    rows: "Rows",
    showing: "Showing {from}–{to} of {total}",
    empty: "No results",
    emptyBody: "Try a different search or clear filters.",
    previousPage: "Previous page",
    nextPage: "Next page",
    columns: "Columns",
    export: "Export",
    perPage: "Per page",
    cardsView: "Cards",
    tableView: "Table",
    noMatch: "Nothing matches your search",
    exportNote: "Exports all {count} rows, not only this page",
    colAmount: "Amount",
    colAddedBy: "Added by",
    colResult: "Result",
    colShared: "Shared with doctors",
    colActions: "Actions",
    colDosesLeft: "Doses left",
    colReceived: "Received",
    colStatus: "Status",
    colPatient: "Patient",
    colFlags: "Flags",
    colAsked: "Asked",
    colListed: "Listed",
    colReadMin: "Reading time (min)",
    colUpdated: "Updated",
    colAnswers: "Answers",
    colViewsBought: "Views bought",
    colClicks: "Clicks",
  },
  admin: {
    users: {
      tabAll: "All",
      tabPatients: "Patients",
      tabDoctors: "Doctors",
      tabClinicOwners: "Clinic owners",
      tabClinicStaff: "Clinic staff",
      tabSuperAdmins: "Super admins",
      tabTourismCoordinators: "Tourism coordinators",
      tabTourismPartners: "Travel partners",
      typeTabs: "User types",
      multiRoleHint:
        "Users with multiple roles appear in each matching tab; counts can overlap.",
    },
  },
  patient: {
    goodToSeeYou: "Good to see you",
    homeSupport: "Book care in a few taps — same trusted {brand} account.",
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
    editName: "Edit",
    nameInvalid: "Enter a name between 1 and 80 characters.",
    mobileNumber: "Mobile number",
    emailAddress: "Email",
    contactNone: "Not added",
    contactVerified: "Verified",
    contactUnverified: "Not verified",
    contactVerify: "Verify",
    contactChange: "Change",
    contactAdd: "Add",
    contactSendCode: "Send code",
    contactCode: "6-digit code",
    contactCodeSent: "We sent a code to {to}. It works for 10 minutes.",
    contactFailed: "Something went wrong. Check your connection and try again.",
    password: "Password",
    passwordHint: "Change it with a code we send you",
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
  engage: {
    notifications: "Notifications",
    inboxSupport: "Bookings, reminders and updates from your doctors.",
    markAllRead: "Mark all as read",
    inboxEmpty: "You're all caught up",
    inboxEmptyHint: "New bookings, reminders and replies will show up here.",
    seeAll: "See all",
    prefsTitle: "How we reach you",
    prefsSupport: "Pick your channels. Booking confirmations by email are always sent.",
    chEmail: "Email",
    chSms: "Text messages (SMS)",
    chPush: "App notifications",
    chWhatsapp: "WhatsApp",
    quietHours: "Quiet hours",
    quietHoursHint: "No texts or app alerts in these hours. They still reach your inbox.",
    quietFrom: "From",
    quietTo: "To",
    save: "Save",
    savedOk: "Saved",
    yourDoctors: "Your doctors",
    yourDoctorsHint: "Saved and recently visited",
    bookAgain: "Book again",
    lastVisit: "Last visit {date}",
    saveDoctor: "Save doctor",
    doctorSaved: "Saved to your doctors",
    followUpsTitle: "Follow-ups due",
    followUpAround: "{doctor} asked to see {name} around {date}",
    bookFollowUp: "Book follow-up",
    dismiss: "Dismiss",
    overdue: "Overdue",
    replyFrom: "Reply from {name}",
    runningLate: "Running about {min} min late today",
    menuHome: "Home",
    menuMyCare: "My care",
    menuAccount: "Account",
    appointments: "Appointments",
    videoVisits: "Video visits",
    prescriptions: "Prescriptions",
    invoices: "Invoices",
    family: "Family",
    reviews: "My reviews",
    waitlist: "Waitlist",
    healthId: "ABHA health ID",
    privacy: "Privacy",
    loadMore: "Load more",
    saveFailed: "Could not save. Please try again.",
    healthRecord: "Health record",
    healthRecordHint: "Your visits, reports and readings in one place.",
    healthTileHint: "Reports, visits & vitals",
    medicines: "Medicines",
    medicinesHint: "Gentle reminders so you never miss a dose.",
    medicinesTileHint: "Dose reminders",
    prescriptionsTileHint: "From your doctors",
    delete: "Delete",
    backToVisits: "Back to visits",
    forName: "For {name}",
    hMe: "Me",
    hEveryone: "Everyone",
    hWhose: "Whose record",
    hTab_timeline: "Timeline",
    hTab_files: "Files",
    hTab_vitals: "Vitals",
    hStorage: "{used} of {total} used",
    hTimelineEmpty: "Your visits, prescriptions and reports will appear here.",
    hFilesEmpty: "No files yet. Add lab reports, scans or old prescriptions to keep them handy.",
    hAddFile: "Add a file",
    hFile: "File",
    hFileHint: "PDF or photo, up to 10 MB.",
    hTitle: "Title",
    hTitlePlaceholder: "e.g. Blood test, March",
    hKind: "Type",
    hKind_lab_report: "Lab report",
    hKind_scan: "Scan / X-ray",
    hKind_prescription: "Prescription",
    hKind_bill: "Bill",
    hKind_discharge: "Discharge summary",
    hKind_other: "Other",
    hDate: "Date",
    hFor: "For",
    hUpload: "Upload",
    hUploading: "Uploading…",
    hOpen: "Open file",
    hFromClinic: "From clinic",
    hShareDoctors: "Doctors I visit can see this",
    hDeleteConfirm: "Delete this file? This can't be undone.",
    vReading: "Reading",
    vValue: "Value",
    vSystolic: "Upper (systolic)",
    vDiastolic: "Lower (diastolic)",
    vWhen: "When",
    vFasting: "Fasting",
    vAfterMeal: "After meal",
    vRandom: "Random",
    vLog: "Log",
    vEmpty: "Log BP, sugar or weight to see your trend over time.",
    vHistory: "History ({count})",
    v_bp: "Blood pressure",
    v_sugar: "Blood sugar",
    v_weight: "Weight",
    v_pulse: "Pulse",
    v_temp: "Temperature",
    v_spo2: "Oxygen (SpO2)",
    v_ctx_fasting: "fasting",
    v_ctx_after_meal: "after meal",
    v_ctx_random: "random",
    mToday: "Today's doses",
    mTodayEmpty: "Nothing scheduled for today.",
    mTakenOf: "{done} of {total} taken",
    mTake: "Mark taken",
    mTaken: "Taken",
    mSkip: "Skip",
    mSkipped: "Skipped",
    mUndo: "Undo",
    mAdherence: "Doses taken in the last 7 days",
    mAdherenceNone: "Mark doses as taken to see your streak here.",
    mReminders: "Your reminders",
    mAdd: "Add medicine",
    mName: "Medicine name",
    mDose: "Dose",
    mDosePlaceholder: "e.g. 1 tablet",
    mWhen: "When to take",
    mAddTime: "Add time",
    mDays: "For how many days",
    mDaysPlaceholder: "Leave empty if ongoing",
    mSave: "Save reminder",
    mEmpty: "No reminders yet. Add one here, or tap “Remind me” on a prescription.",
    mPaused: "Paused",
    mOngoing: "Ongoing",
    mEnded: "Course finished",
    mDaysLeft: "{count} days left",
    mPause: "Pause",
    mResume: "Resume",
    mDeleteConfirm: "Delete the reminder for {name}?",
    mRemindMe: "Remind me",
    mRemindersOn: "Reminders on",
    presetMorning: "Once, morning",
    presetTwice: "Twice a day",
    presetThrice: "3 times a day",
    presetNight: "At bedtime",
    ciOpen: "Pre-visit check-in",
    ciTitle: "Before your visit",
    ciFor: "{doctor} · {when}",
    ciHint: "A minute now saves time in the clinic. Your doctor reads this before you walk in.",
    ciSymptoms: "What's bothering you?",
    ciSymptomsPlaceholder: "e.g. fever and cough, headache in the evening",
    ciSince: "Since when?",
    sinceToday: "Today",
    since2to3: "2–3 days",
    sinceWeek: "About a week",
    sinceMonth: "About a month",
    sinceLonger: "Longer",
    ciAllergies: "Allergies",
    ciAllergiesPlaceholder: "e.g. penicillin, or none",
    ciMedicines: "Medicines you take now",
    ciMedicinesPlaceholder: "Name and dose, if any",
    ciNotes: "Anything else for the doctor",
    ciSend: "Send to doctor",
    ciUpdate: "Update",
    ciSent: "Your doctor has it",
    ciClosed: "Check-in is closed for this visit.",
    qNext: "You're next",
    qAhead: "{count} ahead of you",
    qEta: "about {min} min",
    qLate: "doctor running {min} min late",
    qWithDoctor: "With the doctor now",
    qCheckIn: "Check in at the desk when you arrive",
    qMissed: "Your time has passed. Check in at the desk to join the line",
    qBreak: "doctor stepped away, back around {time}",
    qBreakOpen: "doctor stepped away for a short while",
    qServing: "now seeing #{token}",
    qAround: "around {time}",
    sHello: "Hello, {name}",
    sAsk: "What would you like to do?",
    sBook: "Book a visit",
    sBookHint: "Find a doctor and pick a time",
    sMeds: "My medicines",
    sMedsLeft: "{count} doses left today",
    sMedsNext: "next at {time}",
    sMedsDone: "All done for today",
    sMedsNone: "No medicines added yet",
    sNext: "My next visit",
    sNextNone: "No visit booked yet",
    sCall: "Call the clinic",
    sCallNone: "No clinic number yet",
    sTurnOff: "Switch off Simple mode",
    sTitle: "Simple mode",
    sHint: "Bigger text, stronger colours and four big buttons on Home.",
    sByHelper: "Turned on by someone who helps you",
    sTextSize: "Text size on this device",
    sTextHint: "Saved on this phone or computer only",
    sNormal: "Normal",
    sLarge: "Large",
    sLarger: "Extra large",
    sForParent: "Simple mode for {name}",
    sForParentHint: "Bigger text and four big buttons on their Home page. We'll tell them.",
    tipTitle: "Today's tip",
    tipFrom: "From {name}",
    tipHelpful: "Helpful",
    tipNotHelpful: "Not for me",
    tipThanks: "Thanks for telling us",
    quizTitle: "Quick quiz",
    quizAsk: "True or false?",
    quizTrue: "True",
    quizFalse: "False",
    quizRight: "That's right",
    quizWrong: "Not quite",
    quizPoints: "+{count} care points",
    quizNext: "A new quiz every Monday",
    chTitle: "Health challenges",
    chHint: "Small daily habits, one tap a day. Do them alone or with your family.",
    chToday: "Did it today",
    chDone: "Done today",
    chYesterday: "I did it yesterday",
    chUndo: "Undo",
    chStreak: "{count}-day streak",
    chProgress: "{done} of {need} days",
    chFinished: "Finished",
    chStart: "Start",
    chDays: "{count} days",
    chJoin: "Join",
    chJoinCode: "Join with a code",
    chCode: "Code",
    chInvite: "Invite family",
    chInviteHint: "Share this code. Family members with an account can join from their Challenges page.",
    chMembers: "Taking part",
    chCheer: "Cheer",
    chCheered: "Cheered",
    chLeave: "Leave",
    chFromClinic: "From your doctor or clinic",
    chYours: "Your challenges",
    chNew: "Start a challenge",
    chBadges: "Badges",
    chPoints: "+{count} care points when you finish",
    chNone: "No challenge yet. Pick one below to start today.",
    chRank: "You are #{rank} of {count}",
    chEnds: "Ends {date}",
    chStarts: "Starts {date}",
    chOpen: "{count} taking part",
    chBFirst: "First step",
    chBStreak: "7 days in a row",
    chBFinish: "Finisher",
    chB21: "21-day champion",
    chBTeam: "Family team",
    chBCheer: "Cheerleader",
    chFull: "You're in {count} challenges, the most at a time.",
    chPast: "Finished challenges",
    mTitle: "For you",
    mClose: "Close",
    mOpen: "Open",
    mPoints: "+{count} care points",
    ckTitle: "Yearly check-ups",
    ckHint: "Check-ups that suit each person by age, as a guide. Your doctor may suggest others.",
    ckDue: "Due this year",
    ckDone: "Done this year",
    ckNext: "Next due {year}",
    ckMark: "Mark done",
    ckUndo: "Undo",
    ckFind: "Find a doctor",
    ckEvery: "Every {count} years",
    ckYearly: "Every year",
    ckAge: "Age {count}",
    ckNeedDob: "Add a date of birth to see check-ups.",
    ckNeedSex: "Add sex to also see check-ups for women or men.",
    ckAddDetails: "Add in health record",
    ckAllDone: "All done for this year",
    ckYou: "You",
    wkTitle: "Your week",
    wkThis: "This week",
    wkLast: "Last week",
    wkDiary: "Diary days",
    wkDoses: "Doses taken",
    wkChallenge: "Challenge days",
    wkQuiz: "Weekly quiz",
    wkQuizDone: "Answered",
    wkQuizNot: "Not yet",
    wkTips: "Tips read",
    wkPoints: "Care points",
    wkVisits: "Visits",
    wkCheckups: "Check-ups ticked",
    wkWin: "Your win",
    wkNext: "Try next week",
    wkNoWin: "A fresh week starts on Monday. Small steps count.",
    wkNextVisit: "Next visit",
    wkHomePlans: "Home plans this week",
    wkPlanDays: "{logged} of {days} days logged",
    imokTitle: "Daily check-in",
    imokAsk: "How are you today?",
    imokOk: "I'm okay",
    imokOkHint: "Tap once a day so your family know you are well",
    imokUnwell: "Not feeling well",
    imokPick: "What is bothering you? Pick any",
    imokNote: "Anything else? (optional)",
    imokSend: "Tell my family",
    imokDoneOk: "Checked in at {time}. Have a good day",
    imokDoneUnwell: "Your family have been told you are not well",
    imokBy: "{name} checked in for you at {time}",
    imokChange: "Change",
    imokStreak: "{count} days in a row",
    imokDays: "{count} of {of} days in the last 30 days",
    imokDue: "Due by {time} each day",
    imokUrgent: "Short of breath or chest pain? Call 108 for an ambulance now",
    imokTold: "Who is told",
    imokNoHelpers: "No family member is linked yet. Ask a son, daughter or friend to link to you in Family care",
    imokSetup: "Set up your daily check-in",
    imokSetupHint: "Pick a time. If you haven't tapped by then, we remind you, and 30 minutes later your family get a note",
    imokTime: "Check-in time",
    imokTurnOn: "Turn on",
    imokTurnOff: "Turn off daily check-in",
    imokSave: "Save time",
    imokOff: "Daily check-in is off",
    imokHomeDue: "Tap to tell your family you are okay",
    imokHomeDone: "Checked in today",
    imokSetBy: "{name} set this up for you",
    imokLegendOk: "Okay",
    imokLegendUnwell: "Not well",
    imokLegendMissed: "No check-in",
    imokFtired: "Tired",
    imokFdizzy: "Dizzy",
    imokFpain: "Pain",
    imokFfever: "Fever",
    imokFbreathless: "Short of breath",
    imokFchest: "Chest discomfort",
    imokFlow: "Low or sad",
    imokFsleep: "Slept badly",
    imokFfall: "Had a fall",
    fallsTitle: "Falls and home safety",
    fallsIntro: "Note any fall, make your home safer and check your balance once a year",
    fallsLog: "Had a fall?",
    fallsLogHint: "Noting it helps your family and doctor look after you",
    fallsWhen: "Day",
    fallsTime: "Time (optional)",
    fallsWhere: "Where did it happen?",
    fallsHurt: "Were you hurt?",
    fallsGotUp: "I got up on my own",
    fallsNote: "What happened? (optional)",
    fallsSave: "Save",
    fallsCancel: "Cancel",
    fallsNoneYet: "No falls noted. Keep staying steady",
    fallsList: "Falls noted",
    fallsYear: "{count} in the last year",
    fallsBy: "Noted by {name}",
    fallsStuck: "Could not get up alone",
    fallsRemove: "Remove",
    fallsUrgent: "Badly hurt, hit your head or can't get up? Call 108 now",
    fallsPbathroom: "Bathroom",
    fallsPbedroom: "Bedroom",
    fallsPstairs: "Stairs",
    fallsPkitchen: "Kitchen",
    fallsPliving: "Living room",
    fallsPoutside: "Outside",
    fallsPother: "Somewhere else",
    fallsHnone: "Not hurt",
    fallsHminor: "Small hurt (bruise or scrape)",
    fallsHcare: "Needed a doctor or hospital",
    fallsSafety: "Home safety checklist",
    fallsSafetyHint: "Go room by room. Each yes makes a fall less likely",
    fallsSafetyCount: "{safe} of {of} safe",
    fallsYes: "Yes",
    fallsNo: "Not yet",
    fallsNa: "Doesn't apply",
    fallsToFix: "To fix: {count}",
    fallsSaveList: "Save checklist",
    fallsSaved: "Saved",
    fallsRisk: "Fall-risk check",
    fallsRiskHint: "12 yes-or-no questions from the US CDC. Takes two minutes",
    fallsRiskStart: "Start the check",
    fallsRiskDue: "Due now, once a year",
    fallsRiskNext: "Next check due {date}",
    fallsRiskLast: "Last check {date}: score {score} of 14",
    fallsRiskHigh: "Your answers show a higher chance of falling. Talk to your doctor about it at your next visit",
    fallsRiskLow: "Your answers show a lower chance of falling. Keep active",
    fallsRiskSubmit: "See my result",
    fallsBalance: "Exercises for balance",
    fallsBalanceHint: "These five exercises help you stay steady. Ask your doctor to add them to your plan",
    fallsBalanceOpen: "Open my exercises",
    fallsBook: "Book a visit",
    fallsWhoTold: "Your family are told when a fall is noted",
    fallsFromCheckin: "Note the fall",
    fallsAnswerNo: "No",
    quitTitle: "Quit tobacco",
    quitIntro: "A daily tick, money saved and help with cravings, at your own pace",
    quitSetup: "Make your quit plan",
    quitSetupHint: "It takes a minute. You can change it any time",
    quitWhat: "What do you use?",
    quitPcigarette: "Cigarettes",
    quitPbidi: "Bidi",
    quitPsmokeless: "Gutka or khaini",
    quitPpaan: "Paan with tobacco",
    quitPerDay: "How many a day?",
    quitCost: "Rupees spent a day",
    quitDate: "Quit date",
    quitWhy: "Why do you want to quit? Pick any",
    quitRfamily: "My family",
    quitRchild: "A child at home",
    quitRmoney: "Save money",
    quitRbreath: "Breathe easier",
    quitRheart: "My heart",
    quitRmouth: "My mouth and teeth",
    quitRfitness: "Feel fitter",
    quitRdoctor: "My doctor advised it",
    quitStart: "Start my plan",
    quitDaysToGo: "{count} days to your quit date ({date})",
    quitFreeDays: "Tobacco-free days",
    quitSaved: "Money saved",
    quitNotUsed: "Not used",
    quitStreak: "Since the last slip: {count} days",
    quitNext: "{count} days to your next milestone",
    quitAsk: "How did today go?",
    quitAskYesterday: "You didn't tick yesterday",
    quitTickYesterday: "Tick yesterday",
    quitSfree: "Tobacco-free",
    quitSslip: "A slip",
    quitSused: "Back to using",
    quitCravings: "How strong were cravings?",
    quitC0: "None",
    quitC1: "Mild",
    quitC2: "Strong",
    quitC3: "Very strong",
    quitTriggers: "What set them off? Pick any",
    quitTtea: "Tea",
    quitTmeals: "After meals",
    quitTwaking: "On waking",
    quitTstress: "Stress",
    quitTfriends: "Friends",
    quitTalcohol: "Alcohol",
    quitTboredom: "Boredom",
    quitTwork: "Work breaks",
    quitNote: "Anything else? (optional)",
    quitSave: "Save",
    quitDoneFree: "Tobacco-free today. Well done",
    quitDoneSlip: "A slip is noted. Many people slip on the way to quitting. Keep going",
    quitDoneUsed: "Back to using today. When you are ready, pick a new quit date",
    quitChange: "Change",
    quitLast14: "Last 14 days",
    quitLegendBlank: "Not ticked",
    quitTop: "What sets off cravings most",
    quitHelp: "Craving now?",
    quitHelpHint: "Cravings usually pass in 3 to 5 minutes",
    quitBreathe: "Breathe with me for 2 minutes",
    quitBreatheIn: "Breathe in",
    quitBreatheOut: "Breathe out",
    quitBreatheDone: "Well done. The craving is likely weaker now",
    quitD1: "Delay: wait 5 minutes before you decide",
    quitD2: "Deep breaths: slow breaths in and out",
    quitD3: "Drink water slowly",
    quitD4: "Do something else: walk, call a friend, chew saunf or elaichi",
    quitLine: "Free quitline: {number}",
    quitCall: "Call the quitline",
    quitBody: "What gets better",
    quitReached: "Done",
    quitYourWhy: "Your reasons",
    quitFamily: "Family",
    quitFamilyNotes: "Tell my family at milestones",
    quitSlipAlerts: "Also tell them about a slip",
    quitNoHelpers: "No family member is linked yet. They can link to you in Family care",
    quitRestart: "Pick a new quit date",
    quitRestartSave: "Start again",
    quitEnd: "Stop the quit plan",
    quitEnded: "Your quit plan is stopped",
    quitEdit: "Edit plan",
    quitCancel: "Cancel",
    quitStay6: "6 months since your quit date",
    quitStay12: "1 year since your quit date",
    quitStayAsk: "Are you still tobacco-free?",
    quitStayFree: "Still tobacco-free",
    quitStaySlips: "Mostly, with a few slips",
    quitStayUsing: "Using tobacco again",
    quitStayThanks: "Thank you. Your answer helps your doctor",
    quitStayUsingHint: "That's all right. Many people need more than one try. Pick a new quit date when you are ready",
    quitStayAt6: "6 months",
    quitStayAt12: "1 year",
    quitCertReady: "You reached 90 days tobacco-free on {date}",
    quitCertSee: "See your certificate",
    quitShare: "Share your progress",
    quitShareHint: "A picture of your days and money saved, with no name on it",
    quitShareDownload: "Download the picture",
    quitPoints: "{count} care points earned on this plan",
    quitCertTitle: "Certificate",
    quitCertHeading: "90 days tobacco-free",
    quitCertBody: "{name} has stayed free of tobacco for 90 days, from {from} to {to}.",
    quitCertSaved: "Money saved: {money}",
    quitCertSupport: "With support from {doctor}",
    quitCertPrint: "Print or save as PDF",
    quitCertBack: "Back to your quit plan",
    quitCertNote: "Every day without tobacco is good for your heart, lungs and mouth. Keep going",
    quitCertBy: "Given on {date}",
    breatheTitle: "Breathe easy",
    breatheIntro: "Your action plan, a daily breathing check and inhaler tips in one place",
    breatheSetup: "Make your breathing plan",
    breatheSetupHint: "Copy what your doctor wrote. You can change it any time",
    breatheCondition: "What do you have?",
    breatheCasthma: "Asthma",
    breatheCcopd: "COPD",
    breatheCother: "Other breathing problem",
    breatheReliever: "Reliever inhaler (quick relief)",
    breathePreventer: "Preventer (optional)",
    breatheDose: "How you take the preventer (optional)",
    breatheInhaler: "Kind of inhaler",
    breatheImdi: "Puffer",
    breatheIspacer: "Puffer with spacer",
    breatheIdpi: "Powder inhaler",
    breatheInebuliser: "Nebuliser",
    breatheBest: "Best peak flow (optional)",
    breatheBestHint: "Litres a minute, from a peak-flow meter",
    breatheKnown: "What sets you off?",
    breatheTdust: "Dust",
    breatheTsmoke: "Smoke",
    breatheTcold: "Cold air",
    breatheTexercise: "Exercise",
    breatheTpollen: "Pollen",
    breatheTcold_virus: "A cold or flu",
    breatheTsmells: "Strong smells",
    breatheTpets: "Pets",
    breatheAmberNote: "Doctor's notes for amber days (optional)",
    breatheRedNote: "Doctor's notes for red days (optional)",
    breatheDoctorPhone: "Doctor's phone (optional)",
    breatheSave: "Save my plan",
    breatheZgreen: "Green: doing well",
    breatheZamber: "Amber: take care",
    breatheZred: "Red: get help now",
    breathePlanTitle: "Your action plan",
    breatheDoctorSays: "Your doctor's notes",
    breatheToday: "How is your breathing today?",
    breatheFfine: "Breathing fine",
    breatheFtight: "A bit tight",
    breatheFbad: "A bad day",
    breathePuffs: "Reliever puffs today",
    breatheNight: "Woke up at night because of breathing",
    breathePeak: "Peak flow (optional)",
    breatheFlags: "Any of these right now?",
    breatheRnot_helping: "Reliever isn't helping",
    breatheRhard_to_talk: "Hard to talk in full sentences",
    breatheRblue_lips: "Lips or nails turning blue",
    breatheRbreathless_rest: "Short of breath sitting still",
    breatheWhat: "What set it off? (optional)",
    breatheNote: "Anything else? (optional)",
    breatheDoneGreen: "Breathing well today. Keep it up",
    breatheDoneAmber: "Amber today. Follow the amber steps of your plan",
    breatheDoneRed: "Red zone. Use your reliever and call 108 now",
    breatheCall108: "Call 108",
    breatheCallDoctor: "Call your doctor",
    breatheChange: "Change",
    breatheYesterday: "You didn't note yesterday",
    breatheYesterdayAdd: "Note yesterday",
    breatheForYesterday: "Noting yesterday",
    breatheWeek: "Last 7 days",
    breatheWeekGreen: "Green days",
    breatheWeekReliever: "Reliever days",
    breatheWeekPuffs: "Reliever puffs",
    breatheWeekNights: "Nights woken",
    breatheReview: "You needed your reliever on {count} of the last 7 days. It's worth talking to your doctor about a review",
    breatheLast14: "Last 14 days",
    breatheNotNoted: "Not noted",
    breatheTopTriggers: "What set it off most",
    breatheTechnique: "Inhaler technique",
    breatheTechniqueHint: "Tick each step you do. Most people miss one without knowing",
    breatheTechniqueSave: "I checked my technique",
    breatheTechniqueLast: "Last checked {date}",
    breatheTechniqueMissed: "Steps to work on: {count}",
    breatheTechniqueAll: "All steps done. Well done",
    breatheTechniqueDue: "Time for a technique check",
    breatheControl: "Monthly breathing check",
    breatheControlHint: "In the last 4 weeks:",
    breatheQday: "Breathing symptoms in the day more than twice a week?",
    breatheQnight: "Woke at night because of your breathing?",
    breatheQreliever: "Needed the reliever more than twice a week?",
    breatheQlimit: "Did breathing stop you doing anything?",
    breatheYes: "Yes",
    breatheNo: "No",
    breatheControlSave: "See my result",
    breatheControlAgain: "Answer again",
    breatheLwell: "Well controlled",
    breatheLpartly: "Partly controlled",
    breatheLpoor: "Not well controlled",
    breatheLwellHint: "Keep going with your plan",
    breatheLpartlyHint: "Worth mentioning at your next visit",
    breatheLpoorHint: "Please talk to your doctor soon about your plan",
    breatheFamily: "Tell my family on a red day",
    breatheFamilyHint: "Linked family get a note on a red day, and a short breathing line in their monthly summary",
    breatheEdit: "Edit plan",
    breatheStop: "Stop the breathing plan",
    breatheEnded: "Your breathing plan is stopped",
    breatheRestart: "Start again",
    breatheNotAdvice: "This helps you follow your doctor's plan. It doesn't replace their advice",
    breatheCardLink: "Print my action plan",
    breatheCardTitle: "My breathing action plan",
    breatheCardFor: "For {name}",
    breatheCardPrint: "Print",
    breatheCardBack: "Back to Breathe easy",
    breatheCardMeds: "My medicines",
    breatheCardReliever: "Reliever (quick relief)",
    breatheCardPreventer: "Preventer (every day)",
    breatheCardPeak: "Peak flow (L/min)",
    breatheCardDoctor: "My doctor",
    breatheCardReviewed: "Reviewed {date}",
    breatheCardNone: "Make your breathing plan first, then you can print it.",
    breatheCardKeep: "Keep this card with your inhaler and show it to anyone helping you",
    breatheEmergencyHint: "Your reliever and red-zone steps show on your emergency card",
    breathePointsHint: "Earn care points for a full week of breathing checks and for each monthly check",
    mindTitle: "Calm mind",
    mindIntro: "A daily mood check, your sleep and calm tools. Your notes stay private",
    mindToday: "How are you feeling today?",
    mindM1: "Very low",
    mindM2: "Low",
    mindM3: "Okay",
    mindM4: "Good",
    mindM5: "Great",
    mindTagsLabel: "What's on your mind? (optional)",
    mindTwork: "Work",
    mindTfamily: "Family",
    mindThealth: "Health",
    mindTmoney: "Money",
    mindTsleep: "Sleep",
    mindTstudy: "Studies",
    mindTfriends: "Friends",
    mindTlonely: "Feeling alone",
    mindNote: "A line about your day (optional)",
    mindSleep: "Last night's sleep (optional)",
    mindBed: "Slept at",
    mindWake: "Woke at",
    mindRestedLabel: "How rested do you feel?",
    mindRtired: "Tired",
    mindRokay: "Okay",
    mindRfresh: "Fresh",
    mindSave: "Save",
    mindSaved: "Noted for today. Thank you for checking in",
    mindSlept: "Slept {time}",
    mindHours: "{h} h {m} min",
    mindChange: "Change",
    mindCancel: "Cancel",
    mindYesterday: "You didn't note yesterday",
    mindYesterdayAdd: "Note yesterday",
    mindForYesterday: "Noting yesterday",
    mindWeek: "Last 7 days",
    mindWeekMood: "Average mood",
    mindWeekLow: "Low days",
    mindWeekSleep: "Average sleep",
    mindWeekBed: "Bedtime",
    mindRegularYes: "Regular",
    mindRegularNo: "Varies a lot",
    mindLast30: "Last 30 days",
    mindNotNoted: "Not noted",
    mindTopTags: "On your mind most",
    mindCheck: "Two-week check",
    mindCheckHint: "Over the last 2 weeks, how often have you been bothered by:",
    mindQphq1: "Little interest or pleasure in doing things",
    mindQphq2: "Feeling down, depressed or hopeless",
    mindQgad1: "Feeling nervous, anxious or on edge",
    mindQgad2: "Not being able to stop or control worrying",
    mindA0: "Not at all",
    mindA1: "Several days",
    mindA2: "More than half the days",
    mindA3: "Nearly every day",
    mindCheckSave: "See my result",
    mindCheckAgain: "Answer again",
    mindCheckDue: "Time for your two-week check",
    mindCheckLast: "Last check {date}",
    mindLfine: "Your answers look settled",
    mindLfineHint: "Keep looking after yourself. Check again in two weeks",
    mindLmood: "Your answers suggest low mood",
    mindLworry: "Your answers suggest a lot of worry",
    mindLboth: "Your answers suggest low mood and worry",
    mindLvisitHint: "This is common, and help works. It's worth talking to a doctor about how you've been feeling",
    mindBook: "Find a doctor",
    mindHelpTitle: "Going through a hard time?",
    mindHelpveryLow: "Today sounds very hard. You don't have to manage it alone",
    mindHelplowRun: "You've had a few low days in a row. Talking to someone can help",
    mindHelpcheck: "Your last check suggests it may help to talk to someone",
    mindHelpLine: "Tele-MANAS is free and confidential, day and night, in your language",
    mindCallLine: "Call {number}",
    mindHelpAlways: "Need to talk now? Tele-MANAS {number}: free, any time",
    mindTools: "Calm tools",
    mindBreath: "Breathing timer",
    mindBbox: "Box breathing (4-4-4-4)",
    mindB478: "4-7-8 breathing",
    mindIn: "Breathe in",
    mindHold: "Hold",
    mindOut: "Breathe out",
    mindStart: "Start",
    mindStop: "Stop",
    mindRounds: "Rounds: {count}",
    mindGround: "5-4-3-2-1 grounding",
    mindGroundHint: "When worry feels big, come back to the room you're in",
    mindNext: "Next",
    mindDone: "Done. Well done",
    mindAgain: "Start again",
    mindTips: "Sleep tips",
    mindReminder: "Daily reminder",
    mindReminderHint: "We'll remind you once a day if you haven't checked in yet",
    mindReminderOff: "Off",
    mindFamily: "Tell my family on a very hard day",
    mindFamilyHint: "Linked family get a short note on a very hard day, never your notes or answers",
    mindShare: "Share with my doctors",
    mindShareHint: "Doctors you visit see your mood, sleep and check scores, never your notes. Off unless you turn it on",
    mindShareFamily: "Share how I'm doing with family",
    mindShareFamilyHint: "Linked family see your good and low days and average sleep in their monthly summary, never your notes or answers",
    mindPointsHint: "Earn care points for a full week of mood notes and for each two-week check",
    mindPrintDiary: "Print my sleep diary",
    mindDiaryTitle: "My sleep diary",
    mindDiaryFor: "For {name}",
    mindDiaryRange: "{from} to {to}",
    mindDiaryWeek: "Week {from} to {to}",
    mindDiaryAvg: "Average sleep {time} over {count} nights",
    mindDiaryDate: "Date",
    mindDiaryHours: "Sleep",
    mindDiaryRested: "Rested",
    mindDiaryMood: "Mood",
    mindDiaryBack: "Back to Calm mind",
    mindDiaryNone: "Start Calm mind and note your sleep to keep a sleep diary",
    mindDiaryTip: "Bring this to your doctor visit. Blank rows are nights you didn't note",
    sgTitle: "Steady sugar",
    sgIntro: "Log your sugar and BP, see how your week is going, and keep up with HbA1c, feet and eyes",
    sgSetupTitle: "Set up Steady sugar",
    sgSetupHint: "Pick what you are looking after. You can change this later",
    sgCdiabetes: "Diabetes",
    sgCbp: "Blood pressure",
    sgLowRisk: "I take insulin or tablets that can make my sugar go low",
    sgStart: "Start",
    sgStopped: "Steady sugar is paused",
    sgRestart: "Start again",
    sgStop: "Pause Steady sugar",
    sgLog: "Log a reading",
    sgSugar: "Sugar",
    sgBp: "BP",
    sgXfasting: "Fasting",
    sgXafter_meal: "After a meal",
    sgXrandom: "Random",
    sgValue: "Sugar (mg/dL)",
    sgSys: "Top number",
    sgDia: "Bottom number",
    sgSave: "Save",
    sgSaved: "Saved. Thank you",
    sgToday: "Today",
    sgNoneToday: "Nothing logged today yet",
    sgLin: "In range",
    sgLhigh: "A bit high",
    sgLlow: "Low",
    sgLcheck: "Please check",
    sgAlowSugarTitle: "Your sugar is low",
    sgAlowSugarHint: "Follow these steps now",
    sgAhighSugarTitle: "Your sugar is very high",
    sgAhighSugarHint: "Please call your doctor today. If you feel very unwell, drowsy or are vomiting, call 108",
    sgAhighBpTitle: "Your BP is very high",
    sgAhighBpHint: "Sit quietly for 5 minutes and check again. If it is still this high, or you have chest pain, a bad headache or weakness, call 108",
    sgAlowBpTitle: "Your BP is low",
    sgAlowBpHint: "Sit or lie down and drink some water. Tell your doctor if you feel dizzy or faint",
    sgCall108: "Call 108",
    sgWeek: "Last 7 days",
    sgWeekSugarIn: "Sugar in range",
    sgWeekBpIn: "BP in range",
    sgWeekFasting: "Average fasting",
    sgWeekAfter: "Average after meals",
    sgWeekBp: "Average BP",
    sgWeekLows: "Low readings",
    sgWeekDays: "Days logged",
    sgOfReadings: "{n} of {total} readings",
    sgLast30: "Last 30 days",
    sgChartSugar: "Sugar (mg/dL)",
    sgChartBp: "BP top number (mmHg)",
    sgTargetBand: "Your target",
    sgNoChart: "Log a few readings to see your chart",
    sgTargets: "My targets",
    sgTargetFasting: "Fasting sugar",
    sgTargetAfter: "After meals, up to",
    sgTargetBp: "BP, below",
    sgTargetsBy: "Set by {name}",
    sgTargetsDefault: "Common targets for most adults. Your doctor may suggest others",
    sgEdit: "Change",
    sgCancel: "Cancel",
    sgA1c: "HbA1c",
    sgA1cHint: "Your average sugar over 3 months. Under {target} % suits most adults",
    sgA1cLast: "Last {value} % on {date}",
    sgA1cNone: "No HbA1c added yet",
    sgA1cDue: "Due now",
    sgA1cNext: "Next test around {date}",
    sgA1cAdd: "Add a result",
    sgA1cValue: "Result (%)",
    sgA1cDate: "Test date",
    sgFoot: "Weekly foot check",
    sgFootOk: "My feet look fine",
    sgFootConcern: "I noticed something",
    sgFootLast: "Last checked {date}",
    sgFootDue: "Due this week",
    sgFootConcernHint: "Show your doctor soon, even if it doesn't hurt",
    sgEye: "Yearly eye test",
    sgEyeHint: "A dilated eye test finds sugar damage early, before it affects your sight",
    sgEyeLast: "Last test {date}",
    sgEyeDue: "Due now",
    sgEyeDone: "I had my eye test",
    sgSwaps: "Simple food swaps",
    sgSettings: "Reminders and family",
    sgReminder: "Daily reading reminder",
    sgReminderHint: "We'll remind you once a day if you haven't logged a reading",
    sgReminderOff: "Off",
    sgFamily: "Tell my family about a very low or very high reading",
    sgFamilyHint: "Linked family get a short note, never your numbers",
    sgNoFamily: "Link a family member in Family care to use this",
    sgPrivate: "Readings are saved in your health record, which your doctors can see at visits",
    sgNotAdvice: "This helps you keep track. It doesn't replace your doctor's advice",
    sgRecord: "Open my health record",
    sgDone: "Done",
    sgShareNums: "Show my numbers in the monthly family summary",
    sgShareNumsHint: "Family always see how many readings you logged and how many were in range. Turn this on to also show averages and HbA1c",
    sgPrintLog: "Printable 30-day log",
    sgLogTitle: "Sugar and BP log",
    sgLogBack: "Back to Steady sugar",
    sgLogPrint: "Print the log",
    sgLogNone: "Start Steady sugar to keep a log you can print for your doctor",
    sgLogFor: "{name} · {from} to {to}",
    sgLogEmpty: "No readings in the last 30 days",
    sgLogTime: "Time",
    sgLogReading: "Reading",
    sgLogLowRisk: "Takes insulin or tablets that can cause low sugar",
    sgLogReadings: "{n} readings on {days} days",
    sgLogA1c: "Recent HbA1c",
    sgPointsHint: "Earn care points for a week with readings on 5 days and for each HbA1c you add",
    jtTitle: "Easy joints",
    jtIntro: "Note your joint or back pain each day, do a few gentle exercises and see how your week is going",
    jtSetupTitle: "Set up Easy joints",
    jtSetupHint: "Pick the joints that trouble you and what makes the pain worse",
    jtWhere: "Where does it hurt",
    jtWorse: "What makes it worse",
    jtStart: "Start",
    jtStopped: "Easy joints is paused",
    jtRestart: "Start again",
    jtStop: "Pause Easy joints",
    jtEdit: "Change joints",
    jtAtodayTitle: "Please see a doctor today",
    jtAtodayHint: "Numbness, weakness, or trouble passing urine or stool with back pain should be checked by a doctor today. Call your doctor or visit the nearest clinic",
    jtAsoonTitle: "Please see a doctor soon",
    jtAsoonHint: "This sign is best checked by a doctor in the next day or two. Keep the joint rested and comfortable until then",
    jtFindDoctor: "Find a doctor",
    jtTodayTitle: "How is today",
    jtTodayHint: "Tap the number that matches your pain",
    jtWhichDay: "Which day",
    jtToday: "Today",
    jtYesterday: "Yesterday",
    jtPainScale: "Pain from 0 to 10",
    jtPainAria: "Pain {n} of 10, {band}",
    jtBandmild: "Easy day",
    jtBandmoderate: "Some pain",
    jtBandsevere: "A hard day",
    jtStiff: "Morning stiffness",
    jtStiffnone: "None",
    jtStiffshort: "Under 30 min",
    jtStifflong: "Over 30 min",
    jtWalkLabel: "Walking today",
    jtWalkeasy: "Easy",
    jtWalksome: "A bit hard",
    jtWalkhard: "Very hard",
    jtFlags: "Any of these",
    jtFlagsHint: "Tick any you have today, so we can tell you when to see a doctor",
    jtFlare: "I am having a flare",
    jtFlareHint: "A spell when the pain is much worse than usual",
    jtSave: "Save",
    jtSaved: "Noted for {day}",
    jtNotedAlready: "Already noted for {day}. Saving again updates it",
    jtFlareTitle: "Your flare plan",
    jtFlareIntro: "Hard days pass. These steps help the joint settle",
    jtExTitle: "Today's exercises",
    jtExHint: "Go slowly and stop if the pain gets sharp. Tap an exercise to see how",
    jtExDone: "Done today",
    jtExDoneYes: "Done for today",
    jtExUndo: "Not done yet",
    jtDoctorPlan: "Your doctor's exercise plan",
    jtDoctorPlanHint: "Follow your doctor's plan first. The moves here are extra",
    jtWeekTitle: "Last 7 days",
    jtWeekHint: "{n} of 7 days noted",
    jtAvgPain: "Average pain",
    jtOf10: "{n} of 10",
    jtBestDay: "Best day",
    jtHardDay: "Hardest day",
    jtPainN: "Pain {n}",
    jtExDays: "Exercise days",
    jtFlareDays: "Flare days",
    jtTrendLabel: "Against last week",
    jtTrendbetter: "Better than last week",
    jtTrendsame: "Same as last week",
    jtTrendworse: "Harder than last week",
    jtTrendNone: "Note a few days to see your trend",
    jtLastWeekAvg: "Last week {n} of 10",
    jtLast14: "Last 14 days",
    jtLegendNone: "Not noted",
    jtLegendEx: "Exercised",
    jtChartTitle: "Pain over 30 days",
    jtChartEmpty: "Your chart fills in as you note your pain",
    jtTipsTitle: "Comfort tips",
    jtSettingsTitle: "Reminders and family",
    jtExTime: "Exercise reminder",
    jtExTimeHint: "Once a day, if you have not ticked your exercises",
    jtReminderOff: "Off",
    jtFamily: "Tell my family after a few hard days or a warning sign",
    jtFamilyHint: "Linked family get a short note, never your pain numbers",
    jtNoFamily: "Link a family member in Family care to use this",
    jtPrivate: "Your pain notes are private to you",
    jtNotAdvice: "This helps you keep track. It doesn't replace your doctor's advice",
    jtSince: "Since {day}",
    jtReviewOn: "Your doctor will review on {day}",
    jtStartedBy: "Started by {doctor}",
    jtShareNums: "Show my pain numbers in the monthly family summary",
    jtShareNumsHint: "Family always see how many days you noted your pain and did the exercises. Turn this on to also show your average pain, hard days and flare days",
    jtPrintDiary: "Printable diary",
    jtPointsHint: "Earn care points for a week with the exercises done on 4 days and a week with pain noted on 5 days",
    jtDiaryBack: "Back to Easy joints",
    jtDiaryPrint: "Print the diary",
    jtDiaryTitle: "Joint pain diary",
    jtDiaryNone: "Start Easy joints to keep a diary you can print for your doctor",
    jtDiaryFor: "{name} · {from} to {to}",
    jtDiaryEmpty: "No pain notes in the last 30 days",
    jtDiaryDays: "Days noted",
    jtDiaryMix: "Easy · some pain · hard days",
    jtDiaryWarnDays: "Days with a warning sign",
    jtDiaryAreas: "Joints",
    jtDiaryWorse: "Worse with",
    jtDiaryPain: "Pain",
    jtDiaryStiff: "Stiffness",
    jtDiaryWalk: "Walking",
    jtDiaryEx: "Exercises",
    jtDiaryNotes: "Flare and warning signs",
    jtDiaryFlare: "Flare",
    jtDiaryExYes: "Done",
    jtDiaryExNo: "Not done",
    mindPrivate: "Your mood notes and answers are private",
    mindNotAdvice: "This is a self-care diary, not a diagnosis. It doesn't replace a doctor's advice",
    wkVs: "Last week: {count}",
    wkOpen: "See your week",
    hcTitle: "Health checks",
    hcIntro: "Quick checks for diabetes risk, mood and worry, and what your BP and weight readings say. Private unless you share them.",
    hcNotDiagnosis: "These are screening checks, not a diagnosis.",
    hcTake: "Take the check",
    hcAgain: "Take it again",
    hcMinutes: "About {count} min",
    hcLast: "Last taken {date}",
    hcDueAgain: "Check again from {date}",
    hcNever: "Not taken yet",
    hcSubmit: "See my result",
    hcCancel: "Cancel",
    hcAnswerAll: "Answer every question to see your result.",
    hcScore: "Score {score} of {max}",
    hcShare: "Share with my doctors",
    hcShareHint: "Your doctors see your latest result in their notes before your visit.",
    hcPrivate: "Only you can see this",
    hcHistory: "Earlier results",
    hcNextStep: "What you can do",
    hcHelpTitle: "You don't have to face this alone",
    hcHelpBody: "If you have thoughts of hurting yourself, please talk to someone now. Tele-MANAS is free, private and open 24 hours.",
    hcHelpCall: "Call Tele-MANAS 14416",
    hcEmergency: "In an emergency, call 112.",
    hcBody: "BP and weight",
    hcBodyIntro: "From the readings you have logged.",
    hcBpAvg: "Average of your last {count} BP readings",
    hcBpNone: "No BP readings in the last 30 days.",
    hcLogReading: "Log a reading",
    hcWeightNone: "No weight logged in the last 6 months.",
    hcHeight: "Your height (cm)",
    hcSave: "Save",
    hcHeightNeeded: "Add your height to see if your weight is in the healthy range.",
    hcBmi: "BMI {value}",
    hcLatest: "Latest {value} on {date}",
    hcDue: "Due",
    vmTitle: "Voice message from {name}",
    vmHint: "Recorded for you at your visit. Play it as often as you like",
    vmNew: "New",
    prTitle: "My procedures",
    prIntro: "Your doctor's plan to get ready: what to do and when, and what to expect.",
    prEmpty: "No procedures planned. When your doctor plans one, the steps to get ready will show here.",
    exTitle: "My exercises",
    exIntro: "Exercises your doctor set for you to do at home: how to do each one, today's list and how your week is going.",
    exEmpty: "No exercises yet. When your doctor sets home exercises, they will show here.",
    dtTitle: "My diet plan",
    dtIntro: "Meals your doctor planned for you: what to eat and when, foods to keep away from, your plate and water for today.",
    dtEmpty: "No diet plan yet. When your doctor sets one, it will show here.",
    evTitle: "My events",
    evIntro: "Health camps, talks and classes you have booked, and waitlist places.",
    evEmpty: "No events booked yet. Find a free health camp or class near you.",
    evNav: "Health camps and classes",
    wkWchallenge: "You finished {count} health challenge(s).",
    wkWdoses: "You took every dose this week.",
    wkWdiary7: "You kept your health diary every day.",
    wkWdiaryUp: "{count} diary days, up from {last} last week.",
    wkWcheckups: "You ticked off {count} check-up(s).",
    wkWchallengeDays: "You did your challenge on {count} days.",
    wkWvisit: "You looked after your health with a visit this week.",
    wkWpoints: "You earned {count} care points.",
    wkNdoses: "Tick each dose when you take it. A reminder time that suits your day helps.",
    wkNdiary: "Try a 1-minute diary entry on 3 days next week.",
    wkNchallenge: "Start a 7-day challenge, alone or with family.",
    wkNcheckups: "Book one of your {count} check-ups due this year.",
    wkNquiz: "Answer the weekly quiz on Home for care points.",
    wkNkeep: "Keep it up. Small steps every day add up.",
    dcTitle: "How to take your medicines",
    dcOpen: "Dose chart",
    dcMorning: "Morning",
    dcAfternoon: "Afternoon",
    dcEvening: "Evening",
    dcNight: "Night",
    dcWhenNeeded: "Only when needed",
    dcWeekly: "Once a week",
    dcTick: "Tick a box each time you take a dose.",
    dcDays: "{count} days",
    dcOngoing: "Until your doctor says stop",
    dcFrom: "From {doctor} · visit on {date}",
    dcPrint: "Print chart",
    dcBack: "Back",
    raListen: "Listen",
    raPause: "Pause",
    raResume: "Resume",
    raStop: "Stop",
    raSlower: "Slower",
    raNoVoice: "This device may not have a voice for this language.",
    raSummary: "Listen to the summary",
    raMeds: "Listen to your medicines",
    offTitle: "You're offline",
    offBack: "Back online",
    offBody: "Pages already open still work, and you can print your dose chart. New pages and changes need a connection.",
    visitSummary: "Visit summary",
    visitNotDone: "This visit hasn't happened yet. Fill in the check-in so your doctor is ready for you.",
    visitNotes: "Doctor's notes",
    visitComplaint: "Reason for visit",
    visitAssessment: "Doctor's assessment",
    visitPlan: "Plan",
    followUpBy: "Follow-up advised by {date}",
    feelQuestion: "How are you feeling since the visit?",
    feel_better: "Better",
    feel_same: "About the same",
    feel_worse: "Not better",
    feelThanks: "Thanks for letting us know. Get well soon!",
    feelWorseThanks: "We've let your doctor know. If it feels urgent, please book a visit or call the clinic.",
    reviewPrompt: "How was your visit with {doctor}?",
    reviewPromptHint: "A short review helps other patients.",
    mMissed: "missed",
    fbTitle: "How was your visit?",
    fbFor: "Your visit with {doctor} on {when}",
    fbQuestion: "How likely are you to recommend this visit to family or friends?",
    fbNot: "Not likely",
    fbVery: "Very likely",
    fbComment: "Anything you'd like to tell us? (optional)",
    fbCommentPh: "What went well, or what could be better?",
    fbSend: "Send feedback",
    fbUpdate: "Update feedback",
    fbThanks: "Thank you! Your feedback helps the clinic look after you better.",
    fbLowNote: "We're sorry it wasn't great. Someone from the clinic may call you to help.",
    fbPrivate: "Only the clinic sees this. It isn't posted publicly.",
    fbPick: "Choose a score from 0 to 10.",
    fbError: "Could not send. Please try again.",
    fbReviewCta: "Write a public review",
    vaccines: "Vaccines",
    vxTitle: "Vaccination tracker",
    vxHint: "Based on the Indian Academy of Pediatrics schedule. Your paediatrician may adjust it.",
    vxEmpty: "Add a child with a date of birth to see their vaccine schedule.",
    vxAddChild: "Add family member",
    vxNeedDob: "Add a date of birth for {name} to see their schedule.",
    vxBorn: "Born {date} · {age}",
    vxOverdue: "Overdue",
    vxDue: "Due now",
    vxUpcoming: "Upcoming",
    vxGiven: "Given",
    vxDueOn: "Due {date}",
    vxGivenOn: "Given on {date}",
    vxMarkGiven: "Mark given",
    vxUndo: "Undo",
    vxSave: "Save",
    vxDate: "Date given",
    vxSummary: "{given} given · {due} due · {overdue} overdue",
    vxRemind: "We'll remind you a few days before each dose.",
    vxShowAll: "Show full schedule",
    vxShowLess: "Show less",
    vxAgeBirth: "At birth",
    vxWeeks: "{n} weeks",
    vxMonths: "{n} months",
    vxYears: "{n} years",
    msgTitle: "Questions for the doctor",
    msgHint: "Ask about your treatment after this visit. In an emergency, call 108 or go to the nearest hospital.",
    msgReplyHours: "Doctor's note: {hours}",
    msgPlaceholder: "Type your question…",
    msgSend: "Send",
    msgClosed: "Messages for this visit are closed. Book a follow-up if you need more help.",
    msgWaiting: "Waiting for the doctor's reply.",
    msgLimit: "You've used all messages for this visit. Please book a follow-up.",
    msgOpenUntil: "Open until {date} · {n} left",
    msgYou: "You",
    msgError: "Could not send. Please try again.",
    prefAnnouncements: "News from my clinics",
    vxTileHint: "Child vaccine schedule",
    vcReschedule: "Reschedule",
    visitAttended: "Attended",
    visitMissed: "Missed",
    visitNotMarked: "Not marked by the clinic yet",
    vcCancel: "Cancel visit",
    vcKeep: "Keep visit",
    vcPickTime: "Pick a new time",
    vcMoveTo: "Move to {when}",
    vcMoved: "Moved to {when}. The doctor has been told.",
    vcCancelled: "Your visit is cancelled.",
    vcRefundStarted: "₹{amount} refund started. It usually reaches you in 5–7 working days.",
    vcFreeUntil: "Free cancellation until {when}",
    vcLateRefund: "Cancelling now refunds {percent}%",
    vcFreeChange: "The doctor moved this visit. You can change or cancel it once with a full refund.",
    vcBlockPolicy: "Online changes aren't available for this visit. Please call the clinic.",
    vcBlockCutoff: "Online changes closed at {when}. Please call the clinic.",
    vcBlockLimit: "This visit has been moved the most times allowed. Please call the clinic to change it.",
    vcCancelAsk: "Cancel your visit with {doctor} on {when}?",
    vcRefundAmount: "You'll get ₹{amount} back ({percent}%).",
    vcNothingPaid: "Nothing was paid online, so there is nothing to refund.",
    vcNoRefund: "Cancelling now gives no refund.",
    vcReason: "Reason (optional)",
    vcLoading: "Finding free times…",
    vcNone: "No free times this day. Try another date.",
    vcLoadError: "Could not load times. Try again.",
    vcMorning: "Morning",
    vcAfternoon: "Afternoon",
    vcEvening: "Evening",
    vcSaving: "Saving…",
    vcFailed: "Could not save. Try again.",
    vcClose: "Close",
  },
  discover: {
    trustTitle: "Care you can count on",
    trustSubtitle: "Live figures from {brand}, refreshed every hour.",
    trustDoctors: "Verified doctors",
    trustVisits: "Visits completed",
    trustCities: "Cities covered",
    trustRating: "Average patient rating",
    findByProblem: "Find by problem",
    findTitle: "What's bothering you?",
    findSubtitle: "Pick a problem or a part of the body. We'll show doctors who treat it.",
    findProblems: "Common problems",
    findBodyAreas: "Body areas",
    findTypeHint: "You can also type it in your own words, in English, Hindi or Hinglish, like “daant dard”.",
    findSeeDoctors: "See doctors",
    allCities: "All cities",
    howItWorks: "How it works",
  },
  consult: {
    eyebrow: "Instant consult",
    tilesTitle: "Talk to a doctor online now",
    tilesSubtitle: "Pick what's bothering you. Pay once and a verified doctor joins the chat in minutes.",
    landingTitle: "Consult a doctor online, right now",
    landingSubtitle: "Chat with a verified doctor in minutes. Share photos or reports, switch to a call when needed, and get your prescription.",
    doctorsOnline: "Doctors online now: {n}",
    noneOnline: "Doctors join through the day",
    consultFor: "Consult for {price}",
    pickConcern: "Common concerns",
    pickSpeciality: "Or choose a speciality",
    step1: "Pick a concern and pay",
    step2: "A doctor joins within {min} minutes, or you get a full refund",
    step2Free: "A doctor joins within {min} minutes. This consult is free",
    step3: "Chat, share photos and get your prescription",
    step4: "Free follow-up messages with the same doctor",
    startTitle: "Start your consult",
    topic: "Concern",
    whoFor: "Who is this for?",
    myself: "Myself",
    describe: "Describe the problem (optional)",
    describePlaceholder: "e.g. Fever since yesterday, mild headache",
    payAndStart: "Pay {price} and start",
    startFree: "Start free consult",
    signInToStart: "Sign in to start",
    emergency: "Not for emergencies. For chest pain, trouble breathing or heavy bleeding, call 112 or go to the nearest hospital.",
    alreadyOpen: "You already have an open consult.",
    openIt: "Open it",
    consultNow: "Consult now",
    myConsults: "My consults",
    waitingTitle: "Finding a doctor for you",
    waitingBody: "Online {speciality} doctors have been told. Add details below while you wait.",
    refundBy: "No doctor by {time}? You get a full refund automatically.",
    closesBy: "No doctor by {time}? The request closes by itself. There is nothing to pay.",
    cancel: "Cancel and refund",
    cancelFree: "Cancel request",
    pendingPayment: "Waiting for your payment",
    completePayment: "Complete payment",
    expiredTitle: "Sorry, no doctor was free in time",
    expiredBody: "We've refunded you in full. Please try again shortly, or book a visit.",
    expiredFree: "Your request is closed. Please try again shortly, or book a visit.",
    cancelledTitle: "Consult cancelled",
    tryAgain: "Start a new consult",
    withDoctor: "Consult with {name}",
    live: "Live",
    joinCall: "Join call",
    typeMessage: "Type a message",
    send: "Send",
    attach: "Attach a photo or PDF",
    uploading: "Uploading…",
    sendFailed: "Could not send. Try again.",
    you: "You",
    followUpOpen: "Free follow-up open until {date}",
    followUpClosed: "The free follow-up window has closed.",
    bookFollowUp: "Book a free follow-up visit",
    summary: "Doctor's summary",
    prescription: "Prescription",
    savedToRecord: "Saved to your health record",
    consultsDone: "{n}+ consults",
    respondsIn: "Joins in ~{n} min",
    statusQueued: "Waiting for a doctor",
    statusActive: "In progress",
    statusCompleted: "Completed",
    statusExpired: "Refunded",
    statusExpiredFree: "No doctor joined",
    statusCancelled: "Cancelled",
    statusPending: "Payment pending",
    noConsults: "No consults yet.",
    dTitle: "Instant consults",
    dIntro: "Take on-demand chats from patients in your specialities. The first doctor to accept gets the consult.",
    dOnline: "You're online",
    dOffline: "You're offline",
    dGoOnline: "Go online",
    dGoOffline: "Go offline",
    dUntil: "until {time}",
    dQueue: "Waiting patients",
    dQueueEmpty: "No one is waiting right now. New requests appear here and on your phone.",
    dAccept: "Accept",
    dActive: "Active chats",
    dFollowUps: "Follow-ups",
    dEnd: "End consult",
    dAudio: "Audio call",
    dVideo: "Video call",
    dSummary: "Summary for the patient",
    dAdvice: "Advice and next steps",
    dAddMedicine: "Add medicine",
    dEndAndSend: "End and send to patient",
    dOptIn: "Take instant consults",
    dMinFee: "Lowest price I take",
    dAnyPrice: "Any price",
    dHours: "My hours",
    dAnyTime: "Any time while online",
    dFollowUpDays: "Free follow-up",
    dDays: "{n} days",
    dOff: "Off",
    dEarn: "You earn {amount}",
    dCloses: "Closes {time}",
    dTaken: "Another doctor took this one.",
    dNeedsApproval: "Your profile must be approved before you can go online.",
    dPatientAdded: "Patient's note",
  },
  qa: {
    navLabel: "Ask a doctor",
    eyebrow: "Ask a doctor",
    crumb: "Health questions",
    noticeLabel: "Medical notice",
    notConsultation: "General information, not a consultation.",
    emergencyLine: "In an emergency, call {n} or go to the nearest hospital.",
    emergencyTitle: "This may need urgent care",
    emergencyBody: "If this is happening now, don't wait for an online answer. Call {n} or go to the nearest hospital.",
    callNow: "Call {n}",
    selfHarmBody: "If you're thinking of harming yourself, you're not alone. Talk to someone now on the free Tele-MANAS helpline {n}, any time.",
    listTitle: "Health questions, answered by doctors",
    listTitleIn: "{speciality} questions, answered by doctors",
    listSubtitle: "Real questions from patients, answered by verified doctors on {brand}. Free and private.",
    askCta: "Ask a doctor free",
    heroNote: "Answers only from verified doctors",
    step1: "Ask privately; our team checks each question",
    step2: "A verified doctor in that speciality replies",
    step3: "Book the doctor if you need a proper visit",
    searchPlaceholder: "Search questions, e.g. acidity, fever in child",
    search: "Search",
    fSpeciality: "Speciality",
    allSpecialities: "All specialities",
    results: "{n} questions",
    oneAnswer: "1 doctor answer",
    answersCount: "{n} doctor answers",
    answeredBy: "Answered by {name}",
    empty: "No answered questions here yet",
    emptyHint: "Ask your question and a verified doctor will reply.",
    prev: "Previous",
    next: "Next",
    gFemale: "Female",
    gMale: "Male",
    gOther: "Other",
    gUndisclosed: "Prefer not to say",
    age: "{n} yrs",
    forSomeone: "For someone else",
    askedBy: "Asked by {name}",
    askedAnon: "Asked anonymously",
    verifiedDoctor: "Verified doctor",
    yearsExp: "{n} yrs experience",
    answeredOn: "Answered {date}",
    bookWith: "Book {name}",
    viewProfile: "View profile",
    haveQuestion: "Have a health question?",
    haveQuestionHint: "Ask privately. A verified doctor will reply for free.",
    related: "Related questions",
    askTitle: "Ask a health question",
    askSubtitle: "Describe what's going on. A verified doctor in the right speciality will reply, usually within a day or two.",
    tipsTitle: "For a better answer",
    tip1: "One question at a time, with age and how long it's been going on.",
    tip2: "Mention medicines you take and any conditions you have.",
    tip3: "Don't share phone numbers, addresses or ID numbers.",
    privacyNote: "Our team checks each question before doctors see it. We remove phone numbers and other personal details.",
    myQuestions: "My questions",
    seeAll: "See all",
    sendFailed: "Couldn't send. Please try again.",
    sentTitle: "Question sent",
    sentBody: "Our team will check it shortly. We'll notify you when a doctor answers.",
    browse: "Browse answered questions",
    chars: "{n}/{max}",
    fTitle: "Your question",
    fTitlePh: "e.g. Is it normal to have a headache every morning?",
    fDetails: "Details",
    fDetailsPh: "Symptoms, how long, medicines you take, anything you've tried…",
    fChoose: "Choose…",
    fConcern: "Health problem (optional)",
    fNoConcerns: "None listed",
    fWho: "Who is this for?",
    fMe: "Me",
    fSomeone: "Someone else",
    fAge: "Age",
    fGender: "Gender",
    fAnon: "Post anonymously",
    fAnonHint: "Your name is never shown. Turn off to show only your first name.",
    paused: "New questions are paused for now. Please check back soon.",
    fSending: "Sending…",
    fSubmit: "Send question",
    signInToAsk: "Sign in to ask",
    signInHint: "Sign in with your phone number to ask. Your details stay private.",
    sPending: "Being checked",
    sApproved: "With doctors",
    sAnswered: "Answered",
    sRejected: "Not published",
    myIntro: "Track the questions you've asked and read doctors' answers.",
    noMine: "You haven't asked anything yet",
    reason: "Not published: {reason}",
    viewAnswer: "Read answer",
    dTitle: "Open questions",
    dIntro: "Patients' questions in your specialities, checked by our team. Your answers appear publicly with your name and profile.",
    dOpen: "Open",
    dAnswered: "Answered by me",
    dSpecs: "Showing questions for: {list}",
    dNotVerified: "Your profile must be verified before you can answer questions.",
    dEmpty: "No open questions in your specialities right now. We'll let you know when one arrives.",
    dNoneAnswered: "You haven't answered any questions yet.",
    anonymous: "Anonymous",
    dEmergencyFlag: "May be urgent",
    dHidden: "Your answer (hidden by moderators)",
    dYourAnswer: "Your answer",
    dAnswerPh: "Write your answer for the patient…",
    dAnswerHint: "Be clear and kind. Give general guidance, say when to see a doctor in person, and don't prescribe.",
    dUpdate: "Update answer",
    dPost: "Post answer",
    dCancel: "Cancel",
    dEdit: "Edit",
    dAnswer: "Answer",
    dViewPublic: "View public page",
  },
  articles: {
    navLabel: "Health library",
    crumb: "Health library",
    eyebrow: "Health library",
    listTitle: "Health articles written and reviewed by doctors",
    listTitleIn: "{speciality}: articles by doctors",
    listSubtitle: "Clear, practical reading from verified doctors on {brand}. No jargon, no scare stories.",
    searchPlaceholder: "Search articles, e.g. thyroid, sleep, diet",
    fAge: "Age group",
    allAges: "All ages",
    fTopic: "Topic",
    allTopics: "All topics",
    results: "{n} articles",
    clear: "Clear filters",
    minRead: "{n} min read",
    reviewed: "Medically reviewed",
    reviewedBy: "Medically reviewed by {name}",
    by: "By {name}",
    editorial: "{brand} health team",
    empty: "No articles here yet",
    emptyHint: "Try another filter, or ask a doctor your question.",
    writeForUs: "Write for us",
    writeForUsHint: "Doctors, dietitians and health writers can propose an article.",
    pCta: "Propose an article",
    publishedOn: "Published {date}",
    updatedOn: "Updated {date}",
    aboutAuthor: "About the author",
    related: "Keep reading",
    disclaimer: "This article is for general information and doesn't replace advice from your own doctor. If you're worried about symptoms, book a visit.",
    topics: "Topics",
    findDoctor: "Find a doctor near you",
    ageAll: "Everyone",
    ageChildren: "Children",
    ageTeens: "Teens",
    ageAdults: "Adults",
    ageSeniors: "Older adults",
    ageWomen: "Women's health",
    pTitle: "Share what you know with patients",
    pSubtitle: "Tell us about an article you'd like to write for the {brand} health library. Our editors reply within a week.",
    pWhy1: "Reach patients looking for clear, trustworthy answers.",
    pWhy2: "Every article is checked by our editors and reviewed by a doctor.",
    pWhy3: "You're credited by name, with a link to your profile.",
    pDoctors: "Already a doctor on our platform? Write directly from your doctor portal under My articles.",
    pName: "Your name",
    pEmail: "Email",
    pCreds: "Qualification or role",
    pCredsPh: "e.g. MBBS, MD (Paediatrics) or Registered dietitian",
    pAnySpeciality: "Any / not sure",
    pWorkingTitle: "Working title",
    pWorkingTitlePh: "e.g. Five signs your child may need glasses",
    pOutline: "Outline",
    pOutlinePh: "Who is it for, the main points you'll cover, and why it matters.",
    pPrivacy: "We use these details only to reply about your proposal.",
    pSend: "Send proposal",
    pSentTitle: "Thank you!",
    pSent: "Your proposal is with our editors. We'll reply by email.",
    backToLibrary: "Back to the health library",
    dTitle: "My articles",
    dIntro: "Write for patients. Send your draft for review; our editors publish it in the health library with your name.",
    dNew: "New article",
    dNewIntro: "Start with a clear title and a short summary. You can save and come back any time.",
    dEditTitle: "Edit article",
    dEmpty: "No articles yet",
    dEmptyHint: "Share practical advice patients often ask you about. Our editors help polish it before it goes live.",
    open: "Open",
    view: "View",
    back: "Back",
    sDraft: "Draft",
    sSubmitted: "In review",
    sChanges: "Needs changes",
    sPublished: "Published",
    sArchived: "Archived",
    notVerified: "Your profile must be verified before you can send articles for review. You can still write drafts.",
    editorNote: "Note from the editor",
    lockedReview: "This article is with the editors. Take it back if you need to change something.",
    lockedLive: "This article is published. Contact the editors to change it.",
    fTitle: "Title",
    fTitlePh: "e.g. How to manage acidity with simple habits",
    fSummary: "Summary",
    fSummaryPh: "One or two lines that tell readers what they'll learn.",
    fBody: "Article",
    fBodyPh: "Write your article…",
    fBodyHint: "Use short paragraphs and headings. Avoid brand names of medicines and don't give doses.",
    words: "{n} words",
    save: "Save",
    saved: "Saved",
    submit: "Send for review",
    submittedNotice: "Sent for review. We'll let you know when it's published.",
    submitHint: "At least 300 characters. Editors may suggest changes before publishing.",
    withdraw: "Take back to edit",
    delete: "Delete draft",
    deleteConfirm: "Delete this draft? This can't be undone.",
    publish: "Publish",
    publishedNotice: "Published to the health library.",
    requestChanges: "Request changes",
    notePh: "What should the author change?",
    sendBack: "Send back",
    unpublish: "Unpublish",
    archive: "Archive",
    fCover: "Cover image",
    fCoverUpload: "Upload image",
    fCoverReplace: "Replace image",
    fCoverRemove: "Remove",
    fCoverAlt: "Image description",
    fAges: "Who is it for?",
    fTopics: "Topics",
    fAddTopic: "Add a topic…",
    fTopicsHint: "Pick up to 8 from the health problems list.",
    fAuthor: "Author",
    fEditorial: "Editorial team",
    fReviewer: "Medical reviewer",
    fNoReviewer: "No reviewer yet",
    fReviewerHint: "Shown as \"Medically reviewed by\" on the article.",
  },
  newsletter: {
    title: "Monthly health tips by email",
    emailLabel: "Email address",
    placeholder: "you@example.com",
    cta: "Subscribe",
    providers: "I'm a doctor or clinic: send product updates too",
    privacy: "We'll email you to confirm. Unsubscribe any time.",
    sent: "Check your inbox to confirm your subscription.",
    error: "Couldn't subscribe. Please try again.",
    confirmTitle: "Confirm your subscription",
    confirmBody: "Press the button to start getting {brand} health emails.",
    confirmCta: "Yes, subscribe me",
    confirmedTitle: "You're subscribed",
    confirmedBody: "We'll send health tips to {email}. You can unsubscribe from any email.",
    invalidTitle: "This link doesn't work",
    invalid: "It may have expired or been used already. Please sign up again from the site footer.",
    unsubTitle: "Unsubscribe?",
    unsubBody: "Stop all {brand} newsletter emails to {email}.",
    unsubCta: "Unsubscribe",
    unsubDone: "You're unsubscribed",
    unsubDoneBody: "We won't send newsletter emails to {email} any more. Account and appointment emails aren't affected.",
    backHome: "Go to home page",
  },
  offers: {
    myPlan: "Care plan",
    referTitle: "Refer and earn",
    fee: "Consultation fee",
    platformFee: "Platform fee",
    discount: "Coupon discount",
    creditUsed: "Credit used",
    youPay: "You pay",
    inclGst: "Includes {amount} GST",
    couponLabel: "Have a coupon?",
    couponPlaceholder: "Enter code",
    apply: "Apply",
    remove: "Remove",
    couponApplied: "{code} applied: you save {amount}",
    useCredit: "Use my credit ({amount} available)",
    creditNoCombine: "Credit can't be used together with a coupon.",
    errGeneric: "Something went wrong. Please try again.",
    errNotFound: "That code doesn't exist. Check it and try again.",
    errExpired: "This coupon has expired.",
    errNotStarted: "This coupon isn't active yet.",
    errNotApplicable: "This coupon can't be used for this visit.",
    errLimit: "This coupon has been fully used.",
    errUserLimit: "You've already used this coupon.",
    errFirstVisit: "This coupon is only for your first paid visit.",
    planTitle: "Care plan",
    planIntro: "A set number of online consults every month for you and your family, with nothing to pay at checkout.",
    perMonth: "/ month",
    perQuarter: "/ quarter",
    perYear: "/ year",
    planConsultsMonth: "{n} online consults a month",
    planConsultsDay: "Up to {n} a day",
    planMembersSelf: "Covers you",
    planMembersN: "Covers you and {n} family members",
    planAllSpecialities: "All specialities",
    planCoversList: "Covers: {list}",
    planBuy: "Choose this plan",
    planChoose: "Pick a plan",
    planFinePrint: "Plans renew automatically. Cancel any time and keep your plan until the end of the period you paid for.",
    planNone: "No plans are on offer right now. Please check back later.",
    planActive: "Active",
    planEnding: "Ending",
    planRenews: "Renews on {date}",
    planEnds: "Ends on {date}",
    planUsageMonth: "This month",
    planUsageDay: "Today",
    usedOf: "{used} of {total} used",
    planStartConsult: "Start a covered consult",
    planCancel: "Cancel plan",
    planKeep: "Keep plan",
    planCancelConfirm: "Your plan will stay active until {date} and then stop renewing.",
    planCancelDone: "Your plan won't renew. You can keep using it until the period ends.",
    planMembersTitle: "Who's covered",
    planMembersHint: "You're always covered. Pick up to {n} family members to share your plan.",
    planMembersSelfOnly: "This plan covers only you.",
    planMembersSaved: "Covered family members saved.",
    planNoFamily: "Add family members to share your plan.",
    planAddFamily: "Add family",
    planRecent: "Recent covered consults",
    planNoRecent: "No covered consults yet.",
    planPaidBanner: "Payment received. Your care plan is ready to use.",
    planCovers: "No fee for this consult",
    useMyPlan: "Use my care plan ({n} left this month)",
    startWithPlan: "Start with my care plan",
    planLimitDay: "You've used today's consults on your plan. Try again tomorrow or pay for this one.",
    planLimitMonth: "You've used this month's consults on your plan.",
    planNotForTopic: "Your plan doesn't cover this speciality.",
    planNotForMember: "This person isn't covered by your plan.",
    payPlanTitle: "Pay for care plan",
    payPlanDone: "Payment received. Activating your plan…",
    openMyPlan: "Open my care plan",
    referIntro: "Invite friends to book with us. When a friend finishes their first paid visit, you both get {amount} credit.",
    referOff: "Referral rewards are paused. You can still use credit you already have.",
    yourCode: "Your invite code",
    copyCode: "Copy code",
    copyLink: "Copy link",
    copied: "Copied",
    inviteLink: "Invite link",
    share: "Share invite",
    shareWhatsapp: "Send on WhatsApp",
    shareText: "Join me and get {amount} off your first doctor visit. Use my code {code}:",
    step1: "Share your link or code with a friend",
    step2: "They sign up and finish their first paid visit",
    step3: "You both get {amount} credit, valid for {days} days",
    termsNoCombine: "Credit is used at checkout and can't be combined with coupons. It expires after {days} days.",
    termsCombine: "Credit is used at checkout and works alongside coupons. It expires after {days} days.",
    claimTitle: "Got an invite code?",
    claimHint: "New here? Enter a friend's code before your first paid visit.",
    claimPlaceholder: "Friend's code",
    claimDone: "Code added. You'll both get credit after your first paid visit.",
    errSelfReferral: "You can't use your own code.",
    errAlreadyReferred: "You've already added an invite code.",
    errNotNew: "Invite codes are only for new patients.",
    errReferralNotFound: "That invite code doesn't exist.",
    friends: "Friends invited",
    friendsCount: "{invited} invited · {rewarded} rewarded",
    friendsNone: "No invites yet. Share your link to get started.",
    invitePending: "Waiting for first visit",
    inviteRewarded: "Rewarded",
    inviteBlocked: "Not eligible",
    inviteReversed: "Reversed",
    walletTitle: "Your credit",
    walletExpiry: "{amount} expires on {date}",
    walletHint: "Tick \"Use my credit\" at checkout to pay with it.",
    ledgerTitle: "History",
    ledgerNone: "No credit activity yet.",
    ledgerEarn: "Referral reward",
    ledgerSpend: "Used at checkout",
    ledgerExpire: "Expired",
    ledgerReverse: "Returned or reversed",
    inviteApplied: "Invite code {code} applied",
    appSmsLabel: "Get the download link by SMS",
    appSmsPlaceholder: "10-digit mobile number",
    appSmsCta: "Send link",
    appSmsHint: "We'll text you a link once. Standard SMS rates may apply.",
    appSmsSent: "Sent! Check your messages for the download link.",
    appSmsLimit: "Too many requests. Please try again later.",
    appSmsInvalid: "Enter a valid 10-digit mobile number.",
    couponTitle: "Coupon and credit",
    creditBalance: "Credit balance: {amount}",
    groupTitle: "Plans and rewards",
  },
  labs: {
    title: "Lab tests",
    healthCheckups: "Health checkups",
    eyebrow: "Tests from partner labs",
    subtitle: "Book blood tests and health packages. Give the sample at home or at the lab, and get the report in your health record.",
    searchLabel: "Search lab tests",
    searchPlaceholder: "Thyroid, CBC, vitamin D…",
    searchCta: "Search",
    city: "City",
    allCities: "All cities",
    byConcern: "Browse by health concern",
    allConcerns: "All",
    allTests: "All tests and packages",
    testsFor: "Tests for {concern}",
    resultCount: "{n} found",
    kindFilter: "Show",
    kindAll: "All",
    kindTests: "Tests",
    kindPackages: "Packages",
    kindTest: "Test",
    package: "Package",
    includesCount: "{n} tests included",
    includes: "What's included ({n})",
    noResults: "No tests match. Try another word or city.",
    pages: "Pages",
    prev: "Previous",
    next: "Next",
    disclaimer: "Test results need a doctor to read them. If you feel very unwell, see a doctor or call 112.",
    sample: "Sample",
    sampleBlood: "Blood",
    sampleUrine: "Urine",
    sampleStool: "Stool",
    sampleSwab: "Swab",
    sampleSaliva: "Saliva",
    sampleImaging: "Scan or X-ray",
    sampleOther: "Other",
    turnaround: "Report time",
    reportInHours: "Report in {n} hours",
    reportInDays: "Report in {n} days",
    homeCollection: "Home collection",
    homeYesFee: "Available · {fee} visit fee",
    homeYesFree: "Available · no visit fee",
    homeNo: "Lab visit only",
    labOnly: "Lab visit only",
    preparation: "Before the test",
    noPreparation: "No special preparation needed.",
    helpsWith: "Often asked for with:",
    price: "Price",
    payFirstNote: "You pay when you book. Cancel before the sample is taken for a refund as per the refund policy.",
    moreFromLab: "More from {lab}",
    addToCart: "Add to cart",
    inCart: "In cart",
    viewCart: "View cart",
    otherLabInCart: "Your cart has tests from {lab}. One order can have tests from one lab only.",
    replaceCart: "Start a new cart",
    keepCart: "Keep my cart",
    cartCount: "{count} in cart · {lab}",
    cartTitle: "Your lab test cart",
    cartIntro: "Choose how to give the sample, pick a time and pay to book.",
    cartEmpty: "Your cart is empty.",
    browseTests: "Browse lab tests",
    fromLab: "From {lab}",
    addMore: "Add more tests",
    removeTest: "Remove {name}",
    howSample: "How do you want to give the sample?",
    modeHome: "Home collection",
    modeHomeHint: "A lab staff member comes to your address.",
    modeHomeOff: "Not available for every test in this cart.",
    modeVisit: "Visit the lab",
    modeVisitHint: "Go to the lab at the time you pick.",
    address: "Address for collection",
    addressPlaceholder: "House or flat, street, area, landmark",
    pincode: "Pincode",
    check: "Check",
    pinHint: "We'll check the lab collects in your area.",
    pinOk: "The lab collects in this area.",
    pinNo: "The lab doesn't collect in this pincode. Choose a lab visit instead.",
    visitAt: "Visit {lab} at the time you choose.",
    contactPhone: "Phone for the lab (optional)",
    contactPhoneHint: "If different from your account",
    whenHome: "When should they come?",
    whenVisit: "When will you visit?",
    pickDay: "Pick a day",
    spotsLeft: "{n} left",
    noSlots: "No open times on this day. Try another day.",
    testsTotal: "Tests",
    collectionFee: "Home visit fee",
    payAndBook: "Pay {amount} and book",
    cancelNote: "Cancel any time before the sample is taken. The refund follows the visit refund policy.",
    errPickSlot: "Pick a time first.",
    errAddress: "Enter the full address for home collection.",
    errPincode: "Enter a 6-digit pincode.",
    errGeneric: "Something went wrong. Please try again.",
    suggestedBy: "Suggested by {doctor}",
    suggestionSomeGone: "{n} of the suggested tests aren't available any more.",
    suggestionBooked: "You've already booked these tests. See the order.",
    suggestionMissing: "We couldn't find this suggestion.",
    payLabTitle: "Pay for lab tests",
    payReachTitle: "Pay for sponsored views",
    payDone: "Payment received. Taking you to your order…",
    payOpen: "Open your order",
    myTitle: "Lab tests",
    myIntro: "Your lab test orders, their status and reports.",
    myEmpty: "No lab tests yet. Book one and it will show here.",
    bookTests: "Book lab tests",
    paidBanner: "Payment received. Your tests are booked.",
    progress: "Order progress",
    stPending: "Awaiting payment",
    stBooked: "Booked",
    stCollected: "Sample collected",
    stProcessing: "Processing",
    stReport: "Report ready",
    stCompleted: "Completed",
    stCancelled: "Cancelled",
    openReport: "Open your report",
    reportSaved: "Also saved in your health record.",
    testsHeading: "Tests",
    couponLine: "Coupon {code}",
    total: "Total",
    refunded: "Refunded",
    collectionAddress: "Collection address",
    labAddress: "Lab address",
    payNow: "Pay now",
    cancelOrder: "Cancel order",
    keepOrder: "Keep order",
    cancelRefund: "You'll get {percent}% back ({amount}).",
    cancelUnpaid: "Nothing has been paid, so nothing is charged.",
    portalTitle: "Lab test bookings",
    portalIntro: "Orders from patients. Move each one on as you go and upload the report as a PDF.",
    portalNotLab: "This clinic isn't a partner lab yet. Ask the platform team to turn on lab tests for it.",
    portalEmpty: "No orders here yet.",
    filterStatus: "Filter by status",
    actCollected: "Mark sample collected",
    actProcessing: "Mark processing",
    actComplete: "Mark completed",
    actUploadReport: "Upload report (PDF)",
    actReplaceReport: "Replace report",
    cancelReason: "Reason (the patient sees this)",
    cancelReasonHint: "e.g. no staff free in that area",
    cancelFullRefund: "Cancel with full refund",
    catalogueTitle: "Tests and settings",
    catalogueIntro: "Your tests and packages, home collection area and the times you take samples.",
    addTest: "Add a test",
    editTest: "Edit {name}",
    close: "Close",
    fName: "Name",
    fKind: "Type",
    fPrice: "Price (₹)",
    fPrepHint: "e.g. 10–12 hours fasting; water is fine",
    fDescription: "Short description",
    fIncludes: "Tests included (one per line)",
    fConcerns: "Health concerns (for browsing)",
    fHome: "Home collection available",
    fActive: "Listed for patients",
    save: "Save",
    saved: "Saved.",
    off: "Off",
    noTestsYet: "No tests yet. Add your first test or package.",
    homeSettings: "Home collection",
    pincodesLabel: "Pincodes you collect in",
    pincodesHint: "Separate with commas or spaces. Leave empty to offer lab visits only.",
    feeLabel: "Home visit fee (₹)",
    noticeLabel: "Booking notice",
    noticeNone: "No notice",
    noticeHours: "{n} hours before",
    windowsTitle: "Collection and visit times",
    windowsHint: "Weekly windows patients can book, with how many orders each can take.",
    windowsNone: "No times yet. Add one so patients can book.",
    winMode: "For",
    winDay: "Day",
    winCapacity: "Orders",
    winAdd: "Add a time",
    winRemove: "Remove this time",
    wdSun: "Sunday",
    wdMon: "Monday",
    wdTue: "Tuesday",
    wdWed: "Wednesday",
    wdThu: "Thursday",
    wdFri: "Friday",
    wdSat: "Saturday",
    suggestTitle: "Suggest lab tests",
    suggestIntro: "Pick tests from one partner lab. Your patient gets a link that opens a ready cart.",
    suggestVisit: "Visit",
    suggestLab: "Lab",
    suggestTests: "Tests",
    suggestFilter: "Filter tests",
    suggestNote: "Note for the patient (optional)",
    suggestNoteHint: "e.g. come fasting in the morning",
    suggestSend: "Send to patient ({n})",
    suggestSent: "Sent. The patient has the booking link.",
    suggestPickTests: "Pick at least one test.",
    suggestNoVisits: "Tests can be suggested after a confirmed or completed visit.",
    suggestNoLabs: "No partner labs are listing tests yet.",
    suggestBooked: "Booked",
    suggestWaiting: "Not booked yet",
    copyLink: "Copy link",
    embedTitle: "Booking widget",
    embedIntro: "Show your next open times on your own website. Patients pick a time there and finish booking on a secure page.",
    embedSnippet: "Code for your website",
    embedSnippetHint: "Paste this where the widget should appear.",
    embedNotApproved: "The widget shows times once your profile is approved.",
    copySnippet: "Copy code",
    copied: "Copied",
    embedPreview: "Preview",
    embedDomains: "Sites allowed to show it",
    embedDomainsHint: "Only these sites can show the widget. example.com also covers www.example.com; *.example.com covers every subdomain.",
    embedAddDomain: "Add site",
    embedRemove: "Remove {domain}",
    embedNoDomains: "No sites yet. Until you add one, the widget only works on this platform.",
    embedBadDomain: "Enter a site like example.com",
    embedNoSlots: "No open times in the next few days.",
    embedMoreTimes: "See all times",
    embedFooter: "Booking by {brand}",
    embedAnalytics: "Booked through your website",
    embedAnalyticsHint: "Last 14 days, from the booking widget.",
    sponsored: "Sponsored",
    sponsoredTitle: "Paid placement. It is shown higher, but ratings and reviews are never changed.",
    featured: "Featured",
    featuredTitle: "A promoted listing. It is shown higher, but ratings and reviews are never changed.",
    reachTitle: "Sponsored listing",
    reachIntro: "Buy a set of views at the top of search for your speciality and city. Always labelled Sponsored; it never changes ratings or reviews.",
    reachPaid: "Payment received. Your views start now.",
    reachDelivered: "Views delivered",
    reachRemaining: "Views left",
    reachClicks30: "Clicks (30 days)",
    reachCtr: "Click rate",
    reachChart: "Paid views, last 30 days",
    reachChartAlt: "{views} paid views in the last 30 days",
    reachSplit: "Sponsored {sponsored} · Featured {featured}",
    reachCampaigns: "Your packages",
    reachActive: "Running",
    reachDone: "Finished",
    reachEverywhere: "All cities and specialities",
    reachUntil: "until {date}",
    reachProgress: "{delivered} of {total} views · {clicks} clicks",
    reachBuy: "Buy views",
    reachBuyHint: "Pay once. Views are shown until they're used up or the package ends.",
    reachNotApproved: "You can buy views once your profile is approved.",
    reachViews: "{n} views",
    reachValidity: "{n} days",
    reachBuyCta: "Buy",
    reachNoPackages: "No packages on sale right now.",
    reachFairNote: "A view counts once per person per day. Bots and repeat views are never charged.",
    wellTitle: "Wellness reminders",
    wellIntro: "Gentle nudges to drink water, move and book your checkup. All off until you turn them on.",
    wellWater: "Drink water",
    wellWaterHint: "A reminder to have a glass of water.",
    wellMove: "Move and stretch",
    wellMoveHint: "A reminder to stand up and walk for a bit.",
    wellCheckup: "Checkup due",
    wellCheckupDue: "Next checkup due around {date}, from your last visit.",
    wellCheckupNoVisit: "We'll remind you once you have a completed visit.",
    wellCheckupEvery: "Checkup every",
    months: "{n} months",
    wellEvery: "Every",
    everyMin: "{n} minutes",
    everyHours: "{n} hours",
    wellDay: "Your day",
    wellDayHint: "Reminders only come between these times.",
    wellFrom: "From",
    wellTo: "To",
    wellQuiet: "Quiet hours",
    wellQuietHint: "No reminders in this window, e.g. lunch or a nap.",
    wellSave: "Save reminders",
    wellSaved: "Reminders saved.",
    wellPushNote: "Reminders come as phone notifications from the app.",
    wellPushLink: "Notification settings",
    navMyLabs: "Lab tests",
    navWellness: "Wellness reminders",
    navLabPortal: "Lab test bookings",
    navReach: "Sponsored listing",
    navWidget: "Booking widget",
  },
  /** Text the server sends: push reminders and emails. */
  privacyPage: {
    title: "Privacy",
    intro: "Your health data belongs to you. Ask for a copy, or ask us to erase it.",
    copyTitle: "Get a copy of my data",
    copyBody: "One file (JSON) with your details, family members, visits, prescriptions, readings, payments and invoices. We tell you in DoctorX when it is ready.",
    copyNot: "Not in the file: the reports you uploaded (open them in your health records), chat messages, and diary and programme entries.",
    copyAsk: "Ask for my copy",
    copyAsked: "Your copy is being prepared",
    copySent: "Request received. We will tell you in DoctorX when your copy is ready.",
    ready: "Ready. You can download it until {date}.",
    over: "This copy is no longer here. Ask for a new one if you need it.",
    download: "Download my copy",
    private: "The file has health details. Keep it in a safe place.",
    downloadFailed: "We could not download your copy. Please try again.",
    eraseTitle: "Erase my data",
    eraseBody: "Our team checks every request. When it is done you are signed out, and it cannot be undone. Please finish or cancel open visits, lab bookings and plans first.",
    eraseAsk: "Ask to erase my data",
    eraseAsked: "Erasure requested",
    eraseConfirmTitle: "Ask us to erase your data?",
    eraseConfirmBody: "Once it is done you can no longer sign in, and we cannot bring anything back.",
    eraseYes: "Yes, ask to erase",
    keepData: "Keep my data",
    eraseSent: "Request received. You will be signed out when it is done.",
    removed: "What we remove",
    removed1: "Your name, email, phone number, photo and sign-in",
    removed2: "Names and birth dates of family members, your ABHA number and insurance policy details",
    removed3: "Home addresses and phone numbers on visits, lab bookings and events",
    removed4: "Your emergency card, shared links, caregiver access, saved doctors and reminders",
    removed5: "Notices, emails and messages we sent you, and your newsletter",
    removed6: "Your medical travel plans, and data copies we prepared",
    kept: "What stays",
    kept1: "Medical records: visits, prescriptions, uploaded reports, test results and doctors' notes",
    kept2: "Payments, refunds and invoices, with the name on the invoice",
    kept3: "Reviews, questions and messages you wrote. Your account name is no longer shown with them",
    kept4: "A log of actions, needed for security",
    requests: "Your requests",
    none: "No requests yet.",
    typeExport: "Copy of my data",
    typeErasure: "Erase my data",
    received: "Received",
    working: "In progress",
    done: "Done",
    declined: "Declined",
    failed: "Could not finish",
    askedOn: "Asked on {date}",
    doneOn: "Done on {date}",
    declinedOn: "Declined on {date}",
    askAgain: "You can ask again at any time.",
    sendFailed: "We could not send your request. Please try again.",
    back: "Back to account",
  },
  tourism: {
    nav: "Travel for care",
    title: "Travel for care",
    intro: "Need treatment in another city or country? Tell us what you need and a coordinator helps you plan the trip.",
    homeHint: "Help with treatment away from home",
    about: "How it works",
    emptyTitle: "Plan a trip for treatment",
    emptyHint: "Send a short request. It takes about 3 minutes and you can change it later.",
    weDo: "What we do",
    do1: "A coordinator reads your request and contacts you.",
    do2: "We help you find verified doctors and clinics.",
    do3: "We help you plan appointments and travel dates.",
    weDont: "What we do not do",
    dont1: "We do not give medical advice.",
    dont2: "We do not sell flights, hotels or visas.",
    dont3: "We do not handle emergencies.",
    start: "Start a request",
    yourRequests: "Your requests",
    helping: "Trips you help with",
    careNotice: "DoctorX coordinates travel and appointments. The treating doctor decides on your care.",
    emergencyNotice: "Coordinators are not an emergency service. In an emergency in India, call 112. Elsewhere, call the local emergency number.",
    call112: "Call 112",
    received: "Received {date}",
    progress: "Progress",
    stepOf: "Step {n} of {total}",
    status: {
      SUBMITTED: "Received",
      TRIAGE: "Being reviewed",
      PROVIDER_MATCHING: "Finding doctors",
      OPTIONS_READY: "Options ready",
      CONFIRMED: "Plan confirmed",
      IN_PROGRESS: "Trip under way",
      CLOSED: "Finished",
      PAUSED: "Paused",
      CANCELLED: "Cancelled",
    },
    next: {
      SUBMITTED: "We will read your request and give it to a coordinator.",
      TRIAGE: "Your coordinator is reading your request and may contact you with questions.",
      PROVIDER_MATCHING: "We are looking for doctors and clinics that fit your request.",
      OPTIONS_READY: "Your coordinator will go through the options with you.",
      CONFIRMED: "Your coordinator will share the travel details with you.",
      IN_PROGRESS: "Ask your coordinator if you need help during the trip.",
      CLOSED: "This trip is finished.",
      PAUSED: "Resume the request when you are ready.",
      CANCELLED: "This request was cancelled. You can start a new one.",
    },
    newTitle: "New trip request",
    newHint: "A few short questions. Nothing is booked until you agree.",
    onlyPatientForm: "Only the patient can write or change a trip request. You are signed in as them, so the form is not shown.",
    editTitle: "Edit your request",
    step: {
      care: "Your treatment",
      trip: "Your trip",
      contact: "How to reach you",
      more: "Anything else we should know",
    },
    optional: "Optional",
    choose: "Choose",
    fTreatment: "What treatment are you looking for?",
    fTreatmentHint: "For example, knee replacement or dental implants",
    fCity: "In which city?",
    fCityHint: "Cities where DoctorX has verified doctors or clinics.",
    cityUnsure: "Not sure yet",
    fFrom: "Earliest travel date",
    fTo: "Latest travel date",
    fTravellers: "How many people will travel?",
    fTravellersHint: "Count yourself too.",
    fLanguage: "Language you prefer",
    fCountry: "Home country",
    contactHint: "Give a phone number or an email address, or both. Your coordinator uses them for this request only.",
    fPhone: "Phone number",
    fPhoneHint: "With the country code, for example +971 50 123 4567",
    fEmail: "Email address",
    fSummary: "About your health",
    fSummaryHint: "Share only what you are comfortable sharing.",
    fNeeds: "Accessibility needs",
    fNeedsHint: "For example, a wheelchair or help on stairs",
    close: "Close",
    back: "Back",
    continue: "Next",
    send: "Send request",
    saving: "Saving...",
    save: "Save",
    eTreatment: "Tell us the treatment you are looking for.",
    eCity: "Choose a city, or \"Not sure yet\".",
    eDatePast: "Choose today or a later date.",
    eDateOrder: "The latest date must be on or after the earliest date.",
    ePhone: "Enter the number with its country code, for example +971 50 123 4567.",
    eEmail: "Enter a valid email address.",
    eContact: "Add a phone number or an email address, so we can reach you.",
    eGeneric: "Something went wrong. Please try again.",
    eRate: "Too many tries. Please wait an hour and try again.",
    eChanged: "This request has changed. The page now shows the latest version.",
    eRefundChanged: "The amount you get back has changed. Nothing was cancelled. Please check the new amount and decide again.",
    eCheck: "Please check the details and try again.",
    eTooManyCases: "You have 3 open requests. Finish or cancel one to start another.",
    eCityClosed: "New requests for this city are not open yet. Choose another city, or \"Not sure yet\" and a coordinator will help you.",
    intakeFull: "We are helping as many patients as we can right now, so we cannot take a new request today. Please try again in a few days. Doctors and lab tests can be booked as usual.",
    eTooManyHelpers: "A trip can have up to 5 helpers.",
    eTooManyLinks: "You can have up to 5 open links. Withdraw one first.",
    eIndianMobile: "Enter a 10-digit Indian mobile number.",
    nextStep: "Next step",
    details: "Details",
    edit: "Edit",
    timeline: "Timeline",
    coordinator: "Your coordinator",
    noCoordinator: "Not assigned yet",
    dTreatment: "Treatment",
    dCity: "City",
    dDates: "Travel dates",
    dTravellers: "Travellers",
    dLanguage: "Language",
    dCountry: "Home country",
    dHealth: "Health",
    notGiven: "Not given",
    fromDate: "From {date}",
    untilDate: "Until {date}",
    reason: "Reason",
    helpingTitle: "A trip you help with",
    memberIntro: "You are helping with this trip. You see the travel plan, not the health details.",
    memberHealth: "You are helping with this trip. The patient also shares the health details with you.",
    pause: "Pause",
    pauseTitle: "Pause this request?",
    pauseBody: "Your coordinator stops working on it until you resume.",
    resume: "Resume",
    resumeTitle: "Resume this request?",
    resumeBody: "Your coordinator starts working on it again.",
    cancel: "Cancel request",
    cancelTitle: "Cancel this request?",
    cancelBody: "This cannot be undone. You can start a new request later.",
    keepIt: "Keep it",
    consent: {
      title: "Shared records",
      hint: "Only who you choose, only the records you pick, only until the date you set.",
      empty: "You have not shared any records for this trip.",
      add: "Share records",
      who: "Who should see them?",
      doctor: "One doctor",
      clinic: "One clinic",
      search: "Search by name",
      searchHint: "Only verified doctors and clinics are listed.",
      noMatch: "No verified match for this name.",
      change: "Change",
      verifiedDoctors: "Verified doctors: {count}",
      which: "Which records?",
      whichHint: "Tick each record yourself. Family members' records are not listed.",
      noRecords: "Your health record has no files yet.",
      addFile: "Add a file to your health record",
      what: "What for?",
      until: "Until when?",
      days: "{n} days",
      review: "What you agree to",
      textDoctor: "{name} can open the records below. Nobody else at their clinic can.",
      textClinic: "All verified doctors at {name} can open the records below, also doctors who join later. The clinic's owner and staff cannot.",
      textRecords: "These records and no others:",
      textPurpose: "What for: {purpose}.",
      textUntil: "Until the end of {date} (India time).",
      textStop: "You can stop sharing at any time. What was already seen or downloaded cannot be taken back.",
      agree: "I agree to share these records.",
      submit: "Share these records",
      done: "The records are shared.",
      onHold: "Nobody can open these now, because the request is closed or travel for care is switched off.",
      opened: "{name} opened it: {date}",
      moreOpenings: "Earlier openings: {n}",
      notOpened: "Not opened yet",
      deleted: "These records are no longer in your health record, so nobody can open them.",
      stop: "Stop sharing",
      stopTitle: "Stop sharing with {name}?",
      stopBody: "This consent ends at once. What was already seen or downloaded cannot be taken back.",
      count: "Records: {count}",
      past: "Ended or stopped",
      liveTitle: "Records you share for travel care",
      liveHint: "You can stop any of these at any time.",
      staffTitle: "Record sharing",
      staffHint: "The patient decides. You cannot open the records.",
      staffNone: "The patient has not shared any records.",
      docNav: "Shared for travel care",
      docIntro: "Records that patients planning treatment away from home chose to show you.",
      docNeutral: "Looking at these records is not a consultation, and you do not have to reply. The patient sees when you open a file.",
      docEmpty: "Nothing is shared with you right now.",
      via: "Shared with {name}",
      openFile: "Open file",
      aDoctor: "A doctor",
      tooMany: "You already share records in 10 ways on this request. Stop one first.",
      already: "You already share these records with them. To change the end date, stop that first.",
      purpose: {
        treatment_options: "Suggesting treatment options",
        treatment_planning: "Planning the treatment",
        follow_up: "Follow-up after treatment",
      },
      state: {
        active: "Active",
        on_hold: "On hold",
        ended: "Ended",
        stopped: "Stopped",
      },
    },
    partner: {
      type: {
        TRAVEL_AGENT: "Travel agent",
        HOTEL: "Hotel or guest house",
        TRANSPORT: "Transport",
        LOCAL_HELPER: "Local helper",
        INTERPRETER: "Interpreter",
      },
      state: {
        DRAFT: "Not sent yet",
        SUBMITTED: "Being reviewed",
        APPROVED: "Approved",
        REFUSED: "Not approved",
        SUSPENDED: "Suspended",
      },
      docKind: {
        registration: "Business registration",
        licence: "Licence",
        identity: "Identity document",
        other: "Other",
      },
      progress: {
        CONFIRMED: "Confirmed",
        IN_PROGRESS: "In progress",
        DONE: "Done",
        CANNOT: "Not possible",
      },
      nav: "Travel partner",
      navRequests: "Requests",
      navBusiness: "My business",
      applyTitle: "Do you run a travel business?",
      applyHint: "Offer rooms, transport, interpreting or help to people who travel for care.",
      apply: "Apply as a partner",
      bizTitle: "Your travel business",
      bizIntro: "Apply for one business. DoctorX checks it before you get any requests.",
      fType: "What do you offer?",
      fName: "Name of the business",
      fContact: "Contact person",
      fCities: "Cities you serve",
      fLanguages: "Languages you speak",
      fAbout: "Short description",
      fRegistration: "Registration or licence number",
      checkedHint: "The kind, name and registration were checked and stay as they are.",
      closedType: "We do not take applications of this kind right now.",
      docs: "Proof documents",
      docsHint: "PDF, JPG or PNG, up to 5 MB each, at most 6. Only you and DoctorX admins can open them.",
      fDoc: "What is the document?",
      addDoc: "Add a document",
      download: "Download",
      noDocs: "No documents yet.",
      submit: "Send for review",
      submitHint: "You cannot change it while it is being reviewed.",
      needDoc: "Add at least one document first.",
      waiting: "We are checking your application. You get a message when it is decided.",
      approvedHint: "Requests can reach you now. The patient always decides what you see.",
      refusedHint: "You can change it and send it again.",
      suspendedHint: "You cannot see or answer requests at the moment.",
      takeBackApp: "Take back to edit",
      deleteApp: "Delete application",
      deleteTitle: "Delete this application?",
      deleteBody: "Your details and documents are deleted.",
      saved: "Saved.",
      eFile: "Choose a PDF, JPG or PNG file.",
      eBig: "The file is too large. It can be up to 5 MB.",
      eDocs: "You can add up to 6 documents.",
      eSubmissions: "You have sent it 5 times. Please contact support.",
      eAdmin: "An admin account cannot be a travel partner.",
      intro: "Patients who travel for care ask what you can offer.",
      neutral: "You see only what the patient agreed to show. The patient pays you directly. DoctorX takes no payment and is not part of the contract.",
      service: "Service",
      giveQuote: "Give a quote",
      yourQuote: "Your quote",
      sendQuote: "Send quote",
      total: "Total price",
      from: "From",
      to: "To",
      cancellation: "Cancellation terms",
      withdrawTitle: "Take your quote back?",
      choseYou: "The patient chose your quote. Confirm it with your own booking reference.",
      phone: "Patient's phone number",
      noPhone: "The patient has not shared a phone number.",
      doConfirm: "Confirm booking",
      bookingRef: "Booking reference",
      doStart: "Mark as started",
      doDone: "Mark as done",
      doCannot: "We cannot do it",
      cannotWhy: "Why not? The patient reads this.",
      pastHint: "Only what you wrote yourself. Nothing from the patient.",
      title: "Travel partners",
      hint: "Nothing goes to a hotel, driver or other partner until you agree.",
      textTo: "This text goes to {name} and nobody else.",
      textOnly: "They see only this text, what you tick below and your answers to their questions.",
      textNot: "DoctorX does not add your treatment, health records, doctors, hospital, name, phone or email.",
      textUntil: "They can see it until {date} at the latest.",
      textStop: "You can take it back at any time. What they already read cannot be undone.",
      addNeeds: "Also tell them my accessibility needs: {needs}",
      agree: "I agree to send this text to {name}.",
      compare: "Compare the quotes",
      compareHint: "DoctorX takes no payment. You pay the partner directly, on their terms.",
      refuseTitle: "Say no to this quote?",
      quoteReceived: "Quote received",
      quoteSent: "Quote sent",
      chosenHint: "Waiting for them to confirm.",
      phoneShare: "Let them call you",
      phoneTo: "{name} can see your phone number {phone}.",
      phoneEnds: "They stop seeing it when the work is done, or when this request or the trip ends.",
      phoneStop: "You can stop it at any time. They may have noted the number.",
      phoneAgree: "I agree to share my phone number with {name}.",
      phoneDo: "Share my number",
      phoneOff: "Stop sharing the number",
      phoneMissing: "To let them call you, first add a phone number to your trip request.",
      phoneStaff: "Phone number shared",
      anyCity: "All cities",
      anyLanguage: "Any language",
      noMatch: "No approved partner matches.",
      writeHint: "Do not write the treatment, hospital, doctor or the patient's name. Give an area instead, for example \"near the city centre\".",
      ePrivate: "The message names the patient, the treatment, a contact or a provider. Take that out.",
      eMax: "10 requests are already open. Take one back first.",
      statusFirst: "To write to partners, first set the status to \"{status}\".",
      reviewIntro: "Check who they are before requests can reach them. The files are not scanned for viruses, so open them with care.",
      noneHere: "Nothing here.",
      approve: "Approve",
      doRefuse: "Refuse",
      suspend: "Suspend",
      reinstate: "Reinstate",
      reasonHint: "Reason. The applicant reads it.",
      suspendTitle: "Suspend {name}?",
      suspendBody: "They lose access to all requests and phone numbers at once.",
      appliedBy: "Applied by {name}",
    },
    plan: {
      type: {
        TRAVEL: "Flight or train",
        STAY: "Stay",
        TRANSPORT: "Transport",
        APPOINTMENT: "Appointment",
        HELPER: "Interpreter or helper",
        OTHER: "Other",
      },
      status: {
        PLANNED: "Planned",
        CONFIRMED: "Confirmed",
        DONE: "Done",
        CANCELLED: "Cancelled",
      },
      title: "Trip plan",
      hint: "Each time is the local time of its place.",
      empty: "Nothing planned yet.",
      add: "Add to the plan",
      printView: "Print view",
      print: "Print",
      fType: "What is it?",
      fTitle: "Title",
      fPlace: "Place",
      fStatus: "Status",
      start: "Start",
      end: "End",
      addEnd: "Add an end",
      removeEnd: "Remove the end",
      date: "Date",
      time: "Time",
      zone: "Time zone",
      service: "From a travel partner",
      none: "None",
      helperHint: "Helpers see the title and the place. They do not see notes or what an appointment is for, unless they may see health details.",
      twice: "The clocks show this time twice that day. Which one?",
      first: "The first",
      second: "The second",
      eSkipped: "The clocks skip this time that day. Choose another time.",
      eEnd: "The end is before the start.",
      eMax: "A trip plan can have 80 entries.",
      overlap: "Same time as another entry",
      live: "DoctorX booking",
      removeTitle: "Remove this from the plan?",
      removeBody: "Nothing is cancelled with the partner or provider.",
      serviceGone: "This service is no longer arranged.",
    },
    fee: {
      title: "Coordination fee",
      textWhat: "This fee is for the coordinator's work: finding care, travel help and your trip plan. Treatment, travel and stay are not part of it.",
      textChoice: "Paying is your choice. Your request goes on in the same way if you do not pay.",
      refundTitle: "If you cancel, you get back:",
      stageNew: "Before a coordinator starts",
      stagePlanning: "Before your plan is confirmed",
      stageConfirmed: "After your plan is confirmed",
      textTeam: "If our team cancels your request, you get the whole fee back.",
      textClosed: "When the trip is finished and closed, nothing is paid back.",
      agree: "I agree to the fee and these refund rules.",
      price: "Fee",
      gst: "GST {rate}%",
      pay: "Pay {amount}",
      paidOn: "Paid on {date}",
      receipt: "Invoice",
      back: "Paid back",
      notPaid: "Not paid",
      staffHint: "Paying is the patient's choice. Do not hold back any work for it.",
      cancelBack: "You get {amount} of the coordination fee back.",
      cancelNone: "You get nothing of the coordination fee back at this stage.",
      deskCancelBack: "The patient gets {amount} of the coordination fee back.",
      status: {
        PAID: "Paid",
        REFUND_ON_WAY: "Refund on its way",
        REFUND_CHECK: "We are checking your refund",
        PARTLY_REFUNDED: "Partly refunded",
        REFUNDED: "Refunded",
      },
    },
    req: {
      title: "Requests to providers",
      hint: "Nothing goes to a doctor, clinic or lab until you agree.",
      empty: "No requests yet. Your coordinator writes them, and you decide what is sent.",
      clinic: "Clinic or hospital",
      doctor: "Doctor",
      lab: "Lab",
      toRead: "Read this before it is sent",
      willSee: "What they will see",
      reference: "Reference",
      message: "Message",
      textDoctor: "This text goes to {name} and nobody else.",
      textClinic: "This text goes to {name}. The owner and the staff who manage bookings there can read it.",
      textOnly: "It can say something about your health. They see only this text and your answers to their questions.",
      textNot: "DoctorX does not add your name, phone, email, helpers or health records.",
      textUntil: "They can see it until {date} at the latest.",
      textStop: "You can take it back at any time. What they already read cannot be undone.",
      agree: "I agree to send this text to {name}.",
      send: "Send it",
      dontSend: "Do not send",
      recordsAsk: "They may also need health records. You decide whether to share any, and which.",
      recordsShared: "Records shared",
      recordsNotYet: "Records not shared",
      asks: "{name} asks",
      question: "Question",
      answer: "Answer",
      answerHint: "Your answer goes to them exactly as you write it.",
      sendAnswer: "Send answer",
      compare: "Compare the estimates",
      compareHint: "Choosing does not book, confirm or charge anything. You pay the provider directly.",
      estimate: "Estimate from the provider",
      service: "Treatment or service",
      price: "Estimated price",
      included: "Included",
      notIncluded: "Not included",
      earliest: "Earliest date",
      stay: "Expected stay in days",
      validUntil: "Valid until",
      note: "Note",
      choose: "Choose",
      refuse: "No, thanks",
      refuseTitle: "Say no to this estimate?",
      refuseBody: "The request to them ends. Your coordinator can ask them again later.",
      chosen: "You chose {name}",
      chosenHint: "Nothing is booked yet. Book on their normal page, then add the booking here.",
      undo: "Take my choice back",
      expired: "No longer valid",
      unavailable: "They are not available on DoctorX right now.",
      takeBackTitle: "Take back the request to {name}?",
      takeBackBody: "They stop seeing it at once. Bookings stay as they are.",
      past: "Earlier requests",
      bookWith: "Book",
      bookDoctor: "Which doctor?",
      bookTest: "Which test?",
      noPages: "Online booking is not open with them right now. Please contact them directly.",
      addBooking: "Already booked? Add your booking",
      noBookings: "You have no upcoming booking with them yet.",
      add: "Add",
      bookings: "Bookings for this trip",
      bookingsHint: "Always shows how the booking stands now.",
      noLinks: "No booking added yet.",
      remove: "Remove",
      removeTitle: "Remove this booking from the trip?",
      removeBody: "The booking itself is not cancelled.",
      openBooking: "Open booking",
      write: "Write a request",
      staffHint: "The patient reads each request first and decides whether it is sent.",
      staffEmpty: "No requests yet.",
      statusFirst: "To write to providers, first set the status to \"{status}\".",
      who: "Who do you want to ask?",
      searchHint: "Only verified doctors, clinics and partner labs are listed.",
      writeHint: "Leave out the patient's name and contact details.",
      addDates: "Include the travel dates",
      addLanguage: "Include the preferred language",
      needRecords: "They will need health records. The patient shares them, or not.",
      askPatient: "Show it to the patient",
      asked: "The patient can read it now. It is not sent yet.",
      eAsked: "There is already an open request to them. Take it back first.",
      eMax: "8 requests are already open. Take one back first.",
      eExpired: "This estimate is no longer valid. Ask for a new one.",
      eChosen: "You already chose an estimate. Take that choice back first.",
      eLinked: "This booking is already on another trip request.",
      eBooking: "Choose one of your upcoming bookings with them.",
      eQuestions: "You can ask up to 5 questions.",
      nav: "Travel care requests",
      intro: "Patients planning treatment away from home ask what you can offer.",
      neutral: "You do not have to reply. Your answer is an estimate, not a diagnosis or a consultation, and it books nothing. The patient pays you directly.",
      none: "No requests right now.",
      untitled: "Request",
      seeUntil: "You can see this until {date}.",
      yourEstimate: "Your estimate",
      giveEstimate: "Give an estimate",
      sendEstimate: "Send estimate",
      withdrawTitle: "Take your estimate back?",
      withdrawBody: "The patient no longer sees it. The request stays open for a new one.",
      ask: "Ask a question",
      askHint: "The patient and their coordinator read it.",
      sendQuestion: "Send question",
      noAnswer: "No answer yet",
      decline: "Decline",
      declineTitle: "Decline this request?",
      declineBody: "It leaves your list, and the patient is told.",
      choseYou: "The patient chose your estimate. It is not a booking: they book on your normal page if they want to go ahead.",
      minPrice: "Lowest price",
      maxPrice: "Highest price",
      optional: "optional",
      seeRecords: "Open the shared records",
      sent: "Sent to the patient.",
      eGone: "This request is no longer available.",
      status: {
        AWAITING_APPROVAL: "Not sent yet",
        REFUSED: "Not sent",
        SENT: "Waiting for a reply",
        QUESTION: "Question to answer",
        OPTION: "Estimate received",
        CHOSEN: "Chosen",
        NOT_CHOSEN: "Not chosen",
        DECLINED: "Declined by them",
        WITHDRAWN: "Taken back",
        CLOSED: "Closed",
        over: "Time is over",
        answering: "Your answer is waited for",
        asked: "You asked a question",
        answered: "Estimate sent",
      },
      visit: {
        HELD: "Being booked",
        PENDING_CONFIRMATION: "Waiting for confirmation",
        CONFIRMED: "Confirmed",
        CHECKED_IN: "At the clinic",
        IN_CONSULTATION: "With the doctor",
        CANCELLED: "Cancelled",
        EXPIRED: "Not confirmed in time",
        COMPLETED: "Completed",
        NO_SHOW: "Missed",
      },
    },
    event: {
      created: "Request sent",
      status_changed: "Status: {status}",
      coordinator_assigned: "Coordinator changed",
      member_invited: "Invitation sent to a phone number",
      member_accepted: "A helper joined",
      member_declined: "An invitation was declined",
      member_removed: "A helper was removed",
      member_access_changed: "What a helper can see was changed",
      invite_link_created: "Invitation link created",
      invite_link_withdrawn: "Invitation link withdrawn",
      details_updated: "Details updated",
      next_step_updated: "Next step updated",
      urgent_changed: "Urgent mark changed",
      note_added: "Staff note added",
      consent_granted: "Records shared with a doctor or clinic",
      consent_revoked: "Record sharing stopped",
      record_opened: "{name} opened a shared record",
      request_created: "Request to a provider written",
      request_approved: "Request sent to a provider",
      request_refused: "Request not sent",
      request_withdrawn: "Request taken back",
      request_taken_back: "Request taken back",
      requests_closed: "Open requests to providers closed",
      request_asked: "A provider asked a question",
      request_answered: "Question answered",
      request_declined: "A provider declined",
      option_sent: "Estimate received",
      option_changed: "Estimate changed",
      option_withdrawn: "Estimate taken back by the provider",
      option_chosen: "Estimate chosen",
      option_refused: "Estimate not chosen",
      option_unchosen: "Choice taken back",
      booking_linked: "Booking added",
      booking_unlinked: "Booking removed from the trip",
      partner_created: "Request to a travel partner written",
      partner_approved: "Request sent to a travel partner",
      partner_refused: "Travel request not sent",
      partner_withdrawn: "Travel request taken back",
      partner_taken_back: "Travel request taken back",
      partner_requests_closed: "Open requests to travel partners closed",
      partner_asked: "A travel partner asked a question",
      partner_answered: "Question of a travel partner answered",
      partner_declined: "A travel partner declined",
      partner_quote_sent: "Quote received",
      partner_quote_changed: "Quote changed",
      partner_quote_withdrawn: "Quote taken back by the partner",
      partner_quote_chosen: "Quote chosen",
      partner_quote_refused: "Quote not chosen",
      partner_phone_shared: "Phone number shared with a travel partner",
      partner_phone_stopped: "Phone number no longer shared",
      partner_progress: "A travel partner updated their service",
      itinerary_added: "Added to the trip plan",
      itinerary_changed: "Trip plan changed",
      itinerary_removed: "Removed from the trip plan",
      fee_paid: "Coordination fee paid",
      fee_refunded: "Coordination fee refund sent",
      fee_refund_failed: "Coordination fee refund did not go through",
      details_erased: "Details erased",
    },
    byYou: "You",
    byTeam: "DoctorX team",
    staffOnly: "Staff only",
    role: {
      COMPANION: "Travel companion",
      CAREGIVER: "Caregiver",
    },
    helpers: "People who help you",
    helpersHint: "They see the travel plan. You decide who also sees your health details.",
    noHelpers: "Nobody yet.",
    joined: "joined {date}",
    removedOn: "removed {date}",
    remove: "Remove",
    removeTitle: "Remove {name}?",
    removeBody: "They lose access to this request at once.",
    shareHealth: "Can see my health details",
    addHelper: "Add someone",
    byLink: "With a link",
    byPhone: "By phone number",
    helperRole: "What they are to you",
    linkHint: "For anyone, also outside India. The link works once and for 7 days.",
    createLink: "Create link",
    copyLink: "Copy link",
    copied: "Copied",
    linkOnce: "Send this to one person only. It works until {date}, and we cannot show it again.",
    openLinks: "Open links",
    withdraw: "Withdraw",
    indianMobile: "Indian mobile number of someone who uses DoctorX",
    sendInvite: "Send invitation",
    takeBack: "Take it back",
    phoneSent: "If this number has a DoctorX account, the invitation is waiting there.",
    phoneWithdrawn: "If this number had an open invitation, it is withdrawn.",
    invitations: "Invitations for you",
    inviteFrom: "{name} asks you to help with a trip",
    seesHealth: "You will see the travel plan and the health details.",
    seesTravel: "You will see the travel plan, not the health details.",
    accept: "Accept",
    decline: "Decline",
    retry: "Try again",
    offTitle: "This page is not available",
    offBody: "Please try again later, or go to the home page.",
    goHome: "Go to the home page",
    inviteTitle: "Help with a trip",
    inviteBody: "Someone invited you to help with a trip. Sign in to see who.",
    checking: "Checking the invitation...",
    signIn: "Sign in",
    register: "Create an account",
    inviteSee: "You will see the travel plan.",
    inviteHealth: "You see health details only if they allow it later.",
    notNow: "Not now",
    goneTitle: "This link does not work",
    goneBody: "It was already used, withdrawn or is too old. Ask the person who sent it for a new one.",
    ownTitle: "This is your own link",
    ownBody: "Send it to the person who will help you.",
    deskNavGroup: "Desk",
    deskNav: "Trip cases",
    deskIntroOps: "All trip requests. Give new ones to a coordinator.",
    deskIntro: "The trip requests assigned to you.",
    deskOffTitle: "Nothing to do here at the moment",
    deskOffBody: "The trip desk is switched off. Your account page still works.",
    view: {
      unassigned: "Needs a coordinator",
      mine: "Mine",
      urgent: "Urgent",
      overdue: "Overdue",
      open: "Open",
      closed: "Closed",
    },
    searchLabel: "Search by reference",
    search: "Search",
    searchFor: "Results for \"{q}\"",
    clear: "Clear",
    noCases: "No cases here",
    noCasesHint: "Try another tab, or clear the search.",
    more: "Show more",
    needsReassignment: "Needs a new coordinator",
    moveTo: "Move the case",
    moveHint: "The patient sees the new status.",
    moveTitle: "Set the case to \"{status}\"?",
    endBody: "This cannot be undone.",
    reasonLabel: "Reason (the patient sees it)",
    nextStepHint: "The patient sees this text and date.",
    due: "Due date",
    markUrgent: "Mark as urgent",
    coordinatorStaff: "Coordinator",
    openCount: "{count} open",
    assign: "Assign",
    notes: "Staff notes",
    notesHint: "The patient and helpers do not see these. If the patient asks for a copy of their data, the notes are in it.",
    newNote: "New note",
    addNote: "Add note",
    noNotes: "No notes yet.",
    erased: "Erased",
    helpersStaff: "Helpers",
    member: {
      INVITED: "Invited",
      ACCEPTED: "Active",
      DECLINED: "Declined",
      REMOVED: "Removed",
    },
    unverified: "Typed by the patient. Phone and email are not verified.",
  },
  server: {
    wellWaterTitle: "Time for a glass of water",
    wellWaterBody: "A few sips now keeps you fresh through the day.",
    wellMoveTitle: "Time to stretch",
    wellMoveBody: "Stand up, roll your shoulders and walk for two minutes.",
    wellCheckupTitle: "Your checkup is due",
    wellCheckupBody: "It's been a while since your last visit. Book a checkup when it suits you.",
    reachSubject: "Your listing reach for {month}",
    reachHello: "Hello {name},",
    reachSponsored: "Sponsored: {views} views, {visits} profile visits",
    reachFeatured: "Featured: {views} views, {visits} profile visits",
    reachPackages: "Your packages:",
    reachPackage: "{name}: {delivered} of {purchased} views delivered",
    reachPackageDone: "{name}: {delivered} of {purchased} views delivered (finished)",
    reachNote: "Views are counted once per person per day, and visits from search robots are left out.",
    reachMore: "See more: {url}",
    reachInboxTitle: "Listing reach for {month}",
    reachInboxBody: "{views} views, {visits} profile visits.",
    tourismCoordinatorTitle: "You have a coordinator",
    tourismCoordinatorBody: "A coordinator now looks after your request {reference}.",
    tourismAssignedTitle: "A case was assigned to you",
    tourismAssignedBody: "Open case {reference} at your desk.",
    tourismStatusTitle: "Request {reference} was updated",
    tourismStatusBody: "Open it to see the new status.",
    tourismJoinedTitle: "Your invitation was accepted",
    tourismJoinedBody: "Someone now helps with request {reference}. You decide what they can see.",
    tourismSharedTitle: "Records were shared with you",
    tourismSharedBody: "A patient chose to show you some records. You do not have to reply.",
    tourismApproveTitle: "Something needs your answer",
    tourismApproveBody: "Read a request on {reference} and decide whether it is sent.",
    tourismAnswerTitle: "A provider has answered",
    tourismAnswerBody: "Open {reference} to see it.",
    tourismChoiceTitle: "The patient has decided",
    tourismChoiceBody: "Something changed on {reference}.",
    tourismRequestTitle: "A travel care request is waiting",
    tourismRequestBody: "A patient asks what you can offer. You do not have to reply.",
    tourismPartnerAskTitle: "A travel request is waiting",
    tourismPartnerAskBody: "Someone asks what you can offer. You do not have to reply.",
    tourismPartnerNewsTitle: "A travel request has changed",
    tourismPartnerNewsBody: "Open your requests to see it.",
    tourismPartnerReviewTitle: "News about your travel business",
    tourismPartnerReviewBody: "Open your business page to read the decision.",
    tourismSharingTitle: "Sharing has changed",
    tourismFeePaidTitle: "We received your coordination fee",
    tourismFeeStaffTitle: "Coordination fee paid",
    tourismFeeRefundTitle: "Your refund is on its way",
    tourismFeeRefundBody: "The coordination fee refund for {reference} was sent.",
    tourismFeeCheckTitle: "A refund needs a check",
    tourismFeeCheckBody: "A coordination fee refund did not go through. Open payments to see it.",
    tourismEndedTitle: "Request {reference} has ended",
    tourismBookingTitle: "A booking has changed",
    tourismPlanTitle: "The trip plan has changed",
    tourismWaitingTitle: "Something still needs your answer",
    tourismWaitingBody: "Open {reference} when you have a moment.",
    tourismLateTitle: "Still waiting for an answer",
    tourismNextTitle: "A next step is due",
    tourismSoonTitle: "The trip is coming up",
    tourismSoonBody: "Open {reference} to check the plan.",
    tourismDayTitle: "Coming up in the trip plan",
    tourismAfterTitle: "How did the trip go?",
    tourismAfterBody: "Open {reference} to see if anything is left to do.",
    tourismDueTitle: "A travel request still waits for you",
    tourismDueBody: "Please answer, or say that you cannot help.",
    tourismApplicationTitle: "A travel partner application is waiting",
    tourismApplicationBody: "Open travel partners to check it.",
    privacyRequestTitle: "A privacy request is waiting",
    privacyRequestBody: "Open privacy requests to handle it.",
    dataCopyReadyTitle: "Your data copy is ready",
    dataCopyReadyBody: "Open Privacy to download it within 7 days.",
    privacyDeclinedTitle: "An answer to your privacy request",
    privacyDeclinedBody: "Open Privacy to read it.",
  },
  activity: {
    title: "Activity",
    hint: "Steps and workouts, next to your readings.",
    me: "Me",
    forWhom: "For",
    lastDays: "{n} days",
    stepsToday: "Steps today",
    avgSteps: "Average steps a day",
    activeMinutes: "Active minutes",
    activeDays: "Active days",
    ofDays: "of {n} days",
    compared: "{change} vs the {n} days before",
    addDay: "Add a day",
    addWorkout: "Add a workout",
    date: "Date",
    steps: "Steps",
    distance: "Distance (km)",
    calories: "Calories burned",
    workout: "Workout",
    minutes: "Minutes",
    effort: "How hard",
    easy: "Easy",
    medium: "Medium",
    hard: "Hard",
    save: "Save",
    saved: "Saved.",
    failed: "Could not save. Please try again.",
    noDays: "Nothing for these days yet. Add today's steps to start.",
    noWorkouts: "No workouts in these days.",
    readings: "Your readings",
    noReadings: "No readings in these days.",
    goals: "Activity goals",
    startGoal: "Start this goal",
    goalSteps: "{n} steps a day",
    goalActive: "{n} active minutes a week",
    goalWhy: "Picked from your last two weeks. Start small.",
    allGoals: "See all goals",
    daysList: "Days",
    workoutsList: "Workouts",
    remove: "Remove",
    removeAsk: "Remove this entry?",
    goalLine: "Goal {n}",
    note: "This page is your own record, not a medical check. If you feel unwell, talk to your doctor.",
    phone: "Phone health app",
    phoneIntro: "Steps, workouts and sleep that your phone or watch already counts can come here by themselves. DoctorX only reads them.",
    phoneOpenApp: "To connect, open Activity in the DoctorX app on your phone.",
    phoneConnect: "Connect",
    phoneReads: "What DoctorX may read",
    phoneUpdated: "Updated {when}",
    phoneNotYet: "Not updated yet",
    phoneUpdate: "Update now",
    phoneStop: "Disconnect",
    phoneStopAsk: "Disconnect your phone? What is already here stays.",
    phoneDelete: "Delete synced data",
    phoneDeleteAsk: "Delete everything your phone sent to DoctorX? What you typed stays.",
    fromPhone: "From your phone",
    phoneNone: "DoctorX cannot read health data on this phone.",
    phoneInstall: "Install or update Health Connect",
    phoneDenied: "Nothing was allowed. You can allow it in your phone's health app settings.",
    phoneOther: "Another phone is connected.",
    heart: "Heart rate",
    resting: "Resting heart rate",
    sleep: "Sleep",
    highest: "Highest",
    lowest: "Lowest",
    hours: "hours",
    share: "Share with your doctors",
    shareIntro: "A doctor you turn on sees a short weekly summary: steps, active days, resting heart rate, sleep and readings outside your targets. Nobody watches it all day. In an emergency, call 112.",
    shareNone: "Doctors you have booked will show here.",
    targetFrom: "Target from {name}",
    targetRemove: "Remove target",
    targetRemoveAsk: "Remove this target from your page?",
    restingUp: "Your resting heart rate is higher than usual this week. Tell your doctor if you feel unwell.",
    bpTop: "Top number",
    bpBottom: "Bottom number",
    w_walk: "Walk",
    w_run: "Run",
    w_cycle: "Cycle",
    w_yoga: "Yoga",
    w_gym: "Gym",
    w_swim: "Swim",
    w_dance: "Dance",
    w_sport: "Sport",
  },
};
