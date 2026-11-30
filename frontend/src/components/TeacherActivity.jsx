import { useEffect, useState } from "react";
import { api } from "../api.js";
import { KIND_LABEL, ago, fileHref, fmtSize } from "./teacher/common.jsx";

// God mode: each teacher and what they've done: materials (with links to open them), quizzes,
// announcements, project reviews and raised hands answered. Most recently active first.
export default function TeacherActivity() {
  const [rows, setRows] = useState(null);
  const [open, setOpen] = useState(null);
  const [err, setErr] = useState("");
  useEffect(() => { api("/admin/teacher-activity").then((r) => setRows(r.teachers)).catch((e) => setErr(e.message)); }, []);

  return (
    <section className="gm-panel" aria-labelledby="ta-title">
      <div className="gm-board-head">
        <h2 id="ta-title">What teachers have done</h2>
        <span className="gm-meta">uploads, quizzes, posts and replies, newest first</span>
      </div>
      {err && <p className="notice error" role="alert">{err}</p>}
      {!rows && !err && <p className="gm-meta">Loading…</p>}
      {rows?.length === 0 && <p className="gm-meta">No teachers yet.</p>}
      {rows?.length > 0 && <div className="ab-list">
        {rows.map((t) => {
          const isOpen = open === t.user_id;
          const counts = [
            [t.materials.length, "material", "materials"], [t.quizzes.length, "quiz", "quizzes"],
            [t.announcements.length, "post", "posts"], [t.reviews, "review", "reviews"],
            [t.hands_helped, "hand answered", "hands answered"],
          ].map(([n, one, many]) => `${n} ${n === 1 ? one : many}`).join(" · ");
          return (
            <div key={t.user_id} className="ab-row" style={{ display: "block", cursor: "default" }}>
              <button type="button" className="btn ghost small-btn" aria-expanded={isOpen} onClick={() => setOpen(isOpen ? null : t.user_id)}
                      style={{ width: "100%", justifyContent: "space-between", textAlign: "left", gap: 8, flexWrap: "wrap" }}>
                <span style={{ minWidth: 0, overflowWrap: "anywhere" }}>
                  <strong>{t.name}</strong> <span className="gm-meta">{t.email}</span><br />
                  <span className="gm-meta">{counts} · {t.last_active ? `active ${ago(t.last_active)}` : "nothing yet"}</span>
                </span>
                <span aria-hidden="true">{isOpen ? "▴" : "▾"}</span>
              </button>
              {isOpen && (
                <div style={{ padding: "8px 4px 4px" }}>
                  {t.materials.length > 0 && <>
                    <h3 className="gm-meta" style={{ margin: "8px 0 4px" }}>Materials</h3>
                    <ul style={{ margin: 0, paddingLeft: "1.1rem" }}>
                      {t.materials.map((m) => (
                        <li key={m.id} style={{ overflowWrap: "anywhere" }}>
                          {m.title} <span className="gm-meta">· {m.week_id} · {KIND_LABEL[m.kind] || m.kind}
                            {m.size ? ` · ${fmtSize(m.size)}` : ""} · {m.published ? "published" : "draft"} · {ago(m.created_at)}</span>{" "}
                          {m.file_url && <a href={fileHref(m.file_url)} target="_blank" rel="noreferrer">open file</a>}
                          {!m.file_url && m.url && <a href={m.url} target="_blank" rel="noreferrer">open link</a>}
                        </li>
                      ))}
                    </ul>
                  </>}
                  {t.quizzes.length > 0 && <>
                    <h3 className="gm-meta" style={{ margin: "8px 0 4px" }}>Quizzes</h3>
                    <ul style={{ margin: 0, paddingLeft: "1.1rem" }}>
                      {t.quizzes.map((q) => <li key={q.id}>{q.title} <span className="gm-meta">· {q.week_id} · {q.count} questions · {q.status}</span></li>)}
                    </ul>
                  </>}
                  {t.announcements.length > 0 && <>
                    <h3 className="gm-meta" style={{ margin: "8px 0 4px" }}>Announcements</h3>
                    <ul style={{ margin: 0, paddingLeft: "1.1rem" }}>
                      {t.announcements.map((a) => <li key={a.id}>{a.title} <span className="gm-meta">· {ago(a.created_at)}</span></li>)}
                    </ul>
                  </>}
                  {!t.materials.length && !t.quizzes.length && !t.announcements.length && <p className="gm-meta" style={{ margin: 0 }}>No uploads yet.</p>}
                </div>
              )}
            </div>
          );
        })}
      </div>}
    </section>
  );
}
