// Worker route: POST /api/withdraw deletes a participant and, by cascade, every run, survey answer,
// decision and written answer stored under that session code. It answers the same whether or not the code exists.
import { isSessionCode } from '../shared/validate.js';

const reply = (body, status = 200) => Response.json(body, { status, headers: { 'cache-control': 'no-store' } });

export async function onRequestPost({ request, env }) {
  const declared = Number(request.headers.get('content-length') ?? 0);
  if (declared > 256) return reply({ ok: false, error: 'too_large' }, 413);
  const input = await request.json().catch(() => null);
  if (!isSessionCode(input?.session_code)) return reply({ ok: false, error: 'session_code' }, 400);
  try {
    await env.DB.prepare('DELETE FROM participants WHERE session_code = ?1').bind(input.session_code).run();
  } catch {
    return reply({ ok: false, error: 'database' }, 500);
  }
  return reply({ ok: true });
}
