import { useVehicleStore } from "../state/vehicleStore";

export function Hud() {
  const speed = useVehicleStore((s) => s.speed);
  const kmh = Math.round(speed * 3.6);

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
      <header style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
        <div>
          <div
            style={{
              fontSize: "1.35rem",
              fontWeight: 700,
              letterSpacing: "-0.02em",
            }}
          >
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
            Starter Town · Persisted World
          </div>
        </div>
        <div
          style={{
            background: "var(--hud-glass)",
            border: "1px solid rgba(255,255,255,0.08)",
            borderRadius: 12,
            padding: "0.65rem 1rem",
            backdropFilter: "blur(10px)",
            textAlign: "right",
          }}
        >
          <div style={{ fontSize: "0.7rem", color: "var(--muted)", textTransform: "uppercase" }}>
            Speed
          </div>
          <div style={{ fontSize: "1.6rem", fontWeight: 700, fontVariantNumeric: "tabular-nums" }}>
            {kmh}
            <span style={{ fontSize: "0.75rem", color: "var(--muted)", marginLeft: 4 }}>km/h</span>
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
        <div
          style={{
            background: "var(--hud-glass)",
            border: "1px solid rgba(255,255,255,0.08)",
            borderRadius: 12,
            padding: "0.75rem 1rem",
            backdropFilter: "blur(10px)",
            maxWidth: 320,
          }}
        >
          <div style={{ fontSize: "0.7rem", color: "var(--accent)", marginBottom: 4 }}>
            Drive
          </div>
          <div style={{ fontSize: "0.9rem", lineHeight: 1.45 }}>
            <kbd style={kbd}>W A S D</kbd> or arrows — explore your starter town.
            Construction arrives after you code.
          </div>
        </div>
        <div
          style={{
            fontFamily: "IBM Plex Mono, monospace",
            fontSize: "0.7rem",
            color: "var(--muted)",
          }}
        >
          v0.1 · Phase 2 persistence
        </div>
      </footer>
    </div>
  );
}

const kbd: React.CSSProperties = {
  fontFamily: "IBM Plex Mono, monospace",
  background: "rgba(255,255,255,0.08)",
  padding: "0.1rem 0.35rem",
  borderRadius: 4,
  marginRight: 4,
};
