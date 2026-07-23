import { useEffect, useState } from "react";
import {
  createInvite,
  joinWithCode,
  listMultiplayerWorlds,
  type InviteResult,
  type JoinableWorld,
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
  const [copied, setCopied] = useState(false);
  const [worlds, setWorlds] = useState<JoinableWorld[]>([]);
  const [error, setError] = useState<string | null>(null);
  const connected = useMultiplayerStore((s) => s.connected);
  const reconnecting = useMultiplayerStore((s) => s.reconnecting);
  const remoteCount = useMultiplayerStore((s) => Object.keys(s.remotes).length);
  const pillLabel = connected ? null : reconnecting ? "Reconnecting…" : "Connecting";

  useEffect(() => {
    if (!enabled || visiting) return;
    void listMultiplayerWorlds()
      .then(setWorlds)
      .catch(() => setWorlds([]));
  }, [enabled, visiting, remoteCount]);

  if (!enabled) {
    return (
      <div className="social-panel hud-surface">
        <div className="hud-eyebrow">Friends</div>
        <p className="hud-muted">Sign in with GitHub to open your world to friends.</p>
      </div>
    );
  }

  if (visiting) {
    return (
      <div className="social-panel hud-surface">
        <div className="hud-row">
          <div>
            <div className="hud-eyebrow">Visiting world</div>
            <strong>{hostName ?? "Host world"}</strong>
          </div>
          <span className={`connection-pill ${connected ? "is-live" : ""}`}>
            {connected ? "Live" : pillLabel}
          </span>
        </div>
        <p className="hud-muted">
          {remoteCount} {remoteCount === 1 ? "driver" : "drivers"} nearby
        </p>
        <button type="button" className="hud-button hud-button--ghost" onClick={onLeaveVisit}>
          Return home
        </button>
      </div>
    );
  }

  return (
    <div className="social-panel hud-surface">
      <div className="hud-row">
        <div>
          <div className="hud-eyebrow">Social garage</div>
          <strong>Drive together</strong>
        </div>
        <span className={`connection-pill ${connected ? "is-live" : ""}`}>
          {connected ? "Online" : pillLabel}
        </span>
      </div>
      <button
        type="button"
        className="hud-button hud-button--primary hud-button--wide"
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
        {busy ? "Working…" : "Create invite"}
      </button>
      {invite && (
        <div className="invite-code">
          <div>
            <span>Invite code</span>
            <strong>{invite.code.toUpperCase()}</strong>
          </div>
          <button
            type="button"
            className="icon-button"
            onClick={() => {
              void navigator.clipboard.writeText(invite.code).then(() => {
                setCopied(true);
                window.setTimeout(() => setCopied(false), 1600);
              });
            }}
          >
            {copied ? "Copied" : "Copy"}
          </button>
          <small>Expires in {invite.expiresInMinutes} min</small>
        </div>
      )}

      <div className="join-row">
        <input
          value={code}
          onChange={(e) => setCode(e.target.value.replace(/\s/g, "").slice(0, 12))}
          placeholder="Enter invite code"
          className="hud-input"
          aria-label="Friend invite code"
        />
        <button
          type="button"
          className="hud-button hud-button--primary"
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
      {worlds.some((world) => world.onlinePlayers > 0) && (
        <div className="online-worlds">
          {worlds
            .filter((world) => world.onlinePlayers > 0)
            .slice(0, 3)
            .map((world) => (
              <div className="online-world" key={world.worldId}>
                <span className="player-nametag__dot" />
                <span>{world.hostDisplayName}</span>
                <small>{world.onlinePlayers} online</small>
              </div>
            ))}
        </div>
      )}
      {error && <p className="hud-error">{error}</p>}
    </div>
  );
}
