import { customerChat, customerHistory, customerPastChat } from '@/server/chat';

// Storefront chat widget: ?after=<id> polls the open conversation; ?history=1 lists ended ones; ?past=<id> reads one.
export async function GET(req: Request) {
  const q = new URL(req.url).searchParams, headers = { 'Cache-Control': 'no-store' };
  if (q.get('history') === '1') return Response.json({ threads: await customerHistory() }, { headers });
  const past = q.get('past');
  if (past) {
    const t = await customerPastChat(past.slice(0, 40));
    return t ? Response.json(t, { headers }) : Response.json({ error: 'not found' }, { status: 404, headers });
  }
  const after = Number.parseInt(q.get('after') ?? '0', 10);
  return Response.json(await customerChat(Number.isFinite(after) && after > 0 ? after : 0), { headers });
}
