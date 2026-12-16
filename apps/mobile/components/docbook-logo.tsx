import { View, type ViewStyle } from "react-native";
import { colors } from "@/lib/theme";

type Props = {
  size?: number;
  style?: ViewStyle;
};

/**
 * Unique Docbook mark: open appointment book (calendar grid + dog-ear) with medical plus badge.
 */
export function DocbookLogo({ size = 72, style }: Props) {
  const s = size;
  const pageW = s * 0.34;
  const pageH = s * 0.5;
  const gap = s * 0.025;
  const cell = s * 0.055;
  const cellGap = s * 0.028;
  const badge = s * 0.26;
  const arm = badge * 0.32;
  const thick = badge * 0.14;

  return (
    <View
      style={[
        {
          width: s,
          height: s,
          borderRadius: s * 0.28,
          backgroundColor: colors.primary,
          alignItems: "center",
          justifyContent: "center",
          overflow: "hidden",
        },
        style,
      ]}
      accessibilityRole="image"
      accessibilityLabel="Docbook"
    >
      <View
        style={{
          flexDirection: "row",
          alignItems: "center",
          gap,
          marginBottom: s * 0.06,
        }}
      >
        <View
          style={{
            width: pageW,
            height: pageH,
            backgroundColor: "#fff",
            borderTopLeftRadius: s * 0.045,
            borderBottomLeftRadius: s * 0.045,
            borderTopRightRadius: s * 0.015,
            borderBottomRightRadius: s * 0.015,
            paddingTop: s * 0.08,
            paddingLeft: s * 0.04,
            transform: [{ skewY: "-3deg" }],
          }}
        >
          <View style={{ gap: cellGap }}>
            {[0, 1, 2].map((row) => (
              <View key={row} style={{ flexDirection: "row", gap: cellGap }}>
                {[0, 1, 2].map((col) =>
                  row === 2 && col === 2 ? (
                    <View key={col} style={{ width: cell, height: cell }} />
                  ) : (
                    <View
                      key={col}
                      style={{
                        width: cell,
                        height: cell,
                        borderRadius: cell * 0.25,
                        backgroundColor: colors.primary,
                      }}
                    />
                  ),
                )}
              </View>
            ))}
          </View>
        </View>

        <View
          style={{
            width: pageW,
            height: pageH,
            backgroundColor: "#fff",
            borderTopRightRadius: s * 0.045,
            borderBottomRightRadius: s * 0.045,
            borderTopLeftRadius: s * 0.015,
            borderBottomLeftRadius: s * 0.015,
            transform: [{ skewY: "3deg" }],
            overflow: "hidden",
          }}
        >
          <View
            style={{
              position: "absolute",
              top: 0,
              right: 0,
              width: 0,
              height: 0,
              borderStyle: "solid",
              borderTopWidth: s * 0.1,
              borderLeftWidth: s * 0.1,
              borderTopColor: colors.primary,
              borderLeftColor: "transparent",
            }}
          />
        </View>
      </View>

      <View
        style={{
          position: "absolute",
          bottom: s * 0.1,
          width: badge,
          height: badge,
          borderRadius: badge / 2,
          backgroundColor: colors.primary,
          borderWidth: s * 0.02,
          borderColor: "#fff",
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <View
          style={{
            position: "absolute",
            width: thick,
            height: arm * 2,
            borderRadius: thick / 2,
            backgroundColor: "#fff",
          }}
        />
        <View
          style={{
            position: "absolute",
            width: arm * 2,
            height: thick,
            borderRadius: thick / 2,
            backgroundColor: "#fff",
          }}
        />
      </View>
    </View>
  );
}
