export default async function handler(req, res) {
  const url = "https://ygslxnvxssdqqqobdsan.supabase.co/rest/v1/stranger_queue";
  const key = "sb_publishable_9qsL2feDaeHb6x8GYlq4wA_sOemjatb";
  const headers = {
    apikey: key,
    Authorization: `Bearer ${key}`,
    "Content-Type": "application/json",
    Prefer: "return=minimal"
  };

  try {
    // 1. Real Write (Insert dummy keep-alive row)
    await fetch(url, {
      method: "POST",
      headers,
      body: JSON.stringify({ id: "keep_alive_cron", interest: "ping", status: "cron" })
    });

    // 2. Clean up immediately
    await fetch(`${url}?id=eq.keep_alive_cron`, {
      method: "DELETE",
      headers
    });

    res.status(200).json({ ok: true, msg: "Supabase Write Ping Success", time: new Date().toISOString() });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
}