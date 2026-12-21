export async function decodeSnapshot(packet, key) {
  if (
    typeof packet !== "string" ||
    packet.length > 950000 ||
    !/^[a-f0-9]{64}$/.test(key)
  )
    throw Error("Invalid packet");
  const bytes = Uint8Array.from(atob(packet), (c) => c.charCodeAt(0));
  const raw = Uint8Array.from(key.match(/../g), (v) => parseInt(v, 16));
  const k = await crypto.subtle.importKey("raw", raw, "AES-GCM", false, [
    "decrypt",
  ]);
  const plain = await crypto.subtle.decrypt(
    { name: "AES-GCM", iv: bytes.slice(0, 12) },
    k,
    bytes.slice(12),
  );
  return JSON.parse(new TextDecoder().decode(plain));
}
