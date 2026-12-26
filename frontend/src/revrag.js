// The RevRag in-app agent (embed SDK 3.x). Off unless VITE_REVRAG_AGENT_ID is set, so the live
// site is unchanged until you switch it on. Which screens show the agent is set per screen on
// the RevRag dashboard (screens are named by URL path, e.g. /dictionary), not in this code.
import { BASE, getToken } from "./api.js";
import pkg from "../package.json";

const AGENT_ID = import.meta.env.VITE_REVRAG_AGENT_ID; // agt_pub_…, a public id, safe in the browser
const APP_VERSION = import.meta.env.VITE_REVRAG_APP_VERSION || pkg.version; // picks the dashboard config
const API_URL = import.meta.env.VITE_REVRAG_API_URL; // only for a staging or custom RevRag host

export const revragEnabled = Boolean(AGENT_ID);

// Our backend mints a short-lived token for the signed-in user; the server key never leaves it.
async function getSessionToken() {
  if (!getToken()) return null; // nobody signed in
  const res = await fetch(`${BASE}/revrag-session`, { method: "POST", headers: { Authorization: `Bearer ${getToken()}` } });
  if (res.status === 401) return null; // signed out
  if (!res.ok) throw new Error(`revrag-session: ${res.status}`); // an error: the SDK keeps its current token
  return (await res.json()).session_token;
}

// Loaded only when switched on, so the SDK isn't in the main bundle otherwise.
let sdk = null;
function load() {
  if (!revragEnabled) return null;
  sdk ??= Promise.all([import("@revrag-ai/embed-react"), import("@revrag-ai/embed-react/style.css")])
    .then(([m]) => m.EmbedSDK);
  return sdk;
}

export function startRevrag() {
  load()?.then((EmbedSDK) =>
    EmbedSDK.initialize("", { agentId: AGENT_ID, appVersion: APP_VERSION, getSessionToken, ...(API_URL ? { baseUrl: API_URL } : {}) }))
    .catch((e) => console.error("[revrag] start failed", e));
}

// After login: the user's id; on logout: null (ends any call and clears their data).
export function setRevragUser(userId) {
  load()?.then((EmbedSDK) => EmbedSDK.setUser(userId == null ? null : String(userId)))
    .catch((e) => console.error("[revrag] setUser failed", e));
}
