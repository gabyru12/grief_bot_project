// Worker route: POST /api/withdraw deletes a participant and, by cascade, every run, survey answer,
// decision and written answer stored under that session code. "deleted" says whether there was anything to delete,
// so the player is told the truth (the code is a random 12-character key, so this reveals nothing useful).
import { isSessionCode } from '../shared/validate.js';

const reply = (body, status = 200) => Response.json(body, { status, headers: { 'cache-control': 'no-store' } });

export async function onRequestPost({ request, env }) {
  const declared = Number(request.headers.get('content-length') ?? 0);
  if (declared > 256) return reply({ ok: false, error: 'too_large' }, 413);
  const input = await request.json().catch(() => null);
  if (!isSessionCode(input?.session_code)) return reply({ ok: false, error: 'session_code' }, 400);
  let changes;
  try {
    // meta.changes counts the participant row only; its runs and answers go with it by ON DELETE CASCADE.
    changes = (await env.DB.prepare('DELETE FROM participants WHERE session_code = ?1').bind(input.session_code).run()).meta.changes;
  } catch {
    return reply({ ok: false, error: 'database' }, 500);
  }
  return reply({ ok: true, deleted: changes > 0 });
}
