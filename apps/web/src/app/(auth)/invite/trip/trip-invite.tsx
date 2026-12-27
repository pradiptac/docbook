"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { HeartHandshake, Link2Off, Plane, ShieldCheck } from "lucide-react";
import type { TourismLinkPreview } from "@docbook/business-logic";
import { callTourism } from "@/components/tourism/parts";
import { useT } from "@/components/i18n/locale-provider";
import { HUE_TILE } from "@/lib/hues";

const KEY = "docbook_trip_invite";
const HERE = encodeURIComponent("/invite/trip");

/** The token from the address, or the one kept in this tab while signing in. */
function takeToken(): string | null {
  const fromHash = window.location.hash.slice(1);
  try {
    if (fromHash) {
      sessionStorage.setItem(KEY, fromHash);
      // Out of the address bar and the history.
      window.history.replaceState(window.history.state, "", "/invite/trip");
      return fromHash;
    }
    return sessionStorage.getItem(KEY);
  } catch {
    return fromHash || null;
  }
}

function forget() {
  try {
    sessionStorage.removeItem(KEY);
  } catch {
    // Private mode: nothing was kept.
  }
}

type State =
  | { at: "loading" }
  | { at: "sign-in" }
  | { at: "ready"; token: string; from: TourismLinkPreview }
  | { at: "gone" }
  | { at: "own" }
  | { at: "error"; message: string };

export function TripInvite({ signedIn }: { signedIn: boolean }) {
  const t = useT();
  const router = useRouter();
  const [state, setState] = useState<State>({ at: "loading" });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let live = true;
    async function load() {
      const token = takeToken();
      if (!token) return setState({ at: "gone" });
      if (!signedIn) return setState({ at: "sign-in" });
      const res = await callTourism<TourismLinkPreview>(t, "POST", "invite-links/preview", { token });
      if (!live) return;
      if (res.ok) return setState({ at: "ready", token, from: res.data });
      if (res.code === "INVITE_INVALID" || res.code === "VALIDATION_ERROR") {
        forget();
        return setState({ at: "gone" });
      }
      if (res.code === "OWN_INVITE") {
        forget();
        return setState({ at: "own" });
      }
      setState({ at: "error", message: res.message });
    }
    void load();
    return () => {
      live = false;
    };
    // Once: `t` changes with the language only.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [signedIn]);

  async function accept(token: string) {
    setBusy(true);
    setError(null);
    const res = await callTourism<{ caseId: string }>(t, "POST", "invite-links/accept", { token }, "tourism.eTooManyHelpers");
    if (res.ok) {
      forget();
      router.replace(`/patient/medical-tourism/${res.data.caseId}`);
      return;
    }
    setBusy(false);
    if (res.code === "INVITE_INVALID") {
      forget();
      return setState({ at: "gone" });
    }
    setError(res.message);
  }

  if (state.at === "loading") return <p className="text-sm text-muted-foreground">{t("tourism.checking")}</p>;

  if (state.at === "sign-in") {
    return (
      <div className="flex flex-col gap-2">
        <Link href={`/login?next=${HERE}`} className="uv-btn-primary h-11">
          {t("tourism.signIn")}
        </Link>
        <Link href={`/register?next=${HERE}`} className="uv-btn-secondary h-11">
          {t("tourism.register")}
        </Link>
      </div>
    );
  }

  if (state.at === "ready") {
    return (
      <div className="flex flex-col gap-4">
        <div className="flex items-center gap-3">
          <span className={`inline-flex size-11 shrink-0 items-center justify-center rounded-2xl ${HUE_TILE.rose}`}>
            <HeartHandshake className="size-5" aria-hidden />
          </span>
          <div className="min-w-0">
            <p className="text-sm font-semibold">{t("tourism.inviteFrom", { name: state.from.fromFirstName })}</p>
            <p className="text-xs text-muted-foreground">{t(`tourism.role.${state.from.role}`)}</p>
          </div>
        </div>
        <ul className="flex flex-col gap-2 text-sm">
          <li className="flex items-start gap-2.5">
            <Plane className="mt-0.5 size-4 shrink-0 text-hue-sky" aria-hidden />
            {t("tourism.inviteSee")}
          </li>
          <li className="flex items-start gap-2.5">
            <ShieldCheck className="mt-0.5 size-4 shrink-0 text-hue-teal" aria-hidden />
            {t("tourism.inviteHealth")}
          </li>
        </ul>
        {error ? (
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
        ) : null}
        <div className="flex flex-col gap-2">
          <button type="button" disabled={busy} className="uv-btn-primary h-11" onClick={() => void accept(state.token)}>
            {t("tourism.accept")}
          </button>
          <Link href="/" className="uv-btn-ghost h-11" onClick={forget}>
            {t("tourism.notNow")}
          </Link>
        </div>
      </div>
    );
  }

  const text =
    state.at === "gone"
      ? { title: t("tourism.goneTitle"), body: t("tourism.goneBody") }
      : state.at === "own"
        ? { title: t("tourism.ownTitle"), body: t("tourism.ownBody") }
        : { title: null, body: state.message };
  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center gap-3">
        <span className={`inline-flex size-11 shrink-0 items-center justify-center rounded-2xl ${HUE_TILE.amber}`}>
          <Link2Off className="size-5" aria-hidden />
        </span>
        <div className="min-w-0">
          {text.title ? <p className="text-sm font-semibold">{text.title}</p> : null}
          <p className="text-sm text-muted-foreground">{text.body}</p>
        </div>
      </div>
      <Link href={state.at === "own" ? "/patient/medical-tourism" : "/"} className="uv-btn-secondary h-11">
        {t(state.at === "own" ? "tourism.title" : "tourism.goHome")}
      </Link>
    </div>
  );
}
