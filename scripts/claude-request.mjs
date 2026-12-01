import { execFile } from 'node:child_process';
import { readFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';

// Helper for the claude-request skill (.claude/skills/claude-request/SKILL.md),
// which runs in Mason's cloud scheduled task when he sends a Claude request
// from a deal's ops page (docs/implementation-operations.md, "Tell Claude"):
//   node scripts/claude-request.mjs get <request number>              Mason's words and what the buyer wants, line by line
//   node scripts/claude-request.mjs answer <request number> <file | ->  answer it: {"done", "answer", "changes", "note"}
// In the cloud run the token is a network secret: the agent proxy adds it to
// requests for www.steermeright.com, so the run never sees it and this script
// sends none. Run anywhere else, it sends CLAUDE_REQUEST_TOKEN from the
// environment. CLAUDE_REQUEST_URL (default https://www.steermeright.com) picks
// the deployment. Plain Node, no packages, so the run needs no npm install.
// A cloud session reaches the internet only through the agent proxy, which is
// also what adds the secret, and Node's fetch ignores HTTPS_PROXY. So with a
// proxy set, curl (which honors it) makes the request.
const USAGE = 'Usage: node scripts/claude-request.mjs get <request number> | answer <request number> <answer.json | ->';

const proxied = environment => ['HTTPS_PROXY', 'https_proxy', 'HTTP_PROXY', 'http_proxy'].some(name => environment[name]);

// fetch's shape, over curl: resolves to a Response, rejects when curl can't connect.
export function curlFetch(url, { method = 'GET', headers = {}, body = null } = {}) {
  return new Promise((resolve, reject) => {
    const args = ['-sS', '--max-time', '30', '-X', method, '-w', '\n%{http_code}',
      ...Object.entries(headers).flatMap(([name, value]) => ['-H', `${name}: ${value}`]), ...(body == null ? [] : ['--data-binary', '@-']), url];
    const child = execFile('curl', args, { maxBuffer: 4 * 1024 * 1024 }, (error, stdout, stderr) => {
      if (error) return reject(new Error((stderr || error.message).trim()));
      const cut = stdout.lastIndexOf('\n');
      resolve(new Response(stdout.slice(0, cut), { status: Number(stdout.slice(cut + 1)) }));
    });
    child.stdin.end(body ?? undefined);
  });
}

async function readStdin() {
  const chunks = [];
  for await (const chunk of process.stdin) chunks.push(chunk);
  return Buffer.concat(chunks).toString('utf8');
}

// fetchImpl: for tests; by default curl behind a proxy, else fetch.
export async function main(argv = process.argv.slice(2), { environment = process.env, fetchImpl = null, readInput = readStdin, out = console.log } = {}) {
  const [command, number, file] = argv;
  const id = Number(String(number ?? '').replace(/^#/, ''));
  if (!['get', 'answer'].includes(command) || !Number.isSafeInteger(id) || id <= 0 || (command === 'answer' && !file)) throw new Error(USAGE);
  const base = (environment.CLAUDE_REQUEST_URL?.trim() || 'https://www.steermeright.com').replace(/\/+$/, '');
  const token = environment.CLAUDE_REQUEST_TOKEN?.trim();
  const headers = token ? { Authorization: `Bearer ${token}` } : {};
  const send = fetchImpl ?? (proxied(environment) ? curlFetch : fetch);
  let url = `${base}/api/claude-request?id=${id}`;
  let init = { headers };
  if (command === 'answer') {
    const text = file === '-' ? await readInput() : await readFile(file, 'utf8');
    let answer;
    try { answer = JSON.parse(text); } catch { throw new Error('The answer must be JSON: {"done": true, "answer": "…", "changes": {…}, "note": "…"}'); }
    url = `${base}/api/claude-request`;
    init = { method: 'POST', headers: { ...headers, 'Content-Type': 'application/json' }, body: JSON.stringify({ ...answer, id }) };
  }
  let response;
  try {
    response = await send(url, init);
  } catch (error) {
    throw new Error(`Couldn't reach ${new URL(base).host}: ${error.cause?.message ?? error.message}. Stop: the request stays open on Mason's page.`);
  }
  const body = await response.text();
  let parsed = null;
  try { parsed = JSON.parse(body); } catch { /* not JSON */ }
  if (!response.ok) {
    if (response.status === 401) throw new Error('401: the token is missing or wrong. In the cloud run, the environment\'s network secret for www.steermeright.com must hold CLAUDE_REQUEST_TOKEN.');
    throw new Error(`${response.status}: ${parsed?.message ?? body.slice(0, 500)}`);
  }
  out(JSON.stringify(parsed, null, 2));
  return parsed;
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  main().catch(error => {
    console.error(error.message);
    process.exitCode = 1;
  });
}
