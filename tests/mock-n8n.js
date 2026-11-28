// Minimal stand-in for the n8n webhook: accepts the trigger, replies immediately
// the way n8n's "respond immediately" mode does, then calls back with a finished
// report after a short delay. Lets the Next.js app be tested end to end without
// a live n8n instance or DeepSeek credentials.
const http = require('http');

const CALLBACK = process.env.CALLBACK_URL || 'http://127.0.0.1:3000/api/webhook/n8n-callback';
const PORT = Number(process.env.MOCK_N8N_PORT || 4999);

http.createServer((req, res) => {
  let body = '';
  req.on('data', (c) => (body += c));
  req.on('end', () => {
    if (req.method !== 'POST') {
      res.writeHead(405).end();
      return;
    }

    let keyword = '';
    try {
      keyword = (JSON.parse(body) || {}).keyword || '';
    } catch (e) {
      res.writeHead(400, { 'Content-Type': 'application/json' }).end('{"error":"bad json"}');
      return;
    }
    console.log('n8n-mock received keyword:', JSON.stringify(keyword));

    // n8n acknowledges the trigger before the workflow has finished.
    res.writeHead(200, { 'Content-Type': 'application/json' })
      .end(JSON.stringify({ message: 'Workflow was started' }));

    // Then the workflow completes and reports back, rewriting the keyword the
    // way the real prompt does ("diabetes" -> "Global diabetes Market").
    setTimeout(() => {
      const payload = JSON.stringify({
        keyword: 'Global ' + keyword + ' Market',
        status: 'completed',
        pdfUrl: 'https://example.com/reports/' + encodeURIComponent(keyword) + '.pdf',
        driveUrl: 'https://drive.example.com/file/abc123',
      });
      const u = new URL(CALLBACK);
      const r = http.request(
        { hostname: u.hostname, port: u.port, path: u.pathname, method: 'POST',
          headers: { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(payload) } },
        (resp) => {
          let out = '';
          resp.on('data', (c) => (out += c));
          resp.on('end', () => console.log('callback ->', resp.statusCode, out));
        }
      );
      r.on('error', (e) => console.log('callback failed:', e.message));
      r.end(payload);
    }, 800);
  });
}).listen(PORT, '127.0.0.1', () => console.log('n8n-mock listening on', PORT));
