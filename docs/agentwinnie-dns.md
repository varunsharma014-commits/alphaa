# DNS for agentwinnie.ai (Cloudflare)

Website (Railway, service alphaa, port 8080). Cloudflare proxy OFF (grey cloud) so Railway can issue the certificate.

| Type | Name | Value |
|---|---|---|
| CNAME | @ (agentwinnie.ai) | 9icdx2yj.up.railway.app |
| TXT | _railway-verify | railway-verify=7929d589445d6761eb52e1a5a0d7dbc54e17a2d87359f9a3bb9a81819e0632d7 |
| CNAME | www | gc7d7nfb.up.railway.app |
| TXT | _railway-verify.www | railway-verify=b2bf128635c7cb0b7f4c39e25cabe459b04e979019d701554c5828c0b6b8be2a |

agentwinnie.com and www.agentwinnie.com: a Cloudflare redirect rule (301) to https://agentwinnie.ai with the path kept.
Needs any proxied record on agentwinnie.com so the rule runs (e.g. A @ 192.0.2.1 proxied, AAAA www 100:: proxied).

Email (receiving): Cloudflare Email Routing on agentwinnie.ai, catch-all to Varun's inbox (same as alphaa.app).
Email (sending): add agentwinnie.ai in Resend, then its DKIM/SPF/MX records here.

Blocked 2026-12-09: Resend refused a 4th domain ("domain limit of your plan"). Upgrade Resend, or move Gigaboost's
domains to their own Resend account, then add agentwinnie.ai.
