import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../../api.js";
import { ago } from "./common.jsx";

// Learners who pressed "I'm stuck". Oldest first; a reply goes back to the learner's lesson page.
export default function Hands({ onChange }) {
  const [data, setData] = useState(null);
  const [replies, setReplies] = useState({});
  const [err, setErr] = useState("");
  const load = useCallback(() => api("/teacher/hands").then(setData).catch((e) => setErr(e.message)), []);
  useEffect(() => { load(); const t = setInterval(load, 60000); return () => clearInterval(t); }, [load]);

  async function help(id) {
    setErr("");
    try { setData(await api(`/teacher/hands/${id}/help`, { method: "POST", body: { reply: replies[id] || "" } })); onChange?.(); }
    catch (e) { setErr(e.message); }
  }

  if (!data) return err ? <p className="notice error" role="alert">{err}</p> : <p className="muted">Loading…</p>;
  return (
    <div className="tc-grid">
      <section className="tc-card" aria-labelledby="hands-h">
        <h2 id="hands-h">Raised hands <span className="pill">{data.open.length}</span></h2>
        <p className="muted small">Learners who pressed "I'm stuck" on a lesson. Your reply shows on that lesson for them.</p>
        {err && <p className="notice error" role="alert">{err}</p>}
        {data.open.length === 0 ? <p className="tc-empty">No one is stuck right now.</p> : (
          <ul className="tc-feed">
            {data.open.map((h) => (
              <li key={h.id}>
                <strong>{h.who}</strong> <span className="muted small">· {ago(h.created_at)}</span><br />
                <Link to={`/weeks/${h.week_id}/${h.item_id}`}>{h.num} {h.item_title}</Link>
                {h.note && <p style={{ margin: "6px 0" }}>“{h.note}”</p>}
                <label htmlFor={`reply-${h.id}`} className="visually-hidden">Reply to {h.who}</label>
                <textarea id={`reply-${h.id}`} rows={2} maxLength={2000} placeholder="Reply (optional): a hint, a link, or when you'll call"
                          value={replies[h.id] || ""} onChange={(e) => setReplies({ ...replies, [h.id]: e.target.value })}
                          style={{ width: "100%", marginTop: 6 }} />
                <button type="button" className="btn small" style={{ marginTop: 6 }} onClick={() => help(h.id)}>Send and mark helped</button>
              </li>
            ))}
          </ul>
        )}
      </section>
      <section className="tc-card" aria-labelledby="helped-h">
        <h2 id="helped-h">Recently helped</h2>
        {data.helped.length === 0 ? <p className="tc-empty">Nothing yet.</p> : (
          <ul className="tc-feed">
            {data.helped.map((h) => (
              <li key={h.id}>
                <strong>{h.who}</strong> <span className="muted small">· {h.num} {h.item_title} · {h.helped_by} · {ago(h.helped_at)}</span>
                {h.reply && <><br /><span className="small">{h.reply}</span></>}
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
