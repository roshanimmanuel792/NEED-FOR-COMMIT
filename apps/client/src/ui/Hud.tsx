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
  onDiscoverGrowth,
  cycleBusy = false,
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
  onDiscoverGrowth?: () => void;
  cycleBusy?: boolean;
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
    <div className="game-hud">
      <header className="hud-header">
        <div className="brand-lockup hud-surface">
          <div className="brand-mark">NFC</div>
          <div>
            <div className="brand-title">Need for Commits</div>
            <div className="world-label">{label}</div>
          </div>
          {onSignOut && (
            <button type="button" onClick={onSignOut} className="icon-button brand-action">
              {profile?.isDemo ? "Exit" : "Sign out"}
            </button>
          )}
        </div>

        <div className="hud-stats">
          <div className="stat-card hud-surface">
            <div className="hud-row">
              <span className="hud-eyebrow">Developer level</span>
              <strong className="level-badge">{level}</strong>
            </div>
            <div className="progress-track">
              <div className="progress-fill" style={{ width: `${Math.round(xpRatio * 100)}%` }} />
            </div>
            <div className="stat-meta">
              <span>{Math.round(xpRatio * 100)}% to next</span>
              <span>{progression?.lifetimeSessions ?? 0} sessions</span>
            </div>
          </div>

          {topProject && !visiting && (
            <div className="stat-card hud-surface construction-card">
              <div className="hud-row">
                <span className="hud-eyebrow">Building now</span>
                <span className="warm-dot" />
              </div>
              <strong>{formatProject(topProject.projectType, topProject.targetEntity)}</strong>
              <div className="progress-track progress-track--warm">
                <div
                  className="progress-fill"
                  style={{ width: `${Math.round(topProject.progressRatio * 100)}%` }}
                />
              </div>
              <div className="stat-meta">
                {topProject.currentPoints}/{topProject.requiredPoints} · {topProject.status}
              </div>
            </div>
          )}

          <div className="speed-card hud-surface">
            <span className="hud-eyebrow">Speed</span>
            <div className="speed-value">
              {kmh}
              <small>km/h</small>
            </div>
          </div>
        </div>
      </header>

      <div className="bp-chip hud-surface">
        <span>Build points</span>
        <strong>{buildPoints}</strong>
        {onDiscoverGrowth && (
          <button
            type="button"
            className="growth-button"
            onClick={onDiscoverGrowth}
            disabled={cycleBusy}
          >
            {cycleBusy ? "Building…" : "Run cycle"}
          </button>
        )}
      </div>

      <footer className="hud-footer">
        <div className="footer-cluster">
          <div className="drive-card hud-surface">
            <div className="hud-eyebrow">Drive</div>
          <div className="drive-help">
              <kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd>
              <span>leave garage · drive</span>
              <kbd>Click</kbd>
              <span>look · scroll zoom · RMB peek</span>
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
        <div className="version-chip">V1 · LIVE WORLD</div>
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
