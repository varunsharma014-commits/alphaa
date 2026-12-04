# Mac report, 2026-12-04 (11:52 ET)

Run stopped at check-only job 1 (TEST-RUN STOP RULE: a sign-in/register page). Host gate RUN (imac), fingerprint 10 cores 2240x1260 matched, browser 3b8f051d (no onThisComputer flags listed; documented ID used).

## Jobs
1. Cylex Canada: **blocked, needs account.** cylex.ca redirects to https://www.cylex-canada.ca/ (Cloudflare "Just a moment" interstitial cleared on its own after ~5s; nothing clicked). Homepage "Register" for businesses -> https://www.cylex-canada.ca/register-company, which is a "Sign in or Register" page (email + agree to terms, or Google/Facebook). No free form without an account. Premium Entry is paid. Tracker -> needs_account. Run stopped here.
2. Yellow Pages Canada: not reached (stop rule).
3. CanadaOne: not reached.
4. Opendi Kanata: not reached.
5. Toolwave: not reached.
Optional targets: not reached.

## Login checks
None reached (AlternativeTo, Indie Hackers, HARO, G2, Capterra, Crunchbase).

## Gmail
0 drafts. Not reached (stop rule forbids moving to an inbox after a stop). Insidr.ai follow-up not checked.

## Journalist requests
None read today.

## For the cloud
- Same pattern for 3 days running: job 1 hits a sign-in/bot page and the run ends. Until Varun lifts the stop rule, please put jobs whose first page is most likely a plain public form or info page first, and drop any site already known (third-party guide) to need an account; those go straight to Varun's needs_account list.
