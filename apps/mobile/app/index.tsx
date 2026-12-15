import { Text, View } from "react-native";

export default function HomeScreen() {
  return (
    <View
      style={{
        flex: 1,
        justifyContent: "center",
        paddingHorizontal: 24,
        gap: 12,
        backgroundColor: "#f7faf9",
      }}
    >
      <Text style={{ fontSize: 14, fontWeight: "600", color: "#5b6b66" }}>
        DOCBOOK
      </Text>
      <Text style={{ fontSize: 28, fontWeight: "700", color: "#10231f" }}>
        Mobile shell
      </Text>
      <Text style={{ fontSize: 16, lineHeight: 24, color: "#3d4f49" }}>
        Phase 1 Expo Router foundation. Patient, doctor, and clinic flows land
        in later phases against the shared API.
      </Text>
    </View>
  );
}
