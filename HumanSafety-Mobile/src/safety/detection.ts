/**
 * On-device motion logic. Pure functions and small state machines (no React, no native modules) so they can be tested
 * with synthetic data. Accelerometer samples are in g (1 g = gravity), as expo-sensors reports them.
 *
 * These detectors only ever SUGGEST an event. A suspected crash or fall always starts a countdown the person can answer
 * ("I'm OK" / "I need help"); nothing is sent just because a threshold was crossed.
 */
export type Sample = { t: number; x: number; y: number; z: number };
export type DetectionKind = "crash" | "fall";
export type Detection = { kind: DetectionKind; confidence: number; peakG: number; stillAfter: boolean; atMs: number };
export type TravelMode = "unknown" | "stationary" | "walking" | "riding";

export const magnitude = (s: Pick<Sample, "x" | "y" | "z">) => Math.hypot(s.x, s.y, s.z);

export function classifySpeed(speedMps: number | null): TravelMode {
  if (speedMps === null || !Number.isFinite(speedMps) || speedMps < 0) return "unknown";
  if (speedMps < 0.5) return "stationary";
  if (speedMps < 3) return "walking";
  return "riding";
}

export type MotionOptions = {
  crash: boolean;
  fall: boolean;
  /** How many suspected events the person already dismissed as false alarms; each one makes detection less sensitive. */
  falseAlerts?: number;
  /** Latest GPS speed in m/s, if known. A hard impact right after driving speed is far more likely a real crash. */
  speedMps?: () => number | null;
};

const FREEFALL_G = 0.35;
const FREEFALL_MIN_MS = 100;
const FREEFALL_TO_IMPACT_MS = 1200;
const STILL_AFTER_MS = 500;
const STILL_WINDOW_MS = 3000;
const COOLDOWN_MS = 60_000;
const MIN_CONFIDENCE = 0.6;

const mean = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / (xs.length || 1);
const stdev = (xs: number[]) => { const m = mean(xs); return Math.sqrt(mean(xs.map((v) => (v - m) ** 2))); };
const clamp01 = (v: number) => Math.max(0, Math.min(1, v));

export class MotionDetector {
  private buffer: { t: number; g: number }[] = [];
  private freeFallStart: number | null = null;
  private freeFallEnd: number | null = null;
  private candidate: { t: number; peak: number; afterFreeFall: boolean; speed: number | null } | null = null;
  private cooldownUntil = 0;
  private readonly scale: number;

  constructor(private readonly options: MotionOptions) {
    this.scale = 1 + 0.15 * Math.min(options.falseAlerts ?? 0, 6);
  }

  /** Feed samples in time order. Returns a detection at most once per cooldown, otherwise null. */
  push(sample: Sample): Detection | null {
    const g = magnitude(sample);
    const t = sample.t;
    this.buffer.push({ t, g });
    while (this.buffer.length && t - this.buffer[0]!.t > 8000) this.buffer.shift();
    if (t < this.cooldownUntil) return null;

    if (g < FREEFALL_G) {
      if (this.freeFallStart === null) this.freeFallStart = t;
      if (t - this.freeFallStart >= FREEFALL_MIN_MS) this.freeFallEnd = t;
    } else {
      this.freeFallStart = null;
    }

    const crashPeak = 4 * this.scale;
    const fallPeak = 2.5 * this.scale;
    const lowest = Math.min(this.options.crash ? crashPeak : Infinity, this.options.fall ? fallPeak : Infinity);
    if (!this.candidate && g >= lowest) {
      const afterFreeFall = this.freeFallEnd !== null && t - this.freeFallEnd <= FREEFALL_TO_IMPACT_MS;
      this.candidate = { t, peak: g, afterFreeFall, speed: this.options.speedMps?.() ?? null };
    } else if (this.candidate && t - this.candidate.t < 300 && g > this.candidate.peak) {
      this.candidate.peak = g; // the real peak of the same impact
    }

    if (this.candidate && t - this.candidate.t >= STILL_AFTER_MS + STILL_WINDOW_MS) {
      const c = this.candidate;
      this.candidate = null;
      const window = this.buffer.filter((b) => b.t >= c.t + STILL_AFTER_MS && b.t <= c.t + STILL_AFTER_MS + STILL_WINDOW_MS).map((b) => b.g);
      if (window.length < 10) return null;
      const avg = mean(window);
      const sd = stdev(window);
      const still = sd <= 0.12 && avg >= 0.85 && avg <= 1.15;
      const calm = sd <= 0.3;
      const result = this.judge(c, still, calm);
      if (result) { this.cooldownUntil = t + COOLDOWN_MS; this.freeFallEnd = null; }
      return result;
    }
    return null;
  }

  private judge(c: { t: number; peak: number; afterFreeFall: boolean; speed: number | null }, still: boolean, calm: boolean): Detection | null {
    const driving = (c.speed ?? 0) >= 8; // about 29 km/h
    const crashPeak = 4 * this.scale;
    const fallPeak = 2.5 * this.scale;
    if (this.options.crash && (c.peak >= 6 * this.scale || (c.peak >= crashPeak && driving)) && (calm || c.peak >= 8 * this.scale)) {
      const confidence = clamp01(0.4 + (c.peak - 4) / 12 + (driving ? 0.2 : 0) + (still ? 0.1 : 0));
      if (confidence >= MIN_CONFIDENCE) return { kind: "crash", confidence, peakG: c.peak, stillAfter: still, atMs: c.t };
    }
    if (this.options.fall && c.afterFreeFall && c.peak >= fallPeak && still) {
      const confidence = clamp01(0.5 + 0.2 + 0.2 + (c.peak - 2.5) / 10);
      if (confidence >= MIN_CONFIDENCE) return { kind: "fall", confidence, peakG: c.peak, stillAfter: true, atMs: c.t };
    }
    return null;
  }
}

/** "Shake the phone hard several times" SOS. Strong peaks only, so walking or running does not trigger it. */
export class ShakeDetector {
  private peaks: number[] = [];
  private lastPeak = -Infinity;
  private cooldownUntil = 0;
  constructor(private readonly required = 6, private readonly windowMs = 2000, private readonly peakG = 3) {}

  push(sample: Sample): boolean {
    const g = magnitude(sample);
    const t = sample.t;
    if (t < this.cooldownUntil) return false;
    if (g >= this.peakG && t - this.lastPeak >= 120) {
      this.lastPeak = t;
      this.peaks.push(t);
    }
    this.peaks = this.peaks.filter((p) => t - p <= this.windowMs);
    if (this.peaks.length >= this.required) { this.peaks = []; this.cooldownUntil = t + 8000; return true; }
    return false;
  }
}

/** Estimates a held volume key from repeated volume changes; native volume observers do not expose key-down/up. */
export class VolumeHoldDetector {
  private startedAt: number | null = null;
  private lastChangeAt: number | null = null;
  private changeCount = 0;
  private cooldownUntil = 0;
  constructor(
    private readonly holdMs = 3000,
    private readonly maxRepeatGapMs = 650,
    private readonly cooldownMs = 8000,
  ) {}

  change(t: number): boolean {
    if (t < this.cooldownUntil) return false;
    if (this.lastChangeAt === null || t - this.lastChangeAt > this.maxRepeatGapMs) {
      this.startedAt = t;
      this.changeCount = 1;
    } else {
      this.changeCount += 1;
    }
    this.lastChangeAt = t;
    if (this.startedAt !== null && this.changeCount >= 4 && t - this.startedAt >= this.holdMs) {
      this.startedAt = null;
      this.lastChangeAt = null;
      this.changeCount = 0;
      this.cooldownUntil = t + this.cooldownMs;
      return true;
    }
    return false;
  }
}
