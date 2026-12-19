// scripts/conformance.mjs, the scenario toolbox-dev runs with every client,
// run here against the fake Help over HTTP.

import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { root } from './contract.js';
import { FakeHelp, SECRET_KEY, SITE_NAME } from './fake-help.js';

/** Runs the scenario against fake: its exit code, stdout and stderr. */
async function conformance(fake: FakeHelp, env: Record<string, string> = {}) {
  const server = createServer(async (req, res) => {
    const chunks: Buffer[] = [];
    for await (const chunk of req) chunks.push(chunk as Buffer);

    const headers: Record<string, string> = {};
    for (const [name, value] of Object.entries(req.headers)) {
      // As a fetch in Node sends them: the client's own spelling.
      const spelled = ['Authorization', 'Accept-Language', 'Help-Member', 'Content-Type', 'Origin'].find(
        (h) => h.toLowerCase() === name,
      );
      if (typeof value === 'string') headers[spelled ?? name] = value;
    }

    const body = chunks.length > 0 ? Buffer.concat(chunks).toString('utf8') : undefined;
    const init: RequestInit = { method: req.method ?? 'GET', headers };
    if (body !== undefined) init.body = body;

    const answer = await fake.fetch(`http://help.test${req.url}`, init);
    res.writeHead(answer.status, Object.fromEntries(answer.headers));
    res.end(await answer.text());
  });

  await new Promise<void>((done) => server.listen(0, '127.0.0.1', done));
  const { port } = server.address() as AddressInfo;

  try {
    const child = spawn(process.execPath, [fileURLToPath(new URL('scripts/conformance.mjs', root))], {
      env: {
        ...process.env,
        HELP_API: `http://127.0.0.1:${port}/api/v1`,
        HELP_KEY: SECRET_KEY,
        HELP_SESSION: fake.sessionFor('conformance@example.com'),
        HELP_TITLE: 'A question of the JS client',
        ...env,
      },
    });

    let stdout = '';
    let stderr = '';
    child.stdout.on('data', (d) => {
      stdout += d;
    });
    child.stderr.on('data', (d) => {
      stderr += d;
    });

    const code = await new Promise<number | null>((done) => child.on('close', done));
    return { code, stdout, stderr };
  } finally {
    server.close();
  }
}

test('the conformance scenario prints its one line of JSON', async () => {
  const fake = new FakeHelp();
  const { code, stdout, stderr } = await conformance(fake);

  assert.equal(code, 0, stderr);
  assert.equal(stdout.trim().split('\n').length, 1);
  // The keys in the order of the spec, as the Go and PHP clients print them.
  assert.equal(
    stdout,
    `${JSON.stringify({
      client: 'js',
      site: SITE_NAME,
      solved: '2-hoe-plak-ik-een-lekke-band',
      accepted: true,
      private: true,
      mine: true,
      hidden: 'not_found',
      invalid: 'Non è tutto giusto; vedi ogni campo.',
      bad_key: 'bad_key',
    })}\n`,
  );
  assert.deepEqual(fake.problems, []);

  // No Origin from Node: the secret key is not refused as from a browser.
  assert.ok(fake.sent.every((s) => s.headers.Origin === undefined));
  const solved = fake.sent.find((s) => s.url.pathname.endsWith('/questions/2'));
  assert.equal(solved?.url.searchParams.get('count'), '0');
});

test('the conformance scenario fails with exit 1 and nothing on stdout', async () => {
  const fake = new FakeHelp();
  const { code, stdout, stderr } = await conformance(fake, { HELP_SESSION: 'hs_gone' });

  assert.equal(code, 1);
  assert.equal(stdout, '');
  assert.match(stderr, /conformance js/);
});
