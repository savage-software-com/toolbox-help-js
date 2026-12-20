// A fake Help: a fetch that answers as Help's API does, from a team's Help
// in memory, and checks every request it gets and every answer it gives
// against openapi.json. Members sign in with codes; lastCode(email) reads
// the code "mailed".

import type { Answer, Language, MessageLanguage, Problem, Question, QuestionSummary } from '../src/index.js';
import { checkAnswer, checkRequest, match } from './contract.js';

export const BASE = 'http://help.test/api/v1';
export const PUBLIC_KEY = 'help_pk_test';
export const SECRET_KEY = 'help_sk_test';
/** The team's own sites, from which the public key works. */
export const ORIGINS = ['https://www.spaak.example'];
/** The Help's name; the team's, the same in every language. */
export const SITE_NAME = 'Fietsen Spaak';

/** What a request sent, as the fake got it. */
export interface Sent {
  method: string;
  url: URL;
  headers: Record<string, string>;
  body: unknown;
}

type Words = Record<MessageLanguage, string> & Partial<Record<string, string>>;

/** w in lang, else in Dutch, as Help gives a name it has not in a language. */
function nameIn(w: Words, lang: Language): string {
  return w[lang] ?? w.nl;
}

const messages: Record<string, Words> = {
  bad_key: {
    nl: 'De sleutel klopt niet, of is ingetrokken. Stuur hem mee als Authorization: Bearer …',
    en: 'The key is wrong, or revoked. Send it as Authorization: Bearer …',
    it: 'La chiave non è giusta, o è stata revocata. Inviala come Authorization: Bearer …',
  },
  secret_in_browser: {
    nl: 'Een geheime sleutel hoort op een server, nooit in een browser.',
    en: 'A secret key belongs on a server, never in a browser.',
    it: 'Una chiave segreta va su un server, mai in un browser.',
  },
  origin: {
    nl: 'Deze openbare sleutel werkt alleen vanaf de sites van het team.',
    en: "This public key works only from the team's sites.",
    it: 'Questa chiave pubblica funziona solo dai siti del team.',
  },
  sign_in: {
    nl: 'Log eerst in met een code per mail; stuur de sessie mee als Help-Member.',
    en: 'Sign in first with a code by mail; send the session as Help-Member.',
    it: 'Accedi prima con un codice via email; invia la sessione come Help-Member.',
  },
  signed_out: {
    nl: 'Je bent niet meer ingelogd. Vraag een nieuwe code.',
    en: 'You are no longer signed in. Ask for a new code.',
    it: 'Non sei più connesso. Chiedi un nuovo codice.',
  },
  bad_json: {
    nl: 'De gegevens zijn geen geldige JSON, of hebben velden die de API niet kent.',
    en: 'The data is not valid JSON, or has fields the API does not know.',
    it: "I dati non sono JSON valido, o hanno campi che l'API non conosce.",
  },
  invalid: {
    nl: 'Niet alles klopt; zie per veld.',
    en: 'Not everything is right; see each field.',
    it: 'Non è tutto giusto; vedi ogni campo.',
  },
  code: {
    nl: 'Deze code klopt niet, of is verlopen. Kijk of je de laatste code gebruikt, of vraag een nieuwe.',
    en: 'This code is wrong or has expired. Check that you use the latest code, or ask for a new one.',
    it: "Questo codice non è corretto o è scaduto. Controlla di usare l'ultimo codice, oppure chiedine uno nuovo.",
  },
  code_field: {
    nl: 'Deze code klopt niet, of is verlopen.',
    en: 'This code is wrong, or has expired.',
    it: 'Questo codice non è giusto, o è scaduto.',
  },
  members_limit: {
    nl: 'Deze Help heeft het grootste aantal leden van zijn pakket bereikt.',
    en: 'This Help has reached the most members of its package.',
    it: 'Questo Help ha raggiunto il numero massimo di membri del suo pacchetto.',
  },
  not_found: {
    nl: 'Deze vraag bestaat niet, of je mag hem niet zien.',
    en: 'This question does not exist, or you may not see it.',
    it: 'Questa domanda non esiste, o non puoi vederla.',
  },
  forbidden: { nl: 'Dit mag je hier niet.', en: 'You may not do this here.', it: 'Qui non puoi farlo.' },
  too_many_codes: {
    nl: 'Er zijn al vijf codes naar dit adres gestuurd. Kijk in je mail, of probeer het over een uur opnieuw.',
    en: 'Five codes have already been sent to this address. Check your mail, or try again in an hour.',
    it: "Sono già stati mandati cinque codici a questo indirizzo. Controlla la posta, o riprova tra un'ora.",
  },
  sent: {
    nl: 'Als dit adres klopt, staat er een code in je mail. Hij werkt een kwartier.',
    en: 'If this address is right, a code is in your mail. It works for a quarter of an hour.',
    it: "Se l'indirizzo è giusto, trovi un codice nella tua email. Vale un quarto d'ora.",
  },
  fill: { nl: 'Vul dit in.', en: 'Fill this in.', it: 'Compila questo campo.' },
  title_short: {
    nl: 'Minstens 10 tekens: stel je vraag in een zin.',
    en: 'At least 10 characters: ask your question in a sentence.',
    it: 'Almeno 10 caratteri: fai la tua domanda in una frase.',
  },
  too_long: { nl: 'Te lang.', en: 'Too long.', it: 'Troppo lungo.' },
  email: {
    nl: 'Een e-mailadres zoals naam@bedrijf.nl.',
    en: 'An address such as name@company.com.',
    it: 'Un indirizzo come nome@azienda.it.',
  },
  unknown: { nl: 'Die bestaat niet.', en: 'That does not exist.', it: 'Non esiste.' },
  too_large: {
    nl: 'Een afbeelding mag hooguit 10 MB zijn.',
    en: 'An image may be 10 MB at most.',
    it: "Un'immagine può essere al massimo di 10 MB.",
  },
  image: {
    nl: 'Kies een afbeelding: PNG, JPEG, WebP of GIF.',
    en: 'Choose an image: PNG, JPEG, WebP or GIF.',
    it: "Scegli un'immagine: PNG, JPEG, WebP o GIF.",
  },
};

const intro: Words = {
  nl: 'Vragen over je fiets? Hier staan de antwoorden.',
  en: 'Questions about your bike? The answers are here.',
  it: 'Domande sulla tua bici? Qui ci sono le risposte.',
};

const categories: Array<{ slug: string; name: Words }> = [
  { slug: 'repair', name: { nl: 'Reparatie', en: 'Repair', it: 'Riparazione' } },
  { slug: 'shop', name: { nl: 'Winkel', en: 'Shop', it: 'Negozio' } },
];

const tags: Array<{ slug: string; name: Words }> = [
  { slug: 'tyres', name: { nl: 'Banden', en: 'Tyres', it: 'Gomme' } },
  { slug: 'brakes', name: { nl: 'Remmen', en: 'Brakes', it: 'Freni' } },
];

/** The most images a member uploads, as Help has it. */
const MAX_IMAGE_BYTES = 10 << 20;
const PAGE = 20;

interface StoredAnswer {
  id: string;
  author: string;
  /** The member's address, or '' for the team. */
  by: string;
  body: string;
  helpful: Set<string>;
  created: number;
}

interface StoredQuestion {
  number: number;
  title: string;
  body: string;
  language: Language;
  category: string;
  tags: string[];
  author: string;
  /** The member's address, or '' for the team. */
  by: string;
  public: boolean;
  pinned: boolean;
  views: number;
  same: Set<string>;
  follows: Set<string>;
  accepted: string;
  answers: StoredAnswer[];
  created: number;
  activity: number;
}

interface StoredMember {
  name: string;
  email: string;
}

/** The time of the n-th minute of 1 December 2026. */
function minute(n: number): number {
  return Date.UTC(2026, 11, 1, 9, 0, 0) + n * 60_000;
}

function time(ms: number): string {
  return new Date(ms).toISOString().replace('.000Z', 'Z');
}

/** A title for an address: 12-how-do-i-fix-a-flat-tyre. */
function refOf(number: number, title: string): string {
  const slug = title
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60)
    .replace(/-+$/, '');
  return slug ? `${number}-${slug}` : String(number);
}

function escapeHTML(text: string): string {
  return text.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
}

/** As Help writes Markdown as safe HTML, for the fake: a paragraph per block. */
function htmlOf(markdown: string): string {
  return markdown
    .split(/\n{2,}/)
    .filter((block) => block.trim() !== '')
    .map((block) => `<p>${escapeHTML(block.trim()).replace(/\n/g, '<br>')}</p>`)
    .join('\n');
}

export class FakeHelp {
  /** Every request, as sent. */
  readonly sent: Sent[] = [];
  /** What did not hold to the contract, in requests and answers. */
  readonly problems: string[] = [];
  /** Answers given instead of the next requests' own, as an API in trouble would. */
  readonly forced: Array<{ status: number; problem: Problem; headers?: Record<string, string> }> = [];
  /** The most members; 0 for no limit. */
  membersLimit = 0;
  /** The reports the team got. */
  readonly reports: Array<{ number: number; answer: string; reason: string; by: string }> = [];

  readonly #questions: StoredQuestion[] = [];
  readonly #members = new Map<string, StoredMember>();
  readonly #sessions = new Map<string, string>();
  readonly #codes = new Map<string, string[]>();
  #next = 1;
  #clock = 1000;

  constructor() {
    this.#members.set('anna@example.com', { name: 'Anna', email: 'anna@example.com' });
    this.#members.set('bo@example.com', { name: 'Bo', email: 'bo@example.com' });

    this.#seed({
      title: 'Welkom bij de Help van Spaak',
      body: 'Stel hier je vragen over je fiets.',
      by: '',
      pinned: true,
    });
    const flat = this.#seed({
      title: 'Hoe plak ik een lekke band?',
      body: 'Mijn achterband loopt steeds leeg.\n\nWat moet ik doen?',
      by: 'anna@example.com',
      category: 'repair',
      tags: ['tyres'],
    });
    flat.answers.push(
      {
        id: 'ans_a',
        author: 'Bo',
        by: 'bo@example.com',
        body: 'Koop een nieuwe band.',
        helpful: new Set(),
        created: minute(20),
      },
      {
        id: 'ans_b',
        author: SITE_NAME,
        by: '',
        body: 'Zoek het gat in een bak water, en plak het met een plakker.',
        helpful: new Set(['anna@example.com']),
        created: minute(30),
      },
    );
    flat.accepted = 'ans_b';
    flat.activity = minute(30);

    this.#seed({
      title: 'Zijn jullie op zondag open?',
      body: 'Ik wil zondag langskomen.',
      by: 'bo@example.com',
      category: 'shop',
    });
    this.#seed({
      title: 'Mijn fiets maakt een raar geluid',
      body: 'Het tikt bij elke trap.',
      by: 'bo@example.com',
      public: false,
    });
  }

  #seed(q: {
    title: string;
    body: string;
    by: string;
    pinned?: boolean;
    category?: string;
    tags?: string[];
    public?: boolean;
  }): StoredQuestion {
    const number = this.#questions.length + 1;
    const stored: StoredQuestion = {
      number,
      title: q.title,
      body: q.body,
      language: 'nl',
      category: q.category ?? '',
      tags: q.tags ?? [],
      author: q.by ? (this.#members.get(q.by)?.name ?? q.by) : SITE_NAME,
      by: q.by,
      public: q.public ?? true,
      pinned: q.pinned ?? false,
      views: 10 * number,
      same: new Set(),
      follows: new Set(q.by ? [q.by] : []),
      accepted: '',
      answers: [],
      created: minute(number),
      activity: minute(number),
    };
    this.#questions.push(stored);
    return stored;
  }

  /** The last code "mailed" to email, as a member reads it. */
  lastCode(email: string): string | undefined {
    return this.#codes.get(email.trim().toLowerCase())?.at(-1);
  }

  /** A session of the member with email, as signing in gives: for tests that start signed in. */
  sessionFor(email: string): string {
    const address = email.trim().toLowerCase();
    if (!this.#members.has(address))
      this.#members.set(address, { name: address.split('@')[0] ?? address, email: address });
    const token = `hs_${this.#next++}_${address.replace(/\W/g, '')}`;
    this.#sessions.set(token, address);
    return token;
  }

  /** Makes question number public, as the team does. */
  publish(number: number): void {
    const q = this.#questions.find((q) => q.number === number);
    if (q) q.public = true;
  }

  readonly fetch = (async (input: string | URL | Request, init?: RequestInit): Promise<Response> => {
    const url = new URL(String(input));
    const method = init?.method ?? 'GET';
    const headers = { ...((init?.headers ?? {}) as Record<string, string>) };
    const raw = init?.body;

    let body: string | undefined;
    let bytes = 0;
    if (raw === undefined || raw === null) {
      body = undefined;
    } else if (typeof raw === 'string') {
      body = raw;
      bytes = raw.length;
    } else {
      const buffer = await new Response(raw).arrayBuffer();
      bytes = buffer.byteLength;
      body = `(${bytes} bytes)`;
    }

    let parsed: unknown;
    try {
      parsed = body === undefined ? undefined : JSON.parse(body);
    } catch {
      parsed = body;
    }

    this.sent.push({ method, url, headers, body: parsed });

    const path = url.pathname.slice(new URL(BASE).pathname.length);
    const [status, answer, extra] = this.#answer(method, path, url, headers, parsed, bytes);

    // A request the API refuses as invalid may break the contract's limits:
    // that is what it is refused for.
    const refused = status === 422 || status === 413;
    const checked = new URL(path + url.search, 'http://x');
    this.problems.push(...checkRequest(method, checked, headers, body, { limits: !refused }));

    const text = status === 204 ? '' : JSON.stringify(answer);
    this.problems.push(...checkAnswer(method, path, status, 'application/json', text));

    return new Response(status === 204 ? null : text, {
      status,
      headers: { 'Content-Type': 'application/json; charset=utf-8', ...extra },
    });
  }) as typeof fetch;

  #answer(
    method: string,
    path: string,
    url: URL,
    headers: Record<string, string>,
    input: unknown,
    bytes: number,
  ): [number, unknown, Record<string, string>?] {
    const lang = this.#language(url, headers);
    const say = (key: string) => messages[key]?.[lang] ?? key;
    const problem = (status: number, error: string, more: Partial<Problem> = {}): [number, Problem] => [
      status,
      { error, message: say(error), ...more },
    ];
    const invalid = (fields: Record<string, string>): [number, Problem] => problem(422, 'invalid', { fields });

    const forced = this.forced.shift();
    if (forced) return [forced.status, forced.problem, forced.headers ?? {}];

    const header = (name: string) =>
      Object.entries(headers)
        .find(([h]) => h.toLowerCase() === name.toLowerCase())?.[1]
        ?.trim() ?? '';

    // The key, and where it is sent from: Help's withKey.
    const key = header('Authorization').replace(/^Bearer /, '');
    if (key !== PUBLIC_KEY && key !== SECRET_KEY) return problem(401, 'bad_key');

    const origin = header('Origin');
    if (key === SECRET_KEY && origin !== '') return problem(403, 'secret_in_browser');
    // From Node a request has no Origin; from a browser it is one of the team's sites.
    if (key === PUBLIC_KEY && origin !== '' && !ORIGINS.includes(origin)) return problem(403, 'origin');

    let member: StoredMember | undefined;
    const token = header('Help-Member');
    if (token !== '') {
      const email = this.#sessions.get(token);
      member = email === undefined ? undefined : this.#members.get(email);
      if (!member) return problem(401, 'signed_out');
    }

    const found = match(method, path);
    if (!found) return problem(404, 'not_found');

    const json = method === 'POST' || method === 'PUT' ? input : undefined;
    const wantsJSON = found.operation.requestBody?.content['application/json'] !== undefined;
    if (wantsJSON && (typeof json !== 'object' || json === null || Array.isArray(json)))
      return problem(400, 'bad_json');
    const body = (json ?? {}) as Record<string, unknown>;
    const text = (name: string) => (typeof body[name] === 'string' ? (body[name] as string).trim() : '');

    const needMember = (): [number, Problem] | undefined => (member ? undefined : problem(401, 'sign_in'));
    const question = (): StoredQuestion | undefined => {
      const q = this.#questions.find((q) => q.number === Number(found.params.number));
      return q && this.#visible(q, member) ? q : undefined;
    };

    switch (`${method} ${found.path}`) {
      case 'GET /site':
        return [
          200,
          {
            name: SITE_NAME,
            intro: intro[lang],
            contact_email: 'help@spaak.example',
            url: 'https://www.spaak.example/help',
            categories: categories.map((c) => ({
              slug: c.slug,
              name: nameIn(c.name, lang),
              questions: this.#questions.filter((q) => q.public && q.category === c.slug).length,
            })),
            tags: tags.map((t) => ({
              slug: t.slug,
              name: nameIn(t.name, lang),
              questions: this.#questions.filter((q) => q.public && q.tags.includes(t.slug)).length,
            })),
          },
        ];

      case 'GET /questions':
        return this.#list(url, member, lang, problem);

      case 'POST /questions': {
        const refused = needMember();
        if (refused || !member) return refused ?? problem(401, 'sign_in');

        const fields: Record<string, string> = {};
        const title = text('title');
        if (title === '') fields.title = say('fill');
        else if ([...title].length < 10) fields.title = say('title_short');
        else if ([...title].length > 200) fields.title = say('too_long');
        const qBody = text('body');
        if (qBody === '') fields.body = say('fill');
        else if ([...qBody].length > 20000) fields.body = say('too_long');
        const category = text('category');
        if (category && !categories.some((c) => c.slug === category)) fields.category = say('unknown');
        const qTags = Array.isArray(body.tags) ? (body.tags as unknown[]).map(String) : [];
        if (qTags.length > 5 || qTags.some((t) => !tags.some((known) => known.slug === t)))
          fields.tags = say('unknown');
        if (Object.keys(fields).length > 0) return invalid(fields);

        const stored = this.#seed({ title, body: qBody, by: member.email, category, tags: qTags, public: false });
        stored.language = lang;
        stored.author = member.name;
        stored.views = 0;
        stored.created = minute(this.#clock++);
        stored.activity = stored.created;
        return [201, this.#summary(stored, member, lang)];
      }

      case 'GET /questions/{number}': {
        const q = question();
        if (!q) return problem(404, 'not_found');
        if (q.by !== member?.email && url.searchParams.get('count') !== '0') q.views++;
        return [200, this.#full(q, member, lang, url.searchParams.get('answers') === 'newest')];
      }

      case 'POST /questions/{number}/answers': {
        const refused = needMember();
        if (refused || !member) return refused ?? problem(401, 'sign_in');
        const q = question();
        if (!q) return problem(404, 'not_found');
        if (!q.public && q.by !== member.email) return problem(403, 'forbidden');
        const answer = text('body');
        if (answer === '') return invalid({ body: say('fill') });
        if ([...answer].length > 20000) return invalid({ body: say('too_long') });

        const stored: StoredAnswer = {
          id: `ans_${this.#next++}`,
          author: member.name,
          by: member.email,
          body: answer,
          helpful: new Set(),
          created: minute(this.#clock++),
        };
        q.answers.push(stored);
        q.activity = stored.created;
        return [201, { id: stored.id, created_at: time(stored.created) }];
      }

      case 'POST /questions/{number}/same':
      case 'POST /questions/{number}/follow': {
        const refused = needMember();
        if (refused || !member) return refused ?? problem(401, 'sign_in');
        const q = question();
        if (!q) return problem(404, 'not_found');
        const set = found.path.endsWith('/same') ? q.same : q.follows;
        return [200, { on: toggle(set, member.email) }];
      }

      case 'POST /questions/{number}/answers/{id}/helpful': {
        const refused = needMember();
        if (refused || !member) return refused ?? problem(401, 'sign_in');
        const answer = question()?.answers.find((a) => a.id === found.params.id);
        if (!answer) return problem(404, 'not_found');
        return [200, { on: toggle(answer.helpful, member.email) }];
      }

      case 'POST /questions/{number}/accept': {
        const refused = needMember();
        if (refused || !member) return refused ?? problem(401, 'sign_in');
        const q = question();
        if (!q) return problem(404, 'not_found');
        if (q.by !== member.email) return problem(403, 'forbidden');
        const id = text('answer');
        if (!q.answers.some((a) => a.id === id)) return invalid({ answer: say('unknown') });
        const was = q.accepted === id;
        q.accepted = was ? '' : id;
        return [200, { on: !was }];
      }

      case 'POST /questions/{number}/report': {
        const refused = needMember();
        if (refused || !member) return refused ?? problem(401, 'sign_in');
        const q = question();
        if (!q) return problem(404, 'not_found');
        const reason = text('reason');
        if (reason === '') return invalid({ reason: say('fill') });
        if ([...reason].length > 500) return invalid({ reason: say('too_long') });
        const answer = text('answer');
        if (answer && !q.answers.some((a) => a.id === answer)) return problem(404, 'not_found');
        this.reports.push({ number: q.number, answer, reason, by: member.email });
        return [204, undefined];
      }

      case 'POST /members/code': {
        const email = text('email').toLowerCase();
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return invalid({ email: say('email') });
        const codes = this.#codes.get(email) ?? [];
        if (codes.length >= 5)
          return [429, { error: 'too_many', message: say('too_many_codes') }, { 'Retry-After': '3600' }];
        codes.push(String(100000 + ((this.#next++ * 7919) % 900000)));
        this.#codes.set(email, codes);
        return [202, { message: say('sent') }];
      }

      case 'POST /members/session': {
        const email = text('email').toLowerCase();
        const code = text('code').replace(/\D/g, '');
        const wanted = this.#codes.get(email)?.at(-1);
        if (!wanted || code !== wanted) {
          return problem(422, 'code', { fields: { code: say('code_field') } });
        }

        let fresh = false;
        if (!this.#members.has(email)) {
          if (this.membersLimit > 0 && this.#members.size >= this.membersLimit) return problem(403, 'members_limit');
          this.#members.set(email, { name: (email.split('@')[0] ?? email).slice(0, 60), email });
          fresh = true;
        }
        this.#codes.delete(email);

        const session = this.sessionFor(email);
        const signed = this.#members.get(email) as StoredMember;
        return [
          201,
          {
            session,
            expires_at: time(Date.UTC(2027, 0, 18, 9, 0, 0)),
            new: fresh,
            member: { name: signed.name, email: signed.email },
          },
        ];
      }

      case 'DELETE /members/session': {
        const refused = needMember();
        if (refused) return refused;
        this.#sessions.delete(token);
        return [204, undefined];
      }

      case 'GET /members/me': {
        const refused = needMember();
        if (refused || !member) return refused ?? problem(401, 'sign_in');
        return [200, { name: member.name, email: member.email }];
      }

      case 'PUT /members/me': {
        const refused = needMember();
        if (refused || !member) return refused ?? problem(401, 'sign_in');
        // A longer name is cut at 80 characters.
        const name = [...text('name')].slice(0, 80).join('');
        if (name === '') return invalid({ name: say('fill') });
        member.name = name;
        return [200, { name: member.name, email: member.email }];
      }

      case 'POST /images': {
        const refused = needMember();
        if (refused) return refused;
        const type = header('Content-Type').split(';')[0] ?? '';
        if (!['image/png', 'image/jpeg', 'image/webp', 'image/gif'].includes(type)) {
          return invalid({ image: say('image') });
        }
        if (bytes > MAX_IMAGE_BYTES) return problem(413, 'too_large');
        if (bytes === 0) return problem(400, 'bad_image', { message: say('image') });

        const id = `img_${this.#next++}`;
        const name = url.searchParams.get('name') || 'image';
        return [201, { id, name, url: `${BASE}/images/${id}?t=team.1.sig`, markdown: `![${name}](image:${id})` }];
      }
    }

    return problem(404, 'not_found');
  }

  #list(
    url: URL,
    member: StoredMember | undefined,
    lang: Language,
    problem: (status: number, error: string, more?: Partial<Problem>) => [number, Problem],
  ): [number, unknown] {
    const q = url.searchParams;
    const sort = q.get('sort') || 'new';
    if (!['new', 'popular', 'unanswered', 'solved'].includes(sort)) {
      return problem(422, 'invalid', { fields: { sort: 'new, popular, unanswered, solved' } });
    }

    const mine = q.get('mine') === '1' || q.get('mine') === 'true';
    if (mine && !member) return problem(401, 'sign_in');

    const page = Math.max(1, Number.parseInt(q.get('page') ?? '', 10) || 1);
    const words = (q.get('q') ?? '').trim().toLowerCase();
    const category = q.get('category') ?? '';
    const tag = q.get('tag') ?? '';

    let list = this.#questions.filter((s) => this.#visible(s, member));
    if (mine) list = list.filter((s) => s.by === member?.email);
    if (words) list = list.filter((s) => `${s.title} ${s.body}`.toLowerCase().includes(words));
    if (category) list = list.filter((s) => s.category === category);
    if (tag) list = list.filter((s) => s.tags.includes(tag));

    if (sort === 'unanswered') list = list.filter((s) => s.answers.length === 0);
    if (sort === 'solved') list = list.filter((s) => s.accepted !== '');
    list.sort((a, b) =>
      sort === 'popular'
        ? b.same.size - a.same.size || b.views - a.views || b.created - a.created
        : sort === 'new'
          ? b.created - a.created
          : b.activity - a.activity,
    );

    const plain = page === 1 && !words && !category && !tag && !mine && sort === 'new';
    const pinned = plain ? list.filter((s) => s.pinned).slice(0, 5) : [];
    const slice = list.slice((page - 1) * PAGE, page * PAGE + 1);
    const more = slice.length > PAGE;

    return [
      200,
      {
        questions: slice
          .slice(0, PAGE)
          .filter((s) => !plain || !s.pinned)
          .map((s) => this.#summary(s, member, lang)),
        pinned: pinned.map((s) => this.#summary(s, member, lang)),
        page,
        more,
      },
    ];
  }

  #visible(q: StoredQuestion, member: StoredMember | undefined): boolean {
    return q.public || (member !== undefined && q.by === member.email);
  }

  #summary(q: StoredQuestion, member: StoredMember | undefined, lang: Language): QuestionSummary {
    const category = categories.find((c) => c.slug === q.category);
    const summary: QuestionSummary = {
      number: q.number,
      ref: refOf(q.number, q.title),
      title: q.title,
      excerpt: q.body.replace(/\s+/g, ' ').slice(0, 200),
      language: q.language,
      tags: q.tags.map((slug) => ({
        slug,
        name: ((t) => (t ? nameIn(t.name, lang) : slug))(tags.find((t) => t.slug === slug)),
      })),
      author: q.author,
      by_team: q.by === '',
      public: q.public,
      pinned: q.pinned,
      solved: q.accepted !== '',
      answers: q.answers.length,
      same_question: q.same.size,
      views: q.views,
      mine: member !== undefined && q.by === member.email,
      indexable: q.public && q.answers.length > 0,
      created_at: time(q.created),
      activity_at: time(q.activity),
      url: `https://www.spaak.example/help/${refOf(q.number, q.title)}`,
    };
    if (category) summary.category = { slug: category.slug, name: nameIn(category.name, lang) };
    return summary;
  }

  #full(q: StoredQuestion, member: StoredMember | undefined, lang: Language, newest: boolean): Question {
    const key = member?.email ?? '';
    const replies = [...q.answers].sort((a, b) => {
      const first = Number(b.id === q.accepted) - Number(a.id === q.accepted);
      if (first !== 0) return first;
      return newest ? b.created - a.created : b.helpful.size - a.helpful.size || a.created - b.created;
    });

    return {
      ...this.#summary(q, member, lang),
      body: q.body,
      html: htmlOf(q.body),
      images: [],
      replies: replies.map(
        (a): Answer => ({
          id: a.id,
          author: a.author,
          by_team: a.by === '',
          body: a.body,
          html: htmlOf(a.body),
          accepted: a.id === q.accepted,
          helpful: a.helpful.size,
          mine: key !== '' && a.by === key,
          helpful_by_me: key !== '' && a.helpful.has(key),
          created_at: time(a.created),
        }),
      ),
      marks: { same_question: key !== '' && q.same.has(key), follows: key !== '' && q.follows.has(key) },
      can: {
        answer: member !== undefined && (q.public || q.by === key),
        accept: key !== '' && q.by === key,
        mark: !!member,
      },
    };
  }

  #language(url: URL, headers: Record<string, string>): Language {
    const accept = Object.entries(headers).find(([h]) => h.toLowerCase() === 'accept-language')?.[1];
    for (const asked of [url.searchParams.get('lang'), accept?.slice(0, 2)]) {
      if (asked === 'nl' || asked === 'en' || asked === 'it') return asked;
    }
    return 'nl';
  }
}

/** Turns value on or off in set: whether it is on now. */
function toggle(set: Set<string>, value: string): boolean {
  if (set.has(value)) {
    set.delete(value);
    return false;
  }
  set.add(value);
  return true;
}
