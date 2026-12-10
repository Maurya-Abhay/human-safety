import { performance } from "node:perf_hooks";

const target = "http://127.0.0.1:3000/api/v1/health/ready";
const requestsPerSecond = 100;
const durationSeconds = 30;
const totalRequests = requestsPerSecond * durationSeconds;
const start = performance.now();
const latencies: number[] = [];
let failures = 0;
let nextRequest = 0;

async function worker() {
  while (true) {
    const requestIndex = nextRequest;
    nextRequest += 1;
    if (requestIndex >= totalRequests) return;

    const scheduledAt = start + (requestIndex * 1000) / requestsPerSecond;
    const delay = scheduledAt - performance.now();
    if (delay > 0) await new Promise((resolve) => setTimeout(resolve, delay));

    const requestStart = performance.now();
    try {
      const response = await fetch(target, { cache: "no-store", signal: AbortSignal.timeout(10_000) });
      await response.body?.cancel();
      if (!response.ok) failures += 1;
    } catch {
      failures += 1;
    }
    latencies.push(performance.now() - requestStart);
  }
}

function percentile(values: number[], fraction: number) {
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.min(sorted.length - 1, Math.ceil(sorted.length * fraction) - 1)];
}

const warmup = await fetch(target, { cache: "no-store", signal: AbortSignal.timeout(10_000) });
await warmup.body?.cancel();
if (!warmup.ok) throw new Error(`Local readiness endpoint returned ${warmup.status}; load test stopped.`);

await Promise.all(Array.from({ length: requestsPerSecond }, () => worker()));
const p95 = percentile(latencies, 0.95);
console.log(JSON.stringify({
  target,
  requests: latencies.length,
  failures,
  p50Ms: Math.round(percentile(latencies, 0.5)),
  p95Ms: Math.round(p95),
  maxMs: Math.round(Math.max(...latencies)),
}, null, 2));
if (failures > 0 || p95 > 400) process.exitCode = 1;
