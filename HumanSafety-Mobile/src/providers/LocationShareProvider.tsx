import React, { createContext, useCallback, useContext, useMemo, useState } from "react";
import { api } from "@/api/instance";
import { useForegroundTracker, type TrackerStatus } from "@/permissions/useForegroundTracker";

interface Value {
  activeShareId: string | null;
  status: TrackerStatus;
  lastSentAt: string | null;
  attach: (shareId: string) => void;
  detach: () => void;
}

const Ctx = createContext<Value | null>(null);

/** Streams positions for ONE active share the user started, only while the app is open. The server enforces consent/expiry. */
export function LocationShareProvider({ children }: { children: React.ReactNode }) {
  const [activeShareId, setActive] = useState<string | null>(null);

  const post = useCallback(
    (p: Parameters<typeof api.location.postUpdate>[1]) => api.location.postUpdate(activeShareId as string, p),
    [activeShareId]
  );

  const { status, lastSentAt } = useForegroundTracker(!!activeShareId, post);

  const value = useMemo(
    () => ({ activeShareId, status, lastSentAt, attach: setActive, detach: () => setActive(null) }),
    [activeShareId, status, lastSentAt]
  );

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useLocationShare(): Value {
  const v = useContext(Ctx);
  if (!v) throw new Error("useLocationShare outside provider");
  return v;
}