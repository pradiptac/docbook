"use client";

import { useEffect, useRef, useState } from "react";
import { Mic, MicOff } from "lucide-react";

/**
 * Voice dictation with the browser's own speech recognition (Chrome, Edge,
 * Safari). Nothing is recorded or sent to Docbook: the words go straight
 * into the field. Hidden where the browser can't do it.
 */

export const DICTATE_LANGS = [
  { code: "en-IN", label: "English (India)" },
  { code: "hi-IN", label: "हिन्दी" },
  { code: "bn-IN", label: "বাংলা" },
  { code: "ta-IN", label: "தமிழ்" },
  { code: "te-IN", label: "తెలుగు" },
  { code: "mr-IN", label: "मराठी" },
  { code: "gu-IN", label: "ગુજરાતી" },
  { code: "kn-IN", label: "ಕನ್ನಡ" },
] as const;

const LANG_KEY = "docbook.dictateLang";
const LANG_EVENT = "docbook:dictate-lang";

type RecResult = { isFinal: boolean; 0: { transcript: string } };
type RecEvent = { resultIndex: number; results: ArrayLike<RecResult> };
type Recognition = {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  start(): void;
  stop(): void;
  onresult: ((e: RecEvent) => void) | null;
  onerror: ((e: { error: string }) => void) | null;
  onend: (() => void) | null;
};
type RecognitionCtor = new () => Recognition;

function ctor(): RecognitionCtor | null {
  if (typeof window === "undefined") return null;
  const w = window as unknown as {
    SpeechRecognition?: RecognitionCtor;
    webkitSpeechRecognition?: RecognitionCtor;
  };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

function readLang() {
  try {
    return localStorage.getItem(LANG_KEY) || "en-IN";
  } catch {
    return "en-IN";
  }
}

/** Adds dictated words to existing text with one space between. */
export function joinText(current: string, words: string) {
  const w = words.trim();
  if (!w) return current;
  const sentence =
    /[.!?]\s*$/.test(current) || !current.trim()
      ? w.charAt(0).toUpperCase() + w.slice(1)
      : w;
  return current.trim()
    ? `${current.replace(/\s+$/, "")} ${sentence}`
    : sentence;
}

function useSupported() {
  const [ok, setOk] = useState(false);
  useEffect(() => {
    const id = setTimeout(() => setOk(Boolean(ctor())), 0);
    return () => clearTimeout(id);
  }, []);
  return ok;
}

/** Language picker shared by every dictation button on the page. */
export function DictateLanguage({ className = "" }: { className?: string }) {
  const supported = useSupported();
  const [lang, setLang] = useState("en-IN");
  useEffect(() => {
    const id = setTimeout(() => setLang(readLang()), 0);
    return () => clearTimeout(id);
  }, []);
  if (!supported) return null;
  return (
    <label
      className={`inline-flex items-center gap-1.5 text-xs text-muted-foreground ${className}`}
    >
      <Mic className="size-3.5 text-hue-rose" aria-hidden />
      Dictate in
      <select
        className="uv-input h-8 w-auto py-0 text-xs"
        value={lang}
        onChange={(e) => {
          setLang(e.target.value);
          try {
            localStorage.setItem(LANG_KEY, e.target.value);
          } catch {
            /* private mode */
          }
          window.dispatchEvent(new Event(LANG_EVENT));
        }}
      >
        {DICTATE_LANGS.map((l) => (
          <option key={l.code} value={l.code}>
            {l.label}
          </option>
        ))}
      </select>
    </label>
  );
}

/** Mic button for one field. `onText` gets each finished phrase. */
export function DictateButton({
  onText,
  label,
  className = "",
}: {
  onText: (words: string) => void;
  label: string;
  className?: string;
}) {
  const supported = useSupported();
  const [on, setOn] = useState(false);
  const [hint, setHint] = useState<string | null>(null);
  const rec = useRef<Recognition | null>(null);
  const cb = useRef(onText);
  useEffect(() => {
    cb.current = onText;
  }, [onText]);
  useEffect(() => () => rec.current?.stop(), []);

  if (!supported) return null;

  function start() {
    const C = ctor();
    if (!C) return;
    // One field listens at a time.
    window.dispatchEvent(new Event("docbook:dictate-stop"));
    const r = new C();
    r.lang = readLang();
    r.continuous = true;
    r.interimResults = true;
    r.onresult = (e) => {
      let interim = "";
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const res = e.results[i]!;
        if (res.isFinal) cb.current(res[0].transcript);
        else interim += res[0].transcript;
      }
      setHint(interim || null);
    };
    r.onerror = (e) => {
      setHint(
        e.error === "not-allowed" || e.error === "service-not-allowed"
          ? "Allow the microphone to dictate"
          : e.error === "no-speech"
            ? "Didn't hear anything"
            : null,
      );
    };
    r.onend = () => {
      setOn(false);
      rec.current = null;
      window.removeEventListener("docbook:dictate-stop", stop);
    };
    rec.current = r;
    window.addEventListener("docbook:dictate-stop", stop);
    setHint(null);
    setOn(true);
    try {
      r.start();
    } catch {
      setOn(false);
    }
  }
  function stop() {
    rec.current?.stop();
  }

  return (
    <span className={`inline-flex items-center gap-1.5 ${className}`}>
      {on || hint ? (
        <span
          role="status"
          className="max-w-48 truncate rounded-md bg-background/90 px-1.5 text-[11px] text-muted-foreground"
        >
          {hint ?? "Listening…"}
        </span>
      ) : null}
      <button
        type="button"
        onClick={(e) => {
          e.preventDefault();
          if (on) stop();
          else start();
        }}
        aria-label={on ? `Stop dictating ${label}` : `Dictate ${label}`}
        aria-pressed={on}
        title={on ? "Stop dictating" : "Dictate"}
        className={`grid size-7 shrink-0 place-items-center rounded-lg transition-colors ${
          on
            ? "bg-hue-rose text-white"
            : "bg-hue-rose-soft text-hue-rose hover:bg-hue-rose/20"
        }`}
      >
        {on ? (
          <MicOff className="size-3.5" aria-hidden />
        ) : (
          <Mic className="size-3.5" aria-hidden />
        )}
      </button>
    </span>
  );
}
