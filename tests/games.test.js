import test from "node:test";
import assert from "node:assert/strict";
import { start, move, view, titles } from "../server/games.js";
const rounds = [
  (g) => [0, 3, 1, 4, 2].forEach((x, i) => move(g, i % 2, x)),
  (g) => {
    move(g, 0, "Paper");
    assert.equal(view(g, 1).mine, null);
    move(g, 1, "Rock");
  },
  (g) => move(g, 0, g.secret),
  (g) => {
    assert.equal(view(g, 1).word, null);
    move(g, 0, [
      [0, 0],
      [1, 1],
    ]);
    move(g, 1, g.secret);
  },
  (g) =>
    "apple ear rice egg game eat tea air road dog"
      .split(" ")
      .forEach((x, i) => move(g, i % 2, x)),
  null,
  (g) => {
    for (let i = 0; i < 6; i++) {
      move(g, i % 2, "Truth");
      move(g, i % 2, "done");
    }
  },
  null,
  (g) => {
    move(g, 0, ["one", "two", "three"]);
    move(g, 1, "three");
  },
  null,
  (g) => {
    g.go = 0;
    move(g, 0, "tap");
  },
  (g) => {
    for (const ch of "ABCDEF")
      g.secret.forEach((v, i) => {
        if (v === ch) move(g, 0, i);
      });
  },
  null,
  (g) => [0, 1, 0, 1, 0, 1, 0].forEach((x, i) => move(g, i % 2, x)),
  (g) => {
    for (const x of [1, 1, 2, 1]) move(g, g.v % 2, x);
  },
];
titles.forEach((t, i) =>
  test(t, () => {
    const g = start(i);
    assert.ok(!("secret" in view(g, 1)));
    if (rounds[i]) rounds[i](g);
    else
      for (let j = 0; j < 5; j++) {
        move(g, 0, g.options[0]);
        move(g, 1, g.options[1]);
      }
    assert.ok(g.result != null);
    assert.throws(() => move(g, 0, 0));
  }),
);
