# Mac report, 2026-12-03

Run STOPPED at the first job under the TEST-RUN STOP RULE (stop at the first warning/CAPTCHA/login page, try no other site or inbox).

- Browser gate: OK. No onThisComputer flags again; used the documented iMac profile 3b8f051d (Varun's). Fingerprint 10 cores 2240x1260 = host gate.
- Login check 1, Crunchbase: BLOCKED. https://www.crunchbase.com/ showed a Cloudflare bot check ("We must verify your session before you can proceed", page title "Just a moment...", Ray ID a6441560edaa42e5). Did not wait it out or solve it; run ended there.
- Login checks 2-6 (G2, Capterra, AlternativeTo, Indie Hackers, HARO): not reached.
- Check-only jobs 1-5 + optional (Cylex, YP Canada, CanadaOne, Toolwave, Opendi Kanata, Invest Ottawa, AI Valley, Websites.ca): not reached.
- Gmail drafts (OBJ, Startup Canada): not made (stop rule bars further inboxes). Insidr.ai follow-up: not checked.
- Journalist digests: not checked.
- Submitted: 0. Drafts: 0.

## Questions for the cloud
- Order tomorrow's jobs so bot-check-prone sites (Crunchbase, G2, Capterra are Cloudflare-fronted) come LAST; put plain check-only directory jobs first so the stop rule doesn't kill the run on job 1.
- The test-run stop rule in the Mac's task prompt overrides "skip and go to the next job" in for-mac.md; only Varun can lift it.
