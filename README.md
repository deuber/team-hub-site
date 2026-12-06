# Ski Team Hub site

Marketing page for Ski Team Hub, team management for ski and snowboard clubs.

This is a single static page (`index.html`) with no build step, served by GitHub Pages from the `main` branch at https://skiteamhub.com (custom domain set in `CNAME`; www.skiteamhub.com and the old deuber.github.io/team-hub-site address redirect there).

DNS is at Cloudflare and must stay "DNS only" (not proxied) so GitHub can renew the HTTPS certificate.

Search engines may index the page: `robots.txt` allows everything and points to `sitemap.xml`. The demo app (demo.skiteamhub.com) is separate and stays `noindex`.

Browser tests live in `tests/` (`node tests/run.mjs`; see `tests/README.md`). A pre-push hook runs them and blocks the push if any fail; enable it once per clone with `git config core.hooksPath .githooks`.
