/* استقبال طلبات حذف الحساب. بيسجّل الطلب بس، ومالوش أي وصول لقاعدة التطبيق. */
import { clip, isEmail } from '../_shared/logic.ts';
import { allow, clientKey, configured, corsHeaders, isAllowedOrigin, json, saveDeletion } from '../_shared/http.ts';

Deno.serve(async (req) => {
  const origin = req.headers.get('origin');
  const cors = corsHeaders(origin);
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors });
  if (req.method !== 'POST') return json({ error: 'method' }, 405, cors);
  if (!isAllowedOrigin(origin)) return json({ error: 'forbidden' }, 403, {});
  if (!configured()) return json({ error: 'not configured' }, 503, cors);

  let body: Record<string, unknown>;
  try { body = await req.json(); } catch { return json({ error: 'bad json' }, 400, cors); }
  if (!body || body.website) return json({ ok: true }, 200, cors);

  const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
  const reason = typeof body.reason === 'string' ? body.reason.trim() : '';
  if (!isEmail(email) || reason.length > 1000) return json({ error: 'invalid' }, 400, cors);

  if (!(await allow(`del:${await clientKey(req)}`, 3600, 5))) return json({ error: 'rate' }, 429, cors);
  if (!(await allow('del:all', 86400, 200))) return json({ error: 'rate' }, 429, cors);

  const ok = await saveDeletion({ email, reason: clip(reason, 1000) });
  return ok ? json({ ok: true }, 200, cors) : json({ error: 'save' }, 500, cors);
});
