export async function api(body) {
  const r = await fetch("/api/session", {
    method: "POST",
    signal: AbortSignal.timeout(10000),
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const data = await r.json();
  if (data.error) throw Error(data.error);
  return data;
}
