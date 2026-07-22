import { useState, type CSSProperties } from "react";
import {
  createInvite,
  joinWithCode,
  type InviteResult,
} from "../api/multiplayer";
import { useMultiplayerStore } from "../state/multiplayerStore";

export function MultiplayerPanel({
  enabled,
  visiting,
  hostName,
  onVisit,
  onLeaveVisit,
}: {
  enabled: boolean;
  visiting: boolean;
  hostName?: string | null;
  onVisit: (worldId: string, hostDisplayName: string) => void;
  onLeaveVisit: () => void;
}) {
  const [invite, setInvite] = useState<InviteResult | null>(null);
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const connected = useMultiplayerStore((s) => s.connected);
  const remoteCount = useMultiplayerStore((s) => Object.keys(s.remotes).length);

  if (!enabled) {
    return (
      <div style={panel}>
        <div style={eyebrow}>Visit</div>
        <p style={muted}>Sign in with GitHub to invite friends or visit worlds.</p>
      </div>
    );
  }

  if (visiting) {
    return (
      <div style={panel}>
        <div style={eyebrow}>Visiting</div>
        <p style={{ marginBottom: 8 }}>{hostName ?? "Host world"}</p>
        <p style={statusLine}>
          {connected ? `Live · ${remoteCount} nearby` : "Connecting…"}
        </p>
        <button type="button" style={btn} onClick={onLeaveVisit}>
          Return home
        </button>
      </div>
    );
  }

  return (
    <div style={panel}>
      <div style={eyebrow}>Friends</div>
      <p style={statusLine}>
        {connected ? `Live · ${remoteCount} nearby` : "Connecting…"}
      </p>
      <button
        type="button"
        style={btn}
        disabled={busy}
        onClick={() => {
          setBusy(true);
          setError(null);
          void createInvite()
            .then(setInvite)
            .catch((err: unknown) =>
              setError(err instanceof Error ? err.message : "Invite failed"),
            )
            .finally(() => setBusy(false));
        }}
      >
        Create invite code
      </button>
      {invite && (
        <p style={codeBox}>
          Share code: <strong>{invite.code}</strong>
        </p>
      )}

      <div style={{ marginTop: 10, display: "flex", gap: 6 }}>
        <input
          value={code}
          onChange={(e) => setCode(e.target.value)}
          placeholder="Friend's code"
          style={input}
        />
        <button
          type="button"
          style={btn}
          disabled={busy || !code.trim()}
          onClick={() => {
            setBusy(true);
            setError(null);
            void joinWithCode(code.trim())
              .then((session) => onVisit(session.worldId, session.hostDisplayName))
              .catch((err: unknown) =>
                setError(err instanceof Error ? err.message : "Join failed"),
              )
              .finally(() => setBusy(false));
          }}
        >
          Visit
        </button>
      </div>
      {error && <p style={{ color: "#f0a05a", marginTop: 8, fontSize: "0.8rem" }}>{error}</p>}
    </div>
  );
}

const panel: CSSProperties = {
  pointerEvents: "auto",
  background: "var(--hud-glass)",
  border: "1px solid rgba(255,255,255,0.08)",
  borderRadius: 12,
  padding: "0.75rem 1rem",
  backdropFilter: "blur(10px)",
  maxWidth: 280,
};

const eyebrow: CSSProperties = {
  fontSize: "0.7rem",
  color: "var(--accent)",
  textTransform: "uppercase",
  marginBottom: 6,
};

const muted: CSSProperties = {
  color: "var(--muted)",
  fontSize: "0.85rem",
  lineHeight: 1.4,
};

const btn: CSSProperties = {
  padding: "0.45rem 0.7rem",
  borderRadius: 8,
  border: "1px solid rgba(255,255,255,0.14)",
  background: "rgba(62,207,142,0.15)",
  color: "#e8eef6",
  fontSize: "0.8rem",
  cursor: "pointer",
};

const input: CSSProperties = {
  flex: 1,
  minWidth: 0,
  padding: "0.45rem 0.55rem",
  borderRadius: 8,
  border: "1px solid rgba(255,255,255,0.14)",
  background: "rgba(0,0,0,0.25)",
  color: "#e8eef6",
  fontFamily: "IBM Plex Mono, monospace",
  fontSize: "0.8rem",
};

const codeBox: CSSProperties = {
  marginTop: 8,
  fontFamily: "IBM Plex Mono, monospace",
  fontSize: "0.85rem",
  color: "#3ecf8e",
};

const statusLine: CSSProperties = {
  fontFamily: "IBM Plex Mono, monospace",
  fontSize: "0.7rem",
  color: "var(--muted)",
  marginBottom: 8,
};
