import { useState } from "react";
import { X } from "lucide-react";
import { api } from "./api";
export function Feedback({ close }) {
  const [status, set] = useState("");
  return (
    <div className="veil">
      <form
        className="panel stack"
        onSubmit={async (e) => {
          e.preventDefault();
          set("Sending…");
          try {
            await api({
              action: "feedback",
              ...Object.fromEntries(new FormData(e.target)),
            });
            set("Sent");
          } catch (err) {
            set(err.message);
          }
        }}
      >
        <div className="bar">
          <h2>Send feedback</h2>
          <button type="button" aria-label="Close" onClick={close}>
            <X />
          </button>
        </div>
        {status === "Sent" ? (
          <p role="status">Thanks! Your feedback was sent to the team.</p>
        ) : (
          <>
            <select name="kind" aria-label="Feedback type">
              <option>Idea</option>
              <option>Bug</option>
              <option>Comment</option>
            </select>
            <textarea
              name="msg"
              required
              minLength={5}
              maxLength={1000}
              placeholder="What could we improve?"
              rows={5}
            />
            <input name="website" hidden autoComplete="off" />
            <small>
              No login needed. Admins see your country when available and a
              network ID for spam prevention. Please leave out personal details.
            </small>
            <button className="accent" disabled={status === "Sending…"}>
              Send feedback
            </button>
            <p role="status">{status}</p>
          </>
        )}
      </form>
    </div>
  );
}
export function Admin() {
  const [password, set] = useState(""),
    [rows, show] = useState(null),
    [err, error] = useState(""),
    [tab, select] = useState("Feedback");
  async function load(op, id) {
    try {
      show((await api({ action: "admin", password, op, id })).rows);
      error("");
    } catch (e) {
      error(e.message);
    }
  }
  return (
    <main className="admin stack">
      <h1>Matladukundham · Admin</h1>
      {!rows ? (
        <form
          className="row"
          onSubmit={(e) => {
            e.preventDefault();
            load();
          }}
        >
          <input
            required
            type="password"
            placeholder="Admin password"
            value={password}
            onChange={(e) => set(e.target.value)}
          />
          <button className="accent">Sign in</button>
        </form>
      ) : (
        <>
          <div className="row">
            {["Feedback", "Reports"].map((t) => (
              <button
                key={t}
                className={t === tab ? "accent" : ""}
                onClick={() => select(t)}
              >
                {t}
              </button>
            ))}
            <button onClick={() => load()}>Refresh</button>
            <button
              onClick={() => {
                show(null);
                set("");
              }}
            >
              Sign out
            </button>
          </div>
          <small>
            Latest 200 entries · Network IDs can be shared by multiple guests.
          </small>
          {rows
            .filter((r) => (r.kind === "Report") === (tab === "Reports"))
            .map((r) => (
              <article className="panel stack" key={r.id}>
                <b>
                  {r.kind} · {r.done ? "Reviewed" : "New"}
                </b>
                <p style={{ whiteSpace: "pre-wrap" }}>{r.msg}</p>
                <small>
                  {new Date(Number(r.ts)).toLocaleString()} · {r.country} ·
                  Network {r.network}
                </small>
                <div className="row">
                  <button onClick={() => load("done", r.id)}>
                    {r.done ? "Reopen" : "Mark reviewed"}
                  </button>
                  <button
                    onClick={() => {
                      if (
                        r.banned ||
                        confirm("Restrict this entire network for 24 hours?")
                      )
                        load(r.banned ? "allow" : "ban", r.id);
                    }}
                  >
                    {r.banned ? "Unblock" : "Block 24h"}
                  </button>
                </div>
              </article>
            ))}
        </>
      )}
      {err}
    </main>
  );
}
