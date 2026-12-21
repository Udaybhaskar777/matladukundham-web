import { listen } from "./live";
import { decodeSnapshot } from "./wire";
import { useState, useRef, useEffect } from "react";
import {
  MessagesSquare,
  ArrowRight,
  Send,
  Gamepad2,
  X,
  Plus,
  Flag,
  SkipForward,
  MessageSquarePlus,
  Sun,
  Moon,
  Volume2,
  VolumeX,
  Globe2,
  ShieldCheck,
} from "lucide-react";
import { api } from "./api";
import { Feedback, Admin } from "./Feedback";
import { Centre, Game } from "./Games";

import { playChime } from "./lib/audioHaptics";
const GIPHY_KEY =
  import.meta.env.VITE_GIPHY_KEY?.trim() || "MD6rWdoJ7SJP70gpWgf4vcW857EURENb";
export default function App() {
  return location.pathname.startsWith("/admin") ? <Admin /> : <Chat />;
}
function Chat() {
  const [r, set] = useState({ status: "home" }),
    [modal, open] = useState(""),
    [msg, type] = useState(""),
    [err, error] = useState(""),
    [name, N] = useState(""),
    [tags, T] = useState(""),
    [dark, D] = useState(localStorage.theme === "dark"),
    [sound, S] = useState(false);
  const token = useRef(""),
    busy = useRef(Promise.resolve()),
    bottom = useRef(),
    nearBottom = useRef(true),
    last = useRef(0),
    timer = useRef(),
    previous = useRef("");
  const [online, count] = useState(null),
    [linked, link] = useState(false),
    [typing, typingNow] = useState(false),
    [pending, queue] = useState([]);
  const wire = useRef(null),
    current = useRef({}),
    timerTyping = useRef(),
    active = useRef(false);
  const { status, p, game, invite, poll, channel, rx } = r;
  const playing = !!game;
  const badge = (
    <span
      className={online == null ? "online inactive" : "online"}
      title="Connected browser sessions"
    >
      {online == null ? "Live count unavailable" : online + " online"}
    </span>
  );
  useEffect(() => {
    const lobby = listen("lobby", count);
    return () => lobby.close();
  }, []);
  function showError(message) {
    error(message);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => error(""), 4000);
  }
  function finish(reason) {
    token.current = "";
    active.current = false;
    current.current = {};
    open("");
    type("");
    queue([]);
    typingNow(false);
    set({ status: "ended", reason });
  }
  function apply(data, session) {
    if (!session || session !== token.current || data.status === "current")
      return;
    if (data.status === "ended") {
      finish("Stranger disconnected");
      return;
    }
    if (data.status === "waiting" && current.current.channel) return;
    if (
      data.channel &&
      data.channel === current.current.channel &&
      data.rev < current.current.rev
    )
      return;
    const { relay: _relay, ...state } = data;
    if (state.channel) {
      state.rx = state.rx || current.current.rx;
      if (
        state.messages.at(-1)?.p !== state.p &&
        state.messages.at(-1)?.id !== current.current.messages?.at(-1)?.id
      )
        typingNow(false);
      queue((xs) =>
        xs.filter(
          (x) =>
            !state.messages.some(
              (m) => m.p === state.p && m.clientId === x.clientId,
            ),
        ),
      );
    }
    current.current = state;
    set(state);
  }
  async function sync(session, force = false) {
    if (!session || session !== token.current) return;
    try {
      const s = current.current;
      const data = await api({
        action: "sync",
        token: session,
        known: force ? null : s.rev,
        channel: s.channel,
      });
      apply(data, session);
    } catch (e) {
      if (session === token.current) showError(e.message);
    }
  }
  function act(action, extra = {}) {
    if (action === "typing") {
      wire.current?.send({ type: "typing" });
      return;
    }
    const session = token.current;
    if (!session) return;
    if (action === "send") {
      extra = { ...extra, clientId: extra.clientId || crypto.randomUUID() };
      if (!extra.gif && !extra.retry) type("");
      queue((xs) => [
        ...xs.filter((x) => x.clientId !== extra.clientId),
        { ...extra, failed: false },
      ]);
    }
    const send = async () => {
      if (token.current !== session) return;
      try {
        const data = await api({ action, token: session, ...extra });
        if (token.current !== session) {
          if (action === "join")
            api({ action: "leave", token: session }).catch(() => {});
          return;
        }
        if (data.relay)
          wire.current?.send({ type: "state", packet: data.relay });
        if (action === "report") {
          wire.current?.send({ type: "bye" });
          finish("Report sent · Chat ended");
          return;
        }
        apply(data, session);
      } catch (e) {
        if (token.current !== session) return;
        if (action === "send")
          queue((xs) =>
            xs.map((x) =>
              x.clientId === extra.clientId ? { ...x, failed: true } : x,
            ),
          );
        if (action === "join") {
          active.current = false;
          token.current = "";
          set({ status: "home" });
        }
        showError(e.message);
      }
    };
    busy.current = busy.current.then(send, send);
    return busy.current;
  }
  function join() {
    if (active.current) return;
    active.current = true;
    open("");
    current.current = {};
    token.current = crypto.randomUUID();
    busy.current = Promise.resolve();
    nearBottom.current = true;
    set({ status: "joining" });
    act("join", { name, tags });
  }
  function depart() {
    const id = token.current;
    if (!id) return;
    wire.current?.send({ type: "bye" });
    const packet = new Blob([JSON.stringify({ action: "leave", token: id })], {
      type: "application/json",
    });
    if (!navigator.sendBeacon("/api/session", packet))
      fetch("/api/session", {
        method: "POST",
        body: packet,
        keepalive: true,
      }).catch(() => {});
  }
  function leave(next = false) {
    depart();
    finish("Chat ended");
    if (next) join();
    else set({ status: "home" });
  }
  useEffect(() => {
    if (!channel || !rx) return;
    const session = token.current;
    let seen = false,
      away;
    const room = listen(
      channel,
      (n) => {
        link(n >= 2);
        if (n >= 2) {
          clearTimeout(away);
          if (!seen) sync(session, true);
          seen = true;
        } else if (n === 1 && seen) {
          clearTimeout(away);
          seen = false;
          away = setTimeout(() => sync(session, true), 600);
        }
      },
      async (event) => {
        if (session !== token.current) return;
        if (event?.type === "bye") {
          departAfterPeer(session);
          return;
        }
        if (event?.type === "typing") {
          typingNow(true);
          clearTimeout(timerTyping.current);
          timerTyping.current = setTimeout(() => typingNow(false), 1800);
        }
        if (event?.type === "state") {
          try {
            const d = await decodeSnapshot(event.packet, rx);
            if (d.channel === channel && d.rev > current.current.rev)
              apply(d, session);
          } catch {
            /* Ignore unauthenticated packets. Background sync repairs missed frames. */
          }
        }
      },
    );
    function departAfterPeer(id) {
      finish("Stranger disconnected");
      api({ token: id, action: "leave" }).catch(() => {});
    }
    wire.current = room;
    return () => {
      clearTimeout(away);
      clearTimeout(timerTyping.current);
      room.close();
      wire.current = null;
      link(false);
    };
  }, [channel, rx]);
  useEffect(() => {
    if (!["waiting", "chat"].includes(status)) return;
    let stop = false,
      t;
    const session = token.current;
    const tick = async () => {
      await sync(session);
      if (!stop)
        t = setTimeout(
          tick,
          status === "waiting" ? 850 : linked ? 3000 : playing ? 450 : 800,
        );
    };
    const visible = () => {
      if (!document.hidden) sync(session, true);
    };
    document.addEventListener("visibilitychange", visible);
    t = setTimeout(tick, status === "waiting" ? 400 : linked ? 3000 : 400);
    return () => {
      stop = true;
      clearTimeout(t);
      document.removeEventListener("visibilitychange", visible);
    };
  }, [status, playing, linked]);
  const flip = game?.until,
    needsFlip = !!game?.hide;
  useEffect(() => {
    if (!flip || !needsFlip) return;
    const session = token.current;
    const t = setTimeout(() => sync(session, true), 1650);
    return () => clearTimeout(t);
  }, [flip, needsFlip]);
  useEffect(() => {
    window.addEventListener("pagehide", depart);
    return () => window.removeEventListener("pagehide", depart);
  }, []);
  const latest = r.messages?.at(-1),
    messageId = latest?.id,
    sender = latest?.p;
  useEffect(() => {
    if (nearBottom.current || pending.length) {
      bottom.current?.scrollIntoView({ block: "nearest" });
    }
  }, [messageId, pending.length, typing]);
  useEffect(() => {
    if (messageId && previous.current !== messageId && sender !== p)
      playChime("message", sound, false);
    previous.current = messageId;
  }, [messageId, sender, p, sound]);
  useEffect(() => {
    document.documentElement.classList.toggle("dark", dark);
    localStorage.theme = dark ? "dark" : "light";
  }, [dark]);
  const feedback = (
    <button aria-label="Feedback" onClick={() => open("feedback")}>
      <MessageSquarePlus />
      <span className="desktop">Feedback</span>
    </button>
  );
  const theme = (
    <button aria-label="Change theme" onClick={() => D(!dark)}>
      {dark ? <Sun /> : <Moon />}
    </button>
  );
  return (
    <>
      <style>{`
.typingDots {
  display: flex;
  gap: 5px;
  padding: 15px 16px;
  flex: none;
}
.typingDots span {
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: var(--accent);
  animation: typingWave 1s ease-in-out infinite;
}
.typingDots span:nth-child(2) { animation-delay: 120ms; }
.typingDots span:nth-child(3) { animation-delay: 240ms; }
@keyframes typingWave {
  0%, 60%, 100% { transform: translateY(0); opacity: .45; }
  30% { transform: translateY(-4px); opacity: 1; }
}
@media (prefers-reduced-motion: reduce) {
  .typingDots span { animation: none; }
}
      `}</style>
      {status === "home" ? (
        <main className="home">
          <header className="bar">
            <div className="brand">
              <MessagesSquare />
              Matladukundham
            </div>
            <div className="row">
              {badge}
              {feedback}
              {theme}
            </div>
          </header>
          <div className="hero">
            <div className="intro">
              <div className="eyebrow">
                <Globe2 /> WORLDWIDE STRANGER CHAT
              </div>
              <h1>
                Talk to
                <br />
                <em>someone new.</em>
              </h1>
              <p>
                Meet one stranger at a time. Start with a message, swap stories
                or invite them to a free game.
              </p>
              <div className="sample">
                <div>
                  <span>✦</span>What’s on repeat today?
                </div>
                <div>A song I heard in a taxi 🎧</div>
              </div>
            </div>
            <form
              className="panel stack start"
              onSubmit={(e) => {
                e.preventDefault();
                join();
              }}
            >
              <h2>Start a chat</h2>
              <small>No account needed</small>
              <label>
                Nickname <small>Optional</small>
                <input
                  placeholder="Stranger"
                  maxLength={22}
                  value={name}
                  onChange={(e) => N(e.target.value)}
                />
              </label>
              <label>
                Interests <small>Optional</small>
                <input
                  placeholder="Music, travel, movies"
                  value={tags}
                  maxLength={80}
                  onChange={(e) => T(e.target.value)}
                />
              </label>
              <div className="row chips">
                {["Music", "Gaming", "Travel", "Movies"].map((t) => (
                  <button
                    type="button"
                    key={t}
                    onClick={() => {
                      const list = tags
                        .split(",")
                        .map((x) => x.trim())
                        .filter(Boolean);
                      T(
                        (list.includes(t)
                          ? list.filter((a) => a !== t)
                          : [...list, t]
                        )
                          .join(", ")
                          .slice(0, 80),
                      );
                    }}
                  >
                    {t}
                  </button>
                ))}
              </div>
              <label className="agree">
                <input type="checkbox" required /> I’m 18+ and agree to the chat
                rules.
              </label>
              <button className="accent wide">
                Talk to a stranger <ArrowRight />
              </button>
              <button
                type="button"
                className="link"
                onClick={() => open("rules")}
              >
                <ShieldCheck />
                Chat rules & privacy
              </button>
            </form>
          </div>
          <footer>Matladukundham · UK Webs</footer>
        </main>
      ) : (
        <main className="chat">
          <header className="bar">
            <button aria-label="Leave" onClick={() => leave()}>
              <X />
            </button>
            <div className="person">
              <strong>{r.name || "Stranger"}</strong>
              <small>
                {status === "chat"
                  ? "Connected"
                  : ["waiting", "joining"].includes(status)
                    ? "Searching…"
                    : "Chat ended"}
              </small>
            </div>
            {feedback}
            <button aria-label="Sound" onClick={() => S(!sound)}>
              {sound ? <Volume2 /> : <VolumeX />}
            </button>
            {status === "chat" && (
              <button aria-label="Report" onClick={() => open("report")}>
                <Flag />
              </button>
            )}
            {!["waiting", "joining"].includes(status) && (
              <button className="accent" onClick={() => leave(true)}>
                Next <SkipForward />
              </button>
            )}
          </header>
          <div className="network">
            {badge}
            {status === "chat" && (
              <span>{linked ? "Live chat" : "Syncing via server"}</span>
            )}
          </div>
          {(game || invite) && (
            <Game key={game ? "active" : "pending"} r={r} act={act} />
          )}
          {poll && (
            <div className="row invite">
              {poll.options.map((opt, i) => (
                <button
                  key={opt}
                  className={poll.votes[p] === i ? "accent" : ""}
                  onClick={() => act("vote", { x: i })}
                >
                  {opt}
                  {poll.votes.every((x) => x != null)
                    ? " · " + poll.votes.filter((v) => v === i).length
                    : ""}
                </button>
              ))}
              <button onClick={() => act("dismiss")}>
                <X />
              </button>
            </div>
          )}
          <div
            className="thread"
            onScroll={({ currentTarget: el }) => {
              nearBottom.current =
                el.scrollHeight - el.scrollTop - el.clientHeight < 64;
            }}
          >
            {status !== "chat" ? (
              <div className="empty">
                <Globe2 />
                <h2>
                  {["waiting", "joining"].includes(status)
                    ? "Finding a stranger…"
                    : r.reason}
                </h2>
                <p>
                  {["waiting", "joining"].includes(status)
                    ? "Waiting for another guest to join."
                    : "Meet someone new whenever you’re ready."}
                </p>
                <button onClick={() => leave()}>Back home</button>
              </div>
            ) : (
              <>
                <small>Connected · Keep personal details private.</small>
                {!!r.tags.length && (
                  <small>Interests · {r.tags.join(", ")}</small>
                )}
                {r.messages.map((m) => (
                  <div
                    key={m.id}
                    className={m.p === p ? "bubble self" : "bubble"}
                  >
                    {m.gif ? (
                      <img
                        referrerPolicy="no-referrer"
                        src={m.text}
                        alt="GIF"
                      />
                    ) : (
                      m.text
                    )}
                  </div>
                ))}
                {pending.map((x) => (
                  <div className="bubble self pending" key={x.clientId}>
                    {x.gif ? "GIF" : x.text}
                    {x.failed ? (
                      <button
                        onClick={() => act("send", { ...x, retry: true })}
                      >
                        Not confirmed · Retry
                      </button>
                    ) : (
                      <small>Sending…</small>
                    )}
                  </div>
                ))}
                {typing && (
                  <div
                    className="bubble typingDots"
                    role="status"
                    aria-label="Stranger is typing"
                  >
                    <span />
                    <span />
                    <span />
                  </div>
                )}
                <div ref={bottom} />
              </>
            )}
          </div>
          {status === "chat" && (
            <form
              className="compose"
              onSubmit={(e) => {
                e.preventDefault();
                if (msg.trim()) act("send", { text: msg });
              }}
            >
              <button
                type="button"
                aria-label="More"
                onClick={() => open("more")}
              >
                <Plus />
              </button>
              <input
                maxLength={500}
                placeholder="Message…"
                value={msg}
                onChange={(e) => {
                  type(e.target.value);
                  if (Date.now() - last.current > 1600) {
                    last.current = Date.now();
                    act("typing");
                  }
                }}
              />
              <button
                type="button"
                aria-label="Games"
                disabled={!!game || !!invite}
                onClick={() => open("games")}
              >
                <Gamepad2 />
              </button>
              <button className="accent" aria-label="Send">
                <Send />
              </button>
            </form>
          )}
        </main>
      )}
      {modal === "feedback" && <Feedback close={() => open("")} />}
      {modal === "gif" && (
        <GifVault
          onClose={() => open("")}
          onSelectGif={(text) => {
            act("send", { text, gif: true });
            open("");
          }}
        />
      )}
      {modal && !["feedback", "gif"].includes(modal) && (
        <div
          className="veil"
          onClick={(e) => {
            if (e.target === e.currentTarget) open("");
          }}
        >
          {modal === "games" ? (
            <Centre
              close={() => open("")}
              choose={(game) => {
                act("invite", { game });
                open("");
              }}
            />
          ) : (
            <section className="panel stack">
              <div className="bar">
                <h2>
                  {
                    {
                      more: "Chat extras",
                      report: "Report & leave",
                      rules: "Chat rules & privacy",
                    }[modal]
                  }
                </h2>
                <button onClick={() => open("")}>
                  <X />
                </button>
              </div>
              {modal === "more" && (
                <>
                  <button
                    onClick={() => {
                      act("poll");
                      open("");
                    }}
                  >
                    Start a poll
                  </button>
                  <button onClick={() => open("gif")}>
                    GIFs &amp; Stickers
                  </button>
                  {theme}
                </>
              )}
              {modal === "report" && (
                <>
                  <p>The last six messages will go to a moderator.</p>
                  {["Harassment", "Spam", "Unsafe content", "Other"].map(
                    (reason) => (
                      <button
                        key={reason}
                        onClick={() => act("report", { reason })}
                      >
                        {reason}
                      </button>
                    ),
                  )}
                </>
              )}
              {modal === "rules" && (
                <>
                  <p>
                    Adults only. Be respectful. No harassment, sexual content,
                    spam or requests for private information. Use the flag to
                    report and leave.
                  </p>
                  <p>
                    The server temporarily stores up to 60 messages per room.
                    Inactive rooms are cleaned on later joins. Reports include
                    the last six messages. Feedback and reports are cleaned
                    after 30 days on later joins.
                  </p>
                  <p>
                    We use a network identifier derived from your IP for
                    moderation. Hosting providers may log requests. GIFs use
                    GIPHY when enabled.
                  </p>
                </>
              )}
            </section>
          )}
        </div>
      )}
      {err && (
        <div className="toast" role="alert">
          {err}
        </div>
      )}
    </>
  );
}

function GifVault({ onClose, onSelectGif }) {
  const [mode, setMode] = useState("gifs");
  const [query, setQuery] = useState("");
  const [items, setItems] = useState([]);
  const [status, setStatus] = useState("Loading…");
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      const q = query.trim();
      const path = q ? "search" : "trending";
      const params = new URLSearchParams({
        api_key: GIPHY_KEY,
        limit: "24",
        rating: "pg-13",
      });
      if (q) params.set("q", q);
      try {
        const response = await fetch(
          "https://api.giphy.com/v1/" + mode + "/" + path + "?" + params,
          { signal: controller.signal },
        );
        if (!response.ok) {
          setStatus(
            response.status === 429
              ? "GIPHY limit reached. Please try later."
              : "GIPHY unavailable. Check the API key.",
          );
          return;
        }
        const { data } = await response.json();
        if (controller.signal.aborted) return;
        const list = data
          .map((g) => ({
            id: g.id,
            title: g.title,
            url: g.images?.fixed_height?.url,
            thumb: g.images?.fixed_height_small?.url,
          }))
          .filter(
            (g) =>
              /^https:\/\/media[0-9]*\.giphy\.com\//.test(g.url) &&
              g.url.length <= 500,
          );
        setItems(list);
        setStatus(list.length ? "" : "No results. Try another search.");
      } catch {
        if (!controller.signal.aborted)
          setStatus("Could not load GIPHY. Check your connection.");
      }
    }, 350);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [query, mode, retry]);

  function reset() {
    setItems([]);
    setStatus("Loading…");
  }
  return (
    <div
      className="veil"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <section
        className="panel stack"
        role="dialog"
        aria-label="GIFs and stickers"
        onKeyDown={(e) => {
          if (e.key === "Escape") onClose();
        }}
      >
        <div className="bar">
          <h2>GIFs & stickers</h2>
          <button aria-label="Close" onClick={onClose}>
            <X />
          </button>
        </div>
        <div className="row">
          {["gifs", "stickers"].map((m) => (
            <button
              key={m}
              className={mode === m ? "accent" : ""}
              onClick={() => {
                if (m !== mode) {
                  reset();
                  setMode(m);
                }
              }}
            >
              {m === "gifs" ? "GIFs" : "Stickers"}
            </button>
          ))}
        </div>
        <input
          type="search"
          aria-label="Search GIPHY"
          placeholder={"Search " + mode}
          maxLength={80}
          value={query}
          onChange={(e) => {
            reset();
            setQuery(e.target.value);
          }}
        />
        <small>Powered by GIPHY</small>
        {status && <p role="status">{status}</p>}
        {status && status !== "Loading…" && (
          <button
            onClick={() => {
              reset();
              setRetry((n) => n + 1);
            }}
          >
            Retry
          </button>
        )}
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(3,minmax(0,1fr))",
            gap: 6,
            overflowY: "auto",
            maxHeight: "42dvh",
          }}
        >
          {items.map((g) => (
            <button
              key={g.id}
              style={{ padding: 2 }}
              onClick={() => onSelectGif(g.url)}
            >
              <img
                alt={g.title || "Send " + mode}
                loading="lazy"
                decoding="async"
                src={g.thumb || g.url}
                style={{
                  height: 96,
                  width: "100%",
                  objectFit: mode === "gifs" ? "cover" : "contain",
                  borderRadius: 10,
                }}
              />
            </button>
          ))}
        </div>
      </section>
    </div>
  );
}
