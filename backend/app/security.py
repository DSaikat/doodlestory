"""Security headers, a request body limit, a same-origin check for writes, and a hash-based CSP."""

import base64
import hashlib
import re
from pathlib import Path
from urllib.parse import urlparse

from fastapi import FastAPI, Request
from fastapi.responses import JSONResponse, Response

MAX_BODY_BYTES = 32 * 1024
WRITE_METHODS = {"POST", "PUT", "PATCH", "DELETE"}
INLINE_SCRIPT = re.compile(r"<script(?![^>]*\ssrc=)[^>]*>(.*?)</script>", re.DOTALL)


def script_hashes(static_dir: Path) -> list[str]:
    """CSP source tokens for every inline script in the built pages.

    The static export needs its inline bootstrap scripts, so the policy allows exactly those
    by hash instead of allowing all inline scripts.
    """
    tokens: set[str] = set()
    for page in static_dir.rglob("*.html"):
        for body in INLINE_SCRIPT.findall(page.read_text()):
            digest = hashlib.sha256(body.encode()).digest()
            tokens.add(f"'sha256-{base64.b64encode(digest).decode()}'")
    return sorted(tokens)


def content_security_policy(static_dir: Path) -> str:
    """The policy: same-origin only, with the build's inline scripts allowed by hash."""
    scripts = " ".join(["'self'", *script_hashes(static_dir)])
    return (
        "default-src 'self'; "
        f"script-src {scripts}; "
        "style-src 'self' 'unsafe-inline'; "
        "img-src 'self' data:; media-src blob:; connect-src 'self'; font-src 'self'; "
        "object-src 'none'; base-uri 'self'; frame-ancestors 'none'"
    )


def install_security(app: FastAPI, static_dir: Path) -> None:
    """Adds the request checks and response headers to every request."""
    csp = content_security_policy(static_dir)

    @app.middleware("http")
    async def guard(request: Request, call_next) -> Response:
        if request.method in WRITE_METHODS:
            origin = request.headers.get("origin")
            if origin and urlparse(origin).netloc != request.headers.get("host"):
                return JSONResponse({"detail": "Cross-site request refused"}, status_code=403)
        length = request.headers.get("content-length")
        if length and int(length) > MAX_BODY_BYTES:
            return JSONResponse({"detail": "Request too large"}, status_code=413)
        response = await call_next(request)
        response.headers["Content-Security-Policy"] = csp
        response.headers["X-Content-Type-Options"] = "nosniff"
        response.headers["Referrer-Policy"] = "no-referrer"
        return response
