// Cloudflare Pages Function: stores one finished run in D1 (binding "DB", see db/schema.sql).
// NOT YET TESTED: it needs the team's Cloudflare account.
export async function onRequestPost({ request, env }) {
  const body = await request.text();
  if (body.length > 4000) return Response.json({ ok: false }, { status: 413 });
  let record;
  try {
    record = JSON.parse(body);
  } catch {
    return Response.json({ ok: false }, { status: 400 });
  }
  if (!/^[A-Z2-9]{12}$/.test(record?.session_code ?? '')) return Response.json({ ok: false }, { status: 400 });
  await env.DB.prepare('INSERT OR IGNORE INTO runs (session_code, record) VALUES (?, ?)').bind(record.session_code, body).run();
  return Response.json({ ok: true });
}
