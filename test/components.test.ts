// The web components without a browser: their views as trees and as HTML,
// the links, the session in sessionStorage, and the script that registers
// them.

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { runInNewContext } from 'node:vm';

import { COMPONENTS, defineHelpComponents, EVENTS } from '../src/components.js';
import type { Question, QuestionList, QuestionSummary } from '../src/index.js';
import {
  askedView,
  askView,
  findAll,
  h,
  languageOf,
  linkFor,
  listStatus,
  listView,
  loadSession,
  questionNumber,
  questionView,
  raw,
  type SessionStore,
  saveSession,
  searchView,
  signInView,
  storageKey,
  textOf,
  toHTML,
  type VNode,
  WORDS,
  wordsLanguageOf,
} from '../src/views.js';
import { root } from './contract.js';

const nl = WORDS.nl;
const noop = () => {};

function summary(number: number, more: Partial<QuestionSummary> = {}): QuestionSummary {
  return {
    number,
    ref: `${number}-een-vraag`,
    title: `Vraag ${number}`,
    excerpt: 'Het begin.',
    language: 'nl',
    tags: [],
    author: 'Anna',
    by_team: false,
    public: true,
    pinned: false,
    solved: false,
    answers: 0,
    same_question: 0,
    views: 0,
    mine: false,
    indexable: false,
    created_at: '2026-12-01T09:00:00Z',
    activity_at: '2026-12-02T09:00:00Z',
    ...more,
  };
}

function question(more: Partial<Question> = {}): Question {
  return {
    ...summary(2, { solved: true, answers: 2 }),
    body: 'Hoe?',
    html: '<p>Hoe <em>plak</em> ik?</p>',
    images: [],
    replies: [
      {
        id: 'ans_b',
        author: 'Spaak',
        by_team: true,
        body: 'Zo.',
        html: '<p>Zo.</p>',
        accepted: true,
        helpful: 2,
        mine: false,
        helpful_by_me: true,
        created_at: '2026-12-01T10:00:00Z',
      },
      {
        id: 'ans_a',
        author: 'Bo',
        by_team: false,
        body: 'Anders.',
        html: '<p>Anders.</p>',
        accepted: false,
        helpful: 0,
        mine: true,
        helpful_by_me: false,
        created_at: '2026-12-01T11:00:00Z',
      },
    ],
    marks: { same_question: false, follows: true },
    can: { answer: true, accept: false, mark: true },
    ...more,
  };
}

const byAttr = (node: VNode, name: string, value?: string) =>
  findAll(node, (n) => name in n.attrs && (value === undefined || n.attrs[name] === value));
const byTag = (node: VNode, tag: string) => findAll(node, (n) => n.tag === tag);

test('the words are there in every language, the same ones', () => {
  const keys = Object.keys(WORDS.nl).sort();
  for (const lang of ['en', 'it'] as const) {
    assert.deepEqual(Object.keys(WORDS[lang]).sort(), keys, lang);
    for (const [key, text] of Object.entries(WORDS[lang])) {
      assert.ok(text.length > 0, `${lang}.${key}`);
      assert.equal(
        (text.match(/%[sd]/g) ?? []).join(),
        (WORDS.nl[key as keyof typeof WORDS.nl].match(/%[sd]/g) ?? []).join(),
        `${lang}.${key}`,
      );
    }
  }
});

test('h and toHTML: text is text, only raw HTML is HTML', () => {
  const node = h('p', { class: 'x', hidden: true, title: false, 'data-n': 3, onclick: noop }, '<b>', 1, null, [
    h('br'),
  ]);
  assert.equal(toHTML(node), '<p class="x" hidden data-n="3">&lt;b&gt;1<br></p>');
  assert.equal(typeof node.on.click, 'function');
  assert.equal(
    toHTML(raw('div', { class: 't' }, '<p>Help <em>wrote</em> this</p>')),
    '<div class="t"><p>Help <em>wrote</em> this</p></div>',
  );
  assert.equal(textOf(raw('div', {}, '<p>a<b>b</b></p>')), 'ab');
});

test('the language: lang, else the page, else Dutch', () => {
  assert.equal(languageOf('it', 'en'), 'it');
  assert.equal(languageOf(null, 'en-GB'), 'en');
  // Any language of the team, such as Danish; its own words then in English.
  assert.equal(languageOf('da', 'fr'), 'da');
  assert.equal(languageOf(null, 'da-DK'), 'da');
  assert.equal(languageOf(null, null), 'nl');
  assert.equal(wordsLanguageOf('da'), 'en');
  assert.equal(wordsLanguageOf('it'), 'it');
});

test('links: the template with ref and number, else the address Help gives, never javascript:', () => {
  const q = { number: 12, ref: '12-hoe doe ik', url: 'https://www.spaak.example/help/12' };
  assert.equal(linkFor('/help/{ref}', q), '/help/12-hoe%20doe%20ik');
  assert.equal(linkFor('/help/vraag.html?question={number}#{number}', q), '/help/vraag.html?question=12#12');
  assert.equal(linkFor('', q), 'https://www.spaak.example/help/12');
  assert.equal(linkFor(null, { ...q, url: 'javascript:alert(1)' }), '');
  assert.equal(linkFor('javascript:go({number})', q), '');
  assert.equal(linkFor(undefined, { number: 1, ref: '1-x' }), '');

  assert.equal(questionNumber('12-hoe-doe-ik'), 12);
  assert.equal(questionNumber(' 7 '), 7);
  assert.equal(questionNumber('x'), 0);
  assert.equal(questionNumber('-3'), 0);
  assert.equal(questionNumber(null), 0);
});

test('listView: the pinned first, badges, links or buttons, and the pages', () => {
  const opened: number[] = [];
  const pages: number[] = [];
  const list: QuestionList = {
    pinned: [summary(1, { pinned: true, by_team: true })],
    questions: [
      summary(3, { public: false, mine: true }),
      summary(2, { solved: true, answers: 1, url: 'https://x.example/2' }),
    ],
    page: 2,
    more: true,
  };

  const linked = listView(list, nl, 'nl', { link: '/help/{ref}', page: (p) => pages.push(p) });
  assert.deepEqual(
    byTag(linked, 'li').map((li) => li.attrs['data-number']),
    ['1', '3', '2'],
  );
  assert.deepEqual(
    byTag(linked, 'a').map((a) => a.attrs.href),
    ['/help/1-een-vraag', '/help/3-een-vraag', '/help/2-een-vraag'],
  );
  const text = textOf(linked);
  for (const word of [nl.pinned, nl.private, nl.solved, nl.answers1, nl.answers0]) assert.ok(text.includes(word), word);
  assert.equal(byTag(linked, 'ul')[0]?.attrs['aria-label'], nl.questions);

  const pager = byTag(linked, 'nav')[0];
  assert.equal(pager?.attrs['aria-label'], nl.pages);
  const [previous, next] = byTag(pager as VNode, 'button');
  assert.equal(textOf(previous as VNode), nl.previous);
  previous?.on.click?.({} as Event);
  next?.on.click?.({} as Event);
  assert.deepEqual(pages, [1, 3]);
  assert.ok(textOf(pager as VNode).includes('Pagina 2'));

  // Without a template: Help's address, else a button that opens.
  const plain = listView(list, nl, 'nl', { open: (q) => opened.push(q.number) });
  assert.deepEqual(
    byTag(plain, 'a').map((a) => a.attrs.href),
    ['https://x.example/2'],
  );
  const buttons = byTag(plain, 'button').filter((b) => b.attrs.class?.includes('help__item-title'));
  assert.equal(buttons.length, 2);
  for (const b of buttons) b.on.click?.({} as Event);
  assert.deepEqual(opened, [1, 3]);

  const empty: QuestionList = { pinned: [], questions: [], page: 1, more: false };
  assert.equal(byTag(listView(empty, nl, 'nl'), 'nav').length, 0);
  assert.ok(textOf(listView(empty, nl, 'nl')).includes(nl.none));
  assert.ok(textOf(listView(empty, nl, 'nl', { filtered: true })).includes(nl.noneFound));

  assert.equal(listStatus(list, nl, false), '3 vragen');
  assert.equal(listStatus({ ...empty, questions: [summary(1)] }, WORDS.en, false), '1 question');
  assert.equal(listStatus(empty, WORDS.it, true), WORDS.it.noneFound);
});

test('searchView: a labelled search field and a button', () => {
  const searched: string[] = [];
  const view = searchView('band', nl, { submit: (q) => searched.push(q) }, 'Zoek iets');
  assert.equal(view.attrs.role, 'search');
  const input = byTag(view, 'input')[0];
  assert.equal(input?.attrs.type, 'search');
  assert.equal(input?.attrs.value, 'band');
  assert.equal(byTag(view, 'label')[0]?.attrs.for, input?.attrs.id);
  assert.equal(textOf(byTag(view, 'label')[0] as VNode), 'Zoek iets');
  assert.equal(byTag(view, 'button')[0]?.attrs.type, 'submit');

  let prevented = false;
  const form = { querySelector: () => ({ value: ' lekke band ' }) };
  const event = { preventDefault: () => (prevented = true), currentTarget: { closest: () => form } };
  view.on.submit?.(event as unknown as Event);
  assert.ok(prevented);
  assert.deepEqual(searched, ['lekke band']);
});

test('questionView: the html as given, the answers, the marks pressed or not', () => {
  const marked: string[] = [];
  const view = questionView(
    question(),
    nl,
    'nl',
    { signedIn: true },
    {
      same: () => marked.push('same'),
      follow: () => marked.push('follow'),
      helpful: (a) => marked.push(`helpful ${a.id}`),
      accept: (a) => marked.push(`accept ${a.id}`),
      answer: noop,
      signIn: noop,
    },
  );

  const html = toHTML(view);
  assert.ok(html.includes('<div class="help__text"><p>Hoe <em>plak</em> ik?</p></div>'));
  assert.equal(byTag(view, 'h2')[0]?.attrs.tabindex, '-1');
  assert.ok(!textOf(view).includes(nl.privateNote));
  assert.ok(textOf(view).includes(nl.accepted));
  assert.ok(textOf(view).includes('2 antwoorden'));

  const toggles = byAttr(view, 'aria-pressed');
  assert.deepEqual(
    toggles.map((t) => [t.attrs['data-key'], t.attrs['aria-pressed']]),
    [
      ['same', 'false'],
      ['follow', 'true'],
      ['helpful-ans_b', 'true'],
    ],
    'no helpful for one own answer, no accept for a question of someone else',
  );
  for (const t of toggles) t.on.click?.({} as Event);
  assert.deepEqual(marked, ['same', 'follow', 'helpful ans_b']);

  // The answer form, labelled; no sign-in button for a member.
  const textarea = byTag(view, 'textarea')[0];
  assert.equal(byTag(view, 'label')[0]?.attrs.for, textarea?.attrs.id);
  assert.ok(!textOf(view).includes(nl.signInToTakePart));

  // The asker accepts; a visitor signs in first and sees no forms.
  const own = questionView(
    question({ mine: true, can: { answer: true, accept: true, mark: true } }),
    nl,
    'nl',
    { signedIn: true },
    { accept: noop, same: noop, follow: noop, helpful: noop },
  );
  assert.deepEqual(
    byAttr(own, 'data-key').map((t) => t.attrs['data-key']),
    ['follow', 'helpful-ans_b', 'accept-ans_b', 'accept-ans_a'],
  );

  let signIn = 0;
  const visitor = questionView(
    question({ can: { answer: false, accept: false, mark: false } }),
    nl,
    'nl',
    { signedIn: false },
    { signIn: () => signIn++ },
  );
  assert.equal(byAttr(visitor, 'aria-pressed').length, 0);
  assert.equal(byTag(visitor, 'form').length, 0);
  const button = byTag(visitor, 'button').find((b) => textOf(b) === nl.signInToTakePart);
  button?.on.click?.({} as Event);
  assert.equal(signIn, 1);
});

test('questionView: a private question says so; what is wrong with an answer is tied to its field', () => {
  const view = questionView(
    question({ public: false, mine: true }),
    nl,
    'nl',
    { signedIn: true, draft: 'Te kort', problem: 'Niet alles klopt; zie per veld.', fields: { body: 'Vul dit in.' } },
    { answer: noop },
  );
  assert.ok(textOf(view).includes(nl.privateNote));
  assert.ok(textOf(view).includes(nl.private));

  const textarea = byTag(view, 'textarea')[0];
  assert.equal(textarea?.attrs['aria-invalid'], 'true');
  const error = findAll(view, (n) => n.attrs.id === textarea?.attrs['aria-describedby'])[0];
  assert.equal(textOf(error as VNode), 'Vul dit in.');
  assert.equal(textOf(textarea as VNode), 'Te kort');
  assert.equal(byAttr(view, 'role', 'alert').length, 1);
});

test('signInView: the address, the code, a name; labelled fields and the focus on each step', () => {
  const calls: string[] = [];
  const on = {
    requestCode: (email: string) => calls.push(`code ${email}`),
    signIn: (code: string) => calls.push(`sign in ${code}`),
    otherEmail: () => calls.push('other'),
    setName: (name: string) => calls.push(`name ${name}`),
  };

  const email = signInView({ step: 'email', email: 'f@example.com' }, nl, on);
  const input = byTag(email, 'input')[0];
  assert.equal(input?.attrs.type, 'email');
  assert.equal(input?.attrs.autocomplete, 'email');
  assert.equal(input?.attrs.value, 'f@example.com');
  assert.equal('data-focus' in (input?.attrs ?? {}), true);
  assert.equal(byTag(email, 'label')[0]?.attrs.for, input?.attrs.id);
  assert.equal(input?.attrs['aria-describedby'], 'help-email-help');

  const code = signInView(
    {
      step: 'code',
      email: 'f@example.com',
      message: 'Kijk in je mail.',
      problem: 'Deze code klopt niet.',
      fields: { code: 'Klopt niet.' },
    },
    nl,
    on,
  );
  const field = byTag(code, 'input')[0];
  assert.equal(field?.attrs.inputmode, 'numeric');
  assert.equal(field?.attrs.autocomplete, 'one-time-code');
  assert.equal(field?.attrs['aria-invalid'], 'true');
  assert.equal(field?.attrs['aria-describedby'], 'help-code-help help-code-error');
  assert.ok(textOf(code).includes('Kijk in je mail.'));
  assert.ok(textOf(code).includes('f@example.com'));
  assert.equal(byAttr(code, 'role', 'alert').length, 1);
  for (const b of byTag(code, 'button').filter((b) => b.attrs.type === 'button')) b.on.click?.({} as Event);
  assert.deepEqual(calls, ['code f@example.com', 'other']);

  const name = signInView({ step: 'name', email: 'f@example.com', name: 'femke', busy: true }, nl, on);
  assert.equal(byTag(name, 'input')[0]?.attrs.value, 'femke');
  assert.equal(byTag(name, 'input')[0]?.attrs.maxlength, '80');
  assert.equal('disabled' in (byTag(name, 'button')[0]?.attrs ?? {}), true);
  assert.ok(textOf(name).includes(nl.nameText));
});

test('askView and askedView: title, text and category; private until the team answers', () => {
  const site = {
    categories: [
      { slug: 'repair', name: 'Reparatie' },
      { slug: 'shop', name: 'Winkel' },
    ],
  };
  const view = askView(
    site,
    { title: 'Hoe plak ik een band?', category: 'shop', fields: { title: 'Te kort.' } },
    nl,
    noop,
  );

  const labels = byTag(view, 'label').map((l) => l.attrs.for);
  const controls = findAll(view, (n) => ['input', 'textarea', 'select'].includes(n.tag)).map((c) => c.attrs.id);
  assert.deepEqual(labels, controls);
  assert.deepEqual(controls, ['help-title', 'help-body', 'help-category']);

  const title = byTag(view, 'input')[0];
  assert.equal(title?.attrs.minlength, '10');
  assert.equal(title?.attrs.maxlength, '200');
  assert.equal(title?.attrs['aria-invalid'], 'true');
  assert.deepEqual(
    byTag(view, 'option').map((o) => [o.attrs.value, 'selected' in o.attrs]),
    [
      ['', false],
      ['repair', false],
      ['shop', true],
    ],
  );
  assert.ok(textOf(view).includes(nl.privateNote));
  assert.equal(byTag(view, 'button')[0]?.attrs['aria-describedby'], 'help-private');

  assert.equal(byTag(askView(undefined, {}, nl, noop), 'select').length, 0);

  let again = 0;
  const asked = askedView(summary(5, { public: false, mine: true }), nl, '/help/{ref}', () => again++);
  assert.equal(byTag(asked, 'a')[0]?.attrs.href, '/help/5-een-vraag');
  assert.ok(textOf(asked).includes(nl.privateNote));
  assert.equal('data-focus' in (byTag(asked, 'h2')[0]?.attrs ?? {}), true);
  byTag(asked, 'button')[0]?.on.click?.({} as Event);
  assert.equal(again, 1);
});

test('the session: in sessionStorage per Help key, until it ends', () => {
  const data = new Map<string, string>();
  const store: SessionStore = {
    getItem: (k) => data.get(k) ?? null,
    setItem: (k, v) => {
      data.set(k, v);
    },
    removeItem: (k) => {
      data.delete(k);
    },
  };
  const member = { session: 'hs_1', expires_at: '2027-01-18T09:00:00Z', name: 'Femke', email: 'f@example.com' };
  const now = Date.parse('2026-12-19T12:00:00Z');

  saveSession(store, 'help_pk_a', member);
  assert.deepEqual([...data.keys()], [storageKey('help_pk_a')]);
  assert.deepEqual(loadSession(store, 'help_pk_a', now), member);
  assert.equal(loadSession(store, 'help_pk_b', now), undefined);

  assert.equal(loadSession(store, 'help_pk_a', Date.parse('2027-02-01T00:00:00Z')), undefined);
  assert.equal(data.size, 0, 'an ended session is taken away');

  data.set(storageKey('help_pk_a'), '{nope');
  assert.equal(loadSession(store, 'help_pk_a', now), undefined);

  saveSession(store, 'help_pk_a', member);
  saveSession(store, 'help_pk_a', undefined);
  assert.equal(data.size, 0);

  const refusing: SessionStore = {
    getItem: () => {
      throw new Error('denied');
    },
    setItem: () => {
      throw new Error('denied');
    },
    removeItem: () => {
      throw new Error('denied');
    },
  };
  assert.doesNotThrow(() => saveSession(refusing, 'k', member));
  assert.equal(loadSession(refusing, 'k'), undefined);
});

test('the components, by name, registered once', () => {
  assert.deepEqual(Object.keys(COMPONENTS), ['help-search', 'help-list', 'help-question', 'help-ask']);
  assert.deepEqual(Object.values(EVENTS), [
    'help-search',
    'help-open',
    'help-loaded',
    'help-asked',
    'help-answered',
    'help-session',
  ]);

  const defined = new Map<string, unknown>();
  const registry = {
    get: (name: string) => defined.get(name),
    define: (name: string, element: unknown) => {
      if (defined.has(name)) throw new Error(`${name} twice`);
      defined.set(name, element);
    },
  } as unknown as CustomElementRegistry;
  defineHelpComponents(registry);
  defineHelpComponents(registry);
  assert.deepEqual([...defined.keys()], Object.keys(COMPONENTS));

  assert.deepEqual(COMPONENTS['help-list'].observedAttributes, [
    'key',
    'api',
    'lang',
    'sort',
    'category',
    'tag',
    'q',
    'page',
    'mine',
    'link',
  ]);
  assert.deepEqual(COMPONENTS['help-question'].observedAttributes, [
    'key',
    'api',
    'lang',
    'number',
    'param',
    'answers',
    'count',
  ]);
  assert.deepEqual(COMPONENTS['help-ask'].observedAttributes, ['key', 'api', 'lang', 'link']);
  assert.deepEqual(COMPONENTS['help-search'].observedAttributes, ['lang', 'label']);
});

test('dist/help-components.js registers the four in a page, on its own', () => {
  const script = readFileSync(new URL('dist/help-components.js', root), 'utf8');
  assert.doesNotMatch(script, /^\s*(import|export)\b/m);

  const defined = new Map<string, { observedAttributes: string[] }>();
  class HTMLElement {}
  const page = {
    HTMLElement,
    customElements: {
      get: (name: string) => defined.get(name),
      define: (name: string, element: { observedAttributes: string[] }) => defined.set(name, element),
    },
  };
  runInNewContext(script, page);

  assert.deepEqual([...defined.keys()], ['help-search', 'help-list', 'help-question', 'help-ask']);
  assert.deepEqual([...(defined.get('help-ask')?.observedAttributes ?? [])], ['key', 'api', 'lang', 'link']);
  // Each one an element of the page.
  for (const element of defined.values())
    assert.ok((element as unknown as { prototype: object }).prototype instanceof HTMLElement);
});
