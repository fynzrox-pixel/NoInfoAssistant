// Real HTTP test upstream used only for local E2E verification of the streaming adapter.
const http = require('node:http');
http.createServer((req, res) => {
  if (req.url === '/models') {
    res.writeHead(200, { 'content-type': 'application/json' });
    res.end(JSON.stringify({ data: [{ id: 'e2e-model' }] }));
    return;
  }
  if (req.url === '/chat/completions') {
    res.writeHead(200, { 'content-type': 'text/event-stream' });
    const parts = ['Вітаю!', ' Я ', 'NoInfoAssistant', ' — ', 'це ', 'реальний ', 'потік ', 'від ', 'тестового ', 'провайдера.'];
    let i = 0;
    const t = setInterval(() => {
      if (i < parts.length) { res.write(`data: ${JSON.stringify({ choices: [{ delta: { content: parts[i++] } }] })}\n\n`); }
      else { clearInterval(t); res.write('data: [DONE]\n\n'); res.end(); }
    }, 40);
    req.on('close', () => clearInterval(t));
    return;
  }
  res.writeHead(404); res.end();
}).listen(3999, '127.0.0.1', () => console.log('mock upstream on 3999'));
