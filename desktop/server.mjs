import { execFile } from 'node:child_process';
import { readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const HOST = '127.0.0.1';
const PORT = 4317;
const DEFAULT_MODEL = 'gpt-6-luna';
const MAX_BODY_BYTES = 128 * 1024;
const MAX_MESSAGE_LENGTH = 4000;
const MAX_CONTEXT_MESSAGES = 8;
const docs = fileURLToPath(new URL('../docs/', import.meta.url));

const files = new Map([
  ['/', ['index.html', 'text/html; charset=utf-8']],
  ['/index.html', ['index.html', 'text/html; charset=utf-8']],
  ['/assets/neo.css', ['assets/neo.css', 'text/css; charset=utf-8']],
  ['/assets/neo.js', ['assets/neo.js', 'text/javascript; charset=utf-8']],
  ['/registerSW.js', ['registerSW.js', 'text/javascript; charset=utf-8']],
  ['/manifest.json', ['manifest.json', 'application/manifest+json']],
  ['/pwa-192x192.png', ['pwa-192x192.png', 'image/png']],
  ['/pwa-512x512.png', ['pwa-512x512.png', 'image/png']],
  ['/apple-touch-icon.png', ['apple-touch-icon.png', 'image/png']],
]);

function json(res, status, payload) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' });
  res.end(JSON.stringify(payload));
}

async function parseInput(req) {
  if (Number(req.headers['content-length']) > MAX_BODY_BYTES) return null;
  let length = 0;
  const chunks = [];
  for await (const chunk of req.iterator({ destroyOnReturn: false })) {
    length += chunk.length;
    if (length > MAX_BODY_BYTES) return null;
    chunks.push(chunk);
  }

  let body;
  try {
    body = JSON.parse(Buffer.concat(chunks).toString('utf8'));
  } catch {
    return null;
  }

  const input = body?.input;
  if (!Array.isArray(input) || input.length < 1 || input.length > MAX_CONTEXT_MESSAGES + 1) return null;
  if (input.at(-1)?.role !== 'user') return null;
  if (!input.every(item => ['user', 'assistant'].includes(item?.role) &&
      typeof item.content === 'string' && item.content.trim() && item.content.length <= MAX_MESSAGE_LENGTH)) return null;
  return input.map(({ role, content }) => ({ role, content: content.trim() }));
}

function upstreamError(status, code) {
  if (status === 401 || status === 403) return 'OpenAI kľúč nepovolil požiadavku. Skontrolujte kľúč a jeho oprávnenia.';
  if (status === 404) return 'Nastavený model nie je pre tento OpenAI projekt dostupný.';
  if (status === 429 && code === 'insufficient_quota') return 'OpenAI API nemá dostupný kredit alebo dosiahlo fakturačný limit.';
  if (status === 429) return 'OpenAI API dočasne obmedzilo počet požiadaviek. Skúste o chvíľu.';
  return 'OpenAI API teraz nedokončilo požiadavku. Skúste znova.';
}

export function createDesktopServer({
  apiKey = '',
  model = DEFAULT_MODEL,
  fetchResponse = fetch,
} = {}) {
  let busy = false;

  async function handle(req, res) {
    const authority = `${HOST}:${req.socket.localPort}`;
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'no-referrer');
    res.setHeader('Content-Security-Policy', "default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; frame-ancestors 'none'; form-action 'self'; base-uri 'none'");
    if (req.headers.host !== authority) return json(res, 403, { error: 'Povoľuje sa iba lokálna adresa JARVIS.' });

    const pathname = new URL(req.url, `http://${authority}`).pathname;
    if (pathname === '/api/chat') {
      if (req.method !== 'POST') return json(res, 405, { error: 'Použite POST.' });
      if (req.headers.origin !== `http://${authority}`) return json(res, 403, { error: 'Požiadavka musí prísť z lokálneho JARVIS.' });
      if (req.headers['content-type']?.split(';')[0].trim().toLowerCase() !== 'application/json') {
        return json(res, 415, { error: 'Očakáva sa application/json.' });
      }
      if (!apiKey) return json(res, 503, { error: 'Pri spustení JARVIS zadajte kľúč OpenAI API.' });
      if (busy) return json(res, 409, { error: 'JARVIS už spracúva inú otázku.' });

      busy = true;
      const requestAborted = new AbortController();
      res.once('close', () => requestAborted.abort());
      try {
        const input = await parseInput(req);
        if (!input) return json(res, 400, { error: 'Otázka alebo história má chybný formát alebo prekročila limit.' });
        const response = await fetchResponse('https://api.openai.com/v1/responses', {
          method: 'POST',
          redirect: 'error',
          signal: AbortSignal.any([AbortSignal.timeout(45000), requestAborted.signal]),
          headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
          body: JSON.stringify({
            model,
            instructions: 'Si JARVIS, osobný asistent. Odpovedaj po slovensky, vecne a zrozumiteľne. Nesľubuj vykonanie akcií na počítači, ku ktorým nemáš nástroje.',
            input,
            max_output_tokens: 1000,
            ...(model === DEFAULT_MODEL ? { reasoning: { effort: 'none' } } : {}),
            store: false,
          }),
        });
        const result = await response.json().catch(() => null);
        if (!response.ok) {
          return json(res, 502, { error: upstreamError(response.status, result?.error?.code) });
        }
        const reply = (result?.output ?? []).filter(item => item.type === 'message')
          .flatMap(item => item.content)
          .map(part => part.type === 'output_text' ? part.text : part.type === 'refusal' ? part.refusal : '')
          .filter(Boolean).join('\n').trim();
        if (!reply) return json(res, 502, { error: 'OpenAI nevygenerovalo text. Skúste stručnejšiu otázku.' });
        return json(res, 200, { reply, incomplete: result.status === 'incomplete' });
      } catch (error) {
        if (res.destroyed) return;
        const message = error.name === 'TimeoutError'
          ? 'Odpoveď trvala príliš dlho. Skúste znova.'
          : 'Spojenie s OpenAI sa nepodarilo. Skontrolujte internet a skúste znova.';
        return json(res, 502, { error: message });
      } finally {
        busy = false;
      }
    }

    const file = files.get(pathname);
    if (!file || !['GET', 'HEAD'].includes(req.method)) return json(res, 404, { error: 'Stránka sa nenašla.' });
    const [name, type] = file;
    let data = await readFile(resolve(docs, name));
    if (name === 'index.html') {
      const mode = apiKey ? 'api' : 'local';
      data = data.toString('utf8').replace('<html lang="sk">', `<html lang="sk" data-jarvis-desktop="${mode}">`);
    }
    res.writeHead(200, { 'Content-Type': type });
    res.end(req.method === 'HEAD' ? undefined : data);
  }

  return createServer({ headersTimeout: 10000, requestTimeout: 20000 }, (req, res) => {
    handle(req, res).catch(() => {
      if (!res.headersSent && !res.destroyed) json(res, 500, { error: 'Chyba lokálneho servera JARVIS.' });
      else res.destroy();
    });
  });
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const apiKey = process.env.OPENAI_API_KEY?.trim() || '';
  delete process.env.OPENAI_API_KEY;
  const model = process.env.OPENAI_MODEL?.trim() || DEFAULT_MODEL;
  const server = createDesktopServer({ apiKey, model });
  server.on('error', error => {
    console.error(error.code === 'EADDRINUSE'
      ? `Port ${PORT} už používa iný proces. Ak JARVIS už beží, otvorte http://${HOST}:${PORT}.`
      : 'JARVIS sa nepodarilo spustiť.');
    process.exitCode = 1;
  });
  server.listen(PORT, HOST, () => {
    const address = `http://${HOST}:${PORT}/`;
    console.log(`JARVIS 3.0 PC  |  ${address}`);
    console.log(apiKey ? `OpenAI API: ${model}` : 'Lokálny režim. API kľúč nebol zadaný.');
    if (process.platform === 'win32' && process.argv.includes('--open')) {
      execFile('rundll32.exe', ['url.dll,FileProtocolHandler', address], error => {
        if (error) console.log(`Otvorte prehliadač na adrese ${address}`);
      });
    }
  });
}
