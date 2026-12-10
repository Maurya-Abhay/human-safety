"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  Activity,
  AlertCircle,
  ArrowRight,
  BellRing,
  Building2,
  CheckCircle2,
  ChevronRight,
  Compass,
  Eye,
  HeartHandshake,
  Layers3,
  LockKeyhole,
  MapPin,
  MessageCircle,
  RotateCcw,
  ShieldCheck,
  SlidersHorizontal,
  Users,
  type LucideIcon,
} from "lucide-react";
import { usePublicTheme } from "@/components/public/theme";

type FeatureKey =
  | "emergency"
  | "location"
  | "family"
  | "organizations"
  | "checkins"
  | "assistant";

type Feature = {
  key: FeatureKey;
  code: string;
  icon: LucideIcon;
  title: string;
  description: string;
  control: string;
  boundary: string;
  href: string;
  metrics: { label: string; value: string }[];
};

const FEATURES: Feature[] = [
  {
    key: "emergency",
    code: "01 / EMERGENCY",
    icon: BellRing,
    title: "Emergency status",
    description:
      "Create an emergency event and share its actual status with the trusted contacts you select. The platform does not pretend that emergency services have been dispatched.",
    control: "Manual trigger · Selected recipients · Event updates",
    boundary: "A notification is not proof that help has been dispatched.",
    href: "/features",
    metrics: [
      { label: "Trigger", value: "User initiated" },
      { label: "Recipients", value: "Selected contacts" },
    ],
  },
  {
    key: "location",
    code: "02 / LOCATION",
    icon: MapPin,
    title: "Location sharing",
    description:
      "Share location for a clear purpose and defined time window, with visible permission controls and the ability to stop sharing.",
    control: "Purpose based · Time limited · Revocable",
    boundary: "Family membership does not automatically grant location access.",
    href: "/features",
    metrics: [
      { label: "Access", value: "Consent based" },
      { label: "Control", value: "Stop sharing" },
    ],
  },
  {
    key: "family",
    code: "03 / FAMILY",
    icon: Users,
    title: "Family connections",
    description:
      "Organize family invitations and member permissions while keeping each person's privacy choices independent.",
    control: "Invitations · Member roles · Individual permissions",
    boundary: "A family relationship is not blanket consent to personal data.",
    href: "/features",
    metrics: [
      { label: "Membership", value: "Invitation based" },
      { label: "Permissions", value: "Per member" },
    ],
  },
  {
    key: "organizations",
    code: "04 / ORGANIZATIONS",
    icon: Building2,
    title: "Reviewed organizations",
    description:
      "Explore organization profiles and their listed services with clear context about what has been reviewed and what remains unconfirmed.",
    control: "Reviewed profiles · Service details · Request pathways",
    boundary: "A reviewed listing does not guarantee real-time availability.",
    href: "/organizations",
    metrics: [
      { label: "Profiles", value: "Reviewed" },
      { label: "Availability", value: "Check directly" },
    ],
  },
  {
    key: "checkins",
    code: "05 / CHECK-INS",
    icon: ShieldCheck,
    title: "Safety check-ins",
    description:
      "Set check-in reminders for travel, commutes or everyday routines and choose who may receive an overdue update.",
    control: "Custom schedule · Grace period · Opt-in contacts",
    boundary: "A missed check-in is a reason to follow up, not proof of danger.",
    href: "/features",
    metrics: [
      { label: "Schedule", value: "Custom" },
      { label: "Alerts", value: "Opt in" },
    ],
  },
  {
    key: "assistant",
    code: "06 / GUIDANCE",
    icon: MessageCircle,
    title: "Safety assistant",
    description:
      "Access informational safety guidance and preparation checklists with clear notes about the limits of automated assistance.",
    control: "Informational guidance · Clear boundaries",
    boundary: "Guidance does not replace emergency responders or professionals.",
    href: "/features",
    metrics: [
      { label: "Purpose", value: "Information" },
      { label: "Role", value: "Supportive aid" },
    ],
  },
];

const HOW_IT_WORKS = [
  {
    number: "01",
    title: "Set up your trusted circle",
    description:
      "Choose the people you trust and keep invitations, relationships and permissions clear.",
    detail: "You decide who is included and what each connection can access.",
  },
  {
    number: "02",
    title: "Choose what to share",
    description:
      "Use check-ins, location sharing or emergency updates only when they fit your situation.",
    detail: "Sharing should be purposeful, visible and revocable.",
  },
  {
    number: "03",
    title: "Review the real status",
    description:
      "Follow available event and delivery updates, then take another appropriate action when needed.",
    detail: "Queued, sent, delivered and acknowledged are different states.",
  },
];

const PRINCIPLES = [
  {
    icon: LockKeyhole,
    title: "Consent before visibility",
    description:
      "Personal sharing should follow clear permissions, a stated purpose and the controls shown to the person sharing.",
  },
  {
    icon: Eye,
    title: "Honest status information",
    description:
      "The interface should distinguish a request being created, sent, delivered and explicitly acknowledged.",
  },
  {
    icon: SlidersHorizontal,
    title: "Control that stays accessible",
    description:
      "People should be able to review permissions and stop or change sharing when their circumstances change.",
  },
  {
    icon: HeartHandshake,
    title: "Responsible support",
    description:
      "Technology can help people coordinate, but it cannot guarantee another person's response or replace emergency services.",
  },
];

const AUDIENCES = [
  {
    icon: Users,
    eyebrow: "FOR INDIVIDUALS & FAMILIES",
    title: "Build a trusted circle",
    description:
      "Keep important people connected through family tools, check-ins and sharing controls that respect individual consent.",
    points: [
      "Manage family invitations and roles",
      "Choose trusted contacts",
      "Control location and status sharing",
    ],
    href: "/features",
    link: "Explore safety features",
  },
  {
    icon: Compass,
    eyebrow: "FOR PEOPLE SEEKING SUPPORT",
    title: "Explore support organizations",
    description:
      "Review available organization profiles and understand their listed services before deciding whether to contact them.",
    points: [
      "Browse reviewed profiles",
      "Understand listed services",
      "Check service details directly",
    ],
    href: "/organizations",
    link: "Explore organizations",
  },
  {
    icon: Building2,
    eyebrow: "FOR SERVICE PROVIDERS",
    title: "Connect with your community",
    description:
      "Submit organization information for review and manage service details if your organization is approved and onboarded.",
    points: [
      "Submit an organization application",
      "Provide accurate service information",
      "Manage requests through authorized access",
    ],
    href: "/organizations",
    link: "Apply as an organization",
  },
];

const FAQS = [
  {
    question: "Does creating an emergency event contact emergency services?",
    answer:
      "No. Creating an event does not dispatch or contact emergency services. It initiates only the configured workflows for selected recipients. Contact the appropriate local emergency service when immediate assistance is needed.",
  },
  {
    question: "Does family membership automatically share live location?",
    answer:
      "No. Family membership and location sharing are separate. Location access requires the applicable consent and authorization, and sharing should be stoppable by the person who enabled it.",
  },
  {
    question: "Does a reviewed organization guarantee assistance?",
    answer:
      "No. Review is an administrative check of submitted information. It does not guarantee that an organization is open, available, capable of accepting a request or able to respond to an emergency.",
  },
  {
    question: "What does the safety assistant do?",
    answer:
      "It provides informational guidance and preparation help. Automated information can be incomplete or incorrect and does not replace professional advice or emergency responders.",
  },
];

type CanvasProps = {
  isDark: boolean;
  activeFeature: FeatureKey;
  onSelectFeature: (key: FeatureKey) => void;
  rotationBoost: number;
  pulseTrigger: number;
};

/**
 * Lightweight interactive 3D network rendered on canvas.
 * No WebGL or third-party 3D library is required.
 * The visible feature selector below provides keyboard-accessible controls.
 */
function SafetyNetworkCanvas({
  isDark,
  activeFeature,
  onSelectFeature,
  rotationBoost,
  pulseTrigger,
}: CanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const drawRef = useRef<((timestamp: number) => void) | null>(null);
  const pointerRef = useRef({ x: 0, y: 0, targetX: 0, targetY: 0 });
  const darkRef = useRef(isDark);
  const activeRef = useRef(activeFeature);
  const boostRef = useRef(rotationBoost);
  const pulseRef = useRef(pulseTrigger);
  const pulseStartedRef = useRef<number | null>(null);
  const hitTargetsRef = useRef<{ key: FeatureKey; x: number; y: number; r: number }[]>([]);

  useEffect(() => {
    darkRef.current = isDark;
    drawRef.current?.(performance.now());
  }, [isDark]);

  useEffect(() => {
    activeRef.current = activeFeature;
    drawRef.current?.(performance.now());
  }, [activeFeature]);

  useEffect(() => {
    boostRef.current = rotationBoost;
    drawRef.current?.(performance.now());
  }, [rotationBoost]);

  useEffect(() => {
    if (pulseTrigger !== pulseRef.current) {
      pulseRef.current = pulseTrigger;
      pulseStartedRef.current = performance.now();
      drawRef.current?.(performance.now());
    }
  }, [pulseTrigger]);

  useEffect(() => {
    const canvas = canvasRef.current;
    const context = canvas?.getContext("2d", { alpha: true });
    if (!canvas || !context) return;

    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    let width = 0;
    let height = 0;
    let dpr = 1;
    let frameId = 0;
    let isVisible = true;

    const orbitNodes = [
      { key: "emergency" as const, label: "SOS", angle: 0.18, tilt: 0.48, speed: 0.22 },
      { key: "location" as const, label: "LOCATION", angle: 1.18, tilt: -0.42, speed: -0.19 },
      { key: "family" as const, label: "FAMILY", angle: 2.22, tilt: 0.58, speed: 0.2 },
      { key: "organizations" as const, label: "SUPPORT", angle: 3.28, tilt: -0.55, speed: -0.18 },
      { key: "checkins" as const, label: "CHECK-INS", angle: 4.32, tilt: 0.3, speed: 0.21 },
      { key: "assistant" as const, label: "GUIDANCE", angle: 5.34, tilt: -0.28, speed: -0.17 },
    ];

    const spherePoints = Array.from({ length: 34 }, (_, index) => {
      const goldenAngle = Math.PI * (3 - Math.sqrt(5));
      const y = 1 - (index / 33) * 2;
      const radius = Math.sqrt(1 - y * y);
      const angle = goldenAngle * index;
      return {
        x: Math.cos(angle) * radius,
        y,
        z: Math.sin(angle) * radius,
      };
    });

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      width = Math.max(1, rect.width);
      height = Math.max(1, rect.height);
      dpr = Math.min(window.devicePixelRatio || 1, 1.75);
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      context.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    const project = (
      x: number,
      y: number,
      z: number,
      rx: number,
      ry: number,
      cx: number,
      cy: number,
      camera = 500,
    ) => {
      const cosY = Math.cos(ry);
      const sinY = Math.sin(ry);
      const x1 = x * cosY - z * sinY;
      const z1 = x * sinY + z * cosY;
      const cosX = Math.cos(rx);
      const sinX = Math.sin(rx);
      const y1 = y * cosX - z1 * sinX;
      const z2 = y * sinX + z1 * cosX;
      const scale = camera / Math.max(camera + z2, 100);
      return { x: cx + x1 * scale, y: cy + y1 * scale, z: z2, scale };
    };

    const draw = (timestamp: number) => {
      const time = media.matches ? 0 : timestamp * 0.001 + boostRef.current * 0.8;
      const dark = darkRef.current;
      const selected = activeRef.current;
      const minSize = Math.min(width, height);
      const base = Math.min(1.12, Math.max(0.72, minSize / 340));
      const cx = width * 0.5 + pointerRef.current.x * 7;
      const cy = height * 0.5 + pointerRef.current.y * 6;
      const radius = Math.min(minSize * 0.31, 116) * base;
      const rotX = 0.34 + Math.sin(time * 0.35) * 0.08 - pointerRef.current.y * 0.16;
      const rotY = time * 0.24 + pointerRef.current.x * 0.22;

      context.clearRect(0, 0, width, height);

      const glow = context.createRadialGradient(cx, cy, 4, cx, cy, minSize * 0.48);
      glow.addColorStop(0, dark ? "rgba(45,212,191,0.18)" : "rgba(13,148,136,0.13)");
      glow.addColorStop(0.58, dark ? "rgba(15,118,110,0.07)" : "rgba(15,118,110,0.045)");
      glow.addColorStop(1, "rgba(15,118,110,0)");
      context.fillStyle = glow;
      context.fillRect(0, 0, width, height);

      // Three tilted orbital rings.
      const rings = [
        { radius: radius * 1.35, tilt: 0.74, spin: 0.17, alpha: 0.2 },
        { radius: radius * 1.08, tilt: -0.62, spin: -0.2, alpha: 0.14 },
        { radius: radius * 0.82, tilt: 0.34, spin: 0.27, alpha: 0.23 },
      ];

      rings.forEach((ring, ringIndex) => {
        context.beginPath();
        for (let i = 0; i <= 88; i++) {
          const angle = (i / 88) * Math.PI * 2 + time * ring.spin;
          const point = project(
            Math.cos(angle) * ring.radius,
            Math.sin(angle) * ring.radius * Math.sin(ring.tilt),
            Math.sin(angle) * ring.radius * Math.cos(ring.tilt),
            rotX + ringIndex * 0.12,
            rotY,
            cx,
            cy,
          );
          if (i === 0) context.moveTo(point.x, point.y);
          else context.lineTo(point.x, point.y);
        }
        context.closePath();
        context.setLineDash(ringIndex === 1 ? [4, 6] : []);
        context.strokeStyle = dark
          ? `rgba(94,234,212,${ring.alpha})`
          : `rgba(15,118,110,${ring.alpha})`;
        context.lineWidth = ringIndex === 2 ? 1.35 : 1;
        context.stroke();
      });
      context.setLineDash([]);

      // Spherical point mesh.
      const projected = spherePoints.map((point) =>
        project(point.x * radius * 0.72, point.y * radius * 0.72, point.z * radius * 0.72, rotX, rotY * 1.12, cx, cy),
      );

      for (let i = 0; i < projected.length; i++) {
        for (let j = i + 1; j < projected.length; j++) {
          const a = projected[i];
          const b = projected[j];
          if (Math.hypot(a.x - b.x, a.y - b.y) < radius * 0.34) {
            context.beginPath();
            context.moveTo(a.x, a.y);
            context.lineTo(b.x, b.y);
            context.strokeStyle = dark ? "rgba(94,234,212,0.12)" : "rgba(15,118,110,0.11)";
            context.lineWidth = 0.8;
            context.stroke();
          }
        }
      }

      projected.forEach((point) => {
        context.beginPath();
        context.arc(point.x, point.y, Math.max(1.1, 1.55 * point.scale), 0, Math.PI * 2);
        context.fillStyle = dark ? "rgba(153,246,228,0.56)" : "rgba(15,118,110,0.46)";
        context.fill();
      });

      // Central core and a restrained pulse wave.
      const pulse = 1 + (media.matches ? 0 : Math.sin(time * 2.1) * 0.055);
      const coreRadius = 20 * base * pulse;
      context.beginPath();
      context.arc(cx, cy, coreRadius * 1.8, 0, Math.PI * 2);
      context.fillStyle = dark ? "rgba(45,212,191,0.12)" : "rgba(13,148,136,0.1)";
      context.fill();
      context.beginPath();
      context.arc(cx, cy, coreRadius, 0, Math.PI * 2);
      context.fillStyle = dark ? "#0f766e" : "#0f766e";
      context.fill();
      context.strokeStyle = dark ? "rgba(204,251,241,0.9)" : "rgba(255,255,255,0.95)";
      context.lineWidth = 2;
      context.stroke();
      context.beginPath();
      context.moveTo(cx, cy - 8 * base);
      context.lineTo(cx + 7 * base, cy - 4 * base);
      context.lineTo(cx + 5.5 * base, cy + 5 * base);
      context.lineTo(cx, cy + 8 * base);
      context.lineTo(cx - 5.5 * base, cy + 5 * base);
      context.lineTo(cx - 7 * base, cy - 4 * base);
      context.closePath();
      context.strokeStyle = "#ffffff";
      context.lineWidth = 1.7;
      context.stroke();

      if (pulseStartedRef.current !== null) {
        const elapsed = Math.max(0, (timestamp - pulseStartedRef.current) / 1000);
        if (elapsed < 1.1) {
          const progress = elapsed / 1.1;
          context.beginPath();
          context.arc(cx, cy, (coreRadius + progress * radius * 1.2), 0, Math.PI * 2);
          context.strokeStyle = dark
            ? `rgba(94,234,212,${0.48 * (1 - progress)})`
            : `rgba(15,118,110,${0.4 * (1 - progress)})`;
          context.lineWidth = 1.6;
          context.stroke();
        } else {
          pulseStartedRef.current = null;
        }
      }

      // Feature nodes orbit around the center and remain clickable.
      const targets: { key: FeatureKey; x: number; y: number; r: number }[] = [];
      const satellites = orbitNodes
        .map((node) => {
          const angle = node.angle + time * node.speed;
          const nodeRadius = radius * 1.1;
          const x = Math.cos(angle) * nodeRadius * Math.cos(node.tilt);
          const y = Math.sin(node.tilt) * nodeRadius * 0.76 + Math.sin(time * 1.05 + node.angle) * 3;
          const z = Math.sin(angle) * nodeRadius * Math.cos(node.tilt);
          return { ...node, ...project(x, y, z, rotX * 0.7, rotY * 0.55, cx, cy) };
        })
        .sort((a, b) => a.z - b.z);

      satellites.forEach((node) => {
        const active = node.key === selected;
        const dot = (active ? 7.5 : 5.5) * node.scale * base;
        context.beginPath();
        context.moveTo(cx, cy);
        context.lineTo(node.x, node.y);
        context.strokeStyle = active
          ? dark ? "rgba(94,234,212,0.5)" : "rgba(15,118,110,0.42)"
          : dark ? "rgba(94,234,212,0.15)" : "rgba(15,118,110,0.13)";
        context.lineWidth = active ? 1.4 : 0.85;
        context.stroke();

        if (active) {
          context.beginPath();
          context.arc(node.x, node.y, dot + 5, 0, Math.PI * 2);
          context.strokeStyle = dark ? "rgba(94,234,212,0.6)" : "rgba(15,118,110,0.5)";
          context.lineWidth = 1.2;
          context.stroke();
        }

        context.beginPath();
        context.arc(node.x, node.y, dot, 0, Math.PI * 2);
        context.fillStyle = active ? "#0f766e" : dark ? "#134e4a" : "#ccfbf1";
        context.fill();
        context.strokeStyle = dark ? "#5eead4" : "#0f766e";
        context.lineWidth = 1.4;
        context.stroke();

        context.textAlign = "center";
        context.font = `600 ${Math.max(8, Math.min(10, 9 * base))}px ui-monospace, SFMono-Regular, Menlo, monospace`;
        context.fillStyle = dark ? "rgba(226,232,240,0.9)" : "rgba(51,65,85,0.9)";
        context.fillText(node.label, node.x, node.y + dot + 12);
        targets.push({ key: node.key, x: node.x, y: node.y, r: dot + 5 });
      });

      hitTargetsRef.current = targets;
    };
    drawRef.current = draw;

    const tick = (timestamp: number) => {
      draw(timestamp);
      if (!media.matches && isVisible && !document.hidden) {
        frameId = window.requestAnimationFrame(tick);
      }
    };

    const start = () => {
      window.cancelAnimationFrame(frameId);
      draw(performance.now());
      if (!media.matches && isVisible && !document.hidden) {
        frameId = window.requestAnimationFrame(tick);
      }
    };

    const handlePointerMove = (event: PointerEvent) => {
      const rect = canvas.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      pointerRef.current.targetX = ((event.clientX - rect.left) / rect.width - 0.5) * 2;
      pointerRef.current.targetY = ((event.clientY - rect.top) / rect.height - 0.5) * 2;
      const x = event.clientX - rect.left;
      const y = event.clientY - rect.top;
      canvas.style.cursor = hitTargetsRef.current.some((target) =>
        Math.hypot(x - target.x, y - target.y) < target.r + 10,
      ) ? "pointer" : "default";
    };

    const resetPointer = () => {
      pointerRef.current.targetX = 0;
      pointerRef.current.targetY = 0;
      canvas.style.cursor = "default";
    };

    const handleClick = (event: MouseEvent) => {
      const rect = canvas.getBoundingClientRect();
      const x = event.clientX - rect.left;
      const y = event.clientY - rect.top;
      const selected = hitTargetsRef.current.find((target) =>
        Math.hypot(x - target.x, y - target.y) < target.r + 12,
      );
      if (selected) onSelectFeature(selected.key);
    };

    const handleVisibility = () => {
      if (document.hidden) {
        window.cancelAnimationFrame(frameId);
      } else {
        start();
      }
    };

    const handleMotion = () => start();
    const resizeObserver = new ResizeObserver(() => {
      resize();
      start();
    });
    const intersectionObserver = new IntersectionObserver(([entry]) => {
      isVisible = entry.isIntersecting;
      if (isVisible) start();
      else window.cancelAnimationFrame(frameId);
    }, { threshold: 0.05 });

    resize();
    draw(performance.now());
    if (canvas.parentElement) {
      resizeObserver.observe(canvas.parentElement);
      intersectionObserver.observe(canvas.parentElement);
    }
    canvas.addEventListener("pointermove", handlePointerMove);
    canvas.addEventListener("pointerleave", resetPointer);
    canvas.addEventListener("click", handleClick);
    document.addEventListener("visibilitychange", handleVisibility);
    media.addEventListener("change", handleMotion);
    start();

    return () => {
      window.cancelAnimationFrame(frameId);
      resizeObserver.disconnect();
      intersectionObserver.disconnect();
      canvas.removeEventListener("pointermove", handlePointerMove);
      canvas.removeEventListener("pointerleave", resetPointer);
      canvas.removeEventListener("click", handleClick);
      document.removeEventListener("visibilitychange", handleVisibility);
      media.removeEventListener("change", handleMotion);
      drawRef.current = null;
    };
  }, [onSelectFeature]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="h-full w-full select-none"
    />
  );
}

export default function HomePage() {
  const isDark = usePublicTheme() === "dark";
  const [selectedKey, setSelectedKey] = useState<FeatureKey>("emergency");
  const [rotationBoost, setRotationBoost] = useState(0);
  const [pulseTrigger, setPulseTrigger] = useState(0);

  const activeFeature = FEATURES.find((feature) => feature.key === selectedKey) ?? FEATURES[0];
  const ActiveIcon = activeFeature.icon;

  const selectFeature = useCallback((key: FeatureKey) => {
    setSelectedKey(key);
    setPulseTrigger((value) => value + 1);
  }, []);

  return (
    <main id="top" className="overflow-x-clip">
      {/* HERO */}
      <section className="relative isolate overflow-hidden border-b border-slate-200 bg-[#f6faf8] dark:border-slate-800 dark:bg-slate-950">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 -z-10 bg-[radial-gradient(ellipse_at_76%_42%,rgba(20,184,166,0.14),transparent_44%)] dark:bg-[radial-gradient(ellipse_at_76%_42%,rgba(20,184,166,0.16),transparent_46%)]"
        />
        <div className="mx-auto grid max-w-7xl items-center gap-8 px-5 py-12 sm:px-8 sm:py-16 lg:grid-cols-[0.9fr_1.1fr] lg:gap-8 lg:py-20">
          <div className="relative z-10 max-w-xl">
            <div className="inline-flex items-center gap-2 rounded-full border border-teal-200 bg-white/90 px-3 py-1.5 text-xs font-semibold text-teal-800 shadow-sm dark:border-teal-900 dark:bg-slate-900/90 dark:text-teal-300">
              <ShieldCheck className="h-3.5 w-3.5" />
              Safety, with your consent
            </div>

            <h1 className="mt-5 text-[2.45rem] font-bold leading-[1.08] tracking-[-0.045em] text-slate-950 dark:text-white sm:text-5xl lg:text-[3.65rem]">
              Stay connected.
              <span className="mt-1 block text-teal-700 dark:text-teal-400">
                Feel more prepared.
              </span>
            </h1>

            <p className="mt-5 max-w-lg text-sm leading-7 text-slate-600 dark:text-slate-300 sm:text-base">
              Bring trusted contacts, family connections, consent-based location sharing,
              check-ins and emergency status updates together in one thoughtful safety platform.
            </p>

            <div className="mt-7 flex flex-wrap gap-3">
              <a
                href="#features"
                className="inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-teal-700 px-5 text-sm font-semibold text-white shadow-sm transition hover:-translate-y-0.5 hover:bg-teal-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 dark:bg-teal-600 dark:hover:bg-teal-500"
              >
                Explore features <ArrowRight className="h-4 w-4" />
              </a>
              <Link
                href="/organizations"
                className="inline-flex h-11 items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white/90 px-5 text-sm font-semibold text-slate-700 transition hover:border-teal-500 hover:text-teal-800 dark:border-slate-700 dark:bg-slate-900/90 dark:text-slate-200 dark:hover:border-teal-500 dark:hover:text-teal-300"
              >
                For organizations <ArrowRight className="h-4 w-4" />
              </Link>
            </div>

            <div className="mt-7 flex flex-wrap gap-x-5 gap-y-2 text-xs font-medium text-slate-600 dark:text-slate-400">
              {["You choose what to share", "Permissions stay visible", "Clear activity status"].map((item) => (
                <span key={item} className="inline-flex items-center gap-1.5">
                  <CheckCircle2 className="h-4 w-4 text-teal-700 dark:text-teal-400" />
                  {item}
                </span>
              ))}
            </div>
          </div>

          {/* 3D VISUAL + INTERACTIVE FEATURE EXPLORER */}
          <div className="relative min-w-0">
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2 px-1">
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.13em] text-slate-500 dark:text-slate-400">
                  Connected safety capabilities
                </p>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-500">
                  Select a node or a feature to explore it.
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setRotationBoost((value) => value + 1);
                  setPulseTrigger((value) => value + 1);
                }}
                className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-slate-200 bg-white/90 px-3 text-xs font-semibold text-slate-700 transition hover:border-teal-500 hover:text-teal-800 dark:border-slate-800 dark:bg-slate-900/90 dark:text-slate-300 dark:hover:border-teal-700"
              >
                <RotateCcw className="h-3.5 w-3.5 text-teal-700 dark:text-teal-400" />
                Re-orbit
              </button>
            </div>

            <div className="grid items-center gap-2 sm:grid-cols-[1.08fr_0.92fr]">
              <div className="relative h-[270px] min-w-0 sm:h-[320px]">
                <div className="pointer-events-none absolute inset-0 rounded-full bg-teal-300/10 blur-3xl dark:bg-teal-500/10" />
                <SafetyNetworkCanvas
                  isDark={isDark}
                  activeFeature={selectedKey}
                  onSelectFeature={selectFeature}
                  rotationBoost={rotationBoost}
                  pulseTrigger={pulseTrigger}
                />
              </div>

              <div className="relative z-10 border-l-2 border-teal-600 py-1 pl-4 dark:border-teal-500">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-mono text-[10px] font-bold tracking-wider text-teal-700 dark:text-teal-400">
                    {activeFeature.code}
                  </span>
                  <span className="rounded-full bg-teal-50 px-2 py-1 text-[10px] font-semibold text-teal-800 dark:bg-teal-950 dark:text-teal-300">
                    CONSENT BASED
                  </span>
                </div>
                <div className="mt-3 flex items-center gap-2.5">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-teal-50 text-teal-800 dark:bg-teal-950 dark:text-teal-300">
                    <ActiveIcon className="h-4 w-4" />
                  </span>
                  <h2 className="text-lg font-bold leading-tight text-slate-950 dark:text-white">
                    {activeFeature.title}
                  </h2>
                </div>
                <p className="mt-3 text-xs leading-6 text-slate-600 dark:text-slate-300 sm:text-sm">
                  {activeFeature.description}
                </p>
                <div className="mt-3 space-y-2">
                  {activeFeature.metrics.map((metric) => (
                    <div key={metric.label} className="flex items-center justify-between gap-3 text-xs">
                      <span className="text-slate-500 dark:text-slate-400">{metric.label}</span>
                      <span className="text-right font-semibold text-slate-800 dark:text-slate-200">{metric.value}</span>
                    </div>
                  ))}
                </div>
                <p className="mt-3 border-t border-slate-200 pt-3 text-xs leading-5 text-teal-800 dark:border-slate-800 dark:text-teal-300">
                  {activeFeature.boundary}
                </p>
                <Link
                  href={activeFeature.href}
                  className="mt-3 inline-flex items-center gap-1 text-xs font-semibold text-teal-700 transition hover:gap-2 hover:text-teal-900 dark:text-teal-400 dark:hover:text-teal-300"
                >
                  View feature details <ChevronRight className="h-3.5 w-3.5" />
                </Link>
              </div>
            </div>

            <div className="mt-10 grid grid-cols-2 gap-2 border-t border-slate-200/80 pt-3 dark:border-slate-800 sm:grid-cols-3">
              {FEATURES.map((feature) => {
                const Icon = feature.icon;
                const active = feature.key === selectedKey;
                return (
                  <button
                    key={feature.key}
                    type="button"
                    aria-pressed={active}
                    onClick={() => selectFeature(feature.key)}
                    className={`inline-flex min-h-9 items-center gap-2 rounded-lg border px-2.5 py-2 text-left text-xs font-semibold transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 ${
                      active
                        ? "border-teal-700 bg-teal-700 text-white dark:border-teal-500 dark:bg-teal-600"
                        : "border-slate-200 bg-white/80 text-slate-700 hover:border-teal-500 hover:text-teal-800 dark:border-slate-800 dark:bg-slate-900/80 dark:text-slate-300 dark:hover:border-teal-700"
                    }`}
                  >
                    <Icon className={`h-3.5 w-3.5 shrink-0 ${active ? "text-white" : "text-teal-700 dark:text-teal-400"}`} />
                    <span className="truncate">{feature.title}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      {/* PLATFORM MODEL */}
      <section className="border-b border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900/40">
        <div className="mx-auto max-w-7xl px-5 py-14 sm:px-8 sm:py-16">
          <div className="max-w-2xl">
            <p className="text-xs font-bold uppercase tracking-[0.14em] text-teal-700 dark:text-teal-400">A connected safety model</p>
            <h2 className="mt-3 text-2xl font-bold tracking-tight text-slate-950 dark:text-white sm:text-3xl">
              Consent, connections and support work together
            </h2>
            <p className="mt-3 text-sm leading-7 text-slate-600 dark:text-slate-300 sm:text-base">
              HumanSafety brings separate safety capabilities together while keeping access and expectations clear.
            </p>
          </div>

          <div className="mt-8 grid gap-4 md:grid-cols-3">
            {[
              {
                number: "LAYER 01",
                title: "Consent and permissions",
                description: "Sharing should be limited to the purpose, people and duration selected by the person sharing.",
                points: ["Purpose-specific access", "Visible permission state", "Revocation controls"],
              },
              {
                number: "LAYER 02",
                title: "Trusted circle and check-ins",
                description: "Family relationships, check-in schedules and emergency events use distinct, understandable states.",
                points: ["Invitation-based membership", "Clear check-in states", "Honest event status"],
              },
              {
                number: "LAYER 03",
                title: "Reviewed support and guidance",
                description: "Organization information and automated guidance help people explore options without promising outcomes.",
                points: ["Reviewed organization profiles", "Clear service descriptions", "Transparent limitations"],
              },
            ].map((layer) => (
              <article key={layer.number} className="rounded-2xl border border-slate-200 bg-slate-50/80 p-5 transition hover:-translate-y-0.5 hover:border-teal-300 hover:shadow-md dark:border-slate-800 dark:bg-slate-950/70 dark:hover:border-teal-800">
                <div className="flex items-center justify-between">
                  <span className="rounded-md bg-teal-50 px-2.5 py-1 font-mono text-[10px] font-bold text-teal-800 dark:bg-teal-950 dark:text-teal-300">{layer.number}</span>
                  <Layers3 className="h-4 w-4 text-teal-700 dark:text-teal-400" />
                </div>
                <h3 className="mt-4 text-base font-bold text-slate-950 dark:text-white">{layer.title}</h3>
                <p className="mt-2 text-sm leading-6 text-slate-600 dark:text-slate-300">{layer.description}</p>
                <ul className="mt-4 space-y-2 border-t border-slate-200 pt-4 dark:border-slate-800">
                  {layer.points.map((point) => (
                    <li key={point} className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-400">
                      <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-teal-700 dark:text-teal-400" />
                      {point}
                    </li>
                  ))}
                </ul>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* ALL FEATURES */}
      <section id="features" className="mx-auto max-w-7xl px-5 py-14 sm:px-8 sm:py-16">
        <div className="max-w-2xl">
          <p className="text-xs font-bold uppercase tracking-[0.14em] text-teal-700 dark:text-teal-400">Platform capabilities</p>
          <h2 className="mt-3 text-2xl font-bold tracking-tight text-slate-950 dark:text-white sm:text-3xl">Practical tools for the moments that matter</h2>
          <p className="mt-3 text-sm leading-7 text-slate-600 dark:text-slate-300 sm:text-base">
            Explore the core capabilities and the controls that define how each one should be used.
          </p>
        </div>

        <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {FEATURES.map((feature) => {
            const Icon = feature.icon;
            return (
              <article key={feature.key} className="flex flex-col rounded-2xl border border-slate-200 bg-white p-5 transition duration-200 hover:-translate-y-0.5 hover:border-teal-300 hover:shadow-lg dark:border-slate-800 dark:bg-slate-900/70 dark:hover:border-teal-800">
                <div className="flex items-center justify-between">
                  <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-teal-50 text-teal-800 dark:bg-teal-950 dark:text-teal-300">
                    <Icon className="h-5 w-5" />
                  </span>
                  <span className="font-mono text-[10px] font-semibold text-slate-400 dark:text-slate-500">{feature.code}</span>
                </div>
                <h3 className="mt-4 text-base font-bold text-slate-950 dark:text-white">{feature.title}</h3>
                <p className="mt-2 flex-1 text-sm leading-6 text-slate-600 dark:text-slate-300">{feature.description}</p>
                <div className="mt-4 rounded-xl border border-slate-200 bg-slate-50 p-3 dark:border-slate-800 dark:bg-slate-950/70">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">Control model</p>
                  <p className="mt-1 text-xs leading-5 text-slate-700 dark:text-slate-300">{feature.control}</p>
                </div>
                <div className="mt-4 flex items-start gap-2 border-t border-slate-100 pt-3 text-xs leading-5 text-teal-800 dark:border-slate-800 dark:text-teal-300">
                  <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                  {feature.boundary}
                </div>
                <Link href={feature.href} className="mt-4 inline-flex items-center gap-1.5 text-sm font-semibold text-teal-700 hover:gap-2.5 hover:text-teal-900 dark:text-teal-400 dark:hover:text-teal-300">
                  Learn more <ArrowRight className="h-4 w-4" />
                </Link>
              </article>
            );
          })}
        </div>
      </section>

      {/* HOW IT WORKS */}
      <section className="border-y border-slate-200 bg-slate-50 dark:border-slate-800 dark:bg-slate-900/40">
        <div className="mx-auto max-w-7xl px-5 py-14 sm:px-8 sm:py-16">
          <div className="max-w-2xl">
            <p className="text-xs font-bold uppercase tracking-[0.14em] text-teal-700 dark:text-teal-400">Simple by design</p>
            <h2 className="mt-3 text-2xl font-bold tracking-tight text-slate-950 dark:text-white sm:text-3xl">A thoughtful approach in three steps</h2>
            <p className="mt-3 text-sm leading-7 text-slate-600 dark:text-slate-300 sm:text-base">Set up only what helps you, without unnecessary always-on sharing.</p>
          </div>
          <div className="mt-8 grid gap-4 md:grid-cols-3">
            {HOW_IT_WORKS.map((step) => (
              <article key={step.number} className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
                <div className="flex items-center justify-between">
                  <span className="rounded-lg bg-teal-50 px-2.5 py-1 font-mono text-xs font-bold text-teal-800 dark:bg-teal-950 dark:text-teal-300">STEP {step.number}</span>
                  <Compass className="h-4 w-4 text-slate-400" />
                </div>
                <h3 className="mt-4 text-base font-bold text-slate-950 dark:text-white">{step.title}</h3>
                <p className="mt-2 text-sm leading-6 text-slate-600 dark:text-slate-300">{step.description}</p>
                <p className="mt-4 border-t border-slate-100 pt-3 text-xs leading-5 text-slate-500 dark:border-slate-800 dark:text-slate-400">{step.detail}</p>
              </article>
            ))}
          </div>
          <Link href="/how-it-works" className="mt-7 inline-flex items-center gap-2 text-sm font-semibold text-teal-800 hover:text-teal-950 dark:text-teal-400 dark:hover:text-teal-300">
            Read the full walkthrough <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      </section>

      {/* PRINCIPLES */}
      <section className="mx-auto max-w-7xl px-5 py-14 sm:px-8 sm:py-16">
        <div className="grid gap-8 lg:grid-cols-[0.85fr_1.15fr] lg:gap-14">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.14em] text-teal-700 dark:text-teal-400">Trust and control</p>
            <h2 className="mt-3 text-2xl font-bold tracking-tight text-slate-950 dark:text-white sm:text-3xl">Safety tools should respect personal boundaries</h2>
            <p className="mt-3 text-sm leading-7 text-slate-600 dark:text-slate-300">
              A useful safety platform must be clear about what it shares, who can see it and what happens when a person changes their mind.
            </p>
            <div className="mt-5 rounded-xl border border-teal-200 bg-teal-50/70 p-4 dark:border-teal-900 dark:bg-teal-950/40">
              <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-teal-900 dark:text-teal-200">
                <Activity className="h-4 w-4" /> Honest operational scope
              </div>
              <p className="mt-2 text-sm leading-6 text-slate-700 dark:text-slate-300">
                HumanSafety is designed to support trusted connections and safety coordination. It is not an emergency dispatch service and cannot guarantee third-party response.
              </p>
            </div>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            {PRINCIPLES.map(({ icon: Icon, title, description }) => (
              <article key={title} className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900/70">
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-teal-50 text-teal-800 dark:bg-teal-950 dark:text-teal-300">
                  <Icon className="h-5 w-5" />
                </span>
                <h3 className="mt-4 text-base font-bold text-slate-950 dark:text-white">{title}</h3>
                <p className="mt-2 text-sm leading-6 text-slate-600 dark:text-slate-300">{description}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* AUDIENCES */}
      <section className="border-y border-slate-200 bg-slate-50 dark:border-slate-800 dark:bg-slate-900/40">
        <div className="mx-auto max-w-7xl px-5 py-14 sm:px-8 sm:py-16">
          <div className="max-w-2xl">
            <p className="text-xs font-bold uppercase tracking-[0.14em] text-teal-700 dark:text-teal-400">For real communities</p>
            <h2 className="mt-3 text-2xl font-bold tracking-tight text-slate-950 dark:text-white sm:text-3xl">A platform for people and support providers</h2>
            <p className="mt-3 text-sm leading-7 text-slate-600 dark:text-slate-300 sm:text-base">
              Different people use HumanSafety for different reasons. Each pathway should make its purpose and next step easy to understand.
            </p>
          </div>
          <div className="mt-8 grid gap-4 md:grid-cols-3">
            {AUDIENCES.map(({ icon: Icon, eyebrow, title, description, points, href, link }) => (
              <article key={title} className="flex flex-col rounded-2xl border border-slate-200 bg-white p-5 transition hover:-translate-y-0.5 hover:border-teal-300 hover:shadow-md dark:border-slate-800 dark:bg-slate-900">
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-teal-50 text-teal-800 dark:bg-teal-950 dark:text-teal-300"><Icon className="h-5 w-5" /></span>
                <p className="mt-4 text-[10px] font-bold tracking-[0.12em] text-teal-700 dark:text-teal-400">{eyebrow}</p>
                <h3 className="mt-1 text-base font-bold text-slate-950 dark:text-white">{title}</h3>
                <p className="mt-2 flex-1 text-sm leading-6 text-slate-600 dark:text-slate-300">{description}</p>
                <ul className="mt-4 space-y-2 border-t border-slate-100 pt-4 dark:border-slate-800">
                  {points.map((point) => <li key={point} className="flex items-start gap-2 text-xs leading-5 text-slate-600 dark:text-slate-400"><CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-teal-700 dark:text-teal-400" />{point}</li>)}
                </ul>
                <Link href={href} className="mt-5 inline-flex items-center gap-1.5 text-sm font-semibold text-teal-700 hover:gap-2.5 hover:text-teal-900 dark:text-teal-400 dark:hover:text-teal-300">{link}<ArrowRight className="h-4 w-4" /></Link>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* FAQ */}
      <section className="mx-auto max-w-7xl px-5 py-14 sm:px-8 sm:py-16">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div className="max-w-2xl">
            <p className="text-xs font-bold uppercase tracking-[0.14em] text-teal-700 dark:text-teal-400">Common questions</p>
            <h2 className="mt-3 text-2xl font-bold tracking-tight text-slate-950 dark:text-white sm:text-3xl">Clear answers before you start</h2>
          </div>
          <Link href="/faq" className="inline-flex items-center gap-1.5 text-sm font-semibold text-teal-700 hover:text-teal-900 dark:text-teal-400">Visit the FAQ page <ArrowRight className="h-4 w-4" /></Link>
        </div>
        <div className="mt-8 grid gap-4 md:grid-cols-2">
          {FAQS.map((item) => (
            <article key={item.question} className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900/70">
              <h3 className="text-sm font-bold text-slate-950 dark:text-white">{item.question}</h3>
              <p className="mt-2 text-sm leading-6 text-slate-600 dark:text-slate-300">{item.answer}</p>
            </article>
          ))}
        </div>
      </section>

      {/* EMERGENCY NOTICE */}
      <section className="mx-auto max-w-7xl px-5 pb-12 sm:px-8 sm:pb-14">
        <div className="flex flex-col gap-4 rounded-2xl border border-amber-200 bg-amber-50/80 p-5 dark:border-amber-900/70 dark:bg-amber-950/30 sm:flex-row sm:items-start sm:p-6">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white text-amber-700 dark:bg-amber-950"><AlertCircle className="h-5 w-5" /></span>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-sm font-bold text-slate-950 dark:text-amber-100 sm:text-base">Important emergency information</h2>
              <span className="rounded-full bg-amber-200/70 px-2.5 py-1 text-[10px] font-bold text-amber-950 dark:bg-amber-900 dark:text-amber-200">NOT A DISPATCH SERVICE</span>
            </div>
            <p className="mt-2 text-sm leading-6 text-slate-700 dark:text-amber-100/80">
              Creating an emergency event does not mean emergency services have been contacted or help has been dispatched. For immediate assistance, contact the appropriate local emergency service directly.
            </p>
            <Link href="/emergency-disclaimer" className="mt-3 inline-flex items-center gap-1.5 text-sm font-semibold text-teal-800 hover:text-teal-950 dark:text-teal-300 dark:hover:text-teal-100">Read the emergency disclaimer <ArrowRight className="h-4 w-4" /></Link>
          </div>
        </div>
      </section>

      {/* FINAL CTA */}
      <section className="border-t border-slate-800 bg-slate-950 dark:bg-slate-900">
        <div className="mx-auto flex max-w-7xl flex-col gap-6 px-5 py-12 sm:px-8 md:flex-row md:items-center md:justify-between">
          <div className="max-w-2xl">
            <p className="text-xs font-bold uppercase tracking-[0.14em] text-teal-400">HumanSafety</p>
            <h2 className="mt-2 text-2xl font-bold tracking-tight text-white sm:text-3xl">Build a more connected safety network</h2>
            <p className="mt-2 text-sm leading-6 text-slate-300">Explore the platform, learn about its features or contact our team about organization participation.</p>
          </div>
          <div className="flex flex-wrap gap-3">
            <Link href="/features" className="inline-flex h-11 items-center justify-center gap-2 rounded-xl border border-slate-700 px-5 text-sm font-semibold text-white transition hover:border-teal-500 hover:text-teal-300">View features</Link>
            <Link href="/contact" className="inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-teal-600 px-5 text-sm font-semibold text-white transition hover:bg-teal-500">Contact us <ArrowRight className="h-4 w-4" /></Link>
          </div>
        </div>
      </section>
    </main>
  );
}
