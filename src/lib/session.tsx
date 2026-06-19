import { createContext, useContext, useEffect, useState, ReactNode } from "react";
import { api, Session } from "../api";

interface SessionCtx {
  sessions: Session[];
  active: Session | null;
  setActive: (id: string) => void;
  refresh: () => Promise<void>;
}

const Ctx = createContext<SessionCtx>(null!);
const KEY = "cw.activeSession";

export function SessionProvider({ children }: { children: ReactNode }) {
  const [sessions, setSessions] = useState<Session[]>([]);
  const [activeId, setActiveId] = useState<string | null>(localStorage.getItem(KEY));

  async function refresh() {
    const list = await api.listSessions();
    setSessions(list);
    const stored = localStorage.getItem(KEY);
    const valid = list.find((s) => s.id === stored);
    if (!valid) {
      const open = list.find((s) => s.status === "open") ?? list[0];
      if (open) {
        localStorage.setItem(KEY, open.id);
        setActiveId(open.id);
      }
    }
  }

  useEffect(() => {
    refresh();
  }, []);

  function setActive(id: string) {
    localStorage.setItem(KEY, id);
    setActiveId(id);
  }

  const active = sessions.find((s) => s.id === activeId) ?? null;
  return <Ctx.Provider value={{ sessions, active, setActive, refresh }}>{children}</Ctx.Provider>;
}

export const useSession = () => useContext(Ctx);
