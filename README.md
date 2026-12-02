# Ski Team Hub site

Marketing page for Ski Team Hub, team management for ski and snowboard clubs.

This is a single static page (`index.html`) with no build step, served by GitHub Pages from the `main` branch at https://skiteamhub.com (custom domain set in `CNAME`; www.skiteamhub.com and the old deuber.github.io/team-hub-site address redirect there).

DNS is at Cloudflare and must stay "DNS only" (not proxied) so GitHub can renew the HTTPS certificate.

The page currently carries a `noindex, nofollow` robots tag so search engines skip it.
