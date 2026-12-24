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
/** The languages of Help's own messages and words. */
export const LANGUAGES = ['nl', 'en', 'it'];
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
];
/**
 * A request the API refused or could not do. `message` is a sentence for
 * the person, in the language asked; `code` is what to act on.
 */
export class HelpError extends Error {
    name = 'HelpError';
    /** The HTTP status; 0 for a call the client did not send (sign_in without a session). */
    status;
    /**
     * What to act on, one of ERROR_CODES; empty when the answer was no error
     * of the API (a proxy in between, for instance), with its text as message.
     */
    code;
    /** Per field (title, body, category, tags, email, code, name, reason, image, sort) what is wrong. */
    fields;
    /** How many seconds to wait, for `too_many` (Retry-After). */
    retryAfter;
    constructor(init) {
        super(init.message);
        this.status = init.status;
        this.code = init.code;
        this.fields = init.fields ?? {};
        this.retryAfter = init.retryAfter;
    }
    /** The error as the API sent it. */
    toProblem() {
        const problem = { error: this.code, message: this.message };
        if (Object.keys(this.fields).length > 0) {
            problem.fields = { ...this.fields };
        }
        return problem;
    }
}
/** Whether err is an error of the API, with code when one is given. */
export function isHelpError(err, code) {
    return err instanceof HelpError && (code === undefined || err.code === code);
}
/** Whether err says the member must sign in (again): sign_in or signed_out. */
export function isSignedOut(err) {
    return isHelpError(err, 'sign_in') || isHelpError(err, 'signed_out');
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
/** The client of Help's API. */
export class Help {
    #key;
    #base;
    #language;
    #session;
    #fetch;
    constructor(options) {
        if (!options?.key) {
            throw new TypeError('toolbox-help: give a key of the team (help_pk_…, help_sk_…)');
        }
        if (!options.key.startsWith(PUBLIC_PREFIX) && !options.key.startsWith(SECRET_PREFIX)) {
            throw new TypeError('toolbox-help: a key of Help starts with help_pk_ or help_sk_');
        }
        if (options.key.startsWith(SECRET_PREFIX) &&
            typeof globalThis.document !== 'undefined') {
            throw new TypeError('toolbox-help: a secret key belongs on a server, never in a browser');
        }
        this.#key = options.key;
        this.#base = (options.baseUrl ?? DEFAULT_BASE_URL).replace(/\/+$/, '');
        this.#language = options.language;
        this.#session = options.session || undefined;
        this.#fetch = options.fetch ?? globalThis.fetch.bind(globalThis);
    }
    /** Whether the client has a secret key. */
    get secret() {
        return this.#key.startsWith(SECRET_PREFIX);
    }
    /** A copy of the client with a member's session ('' for none) for every call. */
    withSession(session) {
        const options = { key: this.#key, baseUrl: this.#base, session, fetch: this.#fetch };
        if (this.#language)
            options.language = this.#language;
        return new Help(options);
    }
    /** The Help: its name, intro, address on the team's site, categories and tags. */
    site(options = {}) {
        return this.#call('GET', '/site', { member: 'none', options });
    }
    /**
     * A page of the questions the visitor may see: the public ones, and with a
     * session the member's own. The first page of new without a search or
     * filter has the pinned questions apart.
     */
    questions(query = {}, options = {}) {
        const params = {};
        if (query.sort)
            params.sort = query.sort;
        if (query.query)
            params.q = query.query;
        if (query.category)
            params.category = query.category;
        if (query.tag)
            params.tag = query.tag;
        if (query.page !== undefined)
            params.page = String(query.page);
        if (query.mine)
            params.mine = '1';
        return this.#call('GET', '/questions', {
            query: params,
            member: query.mine ? 'required' : 'optional',
            options,
        });
    }
    /** A question with its answers, the accepted one first. A private one is only its asker's. */
    async question(number, query = {}, options = {}) {
        const params = {};
        if (query.answers)
            params.answers = query.answers;
        if (query.count === false)
            params.count = '0';
        return this.#call('GET', `/questions/${numberOf(number)}`, {
            query: params,
            member: 'optional',
            options,
        });
    }
    /** Asks a question as the member: private, until the team makes it public. */
    ask(input, options = {}) {
        const body = { title: input.title, body: input.body };
        if (input.category)
            body.category = input.category;
        if (input.tags && input.tags.length > 0)
            body.tags = [...input.tags];
        return this.#call('POST', '/questions', { body, member: 'required', options });
    }
    /** Answers a public question, or the member's own; the body is Markdown. */
    async answer(number, body, options = {}) {
        return this.#call('POST', `/questions/${numberOf(number)}/answers`, {
            body: { body },
            member: 'required',
            options,
        });
    }
    /** Marks the question as the member's question too, or no longer; whether the mark is on now. */
    async toggleSame(number, options = {}) {
        return (await this.#call('POST', `/questions/${numberOf(number)}/same`, { member: 'required', options })).on;
    }
    /** Makes the member follow the question, or no longer; whether they follow it now. */
    async toggleFollow(number, options = {}) {
        return (await this.#call('POST', `/questions/${numberOf(number)}/follow`, {
            member: 'required',
            options,
        })).on;
    }
    /** Marks an answer as the answer to the member's own question, or takes the mark away; whether it is now. */
    async accept(number, answerId, options = {}) {
        return (await this.#call('POST', `/questions/${numberOf(number)}/accept`, {
            body: { answer: answerId },
            member: 'required',
            options,
        })).on;
    }
    /** Marks an answer as helpful for the member, or no longer; whether the mark is on now. */
    async toggleHelpful(number, answerId, options = {}) {
        return (await this.#call('POST', `/questions/${numberOf(number)}/answers/${encodeURIComponent(answerId)}/helpful`, { member: 'required', options })).on;
    }
    /** Reports the question (answerId '') or one of its answers to the team, with what is wrong. */
    async report(number, answerId, reason, options = {}) {
        const body = { reason };
        if (answerId)
            body.answer = answerId;
        await this.#call('POST', `/questions/${numberOf(number)}/report`, { body, member: 'required', options });
    }
    /**
     * Mails a code to the address, which works a quarter of an hour; the
     * answer is the same whether the address is a member's or not: the API's
     * message, for the person.
     */
    async requestCode(email, options = {}) {
        return (await this.#call('POST', '/members/code', { body: { email }, member: 'none', options })).message;
    }
    /** Signs a member in with the code of the mail: the session, for the calls that take one. */
    signIn(email, code, options = {}) {
        return this.#call('POST', '/members/session', { body: { email, code }, member: 'none', options });
    }
    /** Ends the member's session. */
    async signOut(options = {}) {
        await this.#call('DELETE', '/members/session', { member: 'required', options });
    }
    /** The member signed in. */
    me(options = {}) {
        return this.#call('GET', '/members/me', { member: 'required', options });
    }
    /** Changes the name the member goes by; Help cuts a longer one at 80 characters. */
    setName(name, options = {}) {
        return this.#call('PUT', '/members/me', { body: { name }, member: 'required', options });
    }
    /**
     * Uploads an image (PNG, JPEG, WebP or GIF) for the member's question or
     * answer: put its `markdown` in the text. contentType '' takes the type of
     * a Blob or File.
     */
    async uploadImage(name, contentType, data, options = {}) {
        const type = contentType || (typeof Blob !== 'undefined' && data instanceof Blob ? data.type : '');
        if (!type) {
            throw new TypeError('toolbox-help: give the type of the image (image/png, image/jpeg, image/webp, image/gif)');
        }
        const query = {};
        if (name)
            query.name = name;
        return this.#call('POST', '/images', {
            query,
            raw: { type, data: data },
            member: 'required',
            options,
        });
    }
    async #call(method, path, req) {
        const query = new URLSearchParams(req.query ?? {});
        const language = req.options.language ?? this.#language;
        if (language)
            query.set('lang', language);
        const session = req.member === 'none' ? undefined : (req.options.session ?? this.#session) || undefined;
        if (req.member === 'required' && !session) {
            throw new HelpError({
                status: 0,
                code: 'sign_in',
                message: 'toolbox-help: sign in first; this call needs a member session',
            });
        }
        const headers = { Accept: 'application/json', Authorization: `Bearer ${this.#key}` };
        if (language)
            headers['Accept-Language'] = language;
        if (session)
            headers[MEMBER_HEADER] = session;
        if (req.options.visitor && this.secret)
            headers[VISITOR_HEADER] = req.options.visitor;
        const init = { method, headers, credentials: 'omit' };
        if (req.raw) {
            headers['Content-Type'] = req.raw.type;
            init.body = req.raw.data;
        }
        else if (req.body !== undefined) {
            headers['Content-Type'] = 'application/json';
            init.body = JSON.stringify(req.body);
        }
        const search = query.toString();
        const res = await this.#fetch(this.#base + path + (search ? `?${search}` : ''), init);
        const text = await res.text();
        let data;
        try {
            data = text ? JSON.parse(text) : undefined;
        }
        catch {
            data = undefined;
        }
        if (!res.ok) {
            const problem = (typeof data === 'object' && data !== null ? data : {});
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
            return undefined;
        }
        if (data === undefined) {
            throw new HelpError({ status: res.status, code: '', message: text || 'toolbox-help: an empty answer' });
        }
        return data;
    }
}
/** The number of a question, from 1; a ref such as 12-how-do-i-… gives 12. */
function numberOf(number) {
    const n = typeof number === 'number' ? number : Number.parseInt(number, 10);
    if (!Number.isInteger(n) || n < 1) {
        throw new TypeError(`toolbox-help: ${JSON.stringify(number)} is no question number`);
    }
    return n;
}
