"use client";

import { useEffect, useState } from "react";
import { AlertTriangle } from "lucide-react";

type MaintenanceStatus = { enabled: boolean; message: string };

export function PublicMaintenanceNotice() {
  const [status, setStatus] = useState<MaintenanceStatus | null>(null);
  const [error, setError] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/v1/public/maintenance", { cache: "no-store", signal: controller.signal })
      .then(async (response) => {
        const result = await response.json().catch(() => null);
        if (!response.ok || !result?.success) throw new Error("Maintenance status unavailable.");
        setStatus(result.data as MaintenanceStatus);
      })
      .catch(() => {
        if (!controller.signal.aborted) setError(true);
      });
    return () => controller.abort();
  }, []);

  if (error) {
    return <p role="status" className="bg-amber-50 px-4 py-2 text-center text-xs text-amber-900">Service status is temporarily unavailable.</p>;
  }
  if (!status?.enabled) return null;
  return (
    <aside role="status" className="border-b border-amber-300 bg-amber-50 px-4 py-3 text-amber-950">
      <div className="mx-auto flex max-w-6xl items-start gap-2.5">
        <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
        <div><p className="text-sm font-bold">Scheduled maintenance</p><p className="mt-0.5 text-sm leading-5">{status.message}</p></div>
      </div>
    </aside>
  );
}
