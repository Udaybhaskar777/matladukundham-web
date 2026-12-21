import { createClient } from "@supabase/supabase-js";
let client;
function connect() {
  // Project's browser-safe publishable key. Never put a server credential here.
  const url =
    import.meta.env.VITE_SUPABASE_URL ||
    "https://ygslxnvxssdqqqobdsan.supabase.co";
  const key =
    import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY ||
    "sb_publishable_9qsL2feDaeHb6x8GYlq4wA_sOemjatb";
  return (client ??= createClient(url, key, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
  }));
}
export function listen(topic, count, event = () => {}) {
  let done = false;
  if (import.meta.env.DEV && !import.meta.env.VITE_SUPABASE_URL) {
    const ws = new WebSocket(
      location.origin.replace(/^http/, "ws") + "/mk-live",
    );
    ws.onopen = () => ws.send(JSON.stringify({ topic }));
    ws.onmessage = (e) => {
      if (done) return;
      const data = JSON.parse(e.data);
      if (data.count != null) count(data.count);
      else event(data.event);
    };
    ws.onclose = () => {
      if (!done) count(null);
    };
    return {
      send: (msg) => {
        if (ws.readyState === 1) ws.send(JSON.stringify({ event: msg }));
      },
      close: () => {
        done = true;
        ws.close();
      },
    };
  }
  const supa = connect();
  const channel = supa.channel("mk21-" + topic, {
    config: {
      presence: { key: crypto.randomUUID() },
      broadcast: { self: false },
    },
  });
  channel.on("presence", { event: "sync" }, () => {
    if (!done) count(Object.keys(channel.presenceState()).length);
  });
  if (topic !== "lobby")
    channel.on("broadcast", { event: "update" }, ({ payload }) => {
      if (!done) event(payload);
    });
  let joined = false;
  channel.subscribe(async (status) => {
    if (done) return;
    joined = status === "SUBSCRIBED";
    if (joined) {
      await channel.track({ online: true });
    } else count(null);
  });
  return {
    send: (payload) => {
      if (joined)
        channel
          .send({ type: "broadcast", event: "update", payload })
          .catch(() => {});
    },
    close: () => {
      done = true;
      supa.removeChannel(channel).catch(() => {});
    },
  };
}
