// Stand-in for POST /v1/messages, scripted by the customer's latest text. Logs each request.
import http from 'node:http'; import fs from 'node:fs';
const LOG = 'mock.log'; let n = 0; const Q = {}, T = {};
const msg = (content, stop_reason) => ({ id: 'msg_mock_' + (++n), type: 'message', role: 'assistant', model: 'mock', content, stop_reason, stop_sequence: null, usage: { input_tokens: 10, output_tokens: 10 } });
const tool = (name, input) => msg([{ type: 'tool_use', id: 'tu_' + n, name, input }], 'tool_use');
http.createServer((req, res) => {
  let body = ''; req.on('data', c => body += c); req.on('end', () => {
    const b = JSON.parse(body || '{}');
    fs.appendFileSync(LOG, JSON.stringify(b) + '\n');
    const last = b.messages.at(-1);
    const prev = b.thread?.previous_message_id;
    const q = prev ? Q[prev] : ([...b.messages].reverse().find(m => m.role === 'user' && typeof m.content === 'string')?.content ?? '');
    const toolTurns = (prev ? T[prev] : 0) + b.messages.filter(m => Array.isArray(m.content) && m.content[0]?.type === 'tool_result').length;
    const result = Array.isArray(last.content) && last.content[0]?.type === 'tool_result' ? String(last.content[0].content?.[0]?.text ?? last.content[0].content) : null;
    let out;
    if (q.includes('พัง500')) { res.writeHead(500, { 'content-type': 'application/json' }); return res.end('{"type":"error","error":{"type":"api_error","message":"boom"}}'); }
    if (q.includes('วนลูป')) out = tool('search_products', { searches: [{ query: 'SSD' }] });
    else if (q.includes('ยาวมาก')) out = msg([{ type: 'text', text: Array.from({ length: 80 }, (_, i) => `บรรทัดที่ ${i + 1} รายละเอียดสินค้าแนะนำ ลิงก์ /p/cpu-r5-7600?ref=line${i + 1}`).join('\n') }], 'end_turn');
    else if (!result && q.includes('จัดสเปค')) out = tool('search_products', { searches: [{ category: 'cpu', max_price: 8000 }, { category: 'mainboard', query: 'B650' }] });
    else if (result && q.includes('จัดสเปค') && toolTurns === 1) {
      const r = JSON.parse(result); const cpu = r[0].items?.[0]?.sku ?? r[0][0]?.sku; const mb = r[1].items?.[0]?.sku ?? r[1][0]?.sku;
      out = tool('check_pc_build', { skus: [cpu, mb].filter(Boolean) });
    }
    else if (!result && q.includes('ออเดอร์')) out = tool('get_my_orders', {});
    else if (!result && q.includes('พนักงาน')) out = tool('handoff_to_staff', { reason: 'ลูกค้าขอคุยกับพนักงาน' });
    else out = msg([{ type: 'text', text: 'MOCK: ' + (result ?? '').slice(0, 600) }], 'end_turn');
    Q[out.id] = q; T[out.id] = toolTurns; res.writeHead(200, { 'content-type': 'application/json' }); res.end(JSON.stringify(out));
  });
}).listen(4010, () => console.log('mock on 4010'));
