import { execFile } from 'node:child_process';
import { readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { fileURLToPath, pathToFileURL } from 'node:url';

const HOST = '127.0.0.1';
const PORT = 4317;
const assets = new Map([
  ['/assets/neo.css', ['../docs/assets/neo.css', 'text/css; charset=utf-8']],
  ['/assets/neo.js', ['../docs/assets/neo.js', 'text/javascript; charset=utf-8']],
  ['/desktop.css', ['./workspace.css', 'text/css; charset=utf-8']],
  ['/desktop.js', ['./workspace.js', 'text/javascript; charset=utf-8']],
  ['/audit-bridge.mjs', ['./audit-bridge.mjs', 'text/javascript; charset=utf-8']],
  ['/audit-data.mjs', ['./audit-data.mjs', 'text/javascript; charset=utf-8']],
  ['/pwa-192x192.png', ['../docs/pwa-192x192.png', 'image/png']],
  ['/pwa-512x512.png', ['../docs/pwa-512x512.png', 'image/png']],
  ['/apple-touch-icon.png', ['../docs/apple-touch-icon.png', 'image/png']],
]);

async function read(path, encoding) {
  return readFile(new URL(path, import.meta.url), encoding);
}

export async function createDesktopServer() {
  const [base, workspace, voice] = await Promise.all([
    read('../docs/index.html', 'utf8'),
    read('./workspace.html', 'utf8'),
    read('./voice.html', 'utf8'),
  ]);
  const html = base
    .replace('<html lang="sk">', '<html lang="sk" data-jarvis-desktop>')
    .replaceAll('<small>OSOBNÁ INTELIGENCIA</small>', '<small>PRACOVNÝ ASISTENT</small>')
    .replace('<link rel="manifest" href="./manifest.json">', '<link rel="stylesheet" href="/desktop.css">')
    .replace('<section id="home"', () => workspace + '<section id="home"')
    .replace(/<section id="voice"[\s\S]*?<\/section>/, () => voice)
    .replace('<script src="./registerSW.js" defer></script>', '<script src="/desktop.js" defer></script><script type="module" src="/audit-bridge.mjs"></script>');

  return createServer(async (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'no-referrer');
    res.setHeader('Content-Security-Policy', "default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src 'none'; frame-ancestors 'none'; form-action 'self'; base-uri 'none'");
    if (req.headers.host !== `${HOST}:${req.socket.localPort}`) {
      res.writeHead(403).end();
      return;
    }
    if (!['GET', 'HEAD'].includes(req.method)) {
      res.writeHead(405, { Allow: 'GET, HEAD' }).end();
      return;
    }

    try {
      const pathname = new URL(req.url, `http://${HOST}`).pathname;
      const isIndex = pathname === '/' || pathname === '/index.html';
      const asset = assets.get(pathname);
      if (!isIndex && !asset) {
        res.writeHead(404).end();
        return;
      }
      const data = isIndex ? html : await read(asset[0]);
      const type = isIndex ? 'text/html; charset=utf-8' : asset[1];
      res.writeHead(200, { 'Content-Type': type }).end(req.method === 'HEAD' ? undefined : data);
    } catch {
      res.writeHead(500).end('Súbor JARVIS sa nepodarilo načítať.');
    }
  });
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const server = await createDesktopServer();
  const address = `http://${HOST}:${PORT}/`;
  server.on('error', error => {
    console.error(error.code === 'EADDRINUSE'
      ? `Port ${PORT} už používa iný proces. Ak JARVIS už beží, otvorte ${address}`
      : 'JARVIS sa nepodarilo spustiť.');
    process.exitCode = 1;
  });
  server.listen(PORT, HOST, () => {
    console.log(`JARVIS 3.0 PC  |  ${address}`);
    if (process.platform === 'win32' && process.argv.includes('--open')) {
      execFile('rundll32.exe', ['url.dll,FileProtocolHandler', address], error => {
        if (error) console.log(`Otvorte prehliadač na adrese ${address}`);
      });
    }
  });
}
