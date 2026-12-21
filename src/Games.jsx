import { useState, useRef, useEffect } from "react";
import { titles } from "../server/games";
import { X, Minus, Gamepad2, Shuffle } from "lucide-react";
const icons = [
  "✖️",
  "✊",
  "🔢",
  "🎨",
  "🔤",
  "🤔",
  "🎲",
  "🧠",
  "🕵️",
  "💫",
  "⚡",
  "🃏",
  "🎬",
  "🔴",
  "🏏",
];
export function Centre({ choose, close }) {
  const [tab, set] = useState(0);
  const groups = [[], [0, 1, 2, 10, 13, 14], [4, 7, 11, 12], [3, 5, 6, 8, 9]];
  const list = tab ? groups[tab] : titles.map((_, i) => i);
  return (
    <section className="centre">
      <div className="bar">
        <h2>Game Centre</h2>
        <button aria-label="Close games" onClick={close}>
          <X />
        </button>
      </div>
      <div className="row">
        {["All", "Quick", "Brain", "Social"].map((n, i) => (
          <button
            key={n}
            className={i === tab ? "accent" : ""}
            onClick={() => set(i)}
          >
            {n}
          </button>
        ))}
      </div>
      <div className="tiles">
        {list.map((i) => (
          <button key={i} onClick={() => choose(i)}>
            <span>{icons[i]}</span>
            {titles[i]}
          </button>
        ))}
      </div>
      <button
        className="wide"
        onClick={() => choose(list[Math.floor(Math.random() * list.length)])}
      >
        <Shuffle />
        Surprise me
      </button>
    </section>
  );
}
function Draw({ g, play }) {
  const ref = useRef(),
    points = useRef([]);
  useEffect(() => {
    const c = ref.current.getContext("2d");
    c.clearRect(0, 0, 500, 240);
    c.strokeStyle = "#252138";
    c.lineWidth = 4;
    c.lineCap = "round";
    for (const l of g.lines) {
      c.beginPath();
      l.forEach(([x, y]) => c.lineTo(x * 500, y * 240));
      c.stroke();
    }
  }, [g.lines]);
  const point = (e) => {
    const r = e.target.getBoundingClientRect();
    return [(e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height].map(
      (v) => Math.round(Math.min(1, Math.max(0, v)) * 1000) / 1000,
    );
  };
  return (
    <>
      <b>{g.word ? "Draw: " + g.word : "Guess the drawing"}</b>
      <canvas
        width="500"
        height="240"
        ref={ref}
        onPointerDown={(e) => {
          if (!g.word) return;
          e.target.setPointerCapture(e.pointerId);
          points.current = [point(e)];
        }}
        onPointerMove={(e) => {
          if (!points.current.length) return;
          const a = points.current.at(-1),
            b = point(e),
            c = e.target.getContext("2d");
          c.beginPath();
          c.moveTo(a[0] * 500, a[1] * 240);
          c.lineTo(b[0] * 500, b[1] * 240);
          c.stroke();
          if (points.current.length < 180) points.current.push(b);
        }}
        onPointerUp={() => {
          if (points.current.length) play(points.current);
          points.current = [];
        }}
      />
      {g.word && <button onClick={() => play("clear")}>Clear</button>}
    </>
  );
}
function Reaction({ delay, play }) {
  const [ready, set] = useState(false);
  useEffect(() => {
    const t = setTimeout(() => set(true), delay);
    return () => clearTimeout(t);
  }, [delay]);
  return (
    <button className={ready ? "go" : ""} onClick={() => play("tap")}>
      {ready ? "TAP NOW" : "Wait for green…"}
    </button>
  );
}
export function Game({ r, act }) {
  const [mini, set] = useState(false);
  const { p, game: g, invite: i } = r;
  if (i)
    return (
      <div className="invite row">
        <span>
          {i.p === p ? "Invite sent" : "Play together?"} · {titles[i.id]}
        </span>
        {i.p !== p && (
          <button className="accent" onClick={() => act("accept")}>
            Accept
          </button>
        )}
        <button onClick={() => act("close")}>
          {i.p === p ? "Cancel" : "Decline"}
        </button>
      </div>
    );
  if (!g) return null;
  const { id, turn, owner, score, result, options } = g,
    my = turn === p;
  const play = (x) => act("move", { x });
  const buttons = (opts, disabled = false) => (
    <div className="row">
      {opts.map((v) => (
        <button key={v} disabled={disabled} onClick={() => play(v)}>
          {v}
        </button>
      ))}
    </div>
  );
  return (
    <section className="game">
      <div className="bar">
        <button onClick={() => set(!mini)}>
          <Gamepad2 />
          {titles[id]} {mini ? " · Open" : ""}
        </button>
        <div className="row">
          <button aria-label="Minimize" onClick={() => set(!mini)}>
            <Minus />
          </button>
          <button aria-label="End game" onClick={() => act("close")}>
            <X />
          </button>
        </div>
      </div>
      {!mini && (
        <div className="play">
          <small>
            You are P{p + 1} · Session wins {r.wins[p]}–{r.wins[1 - p]}{" "}
            {[4, 7, 11, 12, 14].includes(id) &&
              " · Score " + score[0] + " : " + score[1]}
          </small>
          {g.text && <p>{g.text}</p>}
          {result != null ? (
            <>
              <h3>
                {result === 3
                  ? "Round complete"
                  : result === 2
                    ? "Draw"
                    : result === p
                      ? "You won!"
                      : "Your partner won"}
              </h3>
              <button className="accent" onClick={() => act("rematch")}>
                Rematch
              </button>
            </>
          ) : (
            <>
              {[0, 2, 4, 6, 11, 13].includes(id) && (
                <b>{my ? "Your turn" : "Their turn"}</b>
              )}
              {[0, 11, 13].includes(id) && (
                <div
                  className="board"
                  style={{ "--cols": id === 13 ? 7 : id === 11 ? 4 : 3 }}
                >
                  {Array.from(
                    { length: id === 13 ? 42 : id === 11 ? 12 : 9 },
                    (_, j) => (
                      <button
                        key={j}
                        aria-label={"Cell " + (j + 1)}
                        disabled={!my}
                        onClick={() => play(id === 13 ? j % 7 : j)}
                      >
                        {id === 11
                          ? g.board[j] || "?"
                          : g.board[j] == null
                            ? "·"
                            : (id === 0 ? ["X", "O"] : ["🔴", "🟡"])[
                                g.board[j]
                              ]}
                      </button>
                    ),
                  )}
                </div>
              )}
              {id === 3 && <Draw g={g} play={play} />}
              {(([2, 4].includes(id) && my) || (id === 3 && !g.word)) && (
                <form
                  className="row"
                  onSubmit={(e) => {
                    e.preventDefault();
                    const t = e.target.elements.guess;
                    play(id === 2 ? Number(t.value) : t.value);
                    t.value = "";
                  }}
                >
                  <input
                    name="guess"
                    required
                    maxLength={40}
                    placeholder={
                      id === 2
                        ? "Guess 1–100"
                        : id === 4
                          ? "Chain English words"
                          : "Your guess"
                    }
                  />
                  <button>Submit</button>
                </form>
              )}
              {id === 6 && (
                <>
                  <p>{g.prompt || "Choose truth or dare. Respond in chat."}</p>
                  {my && buttons(g.prompt ? ["done"] : ["Truth", "Dare"])}
                </>
              )}
              {id === 8 &&
                (options ? (
                  owner === p ? (
                    "They’re guessing…"
                  ) : (
                    <>
                      <b>Which statement is the lie?</b>
                      {buttons(options)}
                    </>
                  )
                ) : owner === p ? (
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      play([...new FormData(e.target).values()]);
                    }}
                  >
                    {["Truth 1", "Truth 2", "Lie"].map((t) => (
                      <input
                        required
                        key={t}
                        name={t}
                        maxLength={100}
                        placeholder={t}
                      />
                    ))}
                    <button>Shuffle & send</button>
                  </form>
                ) : (
                  "Waiting for three statements…"
                ))}
              {id === 10 && <Reaction delay={g.delay} play={play} />}
              {[1, 5, 7, 9, 12, 14].includes(id) && (
                <>
                  <b>
                    {id === 14
                      ? (my ? "Batting" : "Bowling") +
                        " · Ball " +
                        (g.round + 1) +
                        "/6 · Same pick = out"
                      : g.prompt}
                  </b>
                  {g.mine != null
                    ? "Picked " + g.mine + " · Waiting…"
                    : buttons(
                        id === 14
                          ? [1, 2, 3, 4, 5, 6]
                          : id === 1
                            ? ["Rock", "Paper", "Scissors"]
                            : options,
                      )}
                </>
              )}
            </>
          )}
        </div>
      )}
    </section>
  );
}
