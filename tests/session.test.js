import { decodeSnapshot } from "../src/wire.js";
import { test } from "node:test";
import assert from "node:assert/strict";
import { PGlite } from "@electric-sql/pglite";
import { readFileSync } from "node:fs";
import { randomUUID } from "node:crypto";
import { run } from "../server/core.js";
test("Guest inbox, moderation and paired session isolation", async () => {
  const db = new PGlite();
  try {
    await db.exec(readFileSync("schema.sql", "utf8"));
    const keys = [randomUUID(), randomUUID(), randomUUID()];
    const call = (i, action, body = {}) =>
      db.transaction((tx) =>
        run(
          async (s, args) => (await tx.query(s, args)).rows,
          { action, token: keys[i], ...body },
          "test-network-" + i,
          "TEST",
          "key",
          "test-only",
        ),
      );
    const admin = (op, id) =>
      call(2, "admin", { password: "test-only", op, id });
    assert.deepEqual(await call(0, "feedback", { msg: "A suggestion" }), {
      ok: true,
    });
    await assert.rejects(
      call(0, "feedback", { msg: "A suggestion" }),
      /duplicate/,
    );
    await assert.rejects(
      call(0, "feedback", { msg: "Different suggestion" }),
      /wait/,
    );
    assert.ok((await call(1, "admin")).error);
    const rows = (await admin()).rows;
    assert.equal(rows.length, 1);
    assert.ok(!JSON.stringify(rows).includes("test-network"));
    await admin("ban", rows[0].id);
    await assert.rejects(call(0, "join"), /restricted/);
    await admin("allow", rows[0].id);
    await call(0, "join");
    await call(1, "join");
    await call(2, "join");
    const chat = await call(0, "send", { text: "hello" });
    assert.equal(chat.status, "chat");
    const recipient = await call(1, "sync");
    assert.equal(recipient.messages[0].text, "hello");
    assert.equal(
      (await decodeSnapshot(chat.relay, recipient.rx)).messages[0].text,
      "hello",
    );
    await assert.rejects(decodeSnapshot(chat.relay, chat.rx));
    assert.deepEqual(
      await call(1, "sync", {
        channel: recipient.channel,
        known: recipient.rev,
      }),
      { status: "current" },
    );
    const clientId = randomUUID();
    for (let i = 0; i < 2; i++)
      await call(1, "send", { clientId, text: "retry once" });
    assert.equal((await call(0, "sync")).messages.length, 2);

    assert.equal((await call(2, "sync")).status, "waiting");
    await call(0, "invite", { game: 0 });
    await assert.rejects(call(0, "accept"));
    await call(1, "accept");
    await call(0, "move", { x: 0 });
    assert.equal((await call(1, "sync")).game.board[0], 0);
    await call(1, "leave");
    assert.equal((await call(0, "sync")).status, "ended");
  } finally {
    await db.close();
  }
});
