# Canva Connect integration: resubmission packet

Status 2026-12-22: "Alphaa AI Agent" (AAHOGJTNuOE) submitted 11-20, outcome unknown. **Check the portal first**; do not submit a second copy.
Console: canva.com/developers > Your integrations (login not recorded in the repo or memory). Legal entity: 18355355 Canada INC.
The 11-20 video (youtu.be/VHJhtDqp6l8) shows the old brand: record a new one.

## Form answers
| Field | Value |
|---|---|
| Integration name | Agent Winnie |
| Company | 18355355 Canada INC |
| Website / privacy / terms | https://agentwinnie.ai, /privacy, /terms |
| Support email | hi@agentwinnie.ai |
| Redirect URL | keep `https://alphaa.app/api/canva/callback` registered AND add `https://agentwinnie.ai/api/canva/callback` |
| Scopes | `design:meta:read design:content:read design:content:write asset:read asset:write profile:read` (no brand template scopes) |
| Image | `brand/apps/listing/color/canva/agent-winnie-canva-feature-2400x1800.png` |

Note: the code sends `NEXT_PUBLIC_APP_URL` + `/api/canva/callback` (`src/lib/canva/client.ts`), which in production is **agentwinnie.ai**, not alphaa.app. If only the alphaa.app address is registered, connecting Canva fails today. Add the agentwinnie.ai one first.

Short description: "Use your Canva designs in your Agent Winnie posts, and edit post images in Canva."
Long description: "Agent Winnie is an AI marketing agent for small businesses. Connect Canva to use your own designs on the posts Winnie drafts, or send a post image to Canva, edit it and bring it back. You approve every post before it goes out."

Scope reasons:
- design:meta:read: list your recent designs so you can pick one.
- design:content:read: export the design you pick as an image.
- design:content:write: create an editable design from a post image.
- asset:read / asset:write: upload that image into your Canva.
- profile:read: show which account is connected.

## Reviewer test instructions
```
1. Sign in at https://agentwinnie.ai/login with the test login in the form (Pro features on, no payment).
2. Open the "Your brand & voice" chat and press "Connect my Canva". Approve.
3. Press "Use my Canva designs", pick one, attach it to a draft post.
4. Press "Edit my next post's image in Canva" > "Open it in Canva". Change something, return, press "Bring it back from Canva".
5. Press "Disconnect Canva".
```
Create `canva-review@agentwinnie.ai` (comp list); type the password only into Canva's form.

## Demo video (one take, 2 to 3 minutes, URL bar visible)
1. agentwinnie.ai home, then sign in.
2. "Connect my Canva"; hold the Canva consent screen with all permissions for 5 seconds; Allow.
3. "Canva is connected (name)".
4. "Use my Canva designs" > pick > "Put it on <draft>"; show the draft with the image.
5. "Edit my next post's image in Canva" > "Open it in Canva"; make a visible change.
6. Back: "Bring it back from Canva"; show the new image.
7. "Disconnect Canva".
Use your own designs only.

## Owner-only checklist
1. Check the status of the 11-20 submission.
2. Add the agentwinnie.ai redirect URL and rename the integration.
3. Create the reviewer login, record, submit (or reply to the reviewer).

Check before submitting: the feature image says "Pick a Canva design or brand template", but the listed scopes include no brand template scopes. Drop that wording from the image or confirm the reviewer will not expect brand templates.
