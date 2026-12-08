import { MotionDetector, PressCounter, ShakeDetector, type Sample } from "@/safety/detection";

/** Builds a 50 Hz series from segments of [durationMs, g]. Gravity is on z so the magnitude equals g. */
function series(segments: [number, number][], startMs = 0): Sample[] {
  const out: Sample[] = [];
  let t = startMs;
  for (const [ms, g] of segments) for (let i = 0; i < ms / 20; i++, t += 20) out.push({ t, x: 0, y: 0, z: g + (i % 2 ? 0.02 : -0.02) });
  return out;
}
const run = (detector: MotionDetector, samples: Sample[]) => samples.map((s) => detector.push(s)).filter((d) => d !== null);

describe("crash detection", () => {
  it("detects a severe impact followed by stillness", () => {
    const hits = run(new MotionDetector({ crash: true, fall: false }), series([[2000, 1], [60, 9], [4500, 1]]));
    expect(hits).toHaveLength(1);
    expect(hits[0]).toMatchObject({ kind: "crash" });
    expect(hits[0]!.confidence).toBeGreaterThanOrEqual(0.6);
  });
  it("needs a driving speed for a medium impact", () => {
    const medium = series([[2000, 1], [60, 4.5], [4500, 1]]);
    expect(run(new MotionDetector({ crash: true, fall: false }), medium)).toHaveLength(0);
    expect(run(new MotionDetector({ crash: true, fall: false, speedMps: () => 15 }), medium)).toHaveLength(1);
  });
  it("ignores bumps and normal movement", () => {
    expect(run(new MotionDetector({ crash: true, fall: true }), series([[2000, 1], [60, 2], [4500, 1.05]]))).toHaveLength(0);
  });
  it("is off when crash detection is off", () => {
    expect(run(new MotionDetector({ crash: false, fall: false }), series([[2000, 1], [60, 9], [4500, 1]]))).toHaveLength(0);
  });
  it("becomes less sensitive after false alarms", () => {
    const borderline = series([[2000, 1], [60, 6.2], [4500, 1]]);
    expect(run(new MotionDetector({ crash: true, fall: false, falseAlerts: 0 }), borderline)).toHaveLength(1);
    expect(run(new MotionDetector({ crash: true, fall: false, falseAlerts: 4 }), borderline)).toHaveLength(0);
  });
  it("alerts at most once per cooldown", () => {
    const twice = [...series([[2000, 1], [60, 9], [4000, 1]]), ...series([[60, 9], [4500, 1]], 6100)];
    expect(run(new MotionDetector({ crash: true, fall: false }), twice)).toHaveLength(1);
  });
});

describe("fall detection", () => {
  it("detects free fall, impact, then lying still", () => {
    const hits = run(new MotionDetector({ crash: false, fall: true }), series([[2000, 1], [300, 0.1], [60, 3.5], [4500, 1]]));
    expect(hits).toHaveLength(1);
    expect(hits[0]).toMatchObject({ kind: "fall", stillAfter: true });
  });
  it("does not trigger when the person keeps moving", () => {
    const moving = series([[2000, 1], [300, 0.1], [60, 3.5], [500, 1], [4000, 1.8]]);
    expect(run(new MotionDetector({ crash: false, fall: true }), moving)).toHaveLength(0);
  });
  it("does not trigger on an impact without free fall", () => {
    expect(run(new MotionDetector({ crash: false, fall: true }), series([[2000, 1], [60, 3.5], [4500, 1]]))).toHaveLength(0);
  });
});

describe("hardware gestures", () => {
  it("shake: six strong peaks in two seconds triggers, walking does not", () => {
    const shake = new ShakeDetector();
    const strong: Sample[] = [];
    for (let i = 0; i < 8; i++) strong.push({ t: i * 200, x: 0, y: 0, z: 3.4 }, { t: i * 200 + 100, x: 0, y: 0, z: 1 });
    expect(strong.some((s) => shake.push(s))).toBe(true);
    const walk = new ShakeDetector();
    const steps: Sample[] = [];
    for (let i = 0; i < 40; i++) steps.push({ t: i * 500, x: 0, y: 0, z: i % 2 ? 1.9 : 1 });
    expect(steps.some((s) => walk.push(s))).toBe(false);
  });
  it("volume: three presses within two seconds, then a cooldown", () => {
    const counter = new PressCounter();
    expect([counter.press(0), counter.press(500), counter.press(900)]).toEqual([false, false, true]);
    expect(counter.press(1200)).toBe(false);
    expect(counter.press(1400)).toBe(false);
  });
  it("volume: slow presses do not count", () => {
    const counter = new PressCounter();
    expect([counter.press(0), counter.press(2500), counter.press(5000)]).toEqual([false, false, false]);
  });
});
