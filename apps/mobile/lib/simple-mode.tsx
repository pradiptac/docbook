import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import type { SimpleModeState } from "@docbook/api-client";
import { api } from "./api";
import { readOffline, saveOffline } from "./offline-store";
import { useSession } from "./session";

/**
 * Plan H4: Simple mode in the app, the same account setting as on the web
 * (bigger text, four big buttons on Home, a short menu). The last value is
 * kept on the phone so it still applies when the app starts offline.
 */
type Ctx = {
  on: boolean;
  by: SimpleModeState["by"];
  /** Text grows by this much while Simple mode is on. */
  scale: number;
  setOn: (on: boolean) => Promise<void>;
};

const SimpleModeContext = createContext<Ctx>({
  on: false,
  by: null,
  scale: 1,
  setOn: async () => undefined,
});

export const SIMPLE_TEXT_SCALE = 1.15;
const KEY = "simple-mode";

export function SimpleModeProvider({ children }: { children: ReactNode }) {
  const { me, roles, offline } = useSession();
  const patient = Boolean(me) && roles.includes("PATIENT");
  const userId = me?.user.id ?? null;
  const [state, setState] = useState<SimpleModeState>({ on: false, by: null });

  useEffect(() => {
    let live = true;
    if (!patient) {
      setState({ on: false, by: null });
      return;
    }
    void readOffline<SimpleModeState>(KEY).then((saved) => {
      if (live && saved) setState(saved.data);
    });
    if (!offline) {
      void api
        .getSimpleMode()
        .then((s) => {
          if (!live) return;
          setState(s);
          void saveOffline(KEY, s);
        })
        .catch(() => null);
    }
    return () => {
      live = false;
    };
  }, [patient, userId, offline]);

  const setOn = useCallback(async (on: boolean) => {
    const s = await api.setSimpleMode(on);
    setState(s);
    void saveOffline(KEY, s);
  }, []);

  const value = useMemo<Ctx>(
    () => ({
      on: patient && state.on,
      by: state.by,
      scale: patient && state.on ? SIMPLE_TEXT_SCALE : 1,
      setOn,
    }),
    [patient, state, setOn],
  );
  return (
    <SimpleModeContext.Provider value={value}>
      {children}
    </SimpleModeContext.Provider>
  );
}

export function useSimpleMode() {
  return useContext(SimpleModeContext);
}

/** For shared text components: 1, or a little bigger in Simple mode. */
export function useTextScale() {
  return useContext(SimpleModeContext).scale;
}
