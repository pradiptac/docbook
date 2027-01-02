import { SignInPrompt } from "@/components/sign-in-prompt";
import { useEffect, useState } from "react";
import { ScrollView, Text, View } from "react-native";
import { router } from "expo-router";
import Constants from "expo-constants";
import { Button, ChipRow, ListRow, Muted, RowGroup, type IconName } from "@/components/ui";
import { TourismMenu } from "@/components/tourism-menu";
import { api } from "@/lib/api";
import { useT } from "@/lib/i18n/locale";
import { useSession } from "@/lib/session";
import { useSimpleMode } from "@/lib/simple-mode";
import { colors } from "@/lib/theme";
import { webScreenHref } from "@/lib/web-session";
import { WORKSPACE_HOME, WORKSPACE_LABELS, useWorkspace, type Workspace } from "@/lib/workspace";

type Item = { title: string; icon: IconName; href?: string; web?: string; subtitle?: string; ownerOnly?: boolean };
type Section = { title: string; items: Item[] };

/** Plan H4: the short patient menu in Simple mode, the same pages as on the web. */
const SIMPLE_PATIENT: Section[] = [
  {
    title: "Your care",
    items: [
      { title: "Medicines", icon: "medkit-outline", href: "/medicines" },
      { title: "Prescriptions", icon: "document-text-outline", href: "/prescriptions" },
      { title: "Health record", icon: "folder-open-outline", href: "/health" },
      { title: "Family", icon: "people-outline", href: "/family" },
      { title: "Emergency card", icon: "medkit-outline", href: "/emergency-card" },
      { title: "Your week", icon: "calendar-outline", href: "/week" },
      { title: "Account and Simple mode", icon: "person-circle-outline", href: "/account" },
    ],
  },
];

const SECTIONS: Record<Workspace, Section[]> = {
  patient: [
    {
      title: "Care",
      items: [
        { title: "Prescriptions", icon: "document-text-outline", href: "/prescriptions" },
        { title: "Invoices", icon: "receipt-outline", href: "/invoices" },
        { title: "Rate your visits", icon: "star-outline", href: "/reviews" },
        { title: "Waitlist", icon: "time-outline", href: "/waitlist" },
      ],
    },
    {
      title: "Health",
      items: [
        { title: "Health record", icon: "folder-open-outline", href: "/health", subtitle: "Reports, vitals, timeline" },
        { title: "Health diary", icon: "journal-outline", href: "/diary", subtitle: "One minute a day" },
        { title: "Health goals", icon: "flag-outline", href: "/goals", subtitle: "Weekly progress" },
        { title: "Your week", icon: "calendar-outline", href: "/week", subtitle: "Your win and one thing to try next" },
        { title: "Health challenges", icon: "trophy-outline", href: "/challenges", subtitle: "7 or 21 days, alone or with family" },
        { title: "Yearly check-ups", icon: "calendar-number-outline", href: "/checkups", subtitle: "What is due for each person this year" },
        { title: "Health checks", icon: "speedometer-outline", href: "/checks", subtitle: "Diabetes risk, mood, worry, BP and weight" },
        { title: "My procedures", icon: "bandage-outline", href: "/procedures", subtitle: "Getting ready and recovering at home" },
        { title: "My exercises", icon: "barbell-outline", href: "/exercises", subtitle: "Home exercises from your doctor, tick each day" },
        { title: "My diet plan", icon: "nutrition-outline", href: "/diet", subtitle: "Meals, water and foods to keep away from" },
        { title: "Daily check-in", icon: "hand-left-outline", href: "/daily-checkin", subtitle: "One tap a day so your family know you are okay" },
        { title: "Falls and home safety", icon: "walk-outline", href: "/falls", subtitle: "Note a fall, safety checklist, yearly fall-risk check" },
        { title: "Quit tobacco", icon: "leaf-outline", href: "/quit", subtitle: "A daily tick, money saved and help with cravings" },
        { title: "Breathe easy", icon: "cloud-outline", href: "/breathe", subtitle: "Asthma or COPD action plan, daily check and inhaler tips" },
        { title: "Calm mind", icon: "leaf-outline", href: "/mind", subtitle: "Daily mood, sleep, the two-week check and calm tools" },
        { title: "Steady sugar", icon: "water-outline", href: "/sugar", subtitle: "Sugar and BP readings, HbA1c, foot and eye checks" },
        { title: "Easy joints", icon: "body-outline", href: "/joints", subtitle: "Joint and back pain diary, daily exercises and comfort tips" },
        { title: "My events", icon: "calendar-outline", href: "/my-events", subtitle: "Camps and classes you booked, readings and feedback" },
        { title: "Camps and classes", icon: "heart-circle-outline", href: "/events", subtitle: "Free health camps, talks and classes near you" },
        { title: "Emergency card", icon: "medkit-outline", href: "/emergency-card", subtitle: "Blood group, allergies, who to call" },
        { title: "Medicines", icon: "medkit-outline", href: "/medicines" },
        { title: "Medicine cabinet", icon: "archive-outline", href: "/cabinet", subtitle: "What you keep at home, expiry dates, share your list" },
        { title: "Ask about a report", icon: "document-attach-outline", href: "/report-reviews", subtitle: "A quick look from a doctor you have seen" },
        { title: "Vaccines", icon: "shield-checkmark-outline", href: "/vaccines" },
        { title: "Child health", icon: "happy-outline", href: "/child-health", subtitle: "Growth, milestones and vaccines" },
        { title: "Pregnancy", icon: "heart-outline", href: "/pregnancy", subtitle: "Week by week, kick counter, warning signs" },
        { title: "Period tracker", icon: "water-outline", href: "/periods", subtitle: "Next period, private unless you share" },
        { title: "Leaflets", icon: "book-outline", href: "/handouts", subtitle: "Advice from your doctors, English and Hindi" },
        { title: "Family", icon: "people-outline", href: "/family" },
        { title: "Family care", icon: "hand-left-outline", web: "/patient/caregivers", subtitle: "Help a parent with their care" },
        { title: "Care programmes", icon: "pulse-outline", href: "/programs", subtitle: "Targets and readings" },
        { title: "Referrals", icon: "git-branch-outline", href: "/referrals" },
        { title: "My year & care points", icon: "sparkles-outline", href: "/year" },
        { title: "ABHA health ID", icon: "id-card-outline", href: "/abha" },
        { title: "Family timeline & share", icon: "git-commit-outline", web: "/patient/timeline" },
        { title: "Insurance", icon: "umbrella-outline", web: "/patient/insurance" },
        { title: "Check a symptom", icon: "pulse-outline", web: "/check" },
        { title: "Health checkups", icon: "clipboard-outline", web: "/health-checkups" },
      ],
    },
  ],
  doctor: [
    {
      title: "Practice",
      items: [
        { title: "Leave & custom hours", icon: "airplane-outline", href: "/schedule-exceptions" },
        { title: "Prescriptions", icon: "document-text-outline", href: "/prescriptions" },
        { title: "Reviews", icon: "star-outline", href: "/manage-reviews?kind=doctor" },
        { title: "Thank-you notes", icon: "heart-outline", href: "/thank-you-notes" },
        { title: "Patient outcomes", icon: "pulse-outline", href: "/outcomes", subtitle: "How patients felt by day 3" },
        { title: "Procedures", icon: "bandage-outline", href: "/doctor-procedures", subtitle: "Calendar, recovery check-ins and outcomes" },
        { title: "Home plans", icon: "barbell-outline", href: "/doctor-home-plans", subtitle: "Exercise and diet plans, who is keeping up" },
        { title: "Older patients", icon: "people-circle-outline", href: "/older-patients", subtitle: "Falls, unwell days and missed check-ins; note calls" },
        { title: "Trying to quit", icon: "leaf-outline", href: "/quit-support", subtitle: "Patients quitting tobacco, calls and the dependence test" },
        { title: "Breathing patients", icon: "cloud-outline", href: "/breathing-patients", subtitle: "Asthma and COPD plans, red days, calls and reviews" },
        { title: "Mood and sleep", icon: "leaf-outline", href: "/mood-sleep", subtitle: "Patients who share Calm mind, check scores and calls" },
        { title: "Sugar and BP", icon: "water-outline", href: "/sugar-care", subtitle: "Patients on Steady sugar, lows, targets and calls" },
        { title: "Joints and back", icon: "body-outline", href: "/joint-care", subtitle: "Patients on Easy joints, pain, warning signs, reviews and calls" },
        { title: "Camps and classes", icon: "heart-circle-outline", href: "/host-events?side=doctors", subtitle: "Camp desk, readings, call-backs and feedback" },
        { title: "Quick replies", icon: "flash-outline", href: "/quick-replies" },
        { title: "Reports to look at", icon: "document-attach-outline", href: "/doctor-reports", subtitle: "Patients' reports waiting for a verdict" },
        { title: "Patients", icon: "people-outline", href: "/doctor-patients", subtitle: "Visits, activity, your private tags and notes" },
        { title: "Prepare for visits", icon: "clipboard-outline", href: "/doctor-prep", subtitle: "What to know before each visit, today and tomorrow" },
        { title: "Certificates", icon: "document-text-outline", href: "/certificates", subtitle: "Sick leave and fitness" },
        { title: "Second opinions", icon: "chatbox-ellipses-outline", href: "/doctor-opinions", subtitle: "Written answers, and your price" },
        { title: "Patient leaflets", icon: "book-outline", web: "/doctor/handouts", subtitle: "English and Hindi advice to give at visits" },
        { title: "Health challenges", icon: "trophy-outline", web: "/doctor/challenges", subtitle: "Run a 7 or 21-day challenge for your patients" },
        { title: "My health tips", icon: "bulb-outline", web: "/doctor/tips", subtitle: "Tips your patients see on Home" },
        { title: "Care programmes", icon: "pulse-outline", href: "/programs" },
        { title: "Referrals", icon: "git-branch-outline", href: "/referrals" },
        { title: "Recall list", icon: "notifications-outline", href: "/recall", subtitle: "Patients to call back" },
        { title: "Slots & no-shows", icon: "calendar-number-outline", href: "/slots" },
        { title: "Earnings & payouts", icon: "wallet-outline", web: "/doctor/earnings" },
        { title: "Refill requests", icon: "repeat-outline", web: "/doctor/refills" },
        { title: "Patient feedback", icon: "happy-outline", web: "/doctor/feedback" },
      ],
    },
    {
      title: "Grow",
      items: [
        { title: "Year in review", icon: "sparkles-outline", href: "/year" },
        { title: "Insights", icon: "bulb-outline", web: "/doctor/insights" },
        { title: "Analytics", icon: "stats-chart-outline", web: "/doctor/analytics" },
        { title: "Announcements", icon: "megaphone-outline", web: "/doctor/announcements", subtitle: "Everyone, or patients with a tag" },
        { title: "Share my profile", icon: "share-social-outline", web: "/doctor/share" },
      ],
    },
    {
      title: "Settings",
      items: [
        { title: "Profile, hours & fees", icon: "settings-outline", web: "/doctor/settings" },
        { title: "Clinics I work with", icon: "business-outline", web: "/doctor/associations" },
        { title: "Video visits", icon: "videocam-outline", web: "/doctor/telemedicine" },
        { title: "Subscription", icon: "card-outline", web: "/doctor/subscription" },
        { title: "API keys", icon: "key-outline", web: "/doctor/api-keys" },
        { title: "Webhooks", icon: "git-network-outline", web: "/doctor/webhooks" },
        { title: "OAuth apps", icon: "apps-outline", web: "/doctor/oauth-clients" },
      ],
    },
  ],
  clinic: [
    {
      title: "Daily",
      items: [
        { title: "Patients", icon: "people-outline", href: "/clinic-patients" },
        { title: "Staff roster", icon: "calendar-outline", href: "/roster" },
        { title: "Attendance", icon: "finger-print-outline", href: "/attendance", subtitle: "Check in and out" },
        { title: "Day close", icon: "cash-outline", web: "/clinic/day-close" },
        { title: "Recall list", icon: "notifications-outline", href: "/recall", ownerOnly: true },
        { title: "Procedures", icon: "bandage-outline", href: "/clinic-procedures", subtitle: "Calendar, recovery and outcomes", ownerOnly: true },
        { title: "Home plans", icon: "heart-half-outline", href: "/clinic-home-plans", subtitle: "Exercise and diet plans from your doctors", ownerOnly: true },
        { title: "Older patients", icon: "people-circle-outline", href: "/clinic-older-patients", subtitle: "Falls, calls by outcome and by doctor", ownerOnly: true },
        { title: "Quit tobacco", icon: "leaf-outline", href: "/clinic-quit-support", subtitle: "Quit rates by doctor, calls and a camp template", ownerOnly: true },
        { title: "Breathing care", icon: "cloud-outline", href: "/clinic-breathing", subtitle: "Asthma and COPD control by doctor, calls and a camp template", ownerOnly: true },
        { title: "Mind and sleep care", icon: "leaf-outline", href: "/clinic-mind", subtitle: "Check scores, low days and sleep by doctor, calls and a camp template", ownerOnly: true },
        { title: "Sugar and BP care", icon: "water-outline", href: "/clinic-sugar", subtitle: "Control, lows and HbA1c by doctor, calls and a camp template", ownerOnly: true },
        { title: "Joint and back care", icon: "body-outline", href: "/clinic-joints", subtitle: "Pain, warning signs and reviews by doctor, calls and a camp template", ownerOnly: true },
        { title: "Camps and classes", icon: "heart-circle-outline", href: "/host-events?side=clinics", subtitle: "Camp desk, readings, call-backs and feedback", ownerOnly: true },
        { title: "Slots & no-shows", icon: "calendar-number-outline", href: "/slots", ownerOnly: true },
        { title: "Reorder list", icon: "cart-outline", href: "/reorder", ownerOnly: true },
        { title: "Lab orders", icon: "flask-outline", href: "/lab-orders" },
        { title: "Reviews", icon: "star-outline", href: "/manage-reviews?kind=clinic" },
        { title: "Patient feedback", icon: "happy-outline", web: "/clinic/feedback" },
        { title: "Inventory", icon: "cube-outline", web: "/clinic/inventory" },
        { title: "Payouts", icon: "wallet-outline", web: "/clinic/payouts" },
      ],
    },
    {
      title: "Grow",
      items: [
        { title: "Year in review", icon: "sparkles-outline", href: "/year", ownerOnly: true },
        { title: "Insights", icon: "bulb-outline", web: "/clinic/insights" },
        { title: "Analytics", icon: "stats-chart-outline", web: "/clinic/analytics" },
        { title: "Announcements", icon: "megaphone-outline", web: "/clinic/announcements" },
        { title: "Health challenges", icon: "trophy-outline", web: "/clinic/challenges", ownerOnly: true },
        { title: "Health tips", icon: "bulb-outline", web: "/clinic/tips", ownerOnly: true },
        { title: "Share clinic page", icon: "share-social-outline", web: "/clinic/share" },
      ],
    },
    {
      title: "Settings",
      items: [
        { title: "Clinic profile & branches", icon: "settings-outline", web: "/clinic/settings" },
        { title: "Doctors", icon: "medkit-outline", web: "/clinic/associations" },
        { title: "Staff", icon: "person-add-outline", web: "/clinic/staff" },
        { title: "OPD counters", icon: "grid-outline", web: "/clinic/opd-counters" },
        { title: "Video visits", icon: "videocam-outline", web: "/clinic/telemedicine" },
        { title: "Subscription", icon: "card-outline", web: "/clinic/subscription" },
        { title: "API keys", icon: "key-outline", web: "/clinic/api-keys" },
        { title: "Webhooks", icon: "git-network-outline", web: "/clinic/webhooks" },
        { title: "OAuth apps", icon: "apps-outline", web: "/clinic/oauth-clients" },
      ],
    },
  ],
  admin: [
    {
      title: "Operations",
      items: [
        { title: "Verifications", icon: "checkmark-done-outline", web: "/admin/verifications" },
        { title: "Doctors", icon: "medkit-outline", web: "/admin/doctors" },
        { title: "Clinics", icon: "business-outline", web: "/admin/clinics" },
        { title: "Users", icon: "people-outline", web: "/admin/users" },
        { title: "Appointments", icon: "calendar-outline", web: "/admin/appointments" },
        { title: "Payments", icon: "card-outline", web: "/admin/payments" },
        { title: "Support tickets", icon: "help-buoy-outline", web: "/admin/support-tickets" },
        { title: "Reviews", icon: "star-outline", web: "/admin/reviews" },
      ],
    },
    {
      title: "Platform",
      items: [
        { title: "Analytics", icon: "stats-chart-outline", web: "/admin/analytics" },
        { title: "Provider payouts", icon: "wallet-outline", web: "/admin/payouts" },
        { title: "Plans & subscriptions", icon: "pricetags-outline", web: "/admin/plans" },
        { title: "Website (CMS)", icon: "globe-outline", web: "/admin/cms" },
        { title: "Jobs", icon: "construct-outline", web: "/admin/jobs" },
        { title: "Settings", icon: "settings-outline", web: "/admin/settings" },
        { title: "Audit log", icon: "list-outline", web: "/admin/audit-log" },
      ],
    },
  ],
};

function MoreScreenSigned() {
  const { me, signOut } = useSession();
  const { workspace, available, setWorkspace, isClinicOwner } = useWorkspace();
  const simpleOn = useSimpleMode().on;
  const [signingOut, setSigningOut] = useState(false);
  const t = useT();
  // Care plan and referral rows show only when those features are on.
  const [offers, setOffers] = useState<{ plans: boolean; refer: boolean }>({ plans: false, refer: false });
  // Lab tests and wellness reminders show only when those features are on.
  const [care, setCare] = useState({ labs: false, wellness: false, activity: false });
  useEffect(() => {
    if (workspace !== "patient") return;
    let live = true;
    void Promise.all([
      api.listCarePlans().then((r) => r.enabled).catch(() => false),
      api.getReferral().then((r) => r.enabled || r.wallet.balancePaise > 0).catch(() => false),
    ]).then(([plans, refer]) => {
      if (live) setOffers({ plans, refer });
    });
    void Promise.all([
      api.listLabTests({ limit: 1 }).then((r) => r.enabled).catch(() => false),
      api.getWellnessReminders().then((r) => r.enabled).catch(() => false),
      api.getActivity().then(() => true).catch(() => false),
    ]).then(([labs, wellness, activity]) => {
      if (live) setCare({ labs, wellness, activity });
    });
    return () => {
      live = false;
    };
  }, [workspace]);

  function open(item: Item) {
    if (item.href) router.push(item.href);
    else if (item.web) router.push(webScreenHref(item.web, item.title));
  }

  return (
    <ScrollView contentContainerStyle={{ padding: 20, paddingTop: 8, gap: 14, paddingBottom: 48 }}>
      <View style={{ gap: 2 }}>
        <Text style={{ color: colors.ink, fontWeight: "700", fontSize: 18 }}>{me?.user.name}</Text>
        <Muted>{me?.user.email}</Muted>
      </View>
      {available.length > 1 ? (
        <View style={{ gap: 6 }}>
          <Muted>Switch view</Muted>
          <ChipRow
            options={available.map((w) => ({ value: w, label: WORKSPACE_LABELS[w] }))}
            value={workspace}
            onChange={(w) => {
              setWorkspace(w);
              router.replace(WORKSPACE_HOME[w]);
            }}
          />
        </View>
      ) : null}

      {workspace === "patient" && (offers.plans || offers.refer) ? (
        <RowGroup title={t("offers.groupTitle")}>
          {offers.plans ? (
            <ListRow icon="heart-circle-outline" title={t("offers.myPlan")} onPress={() => router.push("/care-plan")} />
          ) : null}
          {offers.refer ? (
            <ListRow icon="gift-outline" title={t("offers.referTitle")} onPress={() => router.push("/refer")} />
          ) : null}
        </RowGroup>
      ) : null}

      {workspace === "patient" && care.activity ? (
        <RowGroup title={t("activity.title")}>
          <ListRow icon="footsteps-outline" title={t("activity.title")} subtitle={t("activity.hint")} onPress={() => router.push("/activity")} />
        </RowGroup>
      ) : null}

      {workspace === "patient" ? (
        <RowGroup title={t("labs.eyebrow")}>
          <ListRow icon="book-outline" title={t("testGuide.navLabel")} subtitle={t("testGuide.intro")} onPress={() => router.push("/test-guide")} />
          {care.labs ? (
            <>
              <ListRow icon="flask-outline" title={t("labs.bookTests")} onPress={() => router.push("/lab-tests")} />
              <ListRow icon="document-text-outline" title={t("labs.myTitle")} subtitle={t("labs.myIntro")} onPress={() => router.push("/my-lab-tests")} />
            </>
          ) : null}
          {care.wellness ? (
            <ListRow icon="water-outline" title={t("labs.wellTitle")} onPress={() => router.push("/wellness")} />
          ) : null}
        </RowGroup>
      ) : null}

      {workspace === "patient" && simpleOn ? null : <TourismMenu workspace={workspace} />}

      {(workspace === "patient" && simpleOn ? SIMPLE_PATIENT : SECTIONS[workspace]).map((section) => (
        <RowGroup key={section.title} title={section.title}>
          {section.items.filter((item) => !item.ownerOnly || isClinicOwner).map((item) => (
            <ListRow
              key={item.title}
              icon={item.icon}
              title={item.title}
              subtitle={item.subtitle}
              external={Boolean(item.web)}
              onPress={() => open(item)}
            />
          ))}
        </RowGroup>
      ))}

      <RowGroup title="Account">
        <ListRow icon="person-circle-outline" title="Account & language" onPress={() => router.push("/account")} />
        <ListRow icon="notifications-outline" title="Notifications" onPress={() => router.push("/notification-settings")} />
        <ListRow icon="lock-closed-outline" title="Privacy & data" onPress={() => router.push("/privacy")} />
      </RowGroup>
      <Muted>Pages marked with a globe open the DoctorX website inside the app, already signed in.</Muted>

      <Button
        label="Sign out"
        variant="ghost"
        loading={signingOut}
        onPress={() => {
          void (async () => {
            setSigningOut(true);
            try {
              await signOut();
            } finally {
              setSigningOut(false);
              router.replace("/(auth)/login");
            }
          })();
        }}
      />
      <Text style={{ color: colors.muted, fontSize: 12, textAlign: "center" }}>
        DoctorX {Constants.expoConfig?.version ?? ""}
      </Text>
    </ScrollView>
  );
}

export default function MoreScreen() {
  const { me } = useSession();
  if (!me) {
    return (
      <SignInPrompt
        icon="person-circle-outline"
        hue="lavender"
        title="Your account"
        text="Sign in for your family, records, prescriptions, lab tests and settings."
      />
    );
  }
  return <MoreScreenSigned />;
}
