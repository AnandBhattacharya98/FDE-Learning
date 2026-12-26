# The RevRag in-app agent on this site (embed SDK 3.x)

This site can show a RevRag voice agent inside the app. It is **off** until you set the values
below, so the live site is unchanged until you switch it on.

## What you need from the tech team

| Value | Looks like | Where it goes | Public? |
|---|---|---|---|
| Public agent id | `agt_pub_…` | Vercel (and `frontend/.env` locally): `VITE_REVRAG_AGENT_ID` | Yes, safe in the browser |
| Server key | `rvsk_…` | Render (and `backend/.env` locally): `REVRAG_SERVER_KEY` | **No.** Backend only, never in the frontend or the repo |
| Staging API host (only if they give one) | `https://…` | Render: `REVRAG_API_URL`, and Vercel: `VITE_REVRAG_API_URL` | Yes |

Optional: `VITE_REVRAG_APP_VERSION` (defaults to `frontend/package.json`'s version). RevRag picks
the widget and action settings by this app version.

## How it works

1. `frontend/src/main.jsx` calls `startRevrag()` once. If `VITE_REVRAG_AGENT_ID` is set it loads
   the SDK and calls `EmbedSDK.initialize('', { agentId, appVersion, getSessionToken })`.
2. `getSessionToken` calls our backend, `POST /api/fde/revrag-session`, with the learner's login.
   The backend asks RevRag for a short-lived token for that user (`app_user_id` = our user id) using
   the server key. The key never reaches the browser.
3. `frontend/src/auth.jsx` calls `EmbedSDK.setUser(user.id)` after sign-in and `setUser(null)` at
   sign-out (that ends any call and clears that user's data).
4. **Which screens show the agent is set on the RevRag dashboard**, per screen. The SDK names each
   screen by its URL path, for example `url:/`, `url:/dictionary`, `url:/weeks/week-01/overview`.
   A screen with no rule does not show the agent.

## Switch it on

1. Put the server key (and staging host, if any) on Render, the agent id on Vercel. Redeploy both.
2. Sign in on the site and open each screen you care about once, so it appears on the dashboard.
3. On the RevRag dashboard, add "show" rules for the screens you choose. Reload the site.
4. Tap the agent and talk to it. On localhost the SDK logs lines starting `[RevRag]` in the console.
5. Self-check, in the browser console after visiting two screens:
   `await (await import('@revrag-ai/embed-react/diagnostics')).verifyIntegration()`

If the token route answers 503, `REVRAG_SERVER_KEY` isn't set; 502 means RevRag refused the key or
was unreachable (we never pass RevRag's 401 on, because the SDK reads 401 as "signed out").
