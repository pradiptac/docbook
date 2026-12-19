import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import * as SecureStore from "expo-secure-store";
import type { UserRole } from "@docbook/shared-types";
import { useSession } from "./session";

/** Which part of Docbook the tabs show. Users with several roles can switch. */
export type Workspace = "patient" | "doctor" | "clinic" | "admin";

export const WORKSPACE_LABELS: Record<Workspace, string> = {
  patient: "My health",
  doctor: "Doctor",
  clinic: "Clinic",
  admin: "Admin",
};

/** Tab each workspace opens on. */
export const WORKSPACE_HOME: Record<Workspace, string> = {
  patient: "/(app)",
  doctor: "/(app)/doctor-home",
  clinic: "/(app)/front-desk",
  admin: "/(app)/admin-home",
};

const STORE_KEY = "docbook.workspace";

export function workspacesFor(roles: UserRole[]): Workspace[] {
  const out: Workspace[] = [];
  if (roles.includes("SUPER_ADMIN")) out.push("admin");
  if (roles.includes("CLINIC_OWNER") || roles.includes("CLINIC_STAFF")) out.push("clinic");
  if (roles.includes("DOCTOR")) out.push("doctor");
  out.push("patient");
  return out;
}

type WorkspaceState = {
  workspace: Workspace;
  available: Workspace[];
  setWorkspace: (next: Workspace) => void;
  isClinicOwner: boolean;
};

const WorkspaceContext = createContext<WorkspaceState | null>(null);

export function WorkspaceProvider({ children }: { children: ReactNode }) {
  const { roles, me } = useSession();
  const available = useMemo(() => workspacesFor(roles), [roles]);
  const [chosen, setChosen] = useState<Workspace | null>(null);

  useEffect(() => {
    let live = true;
    SecureStore.getItemAsync(STORE_KEY)
      .then((v) => {
        if (live && v) setChosen(v as Workspace);
      })
      .catch(() => null);
    return () => {
      live = false;
    };
  }, [me?.user.id]);

  const workspace: Workspace =
    chosen && available.includes(chosen) ? chosen : (available[0] ?? "patient");

  const setWorkspace = useCallback((next: Workspace) => {
    setChosen(next);
    void SecureStore.setItemAsync(STORE_KEY, next).catch(() => null);
  }, []);

  const value = useMemo(
    () => ({
      workspace,
      available,
      setWorkspace,
      isClinicOwner: roles.includes("CLINIC_OWNER") || roles.includes("SUPER_ADMIN"),
    }),
    [workspace, available, setWorkspace, roles],
  );
  return <WorkspaceContext.Provider value={value}>{children}</WorkspaceContext.Provider>;
}

export function useWorkspace() {
  const ctx = useContext(WorkspaceContext);
  if (!ctx) throw new Error("useWorkspace must be used within WorkspaceProvider");
  return ctx;
}
