import type { PlayerProfile } from "../api/auth";
import type { ConstructionData } from "../api/construction";
import type { ProgressionData } from "../api/progression";
import { useVehicleStore } from "../state/vehicleStore";
import { MultiplayerPanel } from "./MultiplayerPanel";

export function Hud({
  profile,
  progression,
  construction,
  visiting = false,
  hostName,
  multiplayerEnabled = false,
  onVisit,
  onLeaveVisit,
  onSignOut,
}: {
  profile: PlayerProfile | null;
  progression: ProgressionData | null;
  construction: ConstructionData | null;
  visiting?: boolean;
  hostName?: string | null;
  multiplayerEnabled?: boolean;
  onVisit?: (worldId: string, hostDisplayName: string) => void;
  onLeaveVisit?: () => void;
  onSignOut?: () => void;
}) {
  const speed = useVehicleStore((s) => s.speed);
  const kmh = Math.round(speed * 3.6);
  const label = visiting
    ? `Visiting · ${hostName ?? "Host"}`
    : profile
      ? profile.isDemo
        ? "Starter Town · Demo"
        : `Starter Town · ${profile.displayName}`
      : "Starter Town";

  const level = progression?.level ?? profile?.developerLevel ?? 1;
  const xpRatio = progression?.progress.ratio ?? 0;
  const buildPoints = progression?.buildPoints ?? construction?.buildPoints ?? 0;
  const topProject = construction?.projects[0] ?? null;

  return (
    <div
      style={{
        position: "fixed",
        inset: 0,
        pointerEvents: "none",
        display: "flex",
        flexDirection: "column",
        justifyContent: "space-between",
        padding: "1.25rem 1.5rem",
      }}
    >
      <header
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "flex-start",
          gap: "1rem",
        }}
      >
        <div>
          <div style={{ fontSize: "1.35rem", fontWeight: 700, letterSpacing: "-0.02em" }}>
            Need for Commits
          </div>
          <div
            style={{
              color: "var(--muted)",
              fontFamily: "IBM Plex Mono, monospace",
              fontSize: "0.75rem",
              marginTop: "0.25rem",
            }}
          >
            {label}
          </div>
          {onSignOut && (
            <button
              type="button"
              onClick={onSignOut}
              style={signOutBtn}
            >
              {profile?.isDemo ? "Leave demo" : "Sign out"}
            </button>
          )}
        </div>

        <div style={{ display: "flex", gap: "0.6rem", flexWrap: "wrap", justifyContent: "flex-end" }}>
          <div style={glassCard}>
            <div style={eyebrow}>Developer Lv {level}</div>
            <div style={barTrack}>
              <div style={{ ...barFill, width: `${Math.round(xpRatio * 100)}%` }} />
            </div>
            <div style={mono}>
              BP {buildPoints}
              {progression ? ` · ${progression.lifetimeSessions} sessions` : ""}
            </div>
          </div>

          {topProject && !visiting && (
            <div style={{ ...glassCard, minWidth: 160 }}>
              <div style={eyebrow}>Construction</div>
              <div style={{ fontSize: "0.85rem", marginBottom: 6 }}>
                {formatProject(topProject.projectType, topProject.targetEntity)}
              </div>
              <div style={barTrack}>
                <div
                  style={{
                    ...barFill,
                    width: `${Math.round(topProject.progressRatio * 100)}%`,
                    background: "var(--accent-warm)",
                  }}
                />
              </div>
              <div style={mono}>
                {topProject.currentPoints}/{topProject.requiredPoints} · {topProject.status}
              </div>
            </div>
          )}

          <div style={{ ...glassCard, textAlign: "right" }}>
            <div style={eyebrow}>Speed</div>
            <div style={{ fontSize: "1.6rem", fontWeight: 700, fontVariantNumeric: "tabular-nums" }}>
              {kmh}
              <span style={{ fontSize: "0.75rem", color: "var(--muted)", marginLeft: 4 }}>km/h</span>
            </div>
          </div>
        </div>
      </header>

      <footer
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "flex-end",
          gap: "1rem",
        }}
      >
        <div style={{ display: "flex", gap: "0.75rem", alignItems: "flex-end", flexWrap: "wrap" }}>
          <div style={{ ...glassCard, maxWidth: 360 }}>
            <div style={{ fontSize: "0.7rem", color: "var(--accent)", marginBottom: 4 }}>Drive</div>
            <div style={{ fontSize: "0.9rem", lineHeight: 1.45 }}>
              <kbd style={kbd}>W A S D</kbd> — explore. Build Points fund construction cycles that
              grow your skyline over time.
            </div>
          </div>
          {onVisit && onLeaveVisit && (
            <MultiplayerPanel
              enabled={multiplayerEnabled}
              visiting={visiting}
              hostName={hostName}
              onVisit={onVisit}
              onLeaveVisit={onLeaveVisit}
            />
          )}
        </div>
        <div style={mono}>v0.1 · Phase 6 multiplayer</div>
      </footer>
    </div>
  );
}

function formatProject(type: string, target: string): string {
  if (type === "building_upgrade") return `Upgrade ${target.replace("plot-", "")}`;
  if (type === "road_upgrade") return `Improve ${target} road`;
  if (type === "district_unlock") return `Unlock ${target.replace("_", " ")}`;
  return `${type} · ${target}`;
}

const glassCard: React.CSSProperties = {
  background: "var(--hud-glass)",
  border: "1px solid rgba(255,255,255,0.08)",
  borderRadius: 12,
  padding: "0.65rem 1rem",
  backdropFilter: "blur(10px)",
};

const eyebrow: React.CSSProperties = {
  fontSize: "0.7rem",
  color: "var(--muted)",
  textTransform: "uppercase",
};

const barTrack: React.CSSProperties = {
  marginTop: 6,
  height: 6,
  borderRadius: 99,
  background: "rgba(255,255,255,0.1)",
  overflow: "hidden",
};

const barFill: React.CSSProperties = {
  height: "100%",
  background: "var(--accent)",
};

const mono: React.CSSProperties = {
  marginTop: 6,
  fontFamily: "IBM Plex Mono, monospace",
  fontSize: "0.7rem",
  color: "var(--muted)",
};

const kbd: React.CSSProperties = {
  fontFamily: "IBM Plex Mono, monospace",
  background: "rgba(255,255,255,0.08)",
  padding: "0.1rem 0.35rem",
  borderRadius: 4,
  marginRight: 4,
};

const signOutBtn: React.CSSProperties = {
  pointerEvents: "auto",
  marginTop: 10,
  padding: "0.4rem 0.75rem",
  borderRadius: 8,
  border: "1px solid rgba(255,255,255,0.14)",
  background: "rgba(12,20,32,0.75)",
  color: "#e8eef6",
  fontSize: "0.8rem",
  cursor: "pointer",
};
