import assert from 'node:assert/strict';
import { afterEach, test } from 'node:test';

import {
  DEFAULT_BASE_URL,
  type ErrorCode,
  Help,
  HelpError,
  isHelpError,
  isSignedOut,
  type Language,
  MEMBER_HEADER,
  VISITOR_HEADER,
} from '../src/index.js';
import { BASE, FakeHelp, ORIGINS, PUBLIC_KEY, SECRET_KEY, SITE_NAME } from './fake-help.js';

let fake: FakeHelp;

function client(options: { key?: string; language?: Language; session?: string } = {}) {
  fake = new FakeHelp();
  return new Help({
    key: options.key ?? PUBLIC_KEY,
    baseUrl: `${BASE}/`,
    fetch: fake.fetch,
    ...(options.language ? { language: options.language } : {}),
    ...(options.session ? { session: options.session } : {}),
  });
}

// Every request the tests send, and every answer they get, holds to openapi.json.
afterEach(() => {
  assert.deepEqual(fake?.problems ?? [], [], (fake?.problems ?? []).join('\n'));
});

/** Whether err is a HelpError with status and code. */
function refusal(status: number, code: ErrorCode) {
  return (err: unknown) => {
    assert.ok(err instanceof HelpError, `not a HelpError: ${String(err)}`);
    assert.equal(err.status, status);
    assert.equal(err.code, code);
    assert.ok(err.message.length > 0);
    return true;
  };
}

test('site: the Help, with the key and in the language asked', async () => {
  const help = client({ language: 'en' });

  const site = await help.site();
  assert.equal(site.name, SITE_NAME);
  assert.equal(site.categories[0]?.name, 'Repair');
  assert.equal(site.tags[0]?.slug, 'tyres');

  const sent = fake.sent[0];
  assert.equal(sent?.method, 'GET');
  assert.equal(sent?.url.origin + sent?.url.pathname, `${BASE}/site`);
  assert.equal(sent?.headers.Authorization, `Bearer ${PUBLIC_KEY}`);
  assert.equal(sent?.url.searchParams.get('lang'), 'en');
  assert.equal(sent?.headers['Accept-Language'], 'en');
  assert.equal(sent?.headers[MEMBER_HEADER], undefined);
});

test('the visitor of a call goes with a secret key only', async () => {
  const visitor = '203.0.113.7';

  await client({ key: SECRET_KEY }).site({ visitor });
  assert.equal(fake.sent[0]?.headers[VISITOR_HEADER], visitor);

  await client({ key: SECRET_KEY }).site();
  assert.equal(fake.sent[0]?.headers[VISITOR_HEADER], undefined);

  await client({ key: PUBLIC_KEY }).site({ visitor });
  assert.equal(fake.sent[0]?.headers[VISITOR_HEADER], undefined);
});

test('the language of a call goes over the client own; without one, none is sent', async () => {
  const help = client({ language: 'en' });
  assert.equal((await help.site({ language: 'it' })).categories[0]?.name, 'Riparazione');
  assert.equal(fake.sent[0]?.url.searchParams.get('lang'), 'it');
  assert.equal(fake.sent[0]?.headers['Accept-Language'], 'it');

  const plain = client();
  assert.equal((await plain.site()).categories[0]?.name, 'Reparatie');
  assert.equal(fake.sent[0]?.url.search, '');
  assert.equal(fake.sent[0]?.headers['Accept-Language'], undefined);
});

test('questions: the query of sort, q, category, tag, page and mine; pinned apart', async () => {
  const help = client();

  const first = await help.questions();
  assert.equal(fake.sent[0]?.url.search, '');
  assert.deepEqual(
    first.pinned.map((q) => q.number),
    [1],
  );
  assert.deepEqual(
    first.questions.map((q) => q.number),
    [3, 2],
  );
  assert.equal(first.page, 1);
  assert.equal(first.more, false);

  const found = await help.questions({ sort: 'popular', query: 'band', category: 'repair', tag: 'tyres', page: 1 });
  assert.deepEqual(Object.fromEntries(fake.sent[1]?.url.searchParams ?? []), {
    sort: 'popular',
    q: 'band',
    category: 'repair',
    tag: 'tyres',
    page: '1',
  });
  assert.deepEqual(
    found.questions.map((q) => q.ref),
    ['2-hoe-plak-ik-een-lekke-band'],
  );
  assert.deepEqual(found.pinned, []);

  await assert.rejects(help.questions({ mine: true }), refusal(0, 'sign_in'));
  assert.equal(fake.sent.length, 2, 'mine without a session is not sent');

  const bo = fake.sessionFor('bo@example.com');
  const mine = await help.questions({ mine: true }, { session: bo });
  assert.deepEqual(mine.questions.map((q) => q.number).sort(), [3, 4]);
  assert.ok(mine.questions.every((q) => q.mine));
  assert.equal(fake.sent[2]?.url.searchParams.get('mine'), '1');
  assert.equal(fake.sent[2]?.headers[MEMBER_HEADER], bo);
});

test('question: answers, count, and the session where it goes', async () => {
  const help = client();
  const q = await help.question(2, { answers: 'newest', count: false });
  assert.equal(q.title, 'Hoe plak ik een lekke band?');
  assert.equal(q.replies[0]?.accepted, true);
  assert.match(q.html, /^<p>Mijn achterband/);
  assert.deepEqual(q.can, { answer: false, accept: false, mark: false });
  assert.deepEqual(Object.fromEntries(fake.sent[0]?.url.searchParams ?? []), { answers: 'newest', count: '0' });

  const anna = help.withSession(fake.sessionFor('anna@example.com'));
  const own = await anna.question(2);
  assert.deepEqual(own.can, { answer: true, accept: true, mark: true });
  assert.equal(own.replies[0]?.helpful_by_me, true);
  assert.equal(fake.sent[1]?.url.search, '');
  assert.ok(fake.sent[1]?.headers[MEMBER_HEADER]);

  await assert.rejects(help.question(4), refusal(404, 'not_found'));
  await assert.rejects(help.question(0), TypeError);
});

test('sign in with a code, choose a name, ask, and sign out', async () => {
  const help = client({ language: 'en' });

  const message = await help.requestCode('femke@example.com');
  assert.equal(message, 'If this address is right, a code is in your mail. It works for a quarter of an hour.');
  assert.deepEqual(fake.sent[0]?.body, { email: 'femke@example.com' });

  await assert.rejects(help.signIn('femke@example.com', '000000'), (err: unknown) => {
    refusal(422, 'code')(err);
    assert.ok((err as HelpError).fields.code);
    return true;
  });

  const code = fake.lastCode('femke@example.com');
  assert.ok(code);
  const signed = await help.signIn('femke@example.com', code);
  assert.equal(signed.new, true);
  assert.deepEqual(signed.member, { name: 'femke', email: 'femke@example.com' });
  assert.equal(fake.sent.at(-1)?.headers[MEMBER_HEADER], undefined);

  const femke = help.withSession(signed.session);
  assert.deepEqual(await femke.setName('Femke Visser'), { name: 'Femke Visser', email: 'femke@example.com' });
  assert.deepEqual(fake.sent.at(-1)?.body, { name: 'Femke Visser' });
  assert.equal((await femke.me()).name, 'Femke Visser');

  const asked = await femke.ask({
    title: 'How do I adjust my brakes?',
    body: 'They squeak.',
    category: 'repair',
    tags: ['brakes'],
  });
  assert.equal(asked.public, false);
  assert.equal(asked.mine, true);
  assert.equal(asked.author, 'Femke Visser');
  assert.deepEqual(fake.sent.at(-1)?.body, {
    title: 'How do I adjust my brakes?',
    body: 'They squeak.',
    category: 'repair',
    tags: ['brakes'],
  });

  // Private: only its asker sees it.
  await assert.rejects(help.question(asked.number), refusal(404, 'not_found'));
  assert.equal((await femke.question(asked.number)).can.answer, true);

  await femke.signOut();
  assert.equal(fake.sent.at(-1)?.method, 'DELETE');
  await assert.rejects(femke.me(), (err: unknown) => {
    refusal(401, 'signed_out')(err);
    assert.ok(isSignedOut(err));
    return true;
  });
});

test('answer, the marks, accept and report', async () => {
  const help = client({ session: '' });
  const anna = help.withSession(fake.sessionFor('anna@example.com'));
  const bo = help.withSession(fake.sessionFor('bo@example.com'));

  const answered = await bo.answer(2, 'Of vraag het in de winkel.');
  assert.match(answered.id, /^ans_/);
  assert.deepEqual(fake.sent.at(-1)?.body, { body: 'Of vraag het in de winkel.' });

  assert.equal(await bo.toggleSame(2), true);
  assert.equal(await bo.toggleSame(2), false);
  assert.equal(await bo.toggleFollow(2), true);
  assert.equal(await bo.toggleHelpful(2, 'ans_b'), true);
  assert.equal(fake.sent.at(-1)?.url.pathname, '/api/v1/questions/2/answers/ans_b/helpful');
  assert.equal(fake.sent.at(-1)?.body, undefined);

  await assert.rejects(bo.accept(2, answered.id), refusal(403, 'forbidden'));
  assert.equal(await anna.accept(2, answered.id), true);
  assert.deepEqual(fake.sent.at(-1)?.body, { answer: answered.id });
  assert.equal(await anna.accept(2, answered.id), false);

  await bo.report(2, '', 'Spam.');
  assert.deepEqual(fake.sent.at(-1)?.body, { reason: 'Spam.' });
  await bo.report(2, 'ans_a', 'Rude.');
  assert.deepEqual(fake.sent.at(-1)?.body, { answer: 'ans_a', reason: 'Rude.' });
  assert.deepEqual(
    fake.reports.map((r) => r.answer),
    ['', 'ans_a'],
  );

  // Private, and someone else's.
  await assert.rejects(anna.answer(4, 'x'), refusal(404, 'not_found'));
  assert.match((await bo.answer(4, 'Het is de trapas.')).id, /^ans_/);
  await assert.rejects(anna.toggleHelpful(2, 'ans_none'), refusal(404, 'not_found'));
});

test('a call that needs a member is not sent without a session', async () => {
  const help = client();
  const calls: Array<[string, () => Promise<unknown>]> = [
    ['ask', () => help.ask({ title: 'A question of ten', body: 'x' })],
    ['answer', () => help.answer(2, 'x')],
    ['toggleSame', () => help.toggleSame(2)],
    ['toggleFollow', () => help.toggleFollow(2)],
    ['accept', () => help.accept(2, 'ans_a')],
    ['toggleHelpful', () => help.toggleHelpful(2, 'ans_a')],
    ['report', () => help.report(2, '', 'x')],
    ['signOut', () => help.signOut()],
    ['me', () => help.me()],
    ['setName', () => help.setName('Femke')],
    ['uploadImage', () => help.uploadImage('a.png', 'image/png', new Uint8Array([1]))],
  ];
  for (const [name, call] of calls) {
    await assert.rejects(call(), (err: unknown) => {
      refusal(0, 'sign_in')(err);
      assert.ok(isSignedOut(err), name);
      return true;
    });
  }
  assert.deepEqual(fake.sent, []);
});

test('invalid: per field what is wrong, in the language asked', async () => {
  const help = client({ session: '' });
  const anna = help.withSession(fake.sessionFor('anna@example.com'));

  await assert.rejects(anna.ask({ title: 'Corta', body: '' }, { language: 'it' }), (err: unknown) => {
    refusal(422, 'invalid')(err);
    const e = err as HelpError;
    assert.equal(e.message, 'Non è tutto giusto; vedi ogni campo.');
    assert.deepEqual(e.fields, {
      title: 'Almeno 10 caratteri: fai la tua domanda in una frase.',
      body: 'Compila questo campo.',
    });
    assert.deepEqual(e.toProblem(), { error: 'invalid', message: e.message, fields: { ...e.fields } });
    return true;
  });

  await assert.rejects(help.requestCode('nope'), refusal(422, 'invalid'));
  await assert.rejects(anna.setName('  '), refusal(422, 'invalid'));
});

test('uploadImage: the image itself as the body, its name in the query', async () => {
  const anna = client({ session: '' }).withSession(fake.sessionFor('anna@example.com'));

  const image = await anna.uploadImage('band.png', 'image/png', new Uint8Array([137, 80, 78, 71]));
  assert.equal(image.markdown, `![band.png](image:${image.id})`);
  const sent = fake.sent.at(-1);
  assert.equal(sent?.headers['Content-Type'], 'image/png');
  assert.equal(sent?.url.searchParams.get('name'), 'band.png');
  assert.equal(sent?.body, '(4 bytes)');

  const blob = await anna.uploadImage('', '', new Blob([new Uint8Array([1, 2])], { type: 'image/webp' }));
  assert.equal(fake.sent.at(-1)?.headers['Content-Type'], 'image/webp');
  assert.equal(fake.sent.at(-1)?.url.searchParams.get('name'), null);
  assert.equal(blob.name, 'image');

  await assert.rejects(anna.uploadImage('a', '', new Uint8Array([1])), TypeError);
});

test('members_limit: no new members over the package', async () => {
  const help = client();
  fake.membersLimit = 2;
  await help.requestCode('new@example.com');
  await assert.rejects(
    help.signIn('new@example.com', fake.lastCode('new@example.com') ?? ''),
    refusal(403, 'members_limit'),
  );
});

test('too_many: says when to try again', async () => {
  const help = client();
  for (let i = 0; i < 5; i++) await help.requestCode('femke@example.com');
  await assert.rejects(help.requestCode('femke@example.com'), (err: unknown) => {
    refusal(429, 'too_many')(err);
    assert.equal((err as HelpError).retryAfter, 3600);
    return true;
  });
});

test('bad_key: a wrong key is 401; secret_in_browser and origin by where a request comes from', async () => {
  await assert.rejects(client({ key: 'help_pk_wrong' }).site(), refusal(401, 'bad_key'));

  // A fetch that sends the Origin of a browser, as a page would.
  const from = (origin: string, key: string) => {
    fake = new FakeHelp();
    const browser = ((input: string, init: RequestInit) =>
      fake.fetch(input, {
        ...init,
        headers: { ...(init.headers as Record<string, string>), Origin: origin },
      })) as typeof fetch;
    return new Help({ key, baseUrl: BASE, fetch: browser });
  };

  await assert.rejects(from(ORIGINS[0] ?? '', SECRET_KEY).site(), refusal(403, 'secret_in_browser'));
  await assert.rejects(from('https://elsewhere.example', PUBLIC_KEY).site(), refusal(403, 'origin'));
  assert.equal((await from(ORIGINS[0] ?? '', PUBLIC_KEY).site()).name, SITE_NAME);
});

// The refusals a fake cannot bring about by itself: a team that stopped,
// Help in trouble.
for (const [status, code] of [
  [403, 'ended'],
  [400, 'bad_json'],
  [413, 'too_large'],
  [400, 'bad_image'],
  [500, 'server_error'],
] as const) {
  test(`${code}: ${status}`, async () => {
    const help = client();
    fake.forced.push({ status, problem: { error: code, message: `${code}.` } });
    const call =
      code === 'too_large' || code === 'bad_image'
        ? help.withSession(fake.sessionFor('anna@example.com')).uploadImage('a.png', 'image/png', new Uint8Array([1]))
        : status === 400
          ? help.requestCode('a@example.com')
          : help.site();
    await assert.rejects(call, refusal(status, code));
    assert.ok(isHelpError(await call.catch((e: unknown) => e), code));
  });
}

test('an answer that is no problem of the API is a HelpError without code', async () => {
  const help = new Help({
    key: PUBLIC_KEY,
    fetch: (async () => new Response('Bad Gateway', { status: 502 })) as typeof fetch,
  });
  await assert.rejects(help.site(), (err: unknown) => {
    assert.ok(err instanceof HelpError);
    assert.equal(err.status, 502);
    assert.equal(err.code, '');
    assert.equal(err.message, 'Bad Gateway');
    assert.equal(isHelpError(err), true);
    assert.equal(isHelpError(err, 'server_error'), false);
    assert.equal(isSignedOut(err), false);
    return true;
  });
});

test('the default address, and a client needs a key of Help', async () => {
  let url = '';
  const help = new Help({
    key: PUBLIC_KEY,
    fetch: (async (input: string) => {
      url = input;
      return new Response(JSON.stringify({ questions: [], pinned: [], page: 1, more: false }), { status: 200 });
    }) as unknown as typeof fetch,
  });
  await help.questions({ query: 'lekke band' });
  assert.equal(url, `${DEFAULT_BASE_URL}/questions?q=lekke+band`);
  assert.equal(help.secret, false);
  assert.equal(new Help({ key: SECRET_KEY }).secret, true);

  assert.throws(() => new Help({ key: '' }), TypeError);
  assert.throws(() => new Help({ key: 'agenda_pk_test' }), TypeError);
});

test('a secret key in a browser is refused before it leaves', () => {
  const global = globalThis as { document?: unknown };
  global.document = {};
  try {
    assert.throws(() => new Help({ key: SECRET_KEY }), /never in a browser/);
    assert.doesNotThrow(() => new Help({ key: PUBLIC_KEY }));
  } finally {
    delete global.document;
  }
});
