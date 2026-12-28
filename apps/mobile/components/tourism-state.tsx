import type { ReactNode } from "react";
import {
  ActivityIndicator,
  RefreshControl,
  ScrollView,
  Text,
  View,
} from "react-native";
import { Stack } from "expo-router";
import { Box, Buttons, IconButton, Line, useType } from "@/components/tourism";
import { useT } from "@/lib/i18n/locale";
import { colors } from "@/lib/theme";
import { isGone, tourismError } from "@/lib/tourism";
import { isUnauthorized, useLoad, type LoadState } from "@/lib/use-load";

/** Not there for this person: switched off, ended access, or another account. */
export const GONE = "gone";
export type OrGone<D> = D | typeof GONE;

/**
 * Loads tourism data for one screen. Nothing is saved on the phone. When access
 * has ended, what was on the screen goes away instead of staying as a stale copy.
 */
export function useTourism<D>(
  fn: () => Promise<D>,
  deps: unknown[],
  enabled = true,
): LoadState<OrGone<D>> {
  const t = useT();
  return useLoad<OrGone<D>>(
    () =>
      fn().catch((err: unknown) => {
        if (isGone(err)) return GONE;
        if (isUnauthorized(err)) throw err;
        throw new Error(tourismError(t, err));
      }),
    deps,
    { fallback: t("tourism.eGeneric"), enabled },
  );
}

/** A scrolling tourism screen with its title, loading, error and "not available" states. */
export function TourismScreen<D>({
  title,
  intro,
  data,
  gone,
  children,
}: {
  title: string;
  intro?: string;
  data: LoadState<OrGone<D>>;
  /** Below "not available". */
  gone?: ReactNode;
  children: (d: D) => ReactNode;
}) {
  const t = useT();
  const type = useType();
  const d = data.data;
  return (
    <ScrollView
      style={{ flex: 1 }}
      contentContainerStyle={{ padding: 16, gap: 14, paddingBottom: 40 }}
      keyboardShouldPersistTaps="handled"
      automaticallyAdjustKeyboardInsets
      refreshControl={
        <RefreshControl
          refreshing={data.refreshing}
          onRefresh={() => void data.reload()}
        />
      }
    >
      <Stack.Screen options={{ title, headerTitle: title }} />
      {intro && d !== GONE ? (
        <Text style={[type.body, { color: colors.muted }]}>{intro}</Text>
      ) : null}
      {data.loading ? (
        <View
          style={{ paddingVertical: 32, alignItems: "center" }}
          accessibilityLabel={t("common.loading")}
        >
          <ActivityIndicator color={colors.primary} />
        </View>
      ) : data.error || d === null ? (
        <Box>
          <Line icon="cloud-offline-outline">
            {data.error ?? t("tourism.eGeneric")}
          </Line>
          <Buttons>
            <IconButton
              icon="refresh-outline"
              label={t("tourism.retry")}
              onPress={() => void data.reload()}
            />
          </Buttons>
        </Box>
      ) : d === GONE ? (
        <>
          <Box>
            <Text style={type.title}>{t("tourism.offTitle")}</Text>
            <Line icon="information-circle-outline" hue="sky">
              {t("tourism.offBody")}
            </Line>
          </Box>
          {gone}
        </>
      ) : (
        children(d as D)
      )}
    </ScrollView>
  );
}

export function Empty({ children }: { children: string }) {
  return (
    <Box>
      <Line icon="file-tray-outline" hue="teal" muted>
        {children}
      </Line>
    </Box>
  );
}
