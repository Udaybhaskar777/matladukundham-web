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
import GifVault from "./components/GifVault";
import { playChime } from "./lib/audioHaptics";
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
    last = useRef(0),
    timer = useRef(),
    previous = useRef("");
  const { status, p, game, invite, poll } = r;
  const playing = !!game;
  function act(action, extra = {}) {
    const session = token.current;
    busy.current = busy.current.then(async () => {
      if (session !== token.current) return;
      try {
        const data = await api({ action, token: session, ...extra });
        if (token.current !== session) return;
        set(data);
        if (action === "send" && !extra.gif) type("");
        if (data.status === "ended") {
          open("");
          type("");
        }
        if (data.status === "waiting" && action === "join") type("");
      } catch (e) {
        error(e.message);
        clearTimeout(timer.current);
        timer.current = setTimeout(() => error(""), 4000);
      }
    });
    return busy.current;
  }
  function join() {
    open("");
    token.current = crypto.randomUUID();
    act("join", { name, tags });
  }
  async function leave(next = false) {
    open("");
    await act("leave");
    token.current = "";
    if (next) join();
    else set({ status: "home" });
  }
  useEffect(() => {
    if (!["waiting", "chat"].includes(status)) return;
    let stop = false,
      t;
    const tick = async () => {
      await act("sync");
      if (!stop)
        t = setTimeout(
          tick,
          status === "waiting" ? 1400 : playing ? 650 : 1150,
        );
    };
    tick();
    return () => {
      stop = true;
      clearTimeout(t);
    };
  }, [status, playing]);
  useEffect(() => {
    const exit = () => {
      if (token.current)
        navigator.sendBeacon(
          "/api/session",
          new Blob(
            [JSON.stringify({ action: "leave", token: token.current })],
            { type: "application/json" },
          ),
        );
    };
    window.addEventListener("pagehide", exit);
    return () => window.removeEventListener("pagehide", exit);
  }, []);
  const latest = r.messages?.at(-1),
    messageId = latest?.id,
    sender = latest?.p;
  useEffect(() => {
    bottom.current?.scrollIntoView();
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
      {status === "home" ? (
        <main className="home">
          <header className="bar">
            <div className="brand">
              <MessagesSquare />
              Matladukundham
            </div>
            <div className="row">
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
                  ? r.typing
                    ? "Typing…"
                    : "Connected"
                  : status === "waiting"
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
            {status !== "waiting" && (
              <button className="accent" onClick={() => leave(true)}>
                Next <SkipForward />
              </button>
            )}
          </header>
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
          <div className="thread">
            {status !== "chat" ? (
              <div className="empty">
                <Globe2 />
                <h2>
                  {status === "waiting" ? "Finding a stranger…" : "Chat ended"}
                </h2>
                <p>
                  {status === "waiting"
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
                  {import.meta.env.VITE_GIPHY_KEY && (
                    <button onClick={() => open("gif")}>GIFs & stickers</button>
                  )}
                  <div className="row">
                    {["👋", "😂", "❤️", "✨", "😅", "😊"].map((x) => (
                      <button
                        key={x}
                        onClick={() => {
                          type(msg + x);
                          open("");
                        }}
                      >
                        {x}
                      </button>
                    ))}
                  </div>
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
