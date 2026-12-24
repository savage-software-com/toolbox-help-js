import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { test } from 'node:test';

import { DEFAULT_BASE_URL, ERROR_CODES, Help, MEMBER_HEADER, VERSION } from '../src/index.js';
import { checkAnswer, checkRequest, contract, match, operations, resolve, root } from './contract.js';

/** The client's method for each operation of the contract; getImage is for an <img>, not for the client. */
const methods = {
  getSite: 'site',
  listQuestions: 'questions',
  askQuestion: 'ask',
  getQuestion: 'question',
  answerQuestion: 'answer',
  toggleSameQuestion: 'toggleSame',
  toggleFollow: 'toggleFollow',
  acceptAnswer: 'accept',
  report: 'report',
  toggleHelpful: 'toggleHelpful',
  requestCode: 'requestCode',
  createSession: 'signIn',
  endSession: 'signOut',
  getMe: 'me',
  updateMe: 'setName',
  uploadImage: 'uploadImage',
} as const satisfies Record<string, keyof Help>;

// Help's repository next to this one: HELP_REPO, or ../help.
const help = process.env.HELP_REPO ?? new URL('../help/', root).pathname;
const upstream = `${help.replace(/\/$/, '')}/api/openapi.json`;

test('openapi.json is Help own, byte for byte', { skip: !existsSync(upstream) && `no ${upstream}` }, () => {
  const ours = readFileSync(new URL('openapi.json', root));
  assert.ok(ours.equals(readFileSync(upstream)), `openapi.json differs from ${upstream}: npm run sync -- ${help}`);
});

test('every operation of the contract has a method of Help', () => {
  const ids = operations()
    .map((o) => o.operation.operationId)
    .filter((id) => id !== 'getImage');
  assert.deepEqual(ids.sort(), Object.keys(methods).sort());

  for (const id of ids) {
    const name = methods[id as keyof typeof methods];
    assert.equal(typeof Help.prototype[name], 'function', `${id}: no method ${name}`);
  }
});

test('the error codes are those of openapi.json', () => {
  const error = resolve(contract.components.schemas.Problem)?.properties?.error;
  assert.deepEqual([...ERROR_CODES], error?.enum);
  for (const code of ERROR_CODES) assert.ok(error?.description?.includes(code), `${code} is not described`);
});

test('the languages, the member header and the address are those of openapi.json', () => {
  for (const { operation } of operations()) {
    if (operation.operationId === 'getImage') continue;
    const lang = operation.parameters?.find((p) => p.name === 'lang');
    // Any language of the team, such as da; Help's own messages in LANGUAGES.
    assert.equal(lang?.schema?.enum, undefined, `${operation.operationId}: lang`);
    assert.equal(lang?.schema?.pattern, '^[a-z]{2,3}$', `${operation.operationId}: lang`);
  }

  const headers = new Set(
    operations().flatMap((o) => (o.operation.parameters ?? []).filter((p) => p.in === 'header').map((p) => p.name)),
  );
  assert.deepEqual([...headers], [MEMBER_HEADER]);

  assert.equal(contract.servers[0]?.url, DEFAULT_BASE_URL);
});

test('the version is that of package.json', () => {
  const pkg = JSON.parse(readFileSync(new URL('package.json', root), 'utf8')) as { version: string };
  assert.equal(VERSION, pkg.version);
});

test('the paths of the contract are matched with their parameters', () => {
  assert.deepEqual(match('POST', '/questions/12/answers/ans_1/helpful')?.params, { number: '12', id: 'ans_1' });
  assert.equal(match('GET', '/questions/12')?.path, '/questions/{number}');
  assert.equal(match('PATCH', '/questions/12'), undefined);
});

test('the check of the contract finds what does not hold to it', () => {
  const url = new URL('http://x/questions?sort=hot&page=0&lang=Deutsch&extra=1');
  const problems = checkRequest('GET', url, {}, undefined);
  assert.equal(problems.length, 5, problems.join('\n'));

  const site = checkRequest(
    'GET',
    new URL('http://x/site'),
    { Authorization: 'Bearer help_pk_x', 'Help-Member': 's' },
    undefined,
  );
  assert.equal(site.length, 1, site.join('\n'));

  const ask = checkRequest(
    'POST',
    new URL('http://x/questions'),
    { Authorization: 'Bearer help_pk_x', 'Content-Type': 'application/json' },
    JSON.stringify({ title: 'Kort', body: '', extra: 1 }),
  );
  assert.equal(ask.length, 4, ask.join('\n'));

  const lenient = checkRequest(
    'POST',
    new URL('http://x/questions'),
    { Authorization: 'Bearer help_pk_x', 'Content-Type': 'application/json', 'Help-Member': 's' },
    JSON.stringify({ title: 'Kort', body: '' }),
    { limits: false },
  );
  assert.deepEqual(lenient, []);

  const image = checkRequest(
    'POST',
    new URL('http://x/images'),
    { Authorization: 'Bearer help_pk_x', 'Content-Type': 'text/plain', 'Help-Member': 's' },
    'x',
  );
  assert.equal(image.length, 1, image.join('\n'));

  const answer = JSON.stringify({ number: 1, title: 'x', public: 'yes' });
  assert.ok(checkAnswer('GET', '/questions/1', 200, 'application/json', answer).length > 5);
  assert.equal(checkAnswer('GET', '/site', 418, 'application/json', '{}').length, 1);
  assert.deepEqual(checkAnswer('DELETE', '/members/session', 204, null, ''), []);
});

test('the README installs this version, and the script a page loads is the built one', () => {
  const readme = readFileSync(new URL('README.md', root), 'utf8');
  const versions = [...readme.matchAll(/toolbox-help-js[#@]v([\d.]+)/g)].map(([, version]) => version);
  assert.deepEqual(versions, [VERSION, VERSION]);

  const script = readFileSync(new URL('dist/help-components.js', root), 'utf8');
  assert.ok(script.includes(`toolbox-help ${VERSION} `));
});
