"""Serve the test pages with local or staging widget settings from a JSON file."""
import argparse
from functools import partial
from html import escape
from http.cookies import SimpleCookie
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
import json
from pathlib import Path
import re
from urllib.parse import parse_qs, quote, unquote, urlsplit
from uuid import UUID

ROOT = Path(__file__).resolve().parent
EMBED = re.compile(r'<script\s+src="https://widget\.zivo\.one/embed\.js"[^>]*></script>')
ROUTE = re.compile(r"/(?:locations|salesrooms|salerooms)/[a-z0-9-]+(?:/[a-z0-9-]+)*/?")
LOCAL_HOSTS = {"localhost", "127.0.0.1"}
STAGE_HOSTS = {"widget-stage.zivo.one", "test-stage.zivo.one", "preview.zivo.one", "api-stage.zivo.one"}


def get_config(path):
    config = json.loads(Path(path).read_text())
    environment = config["environment"]
    if environment not in {"local", "stage"}:
        raise ValueError("Choose local or stage.")
    profiles = config["clients"]
    if not profiles:
        raise ValueError("Add at least one test client.")
    for key, profile in profiles.items():
        if not re.fullmatch(r"[a-zA-Z0-9_-]+", key):
            raise ValueError("Test client keys must be URL-safe.")
        UUID(profile["client_id"])
    for key in ("embed_url", "api_url"):
        url = urlsplit(config[key])
        if url.username or url.password or url.scheme not in {"http", "https"}:
            raise ValueError(f"Invalid {key}.")
        if environment == "local" and not (url.hostname in LOCAL_HOSTS or (url.hostname or "").endswith(".local")):
            raise ValueError("The local profile must use local hosts.")
        if environment == "stage" and (url.scheme != "https" or url.hostname not in STAGE_HOSTS):
            raise ValueError("The stage profile must use approved staging hosts over HTTPS.")
    for path_value in config.get("paths", []):
        if not ROUTE.fullmatch(path_value):
            raise ValueError("Fixture paths must begin with /locations/, /salesrooms/ or /salerooms/ followed by URL-safe segments.")
    return config


LOT_SLUGS = ("art-deco-lamp", "rolex-vintage-watch", "edwardian-diamond-brooch")
SPA_PAGES = {"/", "/auctions/", "/about/", "/contact/", "/salerooms/"}


def client_uuid(value):
    try:
        return str(UUID(value.strip()))
    except ValueError:
        return None


class TestSiteHandler(SimpleHTTPRequestHandler):
    def __init__(self, *args, config, **kwargs):
        self.config = config
        super().__init__(*args, directory=str(ROOT), **kwargs)

    def do_HEAD(self):
        self.send_error(405)

    def do_GET(self):
        location = urlsplit(self.path)
        pages = {"/": ROOT / "index.html"}
        pages.update({"/" + str(page.relative_to(ROOT)): page for page in ROOT.glob("*.html")})
        pages.update({"/items/" + page.name: page for page in (ROOT / "items").glob("*.html")})
        fixture_paths = self.config.get("paths", [])
        spa_pages = SPA_PAGES.union(fixture_paths)
        spa_pages.update(f"/auctions/{slug}/" for slug in LOT_SLUGS)
        for index, path in enumerate(fixture_paths):
            for offset in (0, 1):
                slug = LOT_SLUGS[(index + offset) % len(LOT_SLUGS)]
                spa_pages.add(f"{path.rstrip('/')}/{slug}/")
        pages.update({path: ROOT / "index.html" for path in spa_pages})
        if location.path in {"/client.html", "/fixture-client.js"}:
            return super().do_GET()
        if location.path == "/__fixture/salerooms.js":
            bundle = ROOT / "dist-spa" / "salerooms.js"
            if not bundle.is_file():
                self.send_error(503, "Run npm run build:spa to build the Vue fixture.")
                return
            self.send_response(200)
            self.send_header("Content-Type", "text/javascript; charset=utf-8")
            self.send_header("Cache-Control", "no-store")
            self.end_headers()
            self.wfile.write(bundle.read_bytes())
            return
        if location.path not in pages and location.path != "/__setup":
            assets = ROOT / "assets"
            asset = (ROOT / unquote(location.path).lstrip("/")).resolve()
            if location.path.startswith("/assets/") and asset.is_relative_to(assets) and asset.is_file():
                return super().do_GET()
            self.send_error(404)
            return

        profiles = self.config["clients"]
        cookies = SimpleCookie(self.headers.get("Cookie", ""))
        prior = cookies.get("test_client")
        selected = prior.value if prior and (prior.value in profiles or client_uuid(prior.value)) else next(iter(profiles))
        query = parse_qs(location.query, keep_blank_values=True)
        requested = query.get("client", [None])[0]
        entered_id = query.get("client_id", [None])[0]
        if entered_id is not None:
            requested = client_uuid(entered_id)
        if location.path == "/__setup":
            return_path = query.get("return", ["/"])[0]
            if return_path not in pages:
                return_path = "/"
            if requested and (requested in profiles or client_uuid(requested)):
                self.send_response(303)
                self.send_header("Location", return_path)
                self.send_header("Cache-Control", "no-store")
                self.send_header("Set-Cookie", f"test_client={quote(requested)}; Path=/; SameSite=Lax; HttpOnly")
                self.end_headers()
                return
            self.show_setup(profiles, selected, return_path, entered_id)
            return

        profile = profiles.get(selected, {"client_id": selected})
        is_spa = location.path in spa_pages
        fixture_link = '' if is_spa else '<a href="/">Salerooms</a>'
        banner = (
            '<aside class="test-fixture" style="display:flex;flex-wrap:wrap;gap:8px 16px;'
            'align-items:center;padding:8px 16px;background:#f1f4f8;color:#172033;font:14px system-ui">'
            f'<span>{escape(self.config["environment"].title())} test · '
            f'<strong>{escape(profile.get("name", selected))}</strong></span>'
            f'<a href="/__setup?return={quote(location.path)}"'
            ' onclick="this.href=&quot;/__setup?return=&quot;+encodeURIComponent(location.pathname)">'
            'Change test client</a>'
            f'{fixture_link}</aside>'
        )
        attributes = {
            "src": self.config["embed_url"],
            "data-client-id": profile["client_id"],
            "data-api-url": self.config["api_url"],
            "data-widget-security-version": str(profile.get("security_version", 1)),
        }
        if profile.get("deployment_id"):
            attributes["data-deployment-id"] = profile["deployment_id"]
        script = "<script defer data-auto-init " + " ".join(
            f'{key}="{escape(value)}"' for key, value in attributes.items()
        ) + "></script>"
        if is_spa:
            paths = escape(json.dumps(fixture_paths))
            content = (
                '<!doctype html><html lang="en"><head><meta charset="utf-8">'
                '<meta name="viewport" content="width=device-width, initial-scale=1">'
                '<title>Heritage Auctions | Salerooms</title>'
                '<link rel="stylesheet" href="/assets/salerooms.css">'
                + script + '</head><body>'
                + banner
                + f'<div id="saleroom-app" data-paths="{paths}"></div>'
                + '<script defer src="/__fixture/salerooms.js"></script>'
                + '</body></html>'
            )
        else:
            content, count = EMBED.subn(lambda _match: script, pages[location.path].read_text())
            if count != 1:
                self.send_error(500, "Expected one fixture embed.")
                return
            content = re.sub(r"(<body\b[^>]*>)", lambda match: match[1] + banner, content, count=1)
        self.send_html(content)

    def show_setup(self, profiles, selected, return_path, entered_id):
        environment = escape(self.config["environment"].title())
        clients = []
        for key, profile in profiles.items():
            name = escape(profile.get("name", key))
            label = "Continue" if key == selected else "Use this client"
            href = f"/__setup?client={quote(key)}&amp;return={quote(return_path)}"
            marker = '<span class="setup-current">Current client</span>' if key == selected else ""
            clients.append(
                f'<li><div><strong>{name}</strong>{marker}</div>'
                f'<a href="{href}" aria-label="{label} ({name})">{label}</a></li>'
            )
        error = '<p role="alert">Enter a valid client ID.</p>' if entered_id is not None else ""
        current_id = "" if selected in profiles else selected
        self.send_html(
            '<!doctype html><html lang="en"><head><meta charset="utf-8">'
            '<meta name="viewport" content="width=device-width, initial-scale=1">'
            '<title>Widget test setup</title><link rel="stylesheet" href="/assets/test-setup.css">'
            f'</head><body><main><a href="{escape(return_path)}">Back to test site</a>'
            f'<h1>Choose a test client</h1><p>{environment} environment</p>'
            '<form action="/__setup" method="get">'
            f'<input type="hidden" name="return" value="{escape(return_path)}">'
            '<label for="client-id">Client ID</label>'
            '<p id="client-help">Copy the client ID from Website Access in Zivo for this environment.</p>'
            f'<input id="client-id" name="client_id" value="{escape(entered_id if entered_id is not None else current_id)}" '
            'aria-describedby="client-help" autocomplete="off" spellcheck="false" required>'
            f'{error}<button>Load chatbot</button></form><h2>Saved test clients</h2>'
            '<ul>' + "".join(clients) + '</ul></main></body></html>'
        )

    def send_html(self, content):
        self.send_response(200)
        self.send_header("Content-Type", "text/html; charset=utf-8")
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        self.wfile.write(content.encode())


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("config", help="Environment-specific test client configuration")
    parser.add_argument("--port", type=int, default=8090)
    args = parser.parse_args()
    config_path = Path(args.config)
    try:
        config = get_config(config_path)
    except FileNotFoundError:
        example_path = config_path.with_suffix(".example.json")
        if config_path.name != "widget-test.local.json" or not example_path.is_file():
            parser.error(f"Missing {config_path}. Copy {example_path} and set your test client IDs.")
        print(f"Using {example_path} with placeholder client IDs. Create {config_path} to test a real client.", flush=True)
        config = get_config(example_path)
    handler = partial(TestSiteHandler, config=config)
    with ThreadingHTTPServer(("127.0.0.1", args.port), handler) as server:
        print(f"Widget test site: http://localhost:{server.server_port}/", flush=True)
        server.serve_forever()
