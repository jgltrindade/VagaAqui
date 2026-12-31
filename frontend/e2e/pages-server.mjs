// Imita o GitHub Pages para os testes: o site fica em /VagaAqui/ e um caminho sem arquivo devolve o
// 404.html (cópia do index.html) com status 404, a partir do qual o Angular abre a rota.
import { createReadStream, existsSync, statSync } from 'node:fs';
import { createServer } from 'node:http';
import { extname, join, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(fileURLToPath(new URL('../dist/demo/browser', import.meta.url)));
const base = '/VagaAqui/';
const port = Number(process.env.PORT ?? 4321);
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.jpg': 'image/jpeg' };

if (!existsSync(join(root, 'index.html'))) {
  console.error('Execute "npm run build:demo" antes dos testes.');
  process.exit(1);
}

createServer((request, response) => {
  const { pathname } = new URL(request.url, 'http://localhost');
  if (!pathname.startsWith(base)) {
    response.writeHead(404).end();
    return;
  }
  const file = join(root, decodeURIComponent(pathname.slice(base.length)) || 'index.html');
  const found = file.startsWith(root + sep) && existsSync(file) && statSync(file).isFile();
  const target = found ? file : join(root, 'index.html');
  response.writeHead(found ? 200 : 404, { 'Content-Type': types[extname(target)] ?? 'application/octet-stream' });
  createReadStream(target).pipe(response);
}).listen(port, '127.0.0.1');
