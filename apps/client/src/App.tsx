import { Canvas } from "@react-three/fiber";
import { Suspense, useEffect, useState } from "react";
import { Physics } from "@react-three/rapier";
import { GameScene } from "./scene/GameScene";
import { Hud } from "./ui/Hud";
import { fetchWorld } from "./api/world";
import type { GeneratedWorldLayout } from "@nfc/world";

export function App() {
  const [layout, setLayout] = useState<GeneratedWorldLayout | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetchWorld()
      .then(setLayout)
      .catch((err: unknown) => {
        setError(err instanceof Error ? err.message : "Failed to load world");
      });
  }, []);

  if (error) {
    return (
      <div style={centerStyle}>
        <h1 style={{ fontSize: "1.5rem", marginBottom: "0.5rem" }}>Need for Commits</h1>
        <p style={{ color: "var(--muted)", marginBottom: "1rem" }}>{error}</p>
        <p style={{ color: "var(--muted)", fontFamily: "IBM Plex Mono, monospace", fontSize: "0.85rem" }}>
          Start the API: <code>pnpm dev:server</code>
        </p>
      </div>
    );
  }

  if (!layout) {
    return (
      <div style={centerStyle}>
        <p style={{ letterSpacing: "0.08em", textTransform: "uppercase", color: "var(--muted)" }}>
          Loading your world…
        </p>
      </div>
    );
  }

  return (
    <>
      <Canvas shadows camera={{ position: [0, 8, 18], fov: 55 }}>
        <color attach="background" args={["#87a8c4"]} />
        <fog attach="fog" args={["#87a8c4", 40, 120]} />
        <Suspense fallback={null}>
          <Physics gravity={[0, -18, 0]}>
            <GameScene layout={layout} />
          </Physics>
        </Suspense>
      </Canvas>
      <Hud />
    </>
  );
}

const centerStyle: React.CSSProperties = {
  height: "100%",
  display: "grid",
  placeItems: "center",
  padding: "2rem",
  textAlign: "center",
};
