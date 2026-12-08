import { useEffect, useRef, useState } from "react";

/** In-memory only: the registration proof is single-use and never persisted. */
let pending: { phone: string; proof: string } | null = null;
export const registrationProof = {
  set: (phone: string, proof: string) => { pending = { phone, proof }; },
  take: (phone: string) => (pending && pending.phone === phone ? pending.proof : null),
  clear: () => { pending = null; },
};

/** Seconds remaining for the resend button. */
export function useCountdown(initial: number) {
  const [left, setLeft] = useState(initial);
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);
  useEffect(() => {
    timer.current = setInterval(() => setLeft((s) => (s > 0 ? s - 1 : 0)), 1000);
    return () => { if (timer.current) clearInterval(timer.current); };
  }, []);
  return { left, restart: (s = initial) => setLeft(s) };
}
