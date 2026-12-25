import { useEffect, useId, useRef, useState } from "react";
import { Pressable, Text, View } from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import * as Speech from "expo-speech";
import type { IconName } from "@/components/ui";
import { useT } from "@/lib/i18n/locale";
import { useTextScale } from "@/lib/simple-mode";
import { colors, hues, type Hue } from "@/lib/theme";

const SPEECH_LANG: Record<string, string> = {
  en: "en-IN",
  hi: "hi-IN",
  bn: "bn-IN",
  gu: "gu-IN",
  kn: "kn-IN",
  ml: "ml-IN",
  mr: "mr-IN",
  pa: "pa-IN",
  ta: "ta-IN",
  te: "te-IN",
};

/** Sentence-sized pieces: they read more clearly and stay under engine limits. */
export function speechChunks(text: string | string[]): string[] {
  const parts = (Array.isArray(text) ? text : [text])
    .map((s) => s.replace(/\s+/g, " ").trim())
    .filter(Boolean);
  const out: string[] = [];
  for (const p of parts) {
    for (const sentence of p.split(/(?<=[.!?।])\s+/)) {
      if (sentence.length <= 220) {
        if (sentence) out.push(sentence);
        continue;
      }
      let buf = "";
      for (const bit of sentence.split(/(?<=[,;:])\s+/)) {
        if (`${buf} ${bit}`.trim().length > 220 && buf) {
          out.push(buf.trim());
          buf = bit;
        } else buf = `${buf} ${bit}`;
      }
      if (buf.trim()) out.push(buf.trim());
    }
  }
  return out;
}

/** Only one reader talks at a time: starting one stops the others' state. */
let activeId: string | null = null;
const stoppers = new Map<string, () => void>();

function Chip({
  icon,
  label,
  hue,
  active,
  onPress,
  k,
}: {
  icon: IconName;
  label: string;
  hue: Hue;
  active?: boolean;
  onPress: () => void;
  k: number;
}) {
  const h = hues[hue];
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ selected: Boolean(active) }}
      style={({ pressed }) => ({
        flexDirection: "row",
        alignItems: "center",
        gap: 6,
        minHeight: 40,
        paddingHorizontal: 14,
        borderRadius: 999,
        backgroundColor: active ? h.soft : colors.panel,
        borderWidth: 1,
        borderColor: active ? h.soft : colors.border,
        opacity: pressed ? 0.85 : 1,
      })}
    >
      <Ionicons name={icon} size={17} color={active ? h.ink : colors.muted} />
      <Text
        style={{
          color: active ? h.ink : colors.ink,
          fontWeight: "600",
          fontSize: Math.round(14 * k),
        }}
      >
        {label}
      </Text>
    </Pressable>
  );
}

/**
 * Plan H4: "Listen" with the phone's own voices. `lang` is the language the
 * text is written in (an app locale such as "hi").
 */
export function ReadAloud({
  text,
  lang,
  label,
}: {
  text: string | string[];
  lang: string;
  label?: string;
}) {
  const t = useT();
  const k = useTextScale();
  const id = useId();
  const [speaking, setSpeaking] = useState(false);
  const [slow, setSlow] = useState(false);
  const [noVoice, setNoVoice] = useState(false);
  const run = useRef(0);
  const speechLang = SPEECH_LANG[lang] ?? lang;

  useEffect(() => {
    let live = true;
    void Speech.getAvailableVoicesAsync()
      .then((voices) => {
        if (!live || !voices.length) return;
        const base = speechLang.split("-")[0]!.toLowerCase();
        setNoVoice(
          !voices.some((v) =>
            v.language.replace("_", "-").toLowerCase().startsWith(base),
          ),
        );
      })
      .catch(() => null);
    stoppers.set(id, () => {
      run.current++;
      setSpeaking(false);
    });
    return () => {
      live = false;
      stoppers.delete(id);
      if (activeId === id) {
        activeId = null;
        void Speech.stop();
      }
    };
  }, [id, speechLang]);

  async function play(rateSlow = slow) {
    for (const [other, stop] of stoppers) if (other !== id) stop();
    await Speech.stop();
    const mine = ++run.current;
    activeId = id;
    const chunks = speechChunks(text);
    if (!chunks.length) return;
    setSpeaking(true);
    chunks.forEach((c, i) => {
      const last = i === chunks.length - 1;
      Speech.speak(c, {
        language: speechLang,
        rate: rateSlow ? 0.75 : 0.95,
        onDone: last
          ? () => {
              if (run.current === mine) setSpeaking(false);
            }
          : undefined,
        onError: () => {
          if (run.current === mine) setSpeaking(false);
        },
      });
    });
  }

  async function stop() {
    run.current++;
    activeId = null;
    setSpeaking(false);
    await Speech.stop();
  }

  return (
    <View style={{ gap: 6 }}>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
        {speaking ? (
          <Chip
            icon="stop-circle-outline"
            label={t("engage.raStop")}
            hue="teal"
            active
            onPress={() => void stop()}
            k={k}
          />
        ) : (
          <Chip
            icon="volume-high-outline"
            label={label ?? t("engage.raListen")}
            hue="teal"
            active
            onPress={() => void play()}
            k={k}
          />
        )}
        <Chip
          icon="walk-outline"
          label={t("engage.raSlower")}
          hue="lavender"
          active={slow}
          onPress={() => {
            const next = !slow;
            setSlow(next);
            if (speaking) void play(next);
          }}
          k={k}
        />
      </View>
      {noVoice ? (
        <Text style={{ color: colors.muted, fontSize: 12 }}>
          {t("engage.raNoVoice")}
        </Text>
      ) : null}
    </View>
  );
}
