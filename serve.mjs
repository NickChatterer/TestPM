import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';

const types = { html: 'text/html', css: 'text/css', js: 'text/javascript', json: 'application/json' };
const root = new URL('./', import.meta.url);
const server = createServer(async (request, response) => {
  const pathname = new URL(request.url, 'http://localhost').pathname;
  const file = pathname === '/' ? 'index.html' : pathname.slice(1);
  if (!/^(index\.html|css\/styles\.css|js\/[a-z]+\.js|data\/questions\.json)$/.test(file)) {
    response.writeHead(404).end();
    return;
  }
  try {
    const body = await readFile(new URL(file, root));
    response.writeHead(200, { 'Content-Type': types[file.split('.').at(-1)] + '; charset=utf-8' }).end(body);
  } catch {
    response.writeHead(404).end();
  }
});
server.listen(8000, '127.0.0.1', () => console.log('http://127.0.0.1:8000/'));
