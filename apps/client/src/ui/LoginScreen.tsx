import { githubLoginUrl, type AuthStatus, type PlayerProfile } from "../api/auth";

export function LoginScreen({
  authStatus,
  profile,
  onContinueDemo,
  error,
}: {
  authStatus: AuthStatus | null;
  profile: PlayerProfile | null;
  onContinueDemo: () => void;
  error: string | null;
}) {
  const oauthReady = Boolean(authStatus?.configured);

  return (
    <div style={shell}>
      <div style={panel}>
        <p style={eyebrow}>Need for Commits</p>
        <h1 style={title}>Your GitHub journey becomes a city.</h1>
        <p style={body}>
          Sign in with GitHub to own a persistent world. Or continue in demo mode to drive the
          starter town.
        </p>

        {error && <p style={errorText}>{error}</p>}

        {profile && !profile.isDemo && (
          <p style={okText}>
            Signed in as <strong>{profile.displayName}</strong>
          </p>
        )}

        <div style={actions}>
          {oauthReady ? (
            <a href={githubLoginUrl()} style={primaryBtn}>
              Continue with GitHub
            </a>
          ) : (
            <div style={hintBox}>
              <p style={{ marginBottom: 8 }}>GitHub OAuth is not configured yet.</p>
              <p style={mono}>
                Create a GitHub OAuth App → set GITHUB_CLIENT_ID / SECRET / CALLBACK_URL in .env
              </p>
            </div>
          )}

          <button type="button" onClick={onContinueDemo} style={secondaryBtn}>
            Continue as demo
          </button>
        </div>
      </div>
    </div>
  );
}

const shell: React.CSSProperties = {
  minHeight: "100%",
  display: "grid",
  placeItems: "center",
  padding: "2rem",
  background:
    "radial-gradient(900px 500px at 15% 0%, #1a3a4a 0%, transparent 55%), radial-gradient(700px 400px at 90% 20%, #2a1f3a 0%, transparent 50%), linear-gradient(165deg, #0c1420, #152238)",
};

const panel: React.CSSProperties = {
  maxWidth: 520,
  width: "100%",
  textAlign: "left",
};

const eyebrow: React.CSSProperties = {
  fontFamily: "IBM Plex Mono, monospace",
  fontSize: "0.75rem",
  letterSpacing: "0.12em",
  textTransform: "uppercase",
  color: "#3ecf8e",
  marginBottom: "0.75rem",
};

const title: React.CSSProperties = {
  fontSize: "clamp(1.8rem, 4vw, 2.4rem)",
  fontWeight: 700,
  letterSpacing: "-0.03em",
  lineHeight: 1.15,
  marginBottom: "0.85rem",
};

const body: React.CSSProperties = {
  color: "#8aa0b8",
  lineHeight: 1.55,
  marginBottom: "1.5rem",
};

const actions: React.CSSProperties = {
  display: "flex",
  flexDirection: "column",
  gap: "0.75rem",
};

const primaryBtn: React.CSSProperties = {
  display: "inline-flex",
  justifyContent: "center",
  alignItems: "center",
  padding: "0.85rem 1.1rem",
  borderRadius: 10,
  background: "#3ecf8e",
  color: "#0c1420",
  fontWeight: 700,
  textDecoration: "none",
};

const secondaryBtn: React.CSSProperties = {
  padding: "0.85rem 1.1rem",
  borderRadius: 10,
  border: "1px solid rgba(255,255,255,0.12)",
  background: "rgba(255,255,255,0.04)",
  color: "#e8eef6",
};

const hintBox: React.CSSProperties = {
  padding: "0.9rem 1rem",
  borderRadius: 10,
  border: "1px solid rgba(255,255,255,0.1)",
  background: "rgba(12,20,32,0.7)",
  color: "#8aa0b8",
  fontSize: "0.9rem",
};

const mono: React.CSSProperties = {
  fontFamily: "IBM Plex Mono, monospace",
  fontSize: "0.75rem",
  color: "#a8bdd4",
};

const errorText: React.CSSProperties = {
  color: "#f0a05a",
  marginBottom: "1rem",
  fontSize: "0.9rem",
};

const okText: React.CSSProperties = {
  color: "#3ecf8e",
  marginBottom: "1rem",
};
