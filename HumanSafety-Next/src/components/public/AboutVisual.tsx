"use client";

import {
  BellRing,
  HeartHandshake,
  LockKeyhole,
  MapPin,
  ShieldCheck,
  Users,
} from "lucide-react";

import { usePublicTheme } from "@/components/public/theme";
import "./AboutVisual.css";

function FeatureNode({
  icon: Icon,
  title,
  subtitle,
  className,
}: {
  icon: typeof ShieldCheck;
  title: string;
  subtitle: string;
  className: string;
}) {
  return (
    <div className={`feature-node ${className}`}>
      <div className="feature-node-float">
        <span className="feature-icon">
          <Icon className="h-[18px] w-[18px]" strokeWidth={1.85} />
        </span>

        <span className="feature-copy">
          <strong>{title}</strong>
          <small>{subtitle}</small>
        </span>

        <span className="feature-status" aria-hidden="true" />
      </div>
    </div>
  );
}

export function AboutVisual() {
  const isDark = usePublicTheme() === "dark";

  return (
    <div
      className={`about-visual-stage ${isDark ? "is-dark" : ""}`}
      role="img"
      aria-label="Futuristic 3D HumanSafety safety core surrounded by rotating 3D orbital rings representing privacy, trusted contacts, location sharing and safety updates"
    >
      {/* Ambient 3D atmosphere */}
      <div className="visual-grid" aria-hidden="true" />
      <div className="visual-glow visual-glow-one" aria-hidden="true" />
      <div className="visual-glow visual-glow-two" aria-hidden="true" />

      {/* 3D Orbital Assembly */}
      <div className="orbit-system">
        {/* Gyroscopic Ring 1 (Wide tilted 3D orbit) */}
        <div className="orbit-track orbit-track-one" aria-hidden="true">
          <div className="orbit-ring orbit-ring-one">
            <span className="orbit-beacon beacon-one" />
            <span className="orbit-beacon beacon-two" />
          </div>
        </div>

        {/* Gyroscopic Ring 2 (Cross-inclined 3D orbit) */}
        <div className="orbit-track orbit-track-two" aria-hidden="true">
          <div className="orbit-ring orbit-ring-two">
            <span className="orbit-beacon beacon-three" />
          </div>
        </div>

        {/* Gyroscopic Ring 3 (Inner precision 3D ring) */}
        <div className="orbit-track orbit-track-three" aria-hidden="true">
          <div className="orbit-ring orbit-ring-three">
            <span className="orbit-beacon beacon-four" />
          </div>
        </div>

        {/* Central 3D Safety Core */}
        <div className="core-container">
          <div className="core-aura" aria-hidden="true" />
          <div className="core-halo core-halo-one" aria-hidden="true" />
          <div className="core-halo core-halo-two" aria-hidden="true" />

          <div className="core-shell">
            <div className="core-glass">
              <div className="core-shine" aria-hidden="true" />

              <div className="core-emblem">
                <ShieldCheck
                  className="h-[68px] w-[68px] sm:h-[80px] sm:w-[80px]"
                  strokeWidth={1.4}
                />
              </div>

              <span className="core-brand">HUMANSAFETY</span>
              <span className="core-subtitle">SAFETY · TRUST · CONTROL</span>
            </div>
          </div>

          <div className="core-shadow" aria-hidden="true" />
        </div>

        {/* 4 Floating Capability Nodes */}
        <FeatureNode
          icon={LockKeyhole}
          title="Privacy first"
          subtitle="Consent & control"
          className="feature-node-one"
        />

        <FeatureNode
          icon={Users}
          title="Trusted circle"
          subtitle="People you choose"
          className="feature-node-two"
        />

        <FeatureNode
          icon={MapPin}
          title="Location sharing"
          subtitle="Purpose based"
          className="feature-node-three"
        />

        <FeatureNode
          icon={BellRing}
          title="Safety updates"
          subtitle="Clear notifications"
          className="feature-node-four"
        />
      </div>

      {/* Bottom identity bar */}
      <div className="visual-footer">
        <span className="footer-icon">
          <HeartHandshake className="h-4 w-4" />
        </span>

        <span>
          <strong>Built around people and trust</strong>
          <small>Safety with your consent</small>
        </span>

        <span className="footer-indicator" aria-hidden="true" />
      </div>
    </div>
  );
}