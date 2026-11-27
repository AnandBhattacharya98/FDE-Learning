import { useEffect, useState } from "react";
import { api } from "../api.js";

// "I'm stuck" on a course item: the teachers see it on the Teach page and can reply here.
export default function RaiseHand({ weekId, itemId }) {
  const url = `/weeks/${weekId}/items/${itemId}/hand`;
  const [hand, setHand] = useState(null);
  const [open, setOpen] = useState(false);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");

  useEffect(() => {
    setHand(null); setOpen(false); setNote(""); setErr("");
    api(url).then((r) => setHand(r.hand)).catch(() => {});
  }, [url]);

  async function send(e) {
    e.preventDefault();
    setBusy(true); setErr("");
    try { setHand(await api(url, { method: "POST", body: { note } })); setOpen(false); }
    catch (e2) { setErr(e2.message); }
    finally { setBusy(false); }
  }
  async function lower() {
    setBusy(true);
    try { await api(url, { method: "DELETE" }); setHand(null); } finally { setBusy(false); }
  }

  if (hand?.status === "open") {
    return (
      <div className="notice small hand-box" role="status">
        <strong>✋ Your hand is up.</strong> A teacher has been notified and will reply here.
        {hand.note && <> You said: “{hand.note}”</>}{" "}
        <button type="button" className="btn link" onClick={lower} disabled={busy}>Lower hand</button>
      </div>
    );
  }
  return (
    <div className="hand-box">
      {hand?.status === "helped" && (
        <div className="notice ok small" role="status">
          <strong>{hand.helped_by || "A teacher"} replied:</strong> {hand.reply || "Marked as helped."}
        </div>
      )}
      {open ? (
        <form onSubmit={send} className="stack" style={{ gap: 8 }}>
          <label htmlFor={`hand-${itemId}`} className="small">What are you stuck on? (optional)</label>
          <textarea id={`hand-${itemId}`} rows={2} maxLength={1000} value={note} onChange={(e) => setNote(e.target.value)}
                    placeholder="e.g. my curl POST returns a CORS error" />
          {err && <p className="notice error small" role="alert">{err}</p>}
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            <button className="btn primary" type="submit" disabled={busy}>{busy ? "Sending…" : "Notify a teacher"}</button>
            <button className="btn" type="button" onClick={() => setOpen(false)}>Cancel</button>
          </div>
        </form>
      ) : (
        <button type="button" className="btn" onClick={() => setOpen(true)}>✋ I'm stuck, ask a teacher</button>
      )}
    </div>
  );
}
