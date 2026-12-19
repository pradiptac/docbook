import { Redirect, Stack } from "expo-router";
import { ActivityIndicator, View } from "react-native";
import { useSession } from "@/lib/session";
import { colors } from "@/lib/theme";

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
  "lab-orders": "Lab orders",
  "clinic-patients": "Patients",
  "care-plan": "Care plan",
  "lab-tests": "Lab tests",
  "lab-cart": "Lab test cart",
  "my-lab-tests": "Lab tests",
  "lab-order/[id]": "Lab test order",
  wellness: "Health reminders",
  refer: "Refer and earn",
  web: "Docbook",
};

export default function StackLayout() {
  const { loading, me } = useSession();
  if (loading) {
    return (
      <View style={{ flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: colors.bg }}>
        <ActivityIndicator color={colors.primary} />
      </View>
    );
  }
  if (!me) return <Redirect href="/(auth)/login" />;
  return (
    <Stack
      screenOptions={{
        headerShadowVisible: false,
        headerStyle: { backgroundColor: colors.bg },
        headerTintColor: colors.primary,
        headerTitleStyle: { color: colors.ink, fontWeight: "700" },
        contentStyle: { backgroundColor: colors.bg },
      }}
    >
      {Object.entries(TITLES).map(([name, title]) => (
        <Stack.Screen key={name} name={name} options={{ title, headerTitle: title }} />
      ))}
    </Stack>
  );
}
