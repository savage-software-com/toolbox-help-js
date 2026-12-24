/**
 * The JavaScript and TypeScript client of the API of Help
 * (https://help.savage-software.com/api/v1, openapi.json in this package).
 *
 * In a browser, on one of the team's own sites, use the public key:
 *
 *   const help = new Help({ key: 'help_pk_…', language: 'nl' });
 *   const site = await help.site();
 *   const { questions } = await help.questions({ sort: 'popular' });
 *   const question = await help.question(questions[0].number);
 *
 * A customer signs in with a code by mail, and asks with the session:
 *
 *   await help.requestCode('femke@example.com');
 *   const { session } = await help.signIn('femke@example.com', '123456');
 *   await help.ask({ title: 'How do I fix a flat tyre?', body: '…' }, { session });
 *
 * On a server, use the secret key (help_sk_…): it does the same, never from
 * a browser.
 */

/** The version of this client. */
export const VERSION = '0.2.1';

/** A language of Help's own messages and words. */
export type MessageLanguage = 'nl' | 'en' | 'it';

/**
 * A language to ask for, such as da: the questions and the names of
 * categories and tags come in it when the team has it (chosen at Account),
 * otherwise in the team's main language; Help's own messages in it when it
 * is nl, en or it, otherwise in Dutch.
 */
export type Language = MessageLanguage | (string & {});

/** The languages of Help's own messages and words. */
export const LANGUAGES = ['nl', 'en', 'it'] as const satisfies readonly MessageLanguage[];

/** A category or a tag of the Help, with how many questions it has. */
export interface Label {
  slug: string;
  name: string;
  questions?: number;
}

/** A tag of a question. */
export interface Tag {
  slug: string;
  name: string;
}

/** The team's Help: what its own site needs to show it. */
export interface Site {
  name: string;
  intro: string;
  contact_email?: string;
  /** The Help on the team's own site, when the team gave its address. */
  url?: string;
  categories: Label[];
  tags: Label[];
}

/** A question in a list. */
export interface QuestionSummary {
  number: number;
  /** The number and the title, for an address: 12-how-do-i-… */
  ref: string;
  title: string;
  /** The start of the text without Markdown. */
  excerpt: string;
  language: Language;
  category?: Label;
  tags: Tag[];
  /** The name the asker goes by. */
  author: string;
  by_team: boolean;
  /** False until the team makes it public: only its asker and the team see it. */
  public: boolean;
  pinned: boolean;
  solved: boolean;
  answers: number;
  same_question: number;
  views: number;
  /** The member's own question. */
  mine: boolean;
  /** Public with an answer: for search engines. Anything else is noindex. */
  indexable: boolean;
  /** RFC 3339. */
  created_at: string;
  activity_at: string;
  /** The question on the team's own site, when the team gave its address. */
  url?: string;
}

/** A page of questions. */
export interface QuestionList {
  questions: QuestionSummary[];
  /** The pinned questions, apart: only on the first page of new without a search or filter. */
  pinned: QuestionSummary[];
  page: number;
  /** Whether there is a next page. */
  more: boolean;
  /** How many questions the list has on all its pages. */
  total?: number;
  /** How many questions a page has. */
  page_size?: number;
}

/** An image in a question's text. */
export interface ImageRef {
  id: string;
  /** A signed address of the API, for whom may see it. */
  url: string;
  width: number;
  height: number;
}

/** An answer to a question. */
export interface Answer {
  id: string;
  author: string;
  by_team: boolean;
  /** Markdown. */
  body: string;
  /** Safe HTML Help wrote from the Markdown. */
  html: string;
  accepted: boolean;
  helpful: number;
  mine: boolean;
  helpful_by_me: boolean;
  created_at: string;
}

/** What the member did with a question. */
export interface Marks {
  same_question: boolean;
  follows: boolean;
}

/** What the visitor may do with a question. */
export interface Can {
  answer: boolean;
  accept: boolean;
  mark: boolean;
}

/** A question with its text and its answers, the accepted one first. */
export interface Question extends QuestionSummary {
  /** Markdown, with images as ![name](image:id). */
  body: string;
  /** Safe HTML, with the images at signed addresses of the API. */
  html: string;
  images: ImageRef[];
  replies: Answer[];
  marks: Marks;
  can: Can;
}

/** What to ask a page of questions of. */
export interface ListQuery {
  /** new (default), popular, unanswered or solved. */
  sort?: 'new' | 'popular' | 'unanswered' | 'solved';
  /** Words the title or text has. */
  query?: string;
  /** A category's slug. */
  category?: string;
  /** A tag's slug. */
  tag?: string;
  /** The page, from 1; 20 questions a page. */
  page?: number;
  /** Only the member's own questions; needs a session. */
  mine?: boolean;
}

/** How to get a question. */
export interface QuestionQuery {
  /** best (default) or newest; the accepted answer stays first. */
  answers?: 'best' | 'newest';
  /** False to not count this as a view, such as for a page a server renders again. */
  count?: boolean;
}

/** A new question: the text is Markdown, with images as ![name](image:id) from uploadImage. */
export interface NewQuestion {
  /** 10 to 200 characters. */
  title: string;
  body: string;
  /** A category's slug. */
  category?: string;
  /** Tags' slugs, at most 5. */
  tags?: string[];
}

/** An answer just given. */
export interface AnswerResult {
  id: string;
  created_at: string;
}

/** A member: the name they go by, and their address. */
export interface Member {
  name: string;
  email: string;
}

/** A member signed in with a code. */
export interface Session {
  /** For the header Help-Member; keep it like a password, never in an address. */
  session: string;
  expires_at: string;
  /** A member since this sign-in: let them choose a name (setName). */
  new: boolean;
  member: Member;
}

/** An image just uploaded, for a question or answer. */
export interface Image {
  id: string;
  name: string;
  url: string;
  /** ![name](image:id), for the text. */
  markdown: string;
}

/** The language and the member's session of one call, over the client's own. */
export interface CallOptions {
  language?: Language;
  /** The session of a member signed in with a code; '' for none. */
  session?: string;
  /**
   * On a server, for whom the call is: the visitor's internet address. Help
   * then limits each visitor on their own, so that one of them cannot use up
   * the limit of the whole site. Give the address of the connection, or the
   * one the site's own proxy saw, never a header a visitor can write. It is
   * sent with a secret key only.
   */
  visitor?: string;
}

/** What the API answers when a request did not go. */
export interface Problem {
  error: string;
  message: string;
  fields?: Record<string, string>;
}

/** The codes of the API's errors (HelpError.code). */
export const ERROR_CODES = [
  /** No key, or one that is wrong or revoked. */
  'bad_key',
  /** A secret key sent from a browser. Revoke it. */
  'secret_in_browser',
  /** A public key used from a site not on the team's list. */
  'origin',
  /** The team's access to Help has ended. */
  'ended',
  /** The call needs a member: sign in with a code first. */
  'sign_in',
  /** The session ended or is unknown: sign in again. */
  'signed_out',
  /** Help did not understand the request. */
  'bad_json',
  /** HelpError.fields says per field what is wrong. */
  'invalid',
  /** The code of the mail is wrong or expired. */
  'code',
  /** The Help has as many members as its package allows. */
  'members_limit',
  /** No such question or answer, or not for this visitor. */
  'not_found',
  /** The visitor may not do this. */
  'forbidden',
  /** The image is too large. */
  'too_large',
  /** The image did not arrive well. */
  'bad_image',
  /** Too many requests; see HelpError.retryAfter. */
  'too_many',
  /** Help could not do it now; the message holds a request ID. */
  'server_error',
] as const;

/** A code of the API's errors. */
export type ErrorCode = (typeof ERROR_CODES)[number];

/** What HelpError gets to know of a refused request. */
export interface HelpErrorInit {
  status: number;
  code: string;
  message: string;
  fields?: Record<string, string> | undefined;
  retryAfter?: number | undefined;
}

/**
 * A request the API refused or could not do. `message` is a sentence for
 * the person, in the language asked; `code` is what to act on.
 */
export class HelpError extends Error {
  override readonly name = 'HelpError';
  /** The HTTP status; 0 for a call the client did not send (sign_in without a session). */
  readonly status: number;
  /**
   * What to act on, one of ERROR_CODES; empty when the answer was no error
   * of the API (a proxy in between, for instance), with its text as message.
   */
  readonly code: ErrorCode | '' | (string & Record<never, never>);
  /** Per field (title, body, category, tags, email, code, name, reason, image, sort) what is wrong. */
  readonly fields: Readonly<Record<string, string>>;
  /** How many seconds to wait, for `too_many` (Retry-After). */
  readonly retryAfter: number | undefined;

  constructor(init: HelpErrorInit) {
    super(init.message);
    this.status = init.status;
    this.code = init.code;
    this.fields = init.fields ?? {};
    this.retryAfter = init.retryAfter;
  }

  /** The error as the API sent it. */
  toProblem(): Problem {
    const problem: Problem = { error: this.code, message: this.message };
    if (Object.keys(this.fields).length > 0) {
      problem.fields = { ...this.fields };
    }
    return problem;
  }
}

/** Whether err is an error of the API, with code when one is given. */
export function isHelpError(err: unknown, code?: ErrorCode): err is HelpError {
  return err instanceof HelpError && (code === undefined || err.code === code);
}

/** Whether err says the member must sign in (again): sign_in or signed_out. */
export function isSignedOut(err: unknown): err is HelpError {
  return isHelpError(err, 'sign_in') || isHelpError(err, 'signed_out');
}

/** How the client talks to Help. */
export interface HelpOptions {
  /** A key of the team: help_pk_… in a browser on the team's sites, help_sk_… on a server. */
  key: string;
  /** Help's API; https://help.savage-software.com/api/v1 when absent. */
  baseUrl?: string;
  /** The language of the questions, names and messages, such as da (see Language). */
  language?: Language;
  /** The session of a member signed in with a code, for every call that takes one. */
  session?: string;
  /** The fetch to use; the global one when absent. */
  fetch?: typeof fetch;
}

/** The default address of the API. */
export const DEFAULT_BASE_URL = 'https://help.savage-software.com/api/v1';

/** The header with the session of a member. */
export const MEMBER_HEADER = 'Help-Member';

/** The header with the internet address of the visitor a server asks for. */
export const VISITOR_HEADER = 'Help-Visitor';

/** The prefixes of the keys. */
export const PUBLIC_PREFIX = 'help_pk_';
export const SECRET_PREFIX = 'help_sk_';

/** Whether a call sends the member's session: never, when there is one, or it needs one. */
type SessionUse = 'none' | 'optional' | 'required';

interface CallRequest {
  query?: Record<string, string>;
  body?: unknown;
  raw?: { type: string; data: BodyInit };
  member: SessionUse;
  options: CallOptions;
}

/** The client of Help's API. */
export class Help {
  readonly #key: string;
  readonly #base: string;
  readonly #language: Language | undefined;
  readonly #session: string | undefined;
  readonly #fetch: typeof fetch;

  constructor(options: HelpOptions) {
    if (!options?.key) {
      throw new TypeError('toolbox-help: give a key of the team (help_pk_…, help_sk_…)');
    }

    if (!options.key.startsWith(PUBLIC_PREFIX) && !options.key.startsWith(SECRET_PREFIX)) {
      throw new TypeError('toolbox-help: a key of Help starts with help_pk_ or help_sk_');
    }

    if (
      options.key.startsWith(SECRET_PREFIX) &&
      typeof (globalThis as { document?: unknown }).document !== 'undefined'
    ) {
      throw new TypeError('toolbox-help: a secret key belongs on a server, never in a browser');
    }

    this.#key = options.key;
    this.#base = (options.baseUrl ?? DEFAULT_BASE_URL).replace(/\/+$/, '');
    this.#language = options.language;
    this.#session = options.session || undefined;
    this.#fetch = options.fetch ?? globalThis.fetch.bind(globalThis);
  }

  /** Whether the client has a secret key. */
  get secret(): boolean {
    return this.#key.startsWith(SECRET_PREFIX);
  }

  /** A copy of the client with a member's session ('' for none) for every call. */
  withSession(session: string): Help {
    const options: HelpOptions = { key: this.#key, baseUrl: this.#base, session, fetch: this.#fetch };
    if (this.#language) options.language = this.#language;
    return new Help(options);
  }

  /** The Help: its name, intro, address on the team's site, categories and tags. */
  site(options: CallOptions = {}): Promise<Site> {
    return this.#call<Site>('GET', '/site', { member: 'none', options });
  }

  /**
   * A page of the questions the visitor may see: the public ones, and with a
   * session the member's own. The first page of new without a search or
   * filter has the pinned questions apart.
   */
  questions(query: ListQuery = {}, options: CallOptions = {}): Promise<QuestionList> {
    const params: Record<string, string> = {};
    if (query.sort) params.sort = query.sort;
    if (query.query) params.q = query.query;
    if (query.category) params.category = query.category;
    if (query.tag) params.tag = query.tag;
    if (query.page !== undefined) params.page = String(query.page);
    if (query.mine) params.mine = '1';

    return this.#call<QuestionList>('GET', '/questions', {
      query: params,
      member: query.mine ? 'required' : 'optional',
      options,
    });
  }

  /** A question with its answers, the accepted one first. A private one is only its asker's. */
  async question(number: number, query: QuestionQuery = {}, options: CallOptions = {}): Promise<Question> {
    const params: Record<string, string> = {};
    if (query.answers) params.answers = query.answers;
    if (query.count === false) params.count = '0';

    return this.#call<Question>('GET', `/questions/${numberOf(number)}`, {
      query: params,
      member: 'optional',
      options,
    });
  }

  /** Asks a question as the member: private, until the team makes it public. */
  ask(input: NewQuestion, options: CallOptions = {}): Promise<QuestionSummary> {
    const body: NewQuestion = { title: input.title, body: input.body };
    if (input.category) body.category = input.category;
    if (input.tags && input.tags.length > 0) body.tags = [...input.tags];

    return this.#call<QuestionSummary>('POST', '/questions', { body, member: 'required', options });
  }

  /** Answers a public question, or the member's own; the body is Markdown. */
  async answer(number: number, body: string, options: CallOptions = {}): Promise<AnswerResult> {
    return this.#call<AnswerResult>('POST', `/questions/${numberOf(number)}/answers`, {
      body: { body },
      member: 'required',
      options,
    });
  }

  /** Marks the question as the member's question too, or no longer; whether the mark is on now. */
  async toggleSame(number: number, options: CallOptions = {}): Promise<boolean> {
    return (
      await this.#call<{ on: boolean }>('POST', `/questions/${numberOf(number)}/same`, { member: 'required', options })
    ).on;
  }

  /** Makes the member follow the question, or no longer; whether they follow it now. */
  async toggleFollow(number: number, options: CallOptions = {}): Promise<boolean> {
    return (
      await this.#call<{ on: boolean }>('POST', `/questions/${numberOf(number)}/follow`, {
        member: 'required',
        options,
      })
    ).on;
  }

  /** Marks an answer as the answer to the member's own question, or takes the mark away; whether it is now. */
  async accept(number: number, answerId: string, options: CallOptions = {}): Promise<boolean> {
    return (
      await this.#call<{ on: boolean }>('POST', `/questions/${numberOf(number)}/accept`, {
        body: { answer: answerId },
        member: 'required',
        options,
      })
    ).on;
  }

  /** Marks an answer as helpful for the member, or no longer; whether the mark is on now. */
  async toggleHelpful(number: number, answerId: string, options: CallOptions = {}): Promise<boolean> {
    return (
      await this.#call<{ on: boolean }>(
        'POST',
        `/questions/${numberOf(number)}/answers/${encodeURIComponent(answerId)}/helpful`,
        { member: 'required', options },
      )
    ).on;
  }

  /** Reports the question (answerId '') or one of its answers to the team, with what is wrong. */
  async report(number: number, answerId: string, reason: string, options: CallOptions = {}): Promise<void> {
    const body: { answer?: string; reason: string } = { reason };
    if (answerId) body.answer = answerId;

    await this.#call<undefined>('POST', `/questions/${numberOf(number)}/report`, { body, member: 'required', options });
  }

  /**
   * Mails a code to the address, which works a quarter of an hour; the
   * answer is the same whether the address is a member's or not: the API's
   * message, for the person.
   */
  async requestCode(email: string, options: CallOptions = {}): Promise<string> {
    return (
      await this.#call<{ message: string }>('POST', '/members/code', { body: { email }, member: 'none', options })
    ).message;
  }

  /** Signs a member in with the code of the mail: the session, for the calls that take one. */
  signIn(email: string, code: string, options: CallOptions = {}): Promise<Session> {
    return this.#call<Session>('POST', '/members/session', { body: { email, code }, member: 'none', options });
  }

  /** Ends the member's session. */
  async signOut(options: CallOptions = {}): Promise<void> {
    await this.#call<undefined>('DELETE', '/members/session', { member: 'required', options });
  }

  /** The member signed in. */
  me(options: CallOptions = {}): Promise<Member> {
    return this.#call<Member>('GET', '/members/me', { member: 'required', options });
  }

  /** Changes the name the member goes by; Help cuts a longer one at 80 characters. */
  setName(name: string, options: CallOptions = {}): Promise<Member> {
    return this.#call<Member>('PUT', '/members/me', { body: { name }, member: 'required', options });
  }

  /**
   * Uploads an image (PNG, JPEG, WebP or GIF) for the member's question or
   * answer: put its `markdown` in the text. contentType '' takes the type of
   * a Blob or File.
   */
  async uploadImage(
    name: string,
    contentType: string,
    data: Blob | ArrayBuffer | Uint8Array,
    options: CallOptions = {},
  ): Promise<Image> {
    const type = contentType || (typeof Blob !== 'undefined' && data instanceof Blob ? data.type : '');
    if (!type) {
      throw new TypeError('toolbox-help: give the type of the image (image/png, image/jpeg, image/webp, image/gif)');
    }

    const query: Record<string, string> = {};
    if (name) query.name = name;

    return this.#call<Image>('POST', '/images', {
      query,
      raw: { type, data: data as BodyInit },
      member: 'required',
      options,
    });
  }

  async #call<T>(method: string, path: string, req: CallRequest): Promise<T> {
    const query = new URLSearchParams(req.query ?? {});
    const language = req.options.language ?? this.#language;
    if (language) query.set('lang', language);

    const session = req.member === 'none' ? undefined : (req.options.session ?? this.#session) || undefined;
    if (req.member === 'required' && !session) {
      throw new HelpError({
        status: 0,
        code: 'sign_in',
        message: 'toolbox-help: sign in first; this call needs a member session',
      });
    }

    const headers: Record<string, string> = { Accept: 'application/json', Authorization: `Bearer ${this.#key}` };
    if (language) headers['Accept-Language'] = language;
    if (session) headers[MEMBER_HEADER] = session;
    if (req.options.visitor && this.secret) headers[VISITOR_HEADER] = req.options.visitor;

    const init: RequestInit = { method, headers, credentials: 'omit' };
    if (req.raw) {
      headers['Content-Type'] = req.raw.type;
      init.body = req.raw.data;
    } else if (req.body !== undefined) {
      headers['Content-Type'] = 'application/json';
      init.body = JSON.stringify(req.body);
    }

    const search = query.toString();
    const res = await this.#fetch(this.#base + path + (search ? `?${search}` : ''), init);

    const text = await res.text();
    let data: unknown;

    try {
      data = text ? JSON.parse(text) : undefined;
    } catch {
      data = undefined;
    }

    if (!res.ok) {
      const problem = (typeof data === 'object' && data !== null ? data : {}) as Partial<Problem>;
      const retry = Number(res.headers.get('Retry-After'));

      throw new HelpError({
        status: res.status,
        code: typeof problem.error === 'string' ? problem.error : '',
        message: typeof problem.message === 'string' ? problem.message : text || res.statusText,
        fields: problem.fields,
        retryAfter: Number.isFinite(retry) && retry > 0 ? retry : undefined,
      });
    }

    if (res.status === 204) {
      return undefined as T;
    }

    if (data === undefined) {
      throw new HelpError({ status: res.status, code: '', message: text || 'toolbox-help: an empty answer' });
    }

    return data as T;
  }
}

/** The number of a question, from 1; a ref such as 12-how-do-i-… gives 12. */
function numberOf(number: number | string): number {
  const n = typeof number === 'number' ? number : Number.parseInt(number, 10);
  if (!Number.isInteger(n) || n < 1) {
    throw new TypeError(`toolbox-help: ${JSON.stringify(number)} is no question number`);
  }
  return n;
}
