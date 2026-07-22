import { Canvas } from "@react-three/fiber";
import { Suspense, useEffect, useState, type CSSProperties } from "react";
import { Physics } from "@react-three/rapier";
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
import { Hud } from "./ui/Hud";
import { LoginScreen } from "./ui/LoginScreen";

type Screen = "boot" | "login" | "game";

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
  const [worldNotice, setWorldNotice] = useState<string | null>(null);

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
      const action = projectType === "district_unlock" ? "District opened" : "Construction complete";
      setWorldNotice(`${action} · ${target.replaceAll("_", " ").replace("plot-", "")}`);
      window.setTimeout(() => setWorldNotice(null), 4500);
    },
    onDistrictUnlocked: (district) => {
      setWorldNotice(`${district.replaceAll("_", " ")} is now open`);
      window.setTimeout(() => setWorldNotice(null), 6000);
    },
  });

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
      if (withJobs && me.githubConnected && !me.isDemo) {
        try {
          await analyzeSessionNow();
        } catch {
          // empty / already processed is fine
        }
        try {
          await runConstructionCycle();
        } catch {
          // cycle may spend 0 BP
        }
      } else if (withJobs) {
        try {
          await runConstructionCycle();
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
      <Canvas shadows camera={{ position: [0, 8, 18], fov: 55 }}>
        <color attach="background" args={["#9bb6cc"]} />
        <fog attach="fog" args={["#9bb6cc", 70, 230]} />
        <Suspense fallback={null}>
          <Physics gravity={[0, -18, 0]}>
            <GameScene layout={layout} onVehicleState={onVehicleState} />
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
      />
      {worldNotice && <div className="world-notice">{worldNotice}</div>}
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
