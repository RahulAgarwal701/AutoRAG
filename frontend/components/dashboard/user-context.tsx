"use client";

import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";

import { api, type Agent, type CurrentUser } from "@/lib/api/client";

type WorkspaceContextValue = {
  user: CurrentUser | null;
  agents: Agent[];
  loading: boolean;
  refreshUser: () => Promise<void>;
  refreshAgents: () => Promise<void>;
  setUser: (user: CurrentUser) => void;
};

const WorkspaceContext = createContext<WorkspaceContextValue | null>(null);

/** Loads the signed-in user and their agents once for the whole dashboard. */
export function WorkspaceProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<CurrentUser | null>(null);
  const [agents, setAgents] = useState<Agent[]>([]);
  const [loading, setLoading] = useState(true);

  const refreshUser = useCallback(async () => {
    try { setUser(await api.me()); } catch { /* apiRequest redirects on 401 */ }
  }, []);
  const refreshAgents = useCallback(async () => {
    try { setAgents(await api.listAgents()); } catch { /* shown by pages */ }
  }, []);

  useEffect(() => {
    void Promise.all([refreshUser(), refreshAgents()]).finally(() => setLoading(false));
  }, [refreshUser, refreshAgents]);

  return (
    <WorkspaceContext.Provider value={{ user, agents, loading, refreshUser, refreshAgents, setUser }}>
      {children}
    </WorkspaceContext.Provider>
  );
}

export function useWorkspace(): WorkspaceContextValue {
  const context = useContext(WorkspaceContext);
  if (!context) throw new Error("useWorkspace must be used inside WorkspaceProvider");
  return context;
}
