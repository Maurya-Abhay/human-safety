
"use client";

import { useEffect, useState } from "react";
import { AlertTriangle, Wrench } from "lucide-react";

type MaintenanceStatus = {
  enabled: boolean;
  message: string;
};

export function PublicMaintenanceNotice() {
  const [status, setStatus] = useState<MaintenanceStatus | null>(null);

  useEffect(() => {
    const controller = new AbortController();

    fetch("/api/v1/public/maintenance", {
      signal: controller.signal,
      cache: "no-store",
    })
      .then(async (response) => {
        const result = await response.json().catch(() => null);

        if (!response.ok || !result?.success) {
          throw new Error("Maintenance status unavailable.");
        }

        setStatus(result.data as MaintenanceStatus);
      })
      .catch(() => {
        // Do not display an unverified maintenance notice.
      });

    return () => controller.abort();
  }, []);

  if (!status?.enabled) return null;

  return (
    <aside
      role="status"
      aria-live="polite"
      className="border-b border-amber-200 bg-amber-50 dark:border-amber-900/60 dark:bg-amber-950/30"
    >
      <div className="mx-auto flex max-w-6xl items-start gap-3 px-4 py-3 sm:px-6">
        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-amber-100 text-amber-700 dark:bg-amber-900/50 dark:text-amber-400">
          <AlertTriangle
            className="h-4 w-4"
            aria-hidden="true"
          />
        </span>

        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-xs font-bold text-amber-950 dark:text-amber-200 sm:text-sm">
              Scheduled maintenance
            </h2>

            <span className="inline-flex items-center gap-1 rounded-full bg-amber-200/70 px-2 py-0.5 text-[10px] font-semibold text-amber-900 dark:bg-amber-900/50 dark:text-amber-300">
              <Wrench className="h-3 w-3" aria-hidden="true" />
              Service update
            </span>
          </div>

          <p className="mt-1 text-xs leading-5 text-amber-900/85 dark:text-amber-200/80">
            {status.message}
          </p>
        </div>
      </div>
    </aside>
  );
}
