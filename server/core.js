import {
  randomBytes,
  createCipheriv,
  randomUUID,
  createHmac,
  timingSafeEqual,
} from "node:crypto";
import { start, move, view, titles } from "./games.js";
// Only the recipient gets the decryption key. Relay no unfiltered game state.
function seal(key, state) {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", Buffer.from(key, "hex"), iv);
  const data = Buffer.concat([
    cipher.update(JSON.stringify(state)),
    cipher.final(),
  ]);
  return Buffer.concat([iv, data, cipher.getAuthTag()]).toString("base64");
}
const day = 86400000;
const clean = (x, n = 80) =>
  typeof x === "string" ? x.trim().slice(0, n) : "";
function need(ok, msg = "Invalid request", code = 400) {
  if (!ok) throw Object.assign(Error(msg), { codeHTTP: code });
}
export async function run(q, b, ip, country, key, admin) {
  const hash = (x) => createHmac("sha256", key).update(x).digest("hex");
  const net = hash("ip:" + ip),
    now = Date.now(),
    a = b.action;
  const first = async (...args) => (await q(...args))[0];
  async function limit(scope, max, ms) {
    const row = await first(
      "insert into mk2.limits as l values($1,$2,1) on conflict(id) do update set hits=case when l.expires<$3 then 1 else l.hits+1 end,expires=case when l.expires<$3 then $2 else l.expires end returning hits",
      [scope + net, now + ms, now],
    );
    return row.hits <= max;
  }
  if (a === "admin") {
    if (!(await limit("admin", 30, 60000)))
      return { error: "Try again in a minute" };
    if (
      !admin ||
      !timingSafeEqual(
        Buffer.from(hash(clean(b.password, 256))),
        Buffer.from(hash(admin)),
      )
    )
      return { error: "Access denied" };
    if (b.op === "done")
      await q("update mk2.inbox set done=not done where id=$1", [b.id]);
    if (b.op === "ban")
      await q(
        "insert into mk2.bans select net,$1 from mk2.inbox where id=$2 on conflict(net) do update set until_ms=$1",
        [now + day, b.id],
      );
    if (b.op === "allow")
      await q(
        "delete from mk2.bans where net=(select net from mk2.inbox where id=$1)",
        [b.id],
      );
    return {
      rows: await q(
        "select i.id,kind,msg,left(i.net,10) as network,country,ts,done,coalesce(until_ms>$1,false) as banned from mk2.inbox i left join mk2.bans using(net) order by i.id desc limit 200",
        [now],
      ),
    };
  }
  const banned = async () =>
    await first("select 1 from mk2.bans where net=$1 and until_ms>$2", [
      net,
      now,
    ]);
  if (a === "feedback") {
    const msg = clean(b.msg, 1001);
    need(
      msg.length >= 5 && msg.length <= 1000 && !b.website,
      "Enter 5–1000 characters",
    );
    need(!(await banned()), "Network temporarily restricted", 403);
    need(await limit("feedback", 5, day), "Daily feedback limit reached", 429);
    need(
      !(await first(
        "select 1 from mk2.inbox where net=$1 and kind<>'Report' and (ts>$2 or (ts>$3 and lower(msg)=lower($4)))",
        [net, now - 60000, now - day, msg],
      )),
      "Please wait a minute and avoid duplicate feedback.",
      429,
    );
    await q(
      "insert into mk2.inbox(kind,msg,net,country,ts) values($1,$2,$3,$4,$5)",
      [
        ["Idea", "Bug", "Comment"].includes(b.kind) ? b.kind : "Comment",
        msg,
        net,
        country,
        now,
      ],
    );
    return { ok: true };
  }
  need(typeof b.token === "string" && /^[a-f0-9-]{36}$/.test(b.token));
  const id = hash("user:" + b.token);
  if (a === "join") {
    need(!(await banned()), "Network temporarily restricted", 403);
    need(await limit("join", 60, 60000), "Please slow down", 429);
    await q("select pg_advisory_xact_lock(81232)");
    await q(
      "delete from mk2.people where seen<$1 or (room is null and seen<$2)",
      [now - 13000, now - 4500],
    );
    await q(
      "delete from mk2.rooms r where not exists(select 1 from mk2.people p where p.room=r.id)",
    );
    await q("delete from mk2.limits where expires<$1", [now]);
    await q("delete from mk2.inbox where ts<$1", [now - 30 * day]);
    await q("delete from mk2.bans where until_ms<$1", [now]);
    const profile = {
      name: clean(b.name, 22) || "Stranger",
      tags: clean(b.tags)
        .toLowerCase()
        .split(",")
        .map((x) => x.trim())
        .filter(Boolean)
        .slice(0, 5),
      country,
    };
    const pool = await q(
      "select * from mk2.people where room is null and id<>$1 order by seen limit 50 for update",
      [id],
    );
    const peer =
      pool.find((u) => u.profile.tags.some((t) => profile.tags.includes(t))) ||
      pool[0];
    const room = peer ? randomUUID() : null;
    await q(
      "insert into mk2.people values($1,$2,$3,$4,$5::text::jsonb) on conflict(id) do update set seen=$3,room=$4,profile=$5::text::jsonb,net=$2",
      [id, net, now, room, JSON.stringify(profile)],
    );
    if (peer) {
      await q("update mk2.people set room=$1 where id=$2", [room, peer.id]);
      await q("insert into mk2.rooms values($1,$2::text::jsonb)", [
        room,
        JSON.stringify({
          ids: [peer.id, id],
          messages: [],
          typing: [0, 0],
          wins: [0, 0],
          last: [0, 0],
        }),
      ]);
    }
    if (!peer) return { status: "waiting" };
  }
  if (a === "leave") {
    await q(
      "delete from mk2.rooms where id=(select room from mk2.people where id=$1)",
      [id],
    );
    await q("delete from mk2.people where id=$1", [id]);
    return { status: "ended" };
  }
  // Heartbeats update just this guest. Reads don't lock the game row.
  const me = await first(
    "update mk2.people set seen=greatest($1,seen) where id=$2 returning room,profile,exists(select 1 from mk2.bans where net=$3 and until_ms>$1) as blocked",
    [now, id, net],
  );
  if (!me) return { status: "ended" };
  if (me.blocked) {
    await q("delete from mk2.people where id=$1", [id]);
    return { status: "ended" };
  }
  if (!me.room) return { status: "waiting" };
  const room = me.room;
  const readOnly = a === "sync" || a === "join";
  const row = await first(
    "select r.body,u.profile,u.net,u.seen from mk2.rooms r join mk2.people u on u.room=r.id and u.id<>$2 where r.id=$1" +
      (readOnly ? "" : " for update of r"),
    [room, id],
  );
  if (!row || row.seen < now - 13000) {
    await q("delete from mk2.people where id=$1", [id]);
    await q("delete from mk2.rooms where id=$1", [room]);
    return { status: "ended" };
  }
  const { body: r, ...peer } = row;
  const p = r.ids.indexOf(id),
    o = 1 - p;
  need(p >= 0);
  const channel = hash("room:" + room);
  const receiver = (i) => hash("receive:" + room + ":" + r.ids[i]);
  const revision = r.rev || 0;
  if (
    a === "sync" &&
    b.known === revision &&
    b.channel === channel &&
    !r.game?.hide
  )
    return { status: "current" };
  if (a === "report") {
    need(await limit("report", 10, 3600000), "Report limit reached", 429);
    await q(
      "insert into mk2.inbox(kind,msg,net,country,ts) values('Report',$1,$2,$3,$4)",
      [
        peer.profile.name +
          " · " +
          clean(b.reason) +
          "\n" +
          r.messages
            .slice(-6)
            .map((m) => (m.p === p ? "Reporter" : "Peer") + ": " + m.text)
            .join("\n"),
        peer.net,
        peer.profile.country,
        now,
      ],
    );
    await q("delete from mk2.people where id=$1", [id]);
    return { status: "ended" };
  }
  if (a === "send") {
    const text = b.gif
      ? clean(b.text, 500)
      : clean(b.text, 500).replace(
          /\b(fuck|bitch|asshole|dick|pussy|porn|xxx|nude|sex)\b/gi,
          "***",
        );
    r.bursts ??= [[], []];
    const times = r.bursts[p].filter((t) => t > now - 3000);
    need(text && times.length < 10, "Slow down a little");
    r.bursts[p] = [...times, now];
    if (b.gif) need(/^https:\/\/media[0-9]*\.giphy\.com\//.test(text));
    r.last[p] = now;
    r.typing[p] = 0;
    const clientId =
      typeof b.clientId === "string" && /^[0-9a-f-]{36}$/.test(b.clientId)
        ? b.clientId
        : randomUUID();
    if (!r.messages.some((m) => m.clientId === clientId && m.p === p))
      r.messages.push({ p, text, gif: !!b.gif, id: randomUUID(), clientId });
    r.messages = r.messages.slice(-60);
  }
  if (a === "typing") r.typing[p] = now;
  if (a === "invite") {
    need(
      !r.invite &&
        !r.game &&
        Number.isInteger(b.game) &&
        titles[b.game] &&
        now - (r.invited?.[p] || 0) > 5000,
      "Wait a moment before inviting again",
    );
    r.invited ??= [0, 0];
    r.invited[p] = now;
    r.invite = { p, id: b.game };
  }
  if (a === "accept") {
    need(r.invite?.p === o);
    r.game = start(r.invite.id, o);
    r.invite = null;
  }
  if (a === "close") {
    r.invite = null;
    r.game = null;
  }
  if (a === "move") {
    const g = r.game;
    need(g && g.result == null);
    try {
      move(g, p, b.x);
    } catch (e) {
      need(false, e.message);
    }
    if (g.result < 2) r.wins[g.result]++;
  }
  if (a === "rematch") {
    need(r.game?.result != null);
    r.invite = { id: r.game.id, p };
    r.game = null;
  }
  if (a === "poll") {
    need(!r.poll);
    r.poll = {
      options: [
        "Coffee or tea?",
        "Beach or mountains?",
        "Books or movies?",
        "Cats or dogs?",
      ][Math.floor(Math.random() * 4)]
        .slice(0, -1)
        .split(" or "),
      votes: [null, null],
    };
  }
  if (a === "vote") {
    need(r.poll && [0, 1].includes(b.x));
    r.poll.votes[p] = b.x;
  }
  if (a === "dismiss") r.poll = null;
  if (!readOnly) r.rev = revision + 1;
  if (!readOnly)
    await q("update mk2.rooms set body=$1::text::jsonb where id=$2", [
      JSON.stringify(r),
      room,
    ]);
  const g = r.game;
  if (g?.hide && now >= g.until) {
    g.hide.forEach((i) => (g.board[i] = null));
    delete g.hide;
  }
  function snapshot(side, profile) {
    return {
      status: "chat",
      channel,
      rev: r.rev || 0,
      p: side,
      name: profile.name,
      tags: profile.tags,
      messages: r.messages,
      typing: false,
      invite: r.invite,
      game: view(g, side),
      wins: r.wins,
      poll: r.poll,
    };
  }
  return {
    ...snapshot(p, peer.profile),
    rx: receiver(p),
    relay: readOnly ? null : seal(receiver(o), snapshot(o, me.profile)),
  };
}
