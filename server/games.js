export const titles = [
  "Tic-Tac-Toe",
  "Rock Paper Scissors",
  "Guess the Number",
  "Draw & Guess",
  "Word Chain",
  "Would You Rather",
  "Truth or Dare",
  "Quiz Battle",
  "Two Truths & a Lie",
  "Vibe Match",
  "Reaction Battle",
  "Memory Match",
  "Emoji Movie Guess",
  "Connect Four",
  "Hand Cricket",
];
const pick = (a) => a[Math.floor(Math.random() * a.length)];
const shuffle = (a) => {
  a = [...a];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};
const quiz = [
  ["Which planet has the shortest day?", "Jupiter", "Mars", "Earth"],
  [
    "Who painted the Mona Lisa?",
    "Leonardo da Vinci",
    "Vincent van Gogh",
    "Claude Monet",
  ],
  ["What is the largest ocean?", "Pacific", "Atlantic", "Indian"],
  ["Which country invented paper?", "China", "Japan", "Greece"],
  ["Which animal has three hearts?", "Octopus", "Shark", "Whale"],
  ["Which sport uses a shuttlecock?", "Badminton", "Squash", "Tennis"],
  ["What is the capital of Canada?", "Ottawa", "Toronto", "Montreal"],
  [
    "Which language is spoken in Brazil most widely?",
    "Portuguese",
    "Spanish",
    "French",
  ],
];
const films = [
  ["🦁👑", "The Lion King", "Madagascar", "The Jungle Book"],
  ["🚢🧊💔", "Titanic", "Jaws", "Frozen"],
  ["🐀👨‍🍳🇫🇷", "Ratatouille", "Chef", "The Menu"],
  ["🕷️🧑🏙️", "Spider-Man", "Batman", "Ant-Man"],
  ["🎈🏠☁️", "Up", "Home", "Inside Out"],
  ["🐼🥋", "Kung Fu Panda", "Karate Kid", "Mulan"],
  ["🦖🏝️🚙", "Jurassic Park", "King Kong", "Avatar"],
];
const pairs = [
  "Travel through time|Read minds",
  "Live by the sea|Live in the mountains",
  "Fly|Turn invisible",
  "Endless summer|Endless winter",
  "Explore space|Explore the ocean",
  "Speak all languages|Play every instrument",
];
const vibes = [
  "Coffee|Tea",
  "Early bird|Night owl",
  "Comedy|Thriller",
  "Plan ahead|Go with the flow",
  "City lights|Quiet countryside",
  "Dogs|Cats",
  "Sweet|Salty",
];
export function start(id, owner = 0) {
  const g = {
    id,
    owner,
    turn: owner,
    score: [0, 0],
    v: 0,
    picks: [null, null],
    text: "",
    round: 0,
    board: [],
    used: [],
    lines: [],
  };
  if (id === 0 || id === 13) g.board = Array(id === 0 ? 9 : 42).fill(null);
  if (id === 2) g.secret = 1 + Math.floor(Math.random() * 100);
  if (id === 3)
    g.secret = pick(
      "apple fish moon sun flower boat tree cat house rocket car pizza star umbrella mountain".split(
        " ",
      ),
    );
  if (id === 11) g.secret = shuffle([..."ABCDEFABCDEF"]);
  if (id === 10) g.go = Date.now() + 3500 + Math.random() * 3500;
  if ([5, 9, 7, 12].includes(id)) {
    g.deck = shuffle({ 5: pairs, 9: vibes, 7: quiz, 12: films }[id]).slice(
      0,
      5,
    );
    question(g);
  }
  return g;
}
function question(g) {
  const q = g.deck[g.round];
  if (typeof q === "string") {
    g.options = q.split("|");
    g.prompt = g.id === 5 ? "Would you rather…" : "Pick your favorite";
  } else {
    g.prompt = q[0];
    g.secret = q[1];
    g.options = shuffle(q.slice(1));
  }
}
export function view(g, p) {
  if (!g) return null;
  const { secret, deck: _deck, picks, ...rest } = g;
  return {
    ...rest,
    mine: picks[p],
    ready: picks[1 - p] != null,
    word: g.id === 3 && p === g.owner ? secret : null,
    delay: Math.max(0, (g.go || 0) - Date.now()),
  };
}
function end(g, w) {
  g.result =
    w ?? (g.score[0] === g.score[1] ? 2 : Number(g.score[1] > g.score[0]));
}
function check(c, msg = "Invalid move") {
  if (!c) throw Error(msg);
}
export function move(g, p, x) {
  const { id, turn, board: b, score: s, owner: o } = g;
  check(g.result == null);
  if ([0, 2, 4, 6, 11, 13].includes(id))
    check(p === turn, "Wait for your turn");
  const other = 1 - p;
  if (id === 0 || id === 13) {
    const w = id === 0 ? 3 : 7,
      n = id === 0 ? 3 : 4;
    check(Number.isInteger(x) && x >= 0 && x < (id === 0 ? 9 : 7));
    let i = x;
    if (id === 13) while (i + 7 < 42 && b[i + 7] == null) i += 7;
    check(b[i] === null);
    b[i] = p;
    g.turn = other;
    for (const [dx, dy] of [
      [1, 0],
      [0, 1],
      [1, 1],
      [-1, 1],
    ]) {
      let count = 1;
      for (const k of [-1, 1])
        for (let j = 1; j < n; j++) {
          const c = (i % w) + dx * j * k,
            r = Math.floor(i / w) + dy * j * k;
          if (c < 0 || c >= w || b[r * w + c] !== p) break;
          count++;
        }
      if (count >= n) end(g, p);
    }
    if (g.result == null && !b.includes(null)) end(g, 2);
  } else if (id === 2) {
    check(Number.isInteger(x) && x > 0 && x <= 100, "Enter 1 to 100");
    g.text =
      x +
      (x === g.secret
        ? " is correct!"
        : x < g.secret
          ? " · Go higher"
          : " · Go lower");
    if (x === g.secret) end(g, p);
    g.turn = other;
  } else if (id === 3) {
    if (p === o) {
      if (x === "clear") g.lines = [];
      else {
        check(
          g.lines.length < 80 &&
            Array.isArray(x) &&
            x.length <= 180 &&
            x.every(
              (t) =>
                Array.isArray(t) &&
                t.length === 2 &&
                t.every((v) => Number.isFinite(v) && v >= 0 && v <= 1),
            ),
        );
        g.lines.push(x);
      }
    } else {
      check(typeof x === "string" && x.length <= 40);
      g.text = x;
      if (x.trim().toLowerCase() === g.secret) end(g, 3);
    }
  } else if (id === 4) {
    check(
      typeof x === "string" && /^[a-z]{2,24}$/i.test(x),
      "Use 2–24 letters",
    );
    x = x.toLowerCase();
    check(
      !g.used.includes(x) &&
        (!g.used.length || x.startsWith(g.used.at(-1).at(-1))),
      "Follow the last letter without repeating words",
    );
    g.used.push(x);
    g.text = x + " → " + x.at(-1).toUpperCase();
    s[p]++;
    g.turn = other;
    if (g.used.length === 10) end(g, 3);
  } else if (id === 6) {
    if (x === "done" && g.prompt) {
      g.prompt = "";
      g.turn = other;
      if (++g.round === 6) end(g, 3);
    } else {
      check(["Truth", "Dare"].includes(x) && !g.prompt);
      g.prompt = pick(
        x === "Truth"
          ? [
              "What is your funniest harmless habit?",
              "What food would you never try again?",
              "What fictional world would you live in?",
              "What song always cheers you up?",
            ]
          : [
              "Describe today using three emojis.",
              "Write a tiny poem about a potato.",
              "Speak like a pirate for one message.",
              "Invent a silly superhero name.",
            ],
      );
    }
  } else if (id === 8) {
    if (!g.options) {
      check(
        p === o &&
          Array.isArray(x) &&
          x.length === 3 &&
          x.every(
            (t) => typeof t === "string" && t.trim() && t.length <= 100,
          ) &&
          new Set(x).size === 3,
        "Enter three different statements",
      );
      g.secret = x[2];
      g.options = shuffle(x);
    } else {
      check(p !== o && g.options.includes(x));
      g.text = "Lie: " + g.secret;
      end(g, x === g.secret ? p : o);
    }
  } else if (id === 10) {
    g.text = Date.now() < g.go ? "Too early!" : "First tap received";
    end(g, Date.now() < g.go ? other : p);
  } else if (id === 11) {
    check(Number.isInteger(x) && x >= 0 && x < 12 && b[x] == null);
    if (g.hide) {
      check(Date.now() > g.until, "Wait for cards to flip");
      for (const i of g.hide) b[i] = null;
      delete g.hide;
    }
    b[x] = g.secret[x];
    if (g.first == null) g.first = x;
    else {
      if (b[g.first] === b[x]) s[p]++;
      else {
        g.hide = [g.first, x];
        g.until = Date.now() + 1600;
        g.turn = other;
      }
      g.first = null;
      if (s[0] + s[1] === 6) end(g);
    }
  } else {
    const opts =
      id === 1
        ? ["Rock", "Paper", "Scissors"]
        : id === 14
          ? [1, 2, 3, 4, 5, 6]
          : g.options;
    check(opts.includes(x) && g.picks[p] == null);
    g.picks[p] = x;
    if (g.picks[other] != null) {
      const [a, c] = g.picks;
      g.text = "P1: " + a + " · P2: " + c;
      if (id === 1) {
        end(
          g,
          a === c
            ? 2
            : (opts.indexOf(a) - opts.indexOf(c) + 3) % 3 === 1
              ? 0
              : 1,
        );
      } else if (id === 14) {
        if (a === c || ++g.round === 7) {
          if (g.turn === o) {
            g.turn = 1 - o;
            g.round = 0;
            g.text += " · Switch sides";
          } else end(g);
        } else {
          s[g.turn] += g.picks[g.turn];
          if (g.turn !== o && s[g.turn] > s[o]) end(g, g.turn);
        }
        if (g.round === 6 && g.result == null) {
          if (g.turn === o) {
            g.turn = 1 - o;
            g.round = 0;
          } else end(g);
        }
      } else {
        if (id === 5 || id === 9) {
          if (a === c) s[0]++;
          g.text += a === c ? " · Match!" : " · Different picks";
        } else {
          g.picks.forEach((v, i) => {
            if (v === g.secret) s[i]++;
          });
          g.text += " · Answer: " + g.secret;
        }
        if (++g.round === 5) {
          if (id === 5 || id === 9) {
            g.text += " · " + s[0] + "/5 matches";
            end(g, 3);
          } else end(g);
        } else question(g);
      }
      g.picks = [null, null];
    }
  }
  g.v++;
}
