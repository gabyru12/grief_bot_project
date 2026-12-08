// Cloudflare Pages Function: deletes a run by its session code. NOT YET TESTED.
export async function onRequestPost({ request, env }) {
  const { session_code: code } = await request.json().catch(() => ({}));
  if (!/^[A-Z2-9]{12}$/.test(code ?? '')) return Response.json({ ok: false }, { status: 400 });
  await env.DB.prepare('DELETE FROM runs WHERE session_code = ?').bind(code).run();
  return Response.json({ ok: true });
}
