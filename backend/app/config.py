"""All settings come from environment variables (or a local .env file)."""
import os
from functools import lru_cache
from pathlib import Path

from dotenv import load_dotenv

load_dotenv()

REPO_ROOT = Path(__file__).resolve().parents[2]


def normalize_database_url(raw: str | None) -> str:
    """Tidy a pasted connection string so small copy-paste slips don't break start-up.

    Accepts the string exactly as Neon shows it (postgresql://...), with or without
    surrounding quotes, spaces, line breaks or a leading "psql".
    """
    url = "".join((raw or "").split())  # drop all whitespace, including line breaks
    if url.startswith("psql"):
        url = url[4:]
    url = url.strip("'\"")
    if not url:
        return "sqlite:///./fde.db"
    for prefix in ("postgres://", "postgresql://"):
        if url.startswith(prefix):
            url = "postgresql+psycopg://" + url[len(prefix):]
    return url


class Settings:
    def __init__(self) -> None:
        self.database_url = normalize_database_url(os.getenv("DATABASE_URL"))
        self.jwt_secret = os.getenv("JWT_SECRET") or ""
        self.jwt_ttl_hours = int(os.getenv("JWT_TTL_HOURS") or 24 * 7)
        self.cors_origins = [
            # Browsers send the origin without a trailing slash, so drop any that were pasted.
            o.strip().strip("'\"").rstrip("/")
            for o in (os.getenv("CORS_ORIGINS") or "http://localhost:5173").split(",")
            if o.strip()
        ]
        self.content_dir = Path(os.getenv("CONTENT_DIR") or REPO_ROOT / "content")
        self.livekit_url = os.getenv("LIVEKIT_URL") or ""
        self.livekit_api_key = os.getenv("LIVEKIT_API_KEY") or ""
        self.livekit_api_secret = os.getenv("LIVEKIT_API_SECRET") or ""
        # "Sign in with Google" (OAuth web client from Google Cloud Console). Blank = button hidden.
        self.google_client_id = (os.getenv("GOOGLE_CLIENT_ID") or "").strip()
        self.google_client_secret = (os.getenv("GOOGLE_CLIENT_SECRET") or "").strip()
        # Where the site lives, so the API can send people back after Google sign-in.
        # Defaults to the first CORS origin.
        self.frontend_url = ((os.getenv("FRONTEND_URL") or "").strip().rstrip("/")
                             or (self.cors_origins[0] if self.cors_origins else "http://localhost:5173"))
        # Shared secret the voice-quiz worker sends when it reports a score.
        self.voice_worker_key = (os.getenv("VOICE_WORKER_KEY") or "").strip()  # a pasted value often ends in a newline
        # Ask the coach: with an Anthropic key the coach writes answers with Claude; without one it
        # still answers by quoting the best-matching course passages.
        self.anthropic_api_key = (os.getenv("ANTHROPIC_API_KEY") or "").strip()
        # RevRag embed SDK (the in-app agent on this site). The server key mints session tokens and
        # never reaches the browser; the API host is only for a staging or custom RevRag host.
        self.revrag_server_key = (os.getenv("REVRAG_SERVER_KEY") or "").strip()
        self.revrag_api_url = (os.getenv("REVRAG_API_URL") or "https://embed.revrag.ai").rstrip("/")
        self.coach_model = (os.getenv("COACH_MODEL") or "claude-haiku-5-5").strip()
        self.coach_hourly_limit = int(os.getenv("COACH_HOURLY_LIMIT") or 40)
        # God mode: comma-separated emails allowed into the admin dashboard. They must also
        # have signed in with Google, so a password sign-up can't claim an admin's address.
        self.admin_emails = {
            e.strip().strip("'\"").lower()
            for e in (os.getenv("ADMIN_EMAILS") or "").split(",")
            if e.strip().strip("'\"")
        }

        # Teacher mode: comma-separated emails that get the teacher dashboard (/teach). The admin
        # can also add teachers from God mode. Like the admin, teachers must sign in with Google.
        self.teacher_emails = {
            e.strip().strip("'\"").lower()
            for e in (os.getenv("TEACHER_EMAILS") or "").split(",")
            if e.strip().strip("'\"")
        }
        # Largest file a teacher can upload (slides, short videos). Files are kept in the database,
        # so long videos belong on YouTube (unlisted), Loom, Vimeo or Google Drive as a link.
        self.material_max_mb = int(os.getenv("MATERIAL_MAX_MB") or 25)
        self.quiz_model = (os.getenv("QUIZ_MODEL") or "claude-opus-5-5").strip()

        # Who may use the site: comma-separated email domains, e.g. "revrag.ai". Blank = anyone.
        # Addresses in ADMIN_EMAILS are always let in so the admin can't lock themselves out.
        self.allowed_email_domains = {
            d.strip().strip("'\"").lstrip("@").lower()
            for d in (os.getenv("ALLOWED_EMAIL_DOMAINS") or "").split(",")
            if d.strip().strip("'\"").lstrip("@")
        }

    def email_allowed(self, email: str) -> bool:
        if not self.allowed_email_domains:
            return True
        email = (email or "").strip().lower()
        return email in self.admin_emails or email.rsplit("@", 1)[-1] in self.allowed_email_domains

    @property
    def password_signup_open(self) -> bool:
        # A password sign-up doesn't prove the person owns the address, so once the site is
        # limited to certain domains, new accounts come through Google only.
        return not self.allowed_email_domains

    @property
    def google_configured(self) -> bool:
        return bool(self.google_client_id and self.google_client_secret)

    @property
    def coach_ai_configured(self) -> bool:
        return bool(self.anthropic_api_key)

    @property
    def livekit_configured(self) -> bool:
        return bool(self.livekit_url and self.livekit_api_key and self.livekit_api_secret)


@lru_cache
def get_settings() -> Settings:
    s = Settings()
    if not s.jwt_secret:
        if s.database_url.startswith("sqlite"):
            # Local development only: a throwaway secret, so log-ins reset on restart.
            import secrets

            s.jwt_secret = secrets.token_urlsafe(48)
        else:
            raise RuntimeError("JWT_SECRET must be set when using a hosted database.")
    return s
