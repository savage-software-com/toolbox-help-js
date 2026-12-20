/**
 * What the web components show, without a DOM: each view is a tree of
 * plain nodes (h), which the components put in their shadow root (mount),
 * and which the tests read as they are or as HTML (toHTML). Text is always
 * text; only the `html` Help wrote, and sanitised, goes in as HTML.
 */

import type { Answer, Language, MessageLanguage, Question, QuestionList, QuestionSummary, Site } from './index.js';

/** A handler of an event of a node. */
export type Handler = (event: Event) => void;

/** A node of a view. */
export interface VNode {
  tag: string;
  attrs: Record<string, string>;
  on: Record<string, Handler>;
  children: Array<VNode | string>;
  /** HTML Help wrote and sanitised, put in as given, instead of children. */
  html?: string;
}

/** What a view gets as a child; nothing for null, undefined and false. */
export type Child = VNode | string | number | null | undefined | false;

/** The attributes of a node: on… are handlers; true is an empty attribute, false and null none. */
export type Attrs = Record<string, string | number | boolean | null | undefined | Handler>;

/** A node with attributes and children. */
export function h(tag: string, attrs: Attrs = {}, ...children: Array<Child | Child[]>): VNode {
  const node: VNode = { tag, attrs: {}, on: {}, children: [] };
  for (const [name, value] of Object.entries(attrs)) {
    if (typeof value === 'function') {
      node.on[name.replace(/^on/, '')] = value;
    } else if (value !== false && value !== null && value !== undefined) {
      node.attrs[name] = value === true ? '' : String(value);
    }
  }
  for (const child of children.flat()) {
    if (child === null || child === undefined || child === false) continue;
    node.children.push(typeof child === 'number' ? String(child) : child);
  }
  return node;
}

/** A node whose content is HTML Help wrote: the `html` of a question or answer. */
export function raw(tag: string, attrs: Attrs, html: string): VNode {
  return { ...h(tag, attrs), html };
}

const VOID = new Set(['br', 'hr', 'img', 'input', 'link', 'meta']);

function escapeHTML(text: string): string {
  return text.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c] ?? c);
}

/** The node as HTML, without its handlers. */
export function toHTML(node: VNode | string): string {
  if (typeof node === 'string') return escapeHTML(node);
  const attrs = Object.entries(node.attrs)
    .map(([name, value]) => (value === '' ? ` ${name}` : ` ${name}="${escapeHTML(value)}"`))
    .join('');
  if (VOID.has(node.tag)) return `<${node.tag}${attrs}>`;
  const inner = node.html ?? node.children.map(toHTML).join('');
  return `<${node.tag}${attrs}>${inner}</${node.tag}>`;
}

/** The text of a node, as a screen reader would read it, roughly. */
export function textOf(node: VNode | string): string {
  if (typeof node === 'string') return node;
  if (node.html !== undefined) return node.html.replace(/<[^>]*>/g, '');
  return node.children.map(textOf).join('');
}

/** Every node of a tree for which test holds, depth first. */
export function findAll(node: VNode | string, test: (n: VNode) => boolean): VNode[] {
  if (typeof node === 'string') return [];
  return [...(test(node) ? [node] : []), ...node.children.flatMap((c) => findAll(c, test))];
}

/** The node as elements of doc, with its handlers. */
export function mount(node: VNode | string, doc: Document): Node {
  if (typeof node === 'string') return doc.createTextNode(node);
  const el = doc.createElement(node.tag);
  for (const [name, value] of Object.entries(node.attrs)) el.setAttribute(name, value);
  for (const [name, handler] of Object.entries(node.on)) el.addEventListener(name, handler);
  if (node.html !== undefined) {
    // Help's own HTML, sanitised by Help: put in as given.
    el.innerHTML = node.html;
  } else {
    for (const child of node.children) el.append(mount(child, doc));
  }
  return el;
}

/** The words of the components. */
export const WORDS = {
  nl: {
    loading: 'Even geduld…',
    failed: 'Er ging iets mis. Probeer het zo opnieuw.',
    noKey: 'Geef een openbare sleutel van Help: key="help_pk_…".',
    search: 'Zoek in de vragen',
    searchButton: 'Zoeken',
    questions: 'Vragen',
    pinned: 'Vastgezet',
    solved: 'Opgelost',
    private: 'Privé',
    byTeam: 'team',
    answers0: 'Nog geen antwoorden',
    answers1: '1 antwoord',
    answersN: '%d antwoorden',
    none: 'Nog geen vragen.',
    noneFound: 'Geen vragen gevonden.',
    found1: '1 vraag',
    foundN: '%d vragen',
    previous: 'Vorige',
    next: 'Volgende',
    page: 'Pagina %d',
    pages: 'Bladeren',
    noQuestion: 'Welke vraag? Geef number="…".',
    asked: 'Gevraagd door %s op %s',
    privateNote: 'Je vraag is privé: alleen jij en het team zien hem, tot het team hem beantwoordt.',
    accepted: 'Het antwoord',
    helpful: 'Nuttig',
    helpfulCount: '%d vinden dit nuttig',
    accept: 'Dit is het antwoord',
    same: 'Ik heb deze vraag ook',
    sameCount: '%d hebben deze vraag ook',
    follow: 'Volgen',
    yourAnswer: 'Jouw antwoord',
    post: 'Plaatsen',
    posted: 'Je antwoord staat erbij.',
    signInToTakePart: 'Log in om te antwoorden of te volgen',
    signInTitle: 'Log in met een code per mail',
    signInText: 'Geen wachtwoord: je krijgt een code per mail.',
    email: 'E-mailadres',
    sendCode: 'Stuur me een code',
    code: 'Code uit de mail',
    codeHelp: 'De 6 cijfers uit de mail aan %s. De code werkt een kwartier.',
    signIn: 'Inloggen',
    otherEmail: 'Ander adres',
    newCode: 'Stuur een nieuwe code',
    nameTitle: 'Hoe wil je heten?',
    nameText: 'Deze naam zien anderen bij je vragen en antwoorden.',
    name: 'Naam',
    save: 'Opslaan',
    signedInAs: 'Ingelogd als %s',
    signOut: 'Uitloggen',
    askTitle: 'Stel je vraag',
    title: 'Je vraag in een zin',
    body: 'Vertel er meer over',
    category: 'Onderwerp',
    noCategory: 'Kies een onderwerp (mag leeg)',
    ask: 'Vraag stellen',
    askedTitle: 'Je vraag is gesteld',
    askedText: 'Je volgt hem: je hoort het als er een antwoord is.',
    view: 'Bekijk je vraag',
    another: 'Nog een vraag stellen',
    cancel: 'Annuleren',
  },
  en: {
    loading: 'One moment…',
    failed: 'Something went wrong. Try again in a moment.',
    noKey: 'Give a public key of Help: key="help_pk_…".',
    search: 'Search the questions',
    searchButton: 'Search',
    questions: 'Questions',
    pinned: 'Pinned',
    solved: 'Solved',
    private: 'Private',
    byTeam: 'team',
    answers0: 'No answers yet',
    answers1: '1 answer',
    answersN: '%d answers',
    none: 'No questions yet.',
    noneFound: 'No questions found.',
    found1: '1 question',
    foundN: '%d questions',
    previous: 'Previous',
    next: 'Next',
    page: 'Page %d',
    pages: 'Pages',
    noQuestion: 'Which question? Give number="…".',
    asked: 'Asked by %s on %s',
    privateNote: 'Your question is private: only you and the team see it, until the team answers it.',
    accepted: 'The answer',
    helpful: 'Helpful',
    helpfulCount: '%d find this helpful',
    accept: 'This is the answer',
    same: 'I have this question too',
    sameCount: '%d have this question too',
    follow: 'Follow',
    yourAnswer: 'Your answer',
    post: 'Post',
    posted: 'Your answer is there.',
    signInToTakePart: 'Sign in to answer or follow',
    signInTitle: 'Sign in with a code by mail',
    signInText: 'No password: you get a code by mail.',
    email: 'Email address',
    sendCode: 'Send me a code',
    code: 'Code from the mail',
    codeHelp: 'The 6 digits from the mail to %s. The code works for a quarter of an hour.',
    signIn: 'Sign in',
    otherEmail: 'Another address',
    newCode: 'Send a new code',
    nameTitle: 'What should we call you?',
    nameText: 'Others see this name with your questions and answers.',
    name: 'Name',
    save: 'Save',
    signedInAs: 'Signed in as %s',
    signOut: 'Sign out',
    askTitle: 'Ask your question',
    title: 'Your question in a sentence',
    body: 'Tell us more',
    category: 'Topic',
    noCategory: 'Choose a topic (optional)',
    ask: 'Ask',
    askedTitle: 'Your question is asked',
    askedText: 'You follow it: you hear when there is an answer.',
    view: 'See your question',
    another: 'Ask another question',
    cancel: 'Cancel',
  },
  it: {
    loading: 'Un momento…',
    failed: 'Qualcosa è andato storto. Riprova tra poco.',
    noKey: 'Indica una chiave pubblica di Help: key="help_pk_…".',
    search: 'Cerca tra le domande',
    searchButton: 'Cerca',
    questions: 'Domande',
    pinned: 'In evidenza',
    solved: 'Risolta',
    private: 'Privata',
    byTeam: 'team',
    answers0: 'Ancora nessuna risposta',
    answers1: '1 risposta',
    answersN: '%d risposte',
    none: 'Ancora nessuna domanda.',
    noneFound: 'Nessuna domanda trovata.',
    found1: '1 domanda',
    foundN: '%d domande',
    previous: 'Precedente',
    next: 'Successiva',
    page: 'Pagina %d',
    pages: 'Pagine',
    noQuestion: 'Quale domanda? Indica number="…".',
    asked: 'Chiesto da %s il %s',
    privateNote: 'La tua domanda è privata: solo tu e il team la vedete, finché il team non risponde.',
    accepted: 'La risposta',
    helpful: 'Utile',
    helpfulCount: '%d la trovano utile',
    accept: 'Questa è la risposta',
    same: 'Ho anch’io questa domanda',
    sameCount: '%d hanno anche questa domanda',
    follow: 'Segui',
    yourAnswer: 'La tua risposta',
    post: 'Pubblica',
    posted: 'La tua risposta è stata aggiunta.',
    signInToTakePart: 'Accedi per rispondere o seguire',
    signInTitle: 'Accedi con un codice via email',
    signInText: 'Nessuna password: ricevi un codice via email.',
    email: 'Indirizzo email',
    sendCode: 'Mandami un codice',
    code: 'Codice dell’email',
    codeHelp: 'Le 6 cifre dell’email a %s. Il codice vale un quarto d’ora.',
    signIn: 'Accedi',
    otherEmail: 'Altro indirizzo',
    newCode: 'Manda un nuovo codice',
    nameTitle: 'Come vuoi chiamarti?',
    nameText: 'Gli altri vedono questo nome con le tue domande e risposte.',
    name: 'Nome',
    save: 'Salva',
    signedInAs: 'Connesso come %s',
    signOut: 'Esci',
    askTitle: 'Fai la tua domanda',
    title: 'La tua domanda in una frase',
    body: 'Raccontaci di più',
    category: 'Argomento',
    noCategory: 'Scegli un argomento (facoltativo)',
    ask: 'Invia la domanda',
    askedTitle: 'La tua domanda è stata inviata',
    askedText: 'La segui: saprai quando c’è una risposta.',
    view: 'Vedi la tua domanda',
    another: 'Fai un’altra domanda',
    cancel: 'Annulla',
  },
} as const satisfies Record<Language, Record<string, string>>;

/** The words of one language. */
export type Words = { readonly [K in keyof (typeof WORDS)['nl']]: string };

/** A text with its %s and %d filled in, in order. */
export function fill(text: string, ...values: Array<string | number>): string {
  let i = 0;
  return text.replace(/%[sd]/g, () => String(values[i++] ?? ''));
}

/** The language of a component: its lang, else the page's (da of da-DK), else Dutch. */
export function languageOf(lang: string | null | undefined, page?: string | null): Language {
  for (const asked of [lang, page]) {
    const code = (asked ?? '').toLowerCase().split('-')[0] ?? '';
    if (/^[a-z]{2,3}$/.test(code)) return code;
  }
  return 'nl';
}

/** The language of a component's own words: its language when Help has words in it, else English. */
export function wordsLanguageOf(lang: Language): MessageLanguage {
  if (lang === 'nl' || lang === 'it') return lang as MessageLanguage;
  return 'en';
}

/** The day of an RFC 3339 time, in the language. */
export function dayOf(time: string, lang: Language): string {
  const date = new Date(time);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleDateString(lang, { day: 'numeric', month: 'long', year: 'numeric' });
}

/** Whether a link is safe to follow: no javascript:, data: or vbscript:. */
function safe(href: string): string {
  return /^\s*(javascript|data|vbscript):/i.test(href) ? '' : href;
}

/**
 * The address of a question: the template of the `link` attribute with
 * {ref} and {number} filled in, else the address Help gives (the team's
 * own), else none.
 */
export function linkFor(
  template: string | null | undefined,
  q: Pick<QuestionSummary, 'ref' | 'number' | 'url'>,
): string {
  if (template) {
    return safe(template.replace(/\{ref\}/g, encodeURIComponent(q.ref)).replace(/\{number\}/g, String(q.number)));
  }
  return q.url && /^https?:\/\//i.test(q.url) ? q.url : '';
}

/** The number of a question: from a number or a ref such as 12-how-do-i-…; 0 for none. */
export function questionNumber(value: string | null | undefined): number {
  const n = Number.parseInt((value ?? '').trim(), 10);
  return Number.isInteger(n) && n > 0 ? n : 0;
}

/** A message in red, read out at once. */
export function problemView(text: string): VNode {
  return h('p', { class: 'help__problem', role: 'alert' }, text);
}

function answersText(count: number, w: Words): string {
  if (count === 0) return w.answers0;
  return count === 1 ? w.answers1 : fill(w.answersN, count);
}

function badge(text: string, kind: string): VNode {
  return h('span', { class: `help__badge help__badge--${kind}` }, text);
}

/** How a list links its questions. */
export interface ListOptions {
  /** The template of the link, such as /help/{ref}. */
  link?: string | null;
  /** Called for a question without an address, with its number and ref. */
  open?: (q: QuestionSummary) => void;
  /** Called with the page to go to. */
  page?: (page: number) => void;
  /** Whether the list is of a search or filter: another text when empty. */
  filtered?: boolean;
}

function itemView(q: QuestionSummary, w: Words, lang: Language, options: ListOptions): VNode {
  const href = linkFor(options.link, q);
  const open = options.open;
  const title = href
    ? h('a', { class: 'help__item-title', href }, q.title)
    : h(
        'button',
        { type: 'button', class: 'help__item-title help__link', onclick: open ? () => open(q) : undefined },
        q.title,
      );

  return h(
    'li',
    { class: 'help__item', 'data-number': q.number },
    h('h3', { class: 'help__item-head' }, title),
    q.excerpt ? h('p', { class: 'help__excerpt' }, q.excerpt) : null,
    h(
      'p',
      { class: 'help__meta' },
      q.pinned ? badge(w.pinned, 'pinned') : null,
      q.solved ? badge(w.solved, 'solved') : null,
      q.public ? null : badge(w.private, 'private'),
      q.category ? h('span', { class: 'help__category' }, q.category.name) : null,
      h('span', {}, answersText(q.answers, w)),
      h('time', { datetime: q.activity_at }, dayOf(q.activity_at, lang)),
    ),
  );
}

/** A page of questions: the pinned ones first, then the page, then the way to the other pages. */
export function listView(list: QuestionList, w: Words, lang: Language, options: ListOptions = {}): VNode {
  const all = [...list.pinned, ...list.questions];
  const go = options.page;

  const pager =
    list.page > 1 || list.more
      ? h(
          'nav',
          { class: 'help__pager', 'aria-label': w.pages },
          list.page > 1
            ? h(
                'button',
                {
                  type: 'button',
                  class: 'help__button help__button--ghost',
                  'data-key': 'previous',
                  onclick: go ? () => go(list.page - 1) : undefined,
                },
                w.previous,
              )
            : null,
          h('span', { class: 'help__muted' }, fill(w.page, list.page)),
          list.more
            ? h(
                'button',
                {
                  type: 'button',
                  class: 'help__button help__button--ghost',
                  'data-key': 'next',
                  onclick: go ? () => go(list.page + 1) : undefined,
                },
                w.next,
              )
            : null,
        )
      : null;

  return h(
    'div',
    { class: 'help__list' },
    all.length === 0
      ? h('p', { class: 'help__muted' }, options.filtered ? w.noneFound : w.none)
      : h(
          'ul',
          { class: 'help__items', 'aria-label': w.questions },
          all.map((q) => itemView(q, w, lang, options)),
        ),
    pager,
  );
}

/** What a list says to a screen reader once it is there: how many questions. */
export function listStatus(list: QuestionList, w: Words, filtered: boolean): string {
  const count = list.pinned.length + list.questions.length;
  if (count === 0) return filtered ? w.noneFound : w.none;
  return count === 1 ? w.found1 : fill(w.foundN, count);
}

/** A search form: a label, a search field, a button. */
export function searchView(
  query: string,
  w: Words,
  on: { submit: (query: string) => void; input?: (query: string) => void },
  label?: string | null,
): VNode {
  const read = (event: Event) => {
    const form = (event.currentTarget as HTMLElement).closest('form');
    return (form?.querySelector<HTMLInputElement>('input[name="q"]')?.value ?? '').trim();
  };
  const input = on.input;

  return h(
    'form',
    {
      class: 'help__search',
      role: 'search',
      onsubmit: (event: Event) => {
        event.preventDefault();
        on.submit(read(event));
      },
    },
    h('label', { class: 'help__label', for: 'help-q' }, label || w.search),
    h(
      'div',
      { class: 'help__row' },
      h('input', {
        id: 'help-q',
        class: 'help__input',
        type: 'search',
        name: 'q',
        value: query,
        autocomplete: 'off',
        enterkeyhint: 'search',
        oninput: input ? (event: Event) => input(read(event)) : undefined,
      }),
      h('button', { type: 'submit', class: 'help__button' }, w.searchButton),
    ),
  );
}

/** What a question's view does when a button is pressed. */
export interface QuestionActions {
  same?: () => void;
  follow?: () => void;
  helpful?: (answer: Answer) => void;
  accept?: (answer: Answer) => void;
  answer?: (body: string, form: HTMLFormElement) => void;
  signIn?: () => void;
}

/** What a question's view shows besides the question. */
export interface QuestionState {
  /** Whether the visitor is signed in. */
  signedIn: boolean;
  /** The answer being written, and what is wrong with it. */
  draft?: string;
  problem?: string;
  fields?: Readonly<Record<string, string>>;
  /** Whether a request is on its way: the buttons wait. */
  busy?: boolean;
  /** The sign-in, when the visitor asked for it. */
  signIn?: VNode | null;
}

function replyView(a: Answer, q: Question, w: Words, lang: Language, on: QuestionActions, busy: boolean): VNode {
  const helpful = on.helpful;
  const accept = on.accept;

  return h(
    'li',
    { class: `help__answer${a.accepted ? ' help__answer--accepted' : ''}`, id: `answer-${a.id}` },
    h(
      'p',
      { class: 'help__meta' },
      a.accepted ? badge(w.accepted, 'solved') : null,
      h('strong', {}, a.author),
      a.by_team ? badge(w.byTeam, 'team') : null,
      h('time', { datetime: a.created_at }, dayOf(a.created_at, lang)),
    ),
    raw('div', { class: 'help__text' }, a.html),
    h(
      'p',
      { class: 'help__actions' },
      q.can.mark && !a.mine && helpful
        ? h(
            'button',
            {
              type: 'button',
              class: 'help__toggle',
              'aria-pressed': a.helpful_by_me ? 'true' : 'false',
              'data-key': `helpful-${a.id}`,
              'aria-disabled': busy ? 'true' : null,
              onclick: busy ? undefined : () => helpful(a),
            },
            w.helpful,
          )
        : null,
      a.helpful > 0 ? h('span', { class: 'help__muted' }, fill(w.helpfulCount, a.helpful)) : null,
      q.can.accept && accept
        ? h(
            'button',
            {
              type: 'button',
              class: 'help__toggle',
              'aria-pressed': a.accepted ? 'true' : 'false',
              'data-key': `accept-${a.id}`,
              'aria-disabled': busy ? 'true' : null,
              onclick: busy ? undefined : () => accept(a),
            },
            w.accept,
          )
        : null,
    ),
  );
}

/** A question with its text, its answers, the marks, and the form to answer. */
export function questionView(
  q: Question,
  w: Words,
  lang: Language,
  state: QuestionState,
  on: QuestionActions = {},
): VNode {
  const busy = state.busy ?? false;
  const fields = state.fields ?? {};
  const same = on.same;
  const follow = on.follow;
  const answer = on.answer;
  const signIn = on.signIn;

  const marks = q.can.mark
    ? h(
        'p',
        { class: 'help__actions' },
        same && !q.mine
          ? h(
              'button',
              {
                type: 'button',
                class: 'help__toggle',
                'aria-pressed': q.marks.same_question ? 'true' : 'false',
                'data-key': 'same',
                'aria-disabled': busy ? 'true' : null,
                onclick: busy ? undefined : () => same(),
              },
              w.same,
            )
          : null,
        follow
          ? h(
              'button',
              {
                type: 'button',
                class: 'help__toggle',
                'aria-pressed': q.marks.follows ? 'true' : 'false',
                'data-key': 'follow',
                'aria-disabled': busy ? 'true' : null,
                onclick: busy ? undefined : () => follow(),
              },
              w.follow,
            )
          : null,
        q.same_question > 0 ? h('span', { class: 'help__muted' }, fill(w.sameCount, q.same_question)) : null,
      )
    : null;

  const form =
    q.can.answer && answer
      ? h(
          'form',
          {
            class: 'help__form',
            novalidate: true,
            onsubmit: (event: Event) => {
              event.preventDefault();
              const target = event.currentTarget as HTMLFormElement;
              answer(String(new FormData(target).get('body') ?? ''), target);
            },
          },
          field(
            'answer-body',
            w.yourAnswer,
            fields.body,
            h(
              'textarea',
              {
                id: 'answer-body',
                class: 'help__input',
                name: 'body',
                rows: 5,
                required: true,
                maxlength: 20000,
                'aria-invalid': fields.body ? 'true' : null,
                'aria-describedby': fields.body ? 'answer-body-error' : null,
              },
              state.draft ?? '',
            ),
          ),
          state.problem ? problemView(state.problem) : null,
          h(
            'p',
            { class: 'help__buttons' },
            h('button', { type: 'submit', class: 'help__button', disabled: busy }, w.post),
          ),
        )
      : null;

  return h(
    'article',
    { class: 'help__question', 'data-number': q.number },
    h('h2', { class: 'help__title', tabindex: -1 }, q.title),
    h(
      'p',
      { class: 'help__meta' },
      q.solved ? badge(w.solved, 'solved') : null,
      q.public ? null : badge(w.private, 'private'),
      q.category ? h('span', { class: 'help__category' }, q.category.name) : null,
      h('span', {}, fill(w.asked, q.author, dayOf(q.created_at, lang))),
      q.by_team ? badge(w.byTeam, 'team') : null,
    ),
    q.public ? null : h('p', { class: 'help__note' }, w.privateNote),
    raw('div', { class: 'help__text' }, q.html),
    q.tags.length > 0
      ? h(
          'ul',
          { class: 'help__tags' },
          q.tags.map((t) => h('li', { class: 'help__tag' }, t.name)),
        )
      : null,
    marks,
    !state.signedIn && !state.signIn && signIn
      ? h(
          'p',
          { class: 'help__actions' },
          h(
            'button',
            { type: 'button', class: 'help__button help__button--ghost', onclick: () => signIn() },
            w.signInToTakePart,
          ),
        )
      : null,
    state.signIn ?? null,
    h(
      'section',
      { class: 'help__answers', 'aria-labelledby': 'help-answers' },
      h('h3', { id: 'help-answers', class: 'help__subtitle' }, answersText(q.replies.length, w)),
      q.replies.length > 0
        ? h(
            'ol',
            { class: 'help__replies' },
            q.replies.map((a) => replyView(a, q, w, lang, on, busy)),
          )
        : null,
    ),
    form,
  );
}

/** A field with its label, its control, a help text and what is wrong with it. */
function field(id: string, label: string, error: string | undefined, control: VNode, help?: string): VNode {
  return h(
    'div',
    { class: 'help__field' },
    h('label', { class: 'help__label', for: id }, label),
    help ? h('p', { class: 'help__muted help__small', id: `${id}-help` }, help) : null,
    control,
    error ? h('p', { class: 'help__error', id: `${id}-error` }, error) : null,
  );
}

/** The ids that describe a control: its help text and its error. */
function described(id: string, help: boolean, error: string | undefined): string | null {
  const ids = [help ? `${id}-help` : '', error ? `${id}-error` : ''].filter(Boolean);
  return ids.length > 0 ? ids.join(' ') : null;
}

/** Where the sign-in is: an address to send a code to, the code, or a name for a new member. */
export type SignInStep = 'email' | 'code' | 'name';

/** The state of the sign-in. */
export interface SignInState {
  step: SignInStep;
  email: string;
  name?: string;
  /** What Help said, such as that the code is on its way. */
  message?: string;
  problem?: string;
  fields?: Readonly<Record<string, string>>;
  busy?: boolean;
}

/** What the sign-in does. */
export interface SignInActions {
  requestCode: (email: string) => void;
  signIn: (code: string) => void;
  otherEmail: () => void;
  setName: (name: string) => void;
  cancel?: () => void;
}

function submitted(handler: (data: FormData) => void) {
  return (event: Event) => {
    event.preventDefault();
    handler(new FormData(event.currentTarget as HTMLFormElement));
  };
}

/** The sign-in by mail code: the address, then the code, then for a new member a name. */
export function signInView(state: SignInState, w: Words, on: SignInActions): VNode {
  const fields = state.fields ?? {};
  const busy = state.busy ?? false;
  const cancel = on.cancel;
  const cancelButton = cancel
    ? h('button', { type: 'button', class: 'help__button help__button--ghost', onclick: () => cancel() }, w.cancel)
    : null;
  const problem = state.problem ? problemView(state.problem) : null;

  if (state.step === 'name') {
    return h(
      'form',
      {
        class: 'help__form help__signin',
        novalidate: true,
        onsubmit: submitted((d) => on.setName(String(d.get('name') ?? ''))),
      },
      h('h2', { class: 'help__subtitle', tabindex: -1 }, w.nameTitle),
      field(
        'help-name',
        w.name,
        fields.name,
        h('input', {
          id: 'help-name',
          class: 'help__input',
          name: 'name',
          value: state.name ?? '',
          autocomplete: 'nickname',
          required: true,
          maxlength: 80,
          'data-focus': true,
          'aria-invalid': fields.name ? 'true' : null,
          'aria-describedby': described('help-name', true, fields.name),
        }),
        w.nameText,
      ),
      problem,
      h(
        'p',
        { class: 'help__buttons' },
        h('button', { type: 'submit', class: 'help__button', disabled: busy }, w.save),
      ),
    );
  }

  if (state.step === 'code') {
    return h(
      'form',
      {
        class: 'help__form help__signin',
        novalidate: true,
        onsubmit: submitted((d) => on.signIn(String(d.get('code') ?? ''))),
      },
      h('h2', { class: 'help__subtitle', tabindex: -1 }, w.signInTitle),
      state.message ? h('p', { class: 'help__note' }, state.message) : null,
      field(
        'help-code',
        w.code,
        fields.code,
        h('input', {
          id: 'help-code',
          class: 'help__input help__input--code',
          name: 'code',
          inputmode: 'numeric',
          autocomplete: 'one-time-code',
          pattern: '[0-9 ]*',
          maxlength: 7,
          required: true,
          'data-focus': true,
          'aria-invalid': fields.code ? 'true' : null,
          'aria-describedby': described('help-code', true, fields.code),
        }),
        fill(w.codeHelp, state.email),
      ),
      problem,
      h(
        'p',
        { class: 'help__buttons' },
        h('button', { type: 'submit', class: 'help__button', disabled: busy }, w.signIn),
        h(
          'button',
          {
            type: 'button',
            class: 'help__button help__button--ghost',
            disabled: busy,
            onclick: () => on.requestCode(state.email),
          },
          w.newCode,
        ),
        h('button', { type: 'button', class: 'help__link', onclick: () => on.otherEmail() }, w.otherEmail),
      ),
    );
  }

  return h(
    'form',
    {
      class: 'help__form help__signin',
      novalidate: true,
      onsubmit: submitted((d) => on.requestCode(String(d.get('email') ?? '').trim())),
    },
    h('h2', { class: 'help__subtitle', tabindex: -1 }, w.signInTitle),
    field(
      'help-email',
      w.email,
      fields.email,
      h('input', {
        id: 'help-email',
        class: 'help__input',
        name: 'email',
        type: 'email',
        value: state.email,
        autocomplete: 'email',
        required: true,
        'data-focus': true,
        'aria-invalid': fields.email ? 'true' : null,
        'aria-describedby': described('help-email', true, fields.email),
      }),
      w.signInText,
    ),
    problem,
    h(
      'p',
      { class: 'help__buttons' },
      h('button', { type: 'submit', class: 'help__button', disabled: busy }, w.sendCode),
      cancelButton,
    ),
  );
}

/** Who is signed in, and the way out. */
export function memberView(name: string, email: string, w: Words, signOut: () => void): VNode {
  return h(
    'p',
    { class: 'help__member' },
    h('span', {}, fill(w.signedInAs, name), email ? h('span', { class: 'help__muted' }, ` (${email})`) : null),
    h('button', { type: 'button', class: 'help__link', onclick: () => signOut() }, w.signOut),
  );
}

/** What is typed in the form to ask, kept when it comes back with what is wrong. */
export interface AskState {
  title?: string;
  body?: string;
  category?: string;
  problem?: string;
  fields?: Readonly<Record<string, string>>;
  busy?: boolean;
}

/** The form to ask: the question in a sentence, more about it, a category; private until the team answers. */
export function askView(
  site: Pick<Site, 'categories'> | undefined,
  state: AskState,
  w: Words,
  ask: (input: { title: string; body: string; category: string }) => void,
): VNode {
  const fields = state.fields ?? {};
  const categories = site?.categories ?? [];

  return h(
    'form',
    {
      class: 'help__form help__ask',
      novalidate: true,
      onsubmit: submitted((d) =>
        ask({
          title: String(d.get('title') ?? '').trim(),
          body: String(d.get('body') ?? ''),
          category: String(d.get('category') ?? ''),
        }),
      ),
    },
    h('h2', { class: 'help__subtitle', tabindex: -1 }, w.askTitle),
    field(
      'help-title',
      w.title,
      fields.title,
      h('input', {
        id: 'help-title',
        class: 'help__input',
        name: 'title',
        value: state.title ?? '',
        required: true,
        minlength: 10,
        maxlength: 200,
        'data-focus': true,
        'aria-invalid': fields.title ? 'true' : null,
        'aria-describedby': described('help-title', false, fields.title),
      }),
    ),
    field(
      'help-body',
      w.body,
      fields.body,
      h(
        'textarea',
        {
          id: 'help-body',
          class: 'help__input',
          name: 'body',
          rows: 6,
          required: true,
          maxlength: 20000,
          'aria-invalid': fields.body ? 'true' : null,
          'aria-describedby': described('help-body', false, fields.body),
        },
        state.body ?? '',
      ),
    ),
    categories.length > 0
      ? field(
          'help-category',
          w.category,
          fields.category,
          h(
            'select',
            {
              id: 'help-category',
              class: 'help__input',
              name: 'category',
              'aria-invalid': fields.category ? 'true' : null,
              'aria-describedby': described('help-category', false, fields.category),
            },
            h('option', { value: '' }, w.noCategory),
            categories.map((c) => h('option', { value: c.slug, selected: c.slug === state.category }, c.name)),
          ),
        )
      : null,
    h('p', { class: 'help__note', id: 'help-private' }, w.privateNote),
    state.problem ? problemView(state.problem) : null,
    h(
      'p',
      { class: 'help__buttons' },
      h(
        'button',
        { type: 'submit', class: 'help__button', disabled: state.busy ?? false, 'aria-describedby': 'help-private' },
        w.ask,
      ),
    ),
  );
}

/** The question just asked: private until the team answers. */
export function askedView(q: QuestionSummary, w: Words, link: string | null | undefined, again: () => void): VNode {
  const href = linkFor(link, q);
  return h(
    'div',
    { class: 'help__done' },
    h('h2', { class: 'help__subtitle', tabindex: -1, 'data-focus': true }, w.askedTitle),
    h('p', { class: 'help__card' }, h('strong', {}, q.title)),
    q.public ? null : h('p', { class: 'help__note' }, w.privateNote),
    h('p', { class: 'help__muted' }, w.askedText),
    h(
      'p',
      { class: 'help__buttons' },
      href ? h('a', { class: 'help__button', href }, w.view) : null,
      h('button', { type: 'button', class: 'help__button help__button--ghost', onclick: () => again() }, w.another),
    ),
  );
}

/** A member's session as a component keeps it, in sessionStorage. */
export interface StoredSession {
  session: string;
  expires_at: string;
  name: string;
  email: string;
}

/** The part of sessionStorage the components use. */
export type SessionStore = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;

/** Where the session of a Help key is kept: one per key, so two Helps on a page keep theirs apart. */
export function storageKey(key: string): string {
  return `toolbox-help:session:${key}`;
}

/** The session kept for key, while it lasts. */
export function loadSession(store: SessionStore | undefined, key: string, now = Date.now()): StoredSession | undefined {
  try {
    const text = store?.getItem(storageKey(key));
    if (!text) return undefined;
    const kept = JSON.parse(text) as Partial<StoredSession>;
    if (typeof kept.session !== 'string' || kept.session === '') return undefined;
    if (kept.expires_at && Date.parse(kept.expires_at) <= now) {
      store?.removeItem(storageKey(key));
      return undefined;
    }
    return { session: kept.session, expires_at: kept.expires_at ?? '', name: kept.name ?? '', email: kept.email ?? '' };
  } catch {
    return undefined;
  }
}

/** Keeps the session for key; without a store (a browser that refuses one) it lasts as long as the page. */
export function saveSession(store: SessionStore | undefined, key: string, session: StoredSession | undefined): void {
  try {
    if (session) store?.setItem(storageKey(key), JSON.stringify(session));
    else store?.removeItem(storageKey(key));
  } catch {
    // A browser without storage: the session lasts as long as the page.
  }
}

/** The look of the components, in their shadow root. A site sets --help-accent, --help-radius and --help-font. */
export const STYLES = `
:host {
  display: block;
}
:host([hidden]) {
  display: none;
}
.help {
  --accent: var(--help-accent, #1f5f8b);
  --on-accent: var(--help-on-accent, #fff);
  --ink: var(--help-ink, #17212b);
  --muted: var(--help-muted, #5c6670);
  --line: var(--help-line, #d9dee3);
  --surface: var(--help-surface, #fff);
  --soft: var(--help-soft, #f3f6f8);
  --bad: var(--help-bad, #b42318);
  --good: var(--help-good, #1f6f50);
  --radius: var(--help-radius, 10px);
  color: var(--ink);
  font-family: var(--help-font, inherit);
  line-height: 1.5;
}
.help * {
  box-sizing: border-box;
}
.help [hidden] {
  display: none;
}
.help__live {
  position: absolute;
  width: 1px;
  height: 1px;
  margin: -1px;
  padding: 0;
  overflow: hidden;
  clip: rect(0 0 0 0);
  white-space: nowrap;
  border: 0;
}
.help__title {
  font-size: 1.4rem;
  margin: 0 0 0.3rem;
}
.help__subtitle {
  font-size: 1.15rem;
  margin: 1.2rem 0 0.5rem;
}
.help__muted {
  color: var(--muted);
}
.help__small {
  font-size: 0.88rem;
  margin: 0;
}
.help__items,
.help__replies,
.help__tags {
  list-style: none;
  margin: 0;
  padding: 0;
}
.help__item {
  border-bottom: 1px solid var(--line);
  padding: 0.8rem 0;
}
.help__item-head {
  font-size: 1.05rem;
  margin: 0;
}
.help__item-title {
  color: var(--accent);
  font: inherit;
  font-weight: 600;
  text-align: left;
}
.help__excerpt {
  margin: 0.2rem 0;
  color: var(--muted);
  overflow-wrap: anywhere;
}
.help__meta {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.3rem 0.7rem;
  font-size: 0.88rem;
  color: var(--muted);
  margin: 0.2rem 0;
}
.help__badge {
  display: inline-block;
  font-size: 0.78rem;
  font-weight: 600;
  border-radius: 999px;
  padding: 0.05rem 0.55rem;
  background: var(--soft);
  color: var(--ink);
}
.help__badge--solved {
  background: var(--good);
  color: #fff;
}
.help__badge--private {
  background: var(--ink);
  color: var(--surface);
}
.help__category {
  font-weight: 600;
}
.help__tags {
  display: flex;
  flex-wrap: wrap;
  gap: 0.35rem;
  margin: 0.6rem 0;
}
.help__tag {
  font-size: 0.82rem;
  border: 1px solid var(--line);
  border-radius: 999px;
  padding: 0.05rem 0.6rem;
}
.help__text {
  overflow-wrap: anywhere;
}
.help__text img {
  max-width: 100%;
  height: auto;
}
.help__text pre {
  overflow-x: auto;
  background: var(--soft);
  padding: 0.6rem;
  border-radius: calc(var(--radius) * 0.6);
}
.help__answer {
  border: 1px solid var(--line);
  border-radius: var(--radius);
  padding: 0.7rem 1rem;
  margin: 0.7rem 0;
}
.help__answer--accepted {
  border-color: var(--good);
  border-width: 2px;
}
.help__note {
  border-left: 3px solid var(--accent);
  background: var(--soft);
  padding: 0.5rem 0.8rem;
  border-radius: 0 calc(var(--radius) * 0.6) calc(var(--radius) * 0.6) 0;
}
.help__form {
  display: grid;
  gap: 0.9rem;
  max-width: 40rem;
}
.help__field {
  display: grid;
  gap: 0.3rem;
}
.help__label {
  font-weight: 600;
}
.help__row {
  display: flex;
  gap: 0.5rem;
}
.help__row .help__input {
  flex: 1 1 auto;
}
.help__input {
  width: 100%;
  font: inherit;
  color: inherit;
  background: var(--surface);
  border: 1px solid var(--line);
  border-radius: calc(var(--radius) * 0.7);
  padding: 0.55rem 0.7rem;
}
.help__input--code {
  max-width: 10rem;
  letter-spacing: 0.2em;
}
.help__input[aria-invalid="true"] {
  border-color: var(--bad);
}
textarea.help__input {
  resize: vertical;
}
.help__buttons,
.help__actions,
.help__pager {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.6rem;
  margin: 0.5rem 0;
}
.help__button {
  display: inline-block;
  font: inherit;
  font-weight: 600;
  text-decoration: none;
  border: 1px solid var(--accent);
  background: var(--accent);
  color: var(--on-accent);
  border-radius: calc(var(--radius) * 0.7);
  padding: 0.5rem 1rem;
  cursor: pointer;
}
.help__button--ghost {
  background: transparent;
  color: var(--accent);
}
.help__button:disabled,
.help__toggle[aria-disabled="true"] {
  opacity: 0.6;
  cursor: progress;
}
.help__toggle {
  font: inherit;
  font-size: 0.9rem;
  border: 1px solid var(--line);
  background: var(--surface);
  color: var(--ink);
  border-radius: 999px;
  padding: 0.25rem 0.8rem;
  cursor: pointer;
}
.help__toggle[aria-pressed="true"] {
  border-color: var(--accent);
  background: var(--accent);
  color: var(--on-accent);
}
.help__link {
  font: inherit;
  background: none;
  border: 0;
  padding: 0;
  color: var(--accent);
  text-decoration: underline;
  cursor: pointer;
}
.help__member {
  display: flex;
  flex-wrap: wrap;
  gap: 0.6rem;
  justify-content: space-between;
  font-size: 0.92rem;
  border-bottom: 1px solid var(--line);
  padding-bottom: 0.5rem;
}
.help__problem,
.help__error {
  color: var(--bad);
  margin: 0;
}
.help__problem {
  font-weight: 600;
}
.help__error {
  font-size: 0.9rem;
}
.help__card {
  border: 1px solid var(--line);
  border-radius: var(--radius);
  padding: 0.7rem 1rem;
}
.help a:focus-visible,
.help button:focus-visible,
.help input:focus-visible,
.help select:focus-visible,
.help textarea:focus-visible,
.help [tabindex]:focus-visible {
  outline: 2px solid var(--accent);
  outline-offset: 2px;
}
@media (prefers-reduced-motion: no-preference) {
  .help__button,
  .help__toggle {
    transition: background-color 0.15s, color 0.15s;
  }
}
`;
