import { Canvas } from "@react-three/fiber";
import {
  Suspense,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
} from "react";
import { Physics } from "@react-three/rapier";
import * as THREE from "three";
import type { VehicleState } from "@nfc/types";
import { generateDistrictRegions } from "@nfc/world";
import {
  captureTokenFromUrl,
  fetchAuthStatus,
  fetchMe,
  logout,
  type AuthStatus,
  type PlayerProfile,
} from "./api/auth";
import {
  fetchConstruction,
  runConstructionCycle,
  type ConstructionData,
} from "./api/construction";
import {
  analyzeSessionNow,
  fetchProgression,
  type ProgressionData,
} from "./api/progression";
import { fetchHostWorldSnapshot } from "./api/multiplayer";
import { fetchWorld, type ClientWorld } from "./api/world";
import { setToken, getToken } from "./auth/session";
import { useGameSocket } from "./net/useGameSocket";
import { GameScene } from "./scene/GameScene";
import type { PlotConstruction } from "./scene/StarterTown";
import { SKY } from "./scene/world/palette";
import { Hud } from "./ui/Hud";
import { LoginScreen } from "./ui/LoginScreen";

type Screen = "boot" | "login" | "game";

interface GrowthToast {
  id: number;
  title: string;
  detail?: string;
  tone: "build" | "district" | "info";
}

let toastId = 0;

export function App() {
  const [screen, setScreen] = useState<Screen>("boot");
  const [authStatus, setAuthStatus] = useState<AuthStatus | null>(null);
  const [profile, setProfile] = useState<PlayerProfile | null>(null);
  const [progression, setProgression] = useState<ProgressionData | null>(null);
  const [construction, setConstruction] = useState<ConstructionData | null>(null);
  const [layout, setLayout] = useState<ClientWorld | null>(null);
  const [homeWorldId, setHomeWorldId] = useState<string | null>(null);
  const [visit, setVisit] = useState<{
    worldId: string;
    hostDisplayName: string;
  } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [toasts, setToasts] = useState<GrowthToast[]>([]);
  const [growthPlots, setGrowthPlots] = useState<Set<string>>(new Set());
  const [cycleBusy, setCycleBusy] = useState(false);
  const growthTimer = useRef<number | null>(null);

  /**
   * Plots with an active building project, so the world can show scaffolding.
   * Read-only view of the construction queue — the Construction Engine stays
   * the only thing that mutates persistent world state.
   */
  const constructionPlots = useMemo(() => {
    const map = new Map<string, PlotConstruction>();
    for (const project of construction?.projects ?? []) {
      if (project.projectType !== "building_upgrade") continue;
      if (project.status !== "in_progress" && project.status !== "queued") continue;
      map.set(project.targetEntity, { progress: project.progressRatio });
    }
    return map;
  }, [construction?.projects]);

  const pushToast = useCallback(
    (title: string, detail?: string, tone: GrowthToast["tone"] = "info") => {
      const id = ++toastId;
      setToasts((prev) => [...prev.slice(-3), { id, title, detail, tone }]);
      window.setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 6500);
    },
    [],
  );

  const markGrowth = useCallback((plotIds: string[]) => {
    if (plotIds.length === 0) return;
    setGrowthPlots((prev) => new Set([...prev, ...plotIds]));
    if (growthTimer.current) window.clearTimeout(growthTimer.current);
    growthTimer.current = window.setTimeout(() => {
      setGrowthPlots(new Set());
    }, 25000);
  }, []);

  const activeWorldId = visit?.worldId ?? homeWorldId;
  const mpEnabled = screen === "game" && Boolean(activeWorldId) && Boolean(getToken());

  const { sendVehicle } = useGameSocket({
    enabled: mpEnabled,
    worldId: activeWorldId,
    onHostDisconnected: () => {
      void leaveVisit();
    },
    onWorldUpdated: (worldId, version) => {
      if (worldId === activeWorldId && version > (layout?.currentVersion ?? 0)) {
        void refreshActiveWorld(worldId);
      }
    },
    onConstructionCompleted: (projectType, target) => {
      const pretty = target.replaceAll("_", " ").replace("plot-", "");
      if (projectType === "district_unlock") {
        pushToast("District opened", pretty, "district");
      } else {
        pushToast("Construction complete", pretty, "build");
        markGrowth([target]);
      }
    },
    onDistrictUnlocked: (district) => {
      pushToast("New district", `${district.replaceAll("_", " ")} is now open`, "district");
    },
  });

  /** Force one construction cycle and narrate exactly what grew. */
  async function discoverGrowth() {
    if (visit || cycleBusy) return;
    setCycleBusy(true);
    try {
      const before = new Map(
        (layout?.starterPlots ?? []).map((p) => [p.id, p.buildingLevel ?? 1]),
      );
      const result = await runConstructionCycle();
      const [world, prog, cons] = await Promise.all([
        fetchWorld(),
        fetchProgression(),
        fetchConstruction(),
      ]);
      setLayout(world);
      setProgression(prog);
      setConstruction(cons);

      const completed = result?.completedProjects ?? [];
      if (completed.length === 0) {
        if ((result?.spentPoints ?? 0) > 0) {
          pushToast(
            "Construction underway",
            `${result?.spentPoints} build points applied — check back soon`,
            "info",
          );
        } else {
          pushToast("City is up to date", "Code more to bank build points", "info");
        }
        return;
      }

      const grown: string[] = [];
      for (const entry of completed) {
        const [type, target = ""] = entry.split(":");
        const pretty = target.replaceAll("_", " ").replace("plot-", "");
        if (type === "building_upgrade") {
          const oldLevel = before.get(target);
          const newLevel = world.starterPlots.find((p) => p.id === target)
            ?.buildingLevel;
          const detail =
            oldLevel !== undefined && newLevel !== undefined && newLevel > oldLevel
              ? `${pretty} · Lv ${oldLevel} → ${newLevel}`
              : pretty;
          pushToast("Building upgraded", detail, "build");
          grown.push(target);
        } else if (type === "district_unlock") {
          pushToast("District opened", pretty, "district");
        } else {
          pushToast("Roadworks finished", pretty, "build");
        }
      }
      markGrowth(grown);
    } catch (err) {
      pushToast(
        "Cycle failed",
        err instanceof Error ? err.message : undefined,
        "info",
      );
    } finally {
      setCycleBusy(false);
    }
  }

  async function refreshActiveWorld(worldId: string) {
    try {
      if (visit) {
        const snapshot = await fetchHostWorldSnapshot(worldId);
        setLayout(worldFromSnapshot(snapshot));
      } else {
        const [world, cons] = await Promise.all([fetchWorld(), fetchConstruction()]);
        setLayout(world);
        setConstruction(cons);
      }
    } catch {
      // Keep the last authoritative snapshot and retry on the next version event.
    }
  }

  useEffect(() => {
    let cancelled = false;

    async function loadHome(withJobs: boolean) {
      const me = await fetchMe();
      if (cancelled) return;
      setProfile(me);

      // Jobs only run on the player's own world — never while visiting a host.
      let bootCycle: Awaited<ReturnType<typeof runConstructionCycle>> = null;
      let sessionAward: Awaited<ReturnType<typeof analyzeSessionNow>> = null;
      if (withJobs && me.githubConnected && !me.isDemo) {
        try {
          sessionAward = await analyzeSessionNow();
        } catch {
          // empty / already processed is fine
        }
        try {
          bootCycle = await runConstructionCycle();
        } catch {
          // cycle may spend 0 BP
        }
      } else if (withJobs) {
        try {
          bootCycle = await runConstructionCycle();
        } catch {
          // demo cycle optional
        }
      }

      const [world, prog, cons] = await Promise.all([
        fetchWorld(),
        fetchProgression(),
        fetchConstruction(),
      ]);
      if (cancelled) return;
      setHomeWorldId(world.id);
      setVisit(null);
      setLayout(world);
      setProgression(prog);
      setConstruction(cons);
      setScreen("game");

      // Session award feedback on login
      if (sessionAward?.status === "awarded") {
        pushToast(
          "Coding session counted",
          `+${sessionAward.developerXp ?? 0} XP · +${sessionAward.buildPoints ?? 0} build points`,
          "build",
        );
      }

      // "Yesterday's code → today's city" moment on login
      const completed = bootCycle?.completedProjects ?? [];
      if (completed.length > 0) {
        pushToast(
          "While you were away",
          `${completed.length} construction ${completed.length === 1 ? "project" : "projects"} finished`,
          "build",
        );
        markGrowth(
          completed
            .filter((c) => c.startsWith("building_upgrade:"))
            .map((c) => c.split(":")[1] ?? "")
            .filter(Boolean),
        );
      }
    }

    async function boot() {
      try {
        const status = await fetchAuthStatus();
        if (cancelled) return;
        setAuthStatus(status);

        let token: string | null = null;
        try {
          token = captureTokenFromUrl();
        } catch (err) {
          if (!cancelled) {
            setError(err instanceof Error ? err.message : "Auth failed");
            setScreen("login");
          }
          return;
        }

        if (token) {
          setToken(token);
          await loadHome(true);
          return;
        }

        setScreen("login");
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : "Failed to start");
          setScreen("login");
        }
      }
    }

    void boot();
    return () => {
      cancelled = true;
    };
  }, []);

  async function enterDemo() {
    setError(null);
    setLayout(null);
    setVisit(null);
    setScreen("boot");
    try {
      const me = await fetchMe();
      setProfile(me);
      try {
        await runConstructionCycle();
      } catch {
        // ignore
      }
      const [world, prog, cons] = await Promise.all([
        fetchWorld(),
        fetchProgression(),
        fetchConstruction(),
      ]);
      setHomeWorldId(world.id);
      setLayout(world);
      setProgression(prog);
      setConstruction(cons);
      setScreen("game");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load demo world");
      setScreen("login");
    }
  }

  async function handleSignOut() {
    await logout();
    setProfile(null);
    setProgression(null);
    setConstruction(null);
    setLayout(null);
    setHomeWorldId(null);
    setVisit(null);
    setError(null);
    setScreen("login");
  }

  async function startVisit(worldId: string, hostDisplayName: string) {
    setError(null);
    setScreen("boot");
    try {
      const snapshot = await fetchHostWorldSnapshot(worldId);
      setVisit({ worldId: snapshot.id, hostDisplayName });
      setLayout(worldFromSnapshot(snapshot));
      setScreen("game");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to visit world");
      setVisit(null);
      setScreen("game");
    }
  }

  async function leaveVisit() {
    setScreen("boot");
    setVisit(null);
    try {
      const world = await fetchWorld();
      setHomeWorldId(world.id);
      setLayout(world);
      setScreen("game");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to return home");
      setScreen("login");
    }
  }

  function onVehicleState(state: VehicleState) {
    sendVehicle(state);
  }

  if (screen === "boot") {
    return (
      <div style={centerStyle}>
        <p style={{ letterSpacing: "0.08em", textTransform: "uppercase", color: "var(--muted)" }}>
          Loading…
        </p>
      </div>
    );
  }

  if (screen === "login") {
    return (
      <LoginScreen
        authStatus={authStatus}
        profile={profile}
        onContinueDemo={() => void enterDemo()}
        error={error}
      />
    );
  }

  if (!layout) {
    return (
      <div style={centerStyle}>
        <p style={{ color: "var(--muted)" }}>Preparing world…</p>
      </div>
    );
  }

  return (
    <>
      <Canvas
        shadows="soft"
        dpr={[1, 1.75]}
        camera={{ position: [0, 8, 18], fov: 55, near: 0.5, far: 1400 }}
        gl={{ powerPreference: "high-performance", antialias: true }}
        onCreated={({ gl }) => {
          gl.toneMapping = THREE.ACESFilmicToneMapping;
          gl.toneMappingExposure = 1.05;
          gl.shadowMap.type = THREE.PCFSoftShadowMap;
        }}
      >
        <color attach="background" args={[SKY.fog]} />
        {/* Exponential falloff hides the world edge without flattening the
            midground the way the old linear 55–210 range did. */}
        <fogExp2 attach="fog" args={[SKY.fog, 0.0034]} />
        <Suspense fallback={null}>
          <Physics gravity={[0, -18, 0]}>
            <GameScene
              layout={layout}
              onVehicleState={onVehicleState}
              growthPlots={growthPlots}
              constructionPlots={constructionPlots}
            />
          </Physics>
        </Suspense>
      </Canvas>
      <Hud
        profile={profile}
        progression={progression}
        construction={construction}
        visiting={Boolean(visit)}
        hostName={visit?.hostDisplayName}
        multiplayerEnabled={Boolean(getToken()) && !profile?.isDemo}
        onVisit={(worldId, hostDisplayName) => void startVisit(worldId, hostDisplayName)}
        onLeaveVisit={() => void leaveVisit()}
        onSignOut={() => void handleSignOut()}
        onDiscoverGrowth={visit ? undefined : () => void discoverGrowth()}
        cycleBusy={cycleBusy}
      />
      <div className="growth-toasts">
        {toasts.map((toast) => (
          <div key={toast.id} className={`growth-toast growth-toast--${toast.tone}`}>
            <strong>{toast.title}</strong>
            {toast.detail && <span>{toast.detail}</span>}
          </div>
        ))}
      </div>
    </>
  );
}

function worldFromSnapshot(snapshot: Awaited<ReturnType<typeof fetchHostWorldSnapshot>>): ClientWorld {
  return {
    id: snapshot.id,
    seed: snapshot.worldSeed,
    spawnPoint: snapshot.spawnPoint,
    starterPlots: snapshot.starterPlots,
    reservedDistricts: snapshot.reservedDistricts as ClientWorld["reservedDistricts"],
    districtRegions: generateDistrictRegions(snapshot.worldSeed),
    unlockedDistricts: snapshot.unlockedDistricts as ClientWorld["unlockedDistricts"],
    unlockLevels: snapshot.unlockLevels as ClientWorld["unlockLevels"],
    // Road levels come from the host's world so visitors see the same streets.
    roads: snapshot.roads,
    currentVersion: snapshot.currentVersion,
  };
}

const centerStyle: CSSProperties = {
  height: "100%",
  display: "grid",
  placeItems: "center",
  padding: "2rem",
  textAlign: "center",
};
