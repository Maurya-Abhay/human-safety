"use client";

import { useEffect, useState } from "react";
import { AlertTriangle } from "lucide-react";

type MaintenanceStatus = { enabled: boolean; message: string };

export function PublicMaintenanceNotice() {
  const [status, setStatus] = useState<MaintenanceStatus | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/v1/public/maintenance", { signal: controller.signal })
      .then(async (response) => {
        const result = await response.json().catch(() => null);
        if (!response.ok || !result?.success) throw new Error("Maintenance status unavailable.");
        setStatus(result.data as MaintenanceStatus);
      })
      .catch(() => {
        // Unknown status is not shown to visitors: a false "service unavailable" banner on a healthy site is worse than
        // none. Failures are logged by the endpoint and reported by /api/v1/health/ready.
      });
    return () => controller.abort();
  }, []);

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
