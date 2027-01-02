import { Redirect, Stack, usePathname, useSegments } from "expo-router";
import { loginHref } from "@/lib/return-path";
import { ActivityIndicator, View } from "react-native";
import { useSession } from "@/lib/session";
import { colors, wash } from "@/lib/theme";

/** Signed-in detail screens with a native header and back button. */
const TITLES: Record<string, string> = {
  account: "Account",
  family: "Family",
  waitlist: "Waitlist",
  health: "Health record",
  medicines: "Medicines",
  vaccines: "Vaccines",
  "visit/[id]": "Visit",
  "reschedule/[id]": "Reschedule",
  "check-in/[id]": "Pre-visit check-in",
  "feedback/[id]": "Your feedback",
  "messages/[id]": "Messages",
  "consult/index": "Consult now",
  "consult/[id]": "Consult",
  consults: "My consults",
  instant: "Instant consults",
  prescriptions: "Prescriptions",
  invoices: "Invoices",
  reviews: "Rate your visits",
  abha: "ABHA",
  privacy: "Privacy & data",
  "notification-settings": "Notifications",
  "schedule-exceptions": "Leave & custom hours",
  "manage-reviews": "Reviews",
  roster: "Staff roster",
  programs: "Care programmes",
  referrals: "Referrals",
  year: "Year in review",
  recall: "Recall list",
  slots: "Slots & no-shows",
  reorder: "Reorder list",
  attendance: "Attendance",
  "lab-orders": "Lab orders",
  "clinic-patients": "Patients",
  "care-plan": "Care plan",
  "lab-tests": "Lab tests",
  "test-guide/index": "Lab test guide",
  "test-guide/[slug]": "Lab test guide",
  "lab-cart": "Lab test cart",
  "my-lab-tests": "Lab tests",
  "lab-order/[id]": "Lab test order",
  wellness: "Health reminders",
  diary: "Health diary",
  goals: "Health goals",
  week: "Your week",
  challenges: "Health challenges",
  checkups: "Yearly check-ups",
  checks: "Health checks",
  procedures: "My procedures",
  "doctor-procedures": "Procedures",
  "clinic-procedures": "Procedures",
  exercises: "My exercises",
  diet: "My diet plan",
  "plan-certificate": "Certificate",
  "doctor-home-plans": "Home plans",
  "clinic-home-plans": "Home plans",
  "daily-checkin": "Daily check-in",
  falls: "Falls and home safety",
  "doctor-patients": "Patients",
  "doctor-patient": "Patient",
  "doctor-prep": "Prepare for visits",
  certificates: "Certificates",
  "visit-certificate": "Certificate",
  "doctor-opinions": "Second opinions",
  "doctor-opinion": "Second opinion",
  "older-patients": "Older patients",
  "clinic-older-patients": "Older patients",
  quit: "Quit tobacco",
  "quit-support": "Trying to quit",
  "clinic-quit-support": "Quit tobacco",
  breathe: "Breathe easy",
  "breathing-patients": "Breathing patients",
  "clinic-breathing": "Breathing care",
  mind: "Calm mind",
  "mood-sleep": "Mood and sleep",
  "clinic-mind": "Mind and sleep care",
  sugar: "Steady sugar",
  "sugar-care": "Sugar and BP",
  "clinic-sugar": "Sugar and BP care",
  joints: "Easy joints",
  "joint-care": "Joints and back",
  "clinic-joints": "Joint and back care",
  events: "Camps and classes",
  event: "Event",
  "my-events": "My events",
  "event-certificate": "Certificate",
  "host-events": "Camps and classes",
  "camp-desk": "Camp desk",
  "event-results": "Event results",
  "emergency-card": "Emergency card",
  outcomes: "Patient outcomes",
  "thank-you-notes": "Thank-you notes",
  "quick-replies": "Quick replies",
  refer: "Refer and earn",
  "child-health": "Child health",
  pregnancy: "Pregnancy",
  periods: "Period tracker",
  trips: "Travel for care",
  "trip/[id]": "Travel for care",
  "trip-plan": "Trip plan",
  "travel-requests": "Travel requests",
  "partner-requests": "Travel requests",
  "shared-records": "Shared records",
  handouts: "Leaflets",
  "handout/[id]": "Leaflet",
  web: "DoctorX",
};

export default function StackLayout() {
  const { loading, me } = useSession();
  const segments = useSegments();
  const pathname = usePathname();
  if (loading) {
    return (
      <View style={{ flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: colors.bg }}>
        <ActivityIndicator color={colors.primary} />
      </View>
    );
  }
  // Website pages (health library, for doctors) are open to visitors; the rest
  // needs an account and comes back here after sign-in.
  const publicScreen = (segments as string[]).includes("web");
  if (!me && !publicScreen) return <Redirect href={loginHref(pathname || "/")} />;
  return (
    <Stack
      screenOptions={{
        headerShadowVisible: false,
        headerStyle: { backgroundColor: colors.bg },
        headerTintColor: colors.primary,
        headerTitleStyle: { color: colors.ink, fontWeight: "700" },
        contentStyle: wash,
      }}
    >
      {Object.entries(TITLES).map(([name, title]) => (
        <Stack.Screen key={name} name={name} options={{ title, headerTitle: title }} />
      ))}
    </Stack>
  );
}
