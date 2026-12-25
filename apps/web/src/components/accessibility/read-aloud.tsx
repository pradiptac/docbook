"use client";

import { useEffect, useId, useRef, useState } from "react";
import { Pause, Play, Snail, Square, Volume2 } from "lucide-react";
import { useT } from "@/components/i18n/locale-provider";
import { cn } from "@/lib/utils";

/** App locale → speech language. */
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

const EVENT = "db-read-aloud";

/** Short pieces: Chrome stops long utterances part-way, and pausing between sentences reads more clearly. */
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
        if ((buf + " " + bit).trim().length > 220 && buf) {
          out.push(buf.trim());
          buf = bit;
        } else buf = `${buf} ${bit}`;
      }
      if (buf.trim()) out.push(buf.trim());
    }
  }
  return out;
}

function pickVoice(lang: string): SpeechSynthesisVoice | null {
  const voices = window.speechSynthesis.getVoices();
  const want = lang.toLowerCase();
  const base = want.split("-")[0]!;
  const norm = (v: SpeechSynthesisVoice) =>
    v.lang.replace("_", "-").toLowerCase();
  return (
    voices.find((v) => norm(v) === want) ??
    voices.find((v) => norm(v).startsWith(`${base}-`) || norm(v) === base) ??
    null
  );
}

/**
 * Plan H2: "Listen" with the device's own voices. `lang` is the language the
 * text is written in (an app locale such as "hi"), not the app's language.
 */
export function ReadAloud({
  text,
  lang,
  label,
  className,
}: {
  text: string | string[];
  lang: string;
  label?: string;
  className?: string;
}) {
  const t = useT();
  const id = useId();
  const [supported, setSupported] = useState(false);
  const [state, setState] = useState<"idle" | "playing" | "paused">("idle");
  const [slow, setSlow] = useState(false);
  const [noVoice, setNoVoice] = useState(false);
  const run = useRef(0);
  const speaking = useRef(false);
  const speechLang = SPEECH_LANG[lang] ?? lang;

  useEffect(() => {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
    const timer = setTimeout(() => setSupported(true), 0);
    const check = () =>
      setNoVoice(
        window.speechSynthesis.getVoices().length > 0 && !pickVoice(speechLang),
      );
    check();
    window.speechSynthesis.addEventListener("voiceschanged", check);
    const onOther = (e: Event) => {
      if ((e as CustomEvent<string>).detail !== id) {
        run.current++;
        setState("idle");
      }
    };
    window.addEventListener(EVENT, onOther);
    return () => {
      clearTimeout(timer);
      window.speechSynthesis.removeEventListener("voiceschanged", check);
      window.removeEventListener(EVENT, onOther);
      if (speaking.current) window.speechSynthesis.cancel();
    };
  }, [id, speechLang]);

  useEffect(() => {
    speaking.current = state !== "idle";
  }, [state]);

  function play(rateSlow = slow) {
    const synth = window.speechSynthesis;
    window.dispatchEvent(new CustomEvent(EVENT, { detail: id }));
    synth.cancel();
    const mine = ++run.current;
    const chunks = speechChunks(text);
    if (!chunks.length) return;
    const voice = pickVoice(speechLang);
    chunks.forEach((c, i) => {
      const u = new SpeechSynthesisUtterance(c);
      u.lang = speechLang;
      if (voice) u.voice = voice;
      u.rate = rateSlow ? 0.72 : 0.95;
      if (i === chunks.length - 1)
        u.onend = () => {
          if (run.current === mine) setState("idle");
        };
      u.onerror = () => {
        if (run.current === mine && i === chunks.length - 1) setState("idle");
      };
      synth.speak(u);
    });
    setState("playing");
  }

  function stop() {
    run.current++;
    window.speechSynthesis.cancel();
    setState("idle");
  }

  if (!supported) return null;

  const chip =
    "inline-flex h-9 items-center gap-1.5 rounded-full px-3.5 text-sm font-medium transition-colors";
  return (
    <div
      className={cn(
        "flex flex-wrap items-center gap-2 print:hidden",
        className,
      )}
    >
      {state === "idle" ? (
        <button
          type="button"
          onClick={() => play()}
          className={cn(
            chip,
            "bg-hue-teal-soft text-hue-teal hover:bg-hue-teal-soft/70",
          )}
        >
          <Volume2 className="size-4" aria-hidden />
          {label ?? t("engage.raListen")}
        </button>
      ) : (
        <>
          <button
            type="button"
            onClick={() => {
              if (state === "playing") {
                window.speechSynthesis.pause();
                setState("paused");
              } else {
                window.speechSynthesis.resume();
                setState("playing");
              }
            }}
            className={cn(chip, "bg-hue-teal-soft text-hue-teal")}
            aria-live="polite"
          >
            {state === "playing" ? (
              <Pause className="size-4" aria-hidden />
            ) : (
              <Play className="size-4" aria-hidden />
            )}
            {state === "playing" ? t("engage.raPause") : t("engage.raResume")}
          </button>
          <button
            type="button"
            onClick={stop}
            className={cn(chip, "border border-border hover:bg-muted")}
          >
            <Square className="size-3.5" aria-hidden />
            {t("engage.raStop")}
          </button>
        </>
      )}
      <button
        type="button"
        aria-pressed={slow}
        onClick={() => {
          const next = !slow;
          setSlow(next);
          if (state !== "idle") play(next);
        }}
        className={cn(
          chip,
          slow
            ? "bg-hue-lavender-soft text-hue-lavender"
            : "border border-border text-muted-foreground hover:bg-muted",
        )}
      >
        <Snail className="size-4" aria-hidden />
        {t("engage.raSlower")}
      </button>
      {noVoice ? (
        <span className="w-full text-xs text-muted-foreground">
          {t("engage.raNoVoice")}
        </span>
      ) : null}
    </div>
  );
}
