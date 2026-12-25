import { Pressable, Text, View } from "react-native";
import { router } from "expo-router";
import Ionicons from "@expo/vector-icons/Ionicons";
import type { HandoutBlock, HandoutItem } from "@docbook/api-client";
import { IconTile, dmy } from "@/components/life-stage";
import { colors, hueAt, hues } from "@/lib/theme";

/** Plan F3: renders a leaflet's headings, points and paragraphs. */
export function HandoutBody({ blocks }: { blocks: HandoutBlock[] }) {
  return (
    <View style={{ gap: 8 }}>
      {blocks.map((b, i) =>
        b.kind === "h" ? (
          <Text
            key={i}
            style={{
              color: hues.teal.ink,
              fontWeight: "700",
              fontSize: 16,
              marginTop: 6,
            }}
          >
            {b.text}
          </Text>
        ) : b.kind === "li" ? (
          <View
            key={i}
            style={{ flexDirection: "row", gap: 8, alignItems: "flex-start" }}
          >
            <Ionicons
              name="checkmark"
              size={15}
              color={hues.teal.ink}
              style={{ marginTop: 3 }}
            />
            <Text
              style={{
                color: colors.ink,
                flex: 1,
                fontSize: 15,
                lineHeight: 23,
              }}
            >
              {b.text}
            </Text>
          </View>
        ) : (
          <Text
            key={i}
            style={{ color: colors.ink, fontSize: 15, lineHeight: 23 }}
          >
            {b.text}
          </Text>
        ),
      )}
    </View>
  );
}

/** Tappable leaflet rows; `compact` drops the doctor and date (inside a visit). */
export function HandoutRows({
  items,
  compact,
}: {
  items: HandoutItem[];
  compact?: boolean;
}) {
  return (
    <View style={{ gap: 8 }}>
      {items.map((h, i) => (
        <Pressable
          key={h.id}
          onPress={() => router.push(`/handout/${h.id}`)}
          accessibilityRole="button"
          style={{
            flexDirection: "row",
            alignItems: "center",
            gap: 10,
            backgroundColor: colors.panel,
            borderWidth: 1,
            borderColor: colors.border,
            borderRadius: 14,
            padding: 10,
          }}
        >
          <IconTile icon="book-outline" hue={hueAt(i + 1)} size={38} />
          <View style={{ flex: 1, gap: 1 }}>
            <Text
              style={{ color: colors.ink, fontWeight: "700" }}
              numberOfLines={1}
            >
              {h.title}
            </Text>
            {h.titleHi ? (
              <Text
                style={{ color: colors.muted, fontSize: 12 }}
                numberOfLines={1}
              >
                {h.titleHi}
              </Text>
            ) : null}
            <Text
              style={{ color: colors.muted, fontSize: 12 }}
              numberOfLines={1}
            >
              {compact
                ? h.hasHindi
                  ? "English and Hindi"
                  : "English"
                : `${h.doctorName} · ${dmy(h.visitOn.slice(0, 10))}${h.forName ? ` · for ${h.forName}` : ""}`}
            </Text>
          </View>
          {!h.readAt ? (
            <Text
              style={{
                backgroundColor: hues.amber.soft,
                color: hues.amber.ink,
                borderRadius: 999,
                paddingHorizontal: 8,
                paddingVertical: 2,
                fontSize: 11,
                fontWeight: "700",
                overflow: "hidden",
              }}
            >
              New
            </Text>
          ) : null}
          <Ionicons name="chevron-forward" size={16} color={colors.muted} />
        </Pressable>
      ))}
    </View>
  );
}
