import { WebSocketServer } from "ws";
export function liveDev(server) {
  const hub = new WebSocketServer({ noServer: true, maxPayload: 1024000 });
  server.httpServer.on("upgrade", (req, socket, head) => {
    if (req.url !== "/mk-live") return;
    if (
      req.headers.origin !== "http://" + req.headers.host &&
      req.headers.origin !== "https://" + req.headers.host
    )
      return socket.destroy();
    hub.handleUpgrade(req, socket, head, (c) => {
      function emit(topic, msg, skip) {
        for (const s of hub.clients)
          if (s.topic === topic && s !== skip && s.readyState === 1)
            s.send(JSON.stringify(msg));
      }
      function count() {
        if (c.topic)
          emit(c.topic, {
            count: [...hub.clients].filter(
              (s) => s.topic === c.topic && s.readyState === 1,
            ).length,
          });
      }
      c.on("message", (data) => {
        try {
          const m = JSON.parse(data);
          if (!c.topic && typeof m.topic === "string") {
            c.topic = m.topic;
            count();
          } else if (c.topic && c.topic !== "lobby")
            emit(c.topic, { event: m.event }, c);
        } catch {
          c.close();
        }
      });
      c.on("close", count);
    });
  });
}
