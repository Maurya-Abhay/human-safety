import { classifySpeed, MotionDetector, ShakeDetector, VolumeHoldDetector, type Sample } from "@/safety/detection";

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
  it("volume: repeated changes spanning three seconds trigger once, then cool down", () => {
    const hold = new VolumeHoldDetector();
    expect(hold.change(0)).toBe(false);
    expect(hold.change(500)).toBe(false);
    let triggered = false;
    for (let t = 600; t <= 3000; t += 100) triggered = hold.change(t) || triggered;
    expect(triggered).toBe(true);
    expect(hold.change(3100)).toBe(false);
  });
  it("volume: gaps between changes reset the estimated hold", () => {
    const hold = new VolumeHoldDetector();
    expect([hold.change(0), hold.change(700), hold.change(1400), hold.change(2100), hold.change(2800), hold.change(3500)]).toEqual([
      false, false, false, false, false, false,
    ]);
  });
  it("estimates stationary, walking, and riding from valid GPS speed", () => {
    expect(classifySpeed(null)).toBe("unknown");
    expect(classifySpeed(0.2)).toBe("stationary");
    expect(classifySpeed(1.5)).toBe("walking");
    expect(classifySpeed(5)).toBe("riding");
  });
});
