/*! @savage-software/toolbox-help 0.2.1 · MIT · https://github.com/savage-software-com/toolbox-help-js
 * <help-search>, <help-list>, <help-question> and <help-ask>: load this
 * script and use the elements. */
(() => {
'use strict';
// index.js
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
const VERSION = '0.2.1';
/** The languages of Help's own messages and words. */
const LANGUAGES = ['nl', 'en', 'it'];
/** The codes of the API's errors (HelpError.code). */
const ERROR_CODES = [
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
class HelpError extends Error {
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
function isHelpError(err, code) {
    return err instanceof HelpError && (code === undefined || err.code === code);
}
/** Whether err says the member must sign in (again): sign_in or signed_out. */
function isSignedOut(err) {
    return isHelpError(err, 'sign_in') || isHelpError(err, 'signed_out');
}
/** The default address of the API. */
const DEFAULT_BASE_URL = 'https://help.savage-software.com/api/v1';
/** The header with the session of a member. */
const MEMBER_HEADER = 'Help-Member';
/** The header with the internet address of the visitor a server asks for. */
const VISITOR_HEADER = 'Help-Visitor';
/** The prefixes of the keys. */
const PUBLIC_PREFIX = 'help_pk_';
const SECRET_PREFIX = 'help_sk_';
/** The client of Help's API. */
class Help {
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

// views.js
/**
 * What the web components show, without a DOM: each view is a tree of
 * plain nodes (h), which the components put in their shadow root (mount),
 * and which the tests read as they are or as HTML (toHTML). Text is always
 * text; only the `html` Help wrote, and sanitised, goes in as HTML.
 */
/** A node with attributes and children. */
function h(tag, attrs = {}, ...children) {
    const node = { tag, attrs: {}, on: {}, children: [] };
    for (const [name, value] of Object.entries(attrs)) {
        if (typeof value === 'function') {
            node.on[name.replace(/^on/, '')] = value;
        }
        else if (value !== false && value !== null && value !== undefined) {
            node.attrs[name] = value === true ? '' : String(value);
        }
    }
    for (const child of children.flat()) {
        if (child === null || child === undefined || child === false)
            continue;
        node.children.push(typeof child === 'number' ? String(child) : child);
    }
    return node;
}
/** A node whose content is HTML Help wrote: the `html` of a question or answer. */
function raw(tag, attrs, html) {
    return { ...h(tag, attrs), html };
}
const VOID = new Set(['br', 'hr', 'img', 'input', 'link', 'meta']);
function escapeHTML(text) {
    return text.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c] ?? c);
}
/** The node as HTML, without its handlers. */
function toHTML(node) {
    if (typeof node === 'string')
        return escapeHTML(node);
    const attrs = Object.entries(node.attrs)
        .map(([name, value]) => (value === '' ? ` ${name}` : ` ${name}="${escapeHTML(value)}"`))
        .join('');
    if (VOID.has(node.tag))
        return `<${node.tag}${attrs}>`;
    const inner = node.html ?? node.children.map(toHTML).join('');
    return `<${node.tag}${attrs}>${inner}</${node.tag}>`;
}
/** The text of a node, as a screen reader would read it, roughly. */
function textOf(node) {
    if (typeof node === 'string')
        return node;
    if (node.html !== undefined)
        return node.html.replace(/<[^>]*>/g, '');
    return node.children.map(textOf).join('');
}
/** Every node of a tree for which test holds, depth first. */
function findAll(node, test) {
    if (typeof node === 'string')
        return [];
    return [...(test(node) ? [node] : []), ...node.children.flatMap((c) => findAll(c, test))];
}
/** The node as elements of doc, with its handlers. */
function mount(node, doc) {
    if (typeof node === 'string')
        return doc.createTextNode(node);
    const el = doc.createElement(node.tag);
    for (const [name, value] of Object.entries(node.attrs))
        el.setAttribute(name, value);
    for (const [name, handler] of Object.entries(node.on))
        el.addEventListener(name, handler);
    if (node.html !== undefined) {
        // Help's own HTML, sanitised by Help: put in as given.
        el.innerHTML = node.html;
    }
    else {
        for (const child of node.children)
            el.append(mount(child, doc));
    }
    return el;
}
/** The words of the components. */
const WORDS = {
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
};
/** A text with its %s and %d filled in, in order. */
function fill(text, ...values) {
    let i = 0;
    return text.replace(/%[sd]/g, () => String(values[i++] ?? ''));
}
/** The language of a component: its lang, else the page's (da of da-DK), else Dutch. */
function languageOf(lang, page) {
    for (const asked of [lang, page]) {
        const code = (asked ?? '').toLowerCase().split('-')[0] ?? '';
        if (/^[a-z]{2,3}$/.test(code))
            return code;
    }
    return 'nl';
}
/** The language of a component's own words: its language when Help has words in it, else English. */
function wordsLanguageOf(lang) {
    if (lang === 'nl' || lang === 'it')
        return lang;
    return 'en';
}
/** The day of an RFC 3339 time, in the language. */
function dayOf(time, lang) {
    const date = new Date(time);
    if (Number.isNaN(date.getTime()))
        return '';
    return date.toLocaleDateString(lang, { day: 'numeric', month: 'long', year: 'numeric' });
}
/** Whether a link is safe to follow: no javascript:, data: or vbscript:. */
function safe(href) {
    return /^\s*(javascript|data|vbscript):/i.test(href) ? '' : href;
}
/**
 * The address of a question: the template of the `link` attribute with
 * {ref} and {number} filled in, else the address Help gives (the team's
 * own), else none.
 */
function linkFor(template, q) {
    if (template) {
        return safe(template.replace(/\{ref\}/g, encodeURIComponent(q.ref)).replace(/\{number\}/g, String(q.number)));
    }
    return q.url && /^https?:\/\//i.test(q.url) ? q.url : '';
}
/** The number of a question: from a number or a ref such as 12-how-do-i-…; 0 for none. */
function questionNumber(value) {
    const n = Number.parseInt((value ?? '').trim(), 10);
    return Number.isInteger(n) && n > 0 ? n : 0;
}
/** A message in red, read out at once. */
function problemView(text) {
    return h('p', { class: 'help__problem', role: 'alert' }, text);
}
function answersText(count, w) {
    if (count === 0)
        return w.answers0;
    return count === 1 ? w.answers1 : fill(w.answersN, count);
}
function badge(text, kind) {
    return h('span', { class: `help__badge help__badge--${kind}` }, text);
}
function itemView(q, w, lang, options) {
    const href = linkFor(options.link, q);
    const open = options.open;
    const title = href
        ? h('a', { class: 'help__item-title', href }, q.title)
        : h('button', { type: 'button', class: 'help__item-title help__link', onclick: open ? () => open(q) : undefined }, q.title);
    return h('li', { class: 'help__item', 'data-number': q.number }, h('h3', { class: 'help__item-head' }, title), q.excerpt ? h('p', { class: 'help__excerpt' }, q.excerpt) : null, h('p', { class: 'help__meta' }, q.pinned ? badge(w.pinned, 'pinned') : null, q.solved ? badge(w.solved, 'solved') : null, q.public ? null : badge(w.private, 'private'), q.category ? h('span', { class: 'help__category' }, q.category.name) : null, h('span', {}, answersText(q.answers, w)), h('time', { datetime: q.activity_at }, dayOf(q.activity_at, lang))));
}
/** A page of questions: the pinned ones first, then the page, then the way to the other pages. */
function listView(list, w, lang, options = {}) {
    const all = [...list.pinned, ...list.questions];
    const go = options.page;
    const pager = list.page > 1 || list.more
        ? h('nav', { class: 'help__pager', 'aria-label': w.pages }, list.page > 1
            ? h('button', {
                type: 'button',
                class: 'help__button help__button--ghost',
                'data-key': 'previous',
                onclick: go ? () => go(list.page - 1) : undefined,
            }, w.previous)
            : null, h('span', { class: 'help__muted' }, fill(w.page, list.page)), list.more
            ? h('button', {
                type: 'button',
                class: 'help__button help__button--ghost',
                'data-key': 'next',
                onclick: go ? () => go(list.page + 1) : undefined,
            }, w.next)
            : null)
        : null;
    return h('div', { class: 'help__list' }, all.length === 0
        ? h('p', { class: 'help__muted' }, options.filtered ? w.noneFound : w.none)
        : h('ul', { class: 'help__items', 'aria-label': w.questions }, all.map((q) => itemView(q, w, lang, options))), pager);
}
/** What a list says to a screen reader once it is there: how many questions. */
function listStatus(list, w, filtered) {
    const count = list.pinned.length + list.questions.length;
    if (count === 0)
        return filtered ? w.noneFound : w.none;
    return count === 1 ? w.found1 : fill(w.foundN, count);
}
/** A search form: a label, a search field, a button. */
function searchView(query, w, on, label) {
    const read = (event) => {
        const form = event.currentTarget.closest('form');
        return (form?.querySelector('input[name="q"]')?.value ?? '').trim();
    };
    const input = on.input;
    return h('form', {
        class: 'help__search',
        role: 'search',
        onsubmit: (event) => {
            event.preventDefault();
            on.submit(read(event));
        },
    }, h('label', { class: 'help__label', for: 'help-q' }, label || w.search), h('div', { class: 'help__row' }, h('input', {
        id: 'help-q',
        class: 'help__input',
        type: 'search',
        name: 'q',
        value: query,
        autocomplete: 'off',
        enterkeyhint: 'search',
        oninput: input ? (event) => input(read(event)) : undefined,
    }), h('button', { type: 'submit', class: 'help__button' }, w.searchButton)));
}
function replyView(a, q, w, lang, on, busy) {
    const helpful = on.helpful;
    const accept = on.accept;
    return h('li', { class: `help__answer${a.accepted ? ' help__answer--accepted' : ''}`, id: `answer-${a.id}` }, h('p', { class: 'help__meta' }, a.accepted ? badge(w.accepted, 'solved') : null, h('strong', {}, a.author), a.by_team ? badge(w.byTeam, 'team') : null, h('time', { datetime: a.created_at }, dayOf(a.created_at, lang))), raw('div', { class: 'help__text' }, a.html), h('p', { class: 'help__actions' }, q.can.mark && !a.mine && helpful
        ? h('button', {
            type: 'button',
            class: 'help__toggle',
            'aria-pressed': a.helpful_by_me ? 'true' : 'false',
            'data-key': `helpful-${a.id}`,
            'aria-disabled': busy ? 'true' : null,
            onclick: busy ? undefined : () => helpful(a),
        }, w.helpful)
        : null, a.helpful > 0 ? h('span', { class: 'help__muted' }, fill(w.helpfulCount, a.helpful)) : null, q.can.accept && accept
        ? h('button', {
            type: 'button',
            class: 'help__toggle',
            'aria-pressed': a.accepted ? 'true' : 'false',
            'data-key': `accept-${a.id}`,
            'aria-disabled': busy ? 'true' : null,
            onclick: busy ? undefined : () => accept(a),
        }, w.accept)
        : null));
}
/** A question with its text, its answers, the marks, and the form to answer. */
function questionView(q, w, lang, state, on = {}) {
    const busy = state.busy ?? false;
    const fields = state.fields ?? {};
    const same = on.same;
    const follow = on.follow;
    const answer = on.answer;
    const signIn = on.signIn;
    const marks = q.can.mark
        ? h('p', { class: 'help__actions' }, same && !q.mine
            ? h('button', {
                type: 'button',
                class: 'help__toggle',
                'aria-pressed': q.marks.same_question ? 'true' : 'false',
                'data-key': 'same',
                'aria-disabled': busy ? 'true' : null,
                onclick: busy ? undefined : () => same(),
            }, w.same)
            : null, follow
            ? h('button', {
                type: 'button',
                class: 'help__toggle',
                'aria-pressed': q.marks.follows ? 'true' : 'false',
                'data-key': 'follow',
                'aria-disabled': busy ? 'true' : null,
                onclick: busy ? undefined : () => follow(),
            }, w.follow)
            : null, q.same_question > 0 ? h('span', { class: 'help__muted' }, fill(w.sameCount, q.same_question)) : null)
        : null;
    const form = q.can.answer && answer
        ? h('form', {
            class: 'help__form',
            novalidate: true,
            onsubmit: (event) => {
                event.preventDefault();
                const target = event.currentTarget;
                answer(String(new FormData(target).get('body') ?? ''), target);
            },
        }, field('answer-body', w.yourAnswer, fields.body, h('textarea', {
            id: 'answer-body',
            class: 'help__input',
            name: 'body',
            rows: 5,
            required: true,
            maxlength: 20000,
            'aria-invalid': fields.body ? 'true' : null,
            'aria-describedby': fields.body ? 'answer-body-error' : null,
        }, state.draft ?? '')), state.problem ? problemView(state.problem) : null, h('p', { class: 'help__buttons' }, h('button', { type: 'submit', class: 'help__button', disabled: busy }, w.post)))
        : null;
    return h('article', { class: 'help__question', 'data-number': q.number }, h('h2', { class: 'help__title', tabindex: -1 }, q.title), h('p', { class: 'help__meta' }, q.solved ? badge(w.solved, 'solved') : null, q.public ? null : badge(w.private, 'private'), q.category ? h('span', { class: 'help__category' }, q.category.name) : null, h('span', {}, fill(w.asked, q.author, dayOf(q.created_at, lang))), q.by_team ? badge(w.byTeam, 'team') : null), q.public ? null : h('p', { class: 'help__note' }, w.privateNote), raw('div', { class: 'help__text' }, q.html), q.tags.length > 0
        ? h('ul', { class: 'help__tags' }, q.tags.map((t) => h('li', { class: 'help__tag' }, t.name)))
        : null, marks, !state.signedIn && !state.signIn && signIn
        ? h('p', { class: 'help__actions' }, h('button', { type: 'button', class: 'help__button help__button--ghost', onclick: () => signIn() }, w.signInToTakePart))
        : null, state.signIn ?? null, h('section', { class: 'help__answers', 'aria-labelledby': 'help-answers' }, h('h3', { id: 'help-answers', class: 'help__subtitle' }, answersText(q.replies.length, w)), q.replies.length > 0
        ? h('ol', { class: 'help__replies' }, q.replies.map((a) => replyView(a, q, w, lang, on, busy)))
        : null), form);
}
/** A field with its label, its control, a help text and what is wrong with it. */
function field(id, label, error, control, help) {
    return h('div', { class: 'help__field' }, h('label', { class: 'help__label', for: id }, label), help ? h('p', { class: 'help__muted help__small', id: `${id}-help` }, help) : null, control, error ? h('p', { class: 'help__error', id: `${id}-error` }, error) : null);
}
/** The ids that describe a control: its help text and its error. */
function described(id, help, error) {
    const ids = [help ? `${id}-help` : '', error ? `${id}-error` : ''].filter(Boolean);
    return ids.length > 0 ? ids.join(' ') : null;
}
function submitted(handler) {
    return (event) => {
        event.preventDefault();
        handler(new FormData(event.currentTarget));
    };
}
/** The sign-in by mail code: the address, then the code, then for a new member a name. */
function signInView(state, w, on) {
    const fields = state.fields ?? {};
    const busy = state.busy ?? false;
    const cancel = on.cancel;
    const cancelButton = cancel
        ? h('button', { type: 'button', class: 'help__button help__button--ghost', onclick: () => cancel() }, w.cancel)
        : null;
    const problem = state.problem ? problemView(state.problem) : null;
    if (state.step === 'name') {
        return h('form', {
            class: 'help__form help__signin',
            novalidate: true,
            onsubmit: submitted((d) => on.setName(String(d.get('name') ?? ''))),
        }, h('h2', { class: 'help__subtitle', tabindex: -1 }, w.nameTitle), field('help-name', w.name, fields.name, h('input', {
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
        }), w.nameText), problem, h('p', { class: 'help__buttons' }, h('button', { type: 'submit', class: 'help__button', disabled: busy }, w.save)));
    }
    if (state.step === 'code') {
        return h('form', {
            class: 'help__form help__signin',
            novalidate: true,
            onsubmit: submitted((d) => on.signIn(String(d.get('code') ?? ''))),
        }, h('h2', { class: 'help__subtitle', tabindex: -1 }, w.signInTitle), state.message ? h('p', { class: 'help__note' }, state.message) : null, field('help-code', w.code, fields.code, h('input', {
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
        }), fill(w.codeHelp, state.email)), problem, h('p', { class: 'help__buttons' }, h('button', { type: 'submit', class: 'help__button', disabled: busy }, w.signIn), h('button', {
            type: 'button',
            class: 'help__button help__button--ghost',
            disabled: busy,
            onclick: () => on.requestCode(state.email),
        }, w.newCode), h('button', { type: 'button', class: 'help__link', onclick: () => on.otherEmail() }, w.otherEmail)));
    }
    return h('form', {
        class: 'help__form help__signin',
        novalidate: true,
        onsubmit: submitted((d) => on.requestCode(String(d.get('email') ?? '').trim())),
    }, h('h2', { class: 'help__subtitle', tabindex: -1 }, w.signInTitle), field('help-email', w.email, fields.email, h('input', {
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
    }), w.signInText), problem, h('p', { class: 'help__buttons' }, h('button', { type: 'submit', class: 'help__button', disabled: busy }, w.sendCode), cancelButton));
}
/** Who is signed in, and the way out. */
function memberView(name, email, w, signOut) {
    return h('p', { class: 'help__member' }, h('span', {}, fill(w.signedInAs, name), email ? h('span', { class: 'help__muted' }, ` (${email})`) : null), h('button', { type: 'button', class: 'help__link', onclick: () => signOut() }, w.signOut));
}
/** The form to ask: the question in a sentence, more about it, a category; private until the team answers. */
function askView(site, state, w, ask) {
    const fields = state.fields ?? {};
    const categories = site?.categories ?? [];
    return h('form', {
        class: 'help__form help__ask',
        novalidate: true,
        onsubmit: submitted((d) => ask({
            title: String(d.get('title') ?? '').trim(),
            body: String(d.get('body') ?? ''),
            category: String(d.get('category') ?? ''),
        })),
    }, h('h2', { class: 'help__subtitle', tabindex: -1 }, w.askTitle), field('help-title', w.title, fields.title, h('input', {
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
    })), field('help-body', w.body, fields.body, h('textarea', {
        id: 'help-body',
        class: 'help__input',
        name: 'body',
        rows: 6,
        required: true,
        maxlength: 20000,
        'aria-invalid': fields.body ? 'true' : null,
        'aria-describedby': described('help-body', false, fields.body),
    }, state.body ?? '')), categories.length > 0
        ? field('help-category', w.category, fields.category, h('select', {
            id: 'help-category',
            class: 'help__input',
            name: 'category',
            'aria-invalid': fields.category ? 'true' : null,
            'aria-describedby': described('help-category', false, fields.category),
        }, h('option', { value: '' }, w.noCategory), categories.map((c) => h('option', { value: c.slug, selected: c.slug === state.category }, c.name))))
        : null, h('p', { class: 'help__note', id: 'help-private' }, w.privateNote), state.problem ? problemView(state.problem) : null, h('p', { class: 'help__buttons' }, h('button', { type: 'submit', class: 'help__button', disabled: state.busy ?? false, 'aria-describedby': 'help-private' }, w.ask)));
}
/** The question just asked: private until the team answers. */
function askedView(q, w, link, again) {
    const href = linkFor(link, q);
    return h('div', { class: 'help__done' }, h('h2', { class: 'help__subtitle', tabindex: -1, 'data-focus': true }, w.askedTitle), h('p', { class: 'help__card' }, h('strong', {}, q.title)), q.public ? null : h('p', { class: 'help__note' }, w.privateNote), h('p', { class: 'help__muted' }, w.askedText), h('p', { class: 'help__buttons' }, href ? h('a', { class: 'help__button', href }, w.view) : null, h('button', { type: 'button', class: 'help__button help__button--ghost', onclick: () => again() }, w.another)));
}
/** Where the session of a Help key is kept: one per key, so two Helps on a page keep theirs apart. */
function storageKey(key) {
    return `toolbox-help:session:${key}`;
}
/** The session kept for key, while it lasts. */
function loadSession(store, key, now = Date.now()) {
    try {
        const text = store?.getItem(storageKey(key));
        if (!text)
            return undefined;
        const kept = JSON.parse(text);
        if (typeof kept.session !== 'string' || kept.session === '')
            return undefined;
        if (kept.expires_at && Date.parse(kept.expires_at) <= now) {
            store?.removeItem(storageKey(key));
            return undefined;
        }
        return { session: kept.session, expires_at: kept.expires_at ?? '', name: kept.name ?? '', email: kept.email ?? '' };
    }
    catch {
        return undefined;
    }
}
/** Keeps the session for key; without a store (a browser that refuses one) it lasts as long as the page. */
function saveSession(store, key, session) {
    try {
        if (session)
            store?.setItem(storageKey(key), JSON.stringify(session));
        else
            store?.removeItem(storageKey(key));
    }
    catch {
        // A browser without storage: the session lasts as long as the page.
    }
}
/** The look of the components, in their shadow root. A site sets --help-accent, --help-radius and --help-font. */
const STYLES = `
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

// components.js
/**
 * The web components of Help, for a team's own site, also one without a
 * server of its own:
 *
 *   <script src="…/help-components.js" defer></script>
 *   <help-search for="questions"></help-search>
 *   <help-list id="questions" key="help_pk_…" link="/help/question.html?question={ref}"></help-list>
 *   <help-question key="help_pk_…"></help-question>
 *   <help-ask key="help_pk_…" link="/help/question.html?question={ref}"></help-ask>
 *
 * Or as a module: import { defineHelpComponents } from
 * '@savage-software/toolbox-help/components'; defineHelpComponents().
 *
 * Each has an open shadow root, styled with --help-accent, --help-radius
 * and --help-font. Everything is built with the DOM from text, except the
 * `html` of questions and answers, which Help wrote from the Markdown and
 * sanitised. A member's session stays in sessionStorage, per Help key,
 * never in an address.
 */
/** The events of the components; all bubble out of their shadow root. */
const EVENTS = {
    /** <help-search>: detail { query }; cancel it to leave the help-list of `for` alone. */
    search: 'help-search',
    /** <help-list>: a question without an address was chosen; detail { number, ref, question }. */
    open: 'help-open',
    /** <help-list>, <help-question>: the questions or the question are there; detail { list } or { question }. */
    loaded: 'help-loaded',
    /** <help-ask>: detail { question }, private until the team answers. */
    asked: 'help-asked',
    /** <help-question>: detail { number, answer }. */
    answered: 'help-answered',
    /** A member signed in or out; detail { key, signedIn }. The components of the same key follow. */
    session: 'help-session',
};
/** HTMLElement in a browser; in Node, where the tests read the views, a stand-in. */
const Base = (globalThis.HTMLElement ?? class {
});
/** Sessions while a browser refuses sessionStorage: as long as the page. */
const memory = new Map();
const SORTS = ['new', 'popular', 'unanswered', 'solved'];
function fieldsOf(err) {
    return isHelpError(err) ? err.fields : {};
}
/** What the components have in common: the key, the language, the shadow root, the session and the sign-in. */
class HelpElement extends Base {
    static get observedAttributes() {
        return ['key', 'api', 'lang'];
    }
    #content;
    #live;
    #pending = false;
    /** The sign-in by mail code, while it goes on. */
    signin;
    #onSession = (event) => {
        const detail = event.detail;
        if (event.target !== this && detail?.key === this.helpKey)
            this.sessionChanged();
    };
    connectedCallback() {
        if (!this.#content) {
            const root = this.attachShadow({ mode: 'open' });
            const style = document.createElement('style');
            style.textContent = STYLES;
            const box = document.createElement('div');
            box.className = 'help';
            box.setAttribute('part', 'help');
            this.#content = document.createElement('div');
            this.#live = document.createElement('div');
            this.#live.className = 'help__live';
            this.#live.setAttribute('role', 'status');
            this.#live.setAttribute('aria-live', 'polite');
            box.append(this.#content, this.#live);
            root.append(style, box);
        }
        document.addEventListener(EVENTS.session, this.#onSession);
        this.schedule();
    }
    disconnectedCallback() {
        document.removeEventListener(EVENTS.session, this.#onSession);
    }
    attributeChangedCallback(_name, old, value) {
        if (old !== value && this.#content)
            this.schedule();
    }
    /** Loads once for all the attributes changed at the same time. */
    schedule() {
        if (this.#pending)
            return;
        this.#pending = true;
        queueMicrotask(() => {
            this.#pending = false;
            if (this.isConnected)
                void this.load();
        });
    }
    /** Another component of the same key signed in or out. */
    sessionChanged() {
        this.schedule();
    }
    get language() {
        return languageOf(this.getAttribute('lang'), document.documentElement.lang);
    }
    get words() {
        return WORDS[wordsLanguageOf(this.language)];
    }
    get helpKey() {
        return (this.getAttribute('key') ?? '').trim();
    }
    /** The client of the key; none, with the reason shown, when the key is missing or a secret one. */
    client() {
        try {
            return new Help({
                key: this.helpKey,
                baseUrl: this.getAttribute('api') || DEFAULT_BASE_URL,
                language: this.language,
            });
        }
        catch (err) {
            this.show(problemView(this.helpKey ? err.message : this.words.noKey));
            return undefined;
        }
    }
    /** Puts view in the shadow root, keeping the focus on the same control when it is still there. */
    show(view, focus = false) {
        const content = this.#content;
        if (!content)
            return;
        const active = this.shadowRoot?.activeElement?.getAttribute('data-key');
        content.lang = this.language;
        content.replaceChildren(...[view].flat().map((v) => mount(v, document)));
        let target = null;
        if (focus) {
            target = content.querySelector('[aria-invalid="true"]') ?? content.querySelector('[data-focus]');
        }
        else if (active) {
            target = content.querySelector(`[data-key="${CSS.escape(active)}"]`) ?? content.querySelector('[data-key]');
        }
        target?.focus();
    }
    /** Says text to a screen reader. */
    announce(text) {
        const live = this.#live;
        if (!live)
            return;
        live.textContent = '';
        setTimeout(() => {
            live.textContent = text;
        }, 50);
    }
    /** Sends an event out of the shadow root; false when a listener cancelled it. */
    emit(name, detail, cancelable = false) {
        return this.dispatchEvent(new CustomEvent(name, { detail, bubbles: true, composed: true, cancelable }));
    }
    /** The sentence for an error: Help's own, in the language asked, else a general one. */
    failed(err) {
        return isHelpError(err) && err.code !== '' && err.message ? err.message : this.words.failed;
    }
    get #store() {
        try {
            return globalThis.sessionStorage;
        }
        catch {
            return undefined;
        }
    }
    /** The member signed in with this key, while the session lasts. */
    get member() {
        const store = this.#store;
        return store ? loadSession(store, this.helpKey) : memory.get(this.helpKey);
    }
    /** Keeps the member's session (or none) for this key, and tells the other components. */
    setMember(member) {
        const store = this.#store;
        if (store)
            saveSession(store, this.helpKey, member);
        if (member)
            memory.set(this.helpKey, member);
        else
            memory.delete(this.helpKey);
        this.emit(EVENTS.session, { key: this.helpKey, signedIn: member !== undefined });
    }
    /** Starts the sign-in, at the address. */
    startSignIn(problem) {
        this.signin = problem ? { step: 'email', email: '', problem } : { step: 'email', email: '' };
        this.render(true);
    }
    /** The sign-in's current step. */
    signInNode(cancel) {
        const state = this.signin ?? { step: 'email', email: '' };
        const actions = {
            requestCode: (email) => void this.#requestCode(email),
            signIn: (code) => void this.#signIn(code),
            otherEmail: () => {
                this.signin = { step: 'email', email: state.email };
                this.render(true);
            },
            setName: (name) => void this.#setName(name),
        };
        return signInView(state, this.words, cancel ? { ...actions, cancel } : actions);
    }
    async #requestCode(email) {
        const help = this.client();
        if (!help)
            return;
        this.signin = { step: this.signin?.step ?? 'email', email, busy: true };
        this.render();
        try {
            const message = await help.requestCode(email);
            this.signin = { step: 'code', email, message };
            this.announce(message);
        }
        catch (err) {
            this.signin = { step: 'email', email, problem: this.failed(err), fields: fieldsOf(err) };
        }
        this.render(true);
    }
    async #signIn(code) {
        const help = this.client();
        if (!help)
            return;
        const email = this.signin?.email ?? '';
        this.signin = { step: 'code', email, busy: true };
        this.render();
        try {
            const signed = await help.signIn(email, code);
            const member = {
                session: signed.session,
                expires_at: signed.expires_at,
                name: signed.member.name,
                email: signed.member.email,
            };
            this.setMember(member);
            this.announce(this.words.signedInAs.replace('%s', member.name));
            if (signed.new) {
                this.signin = { step: 'name', email, name: member.name };
                this.render(true);
                return;
            }
            this.signin = undefined;
            this.signedIn();
        }
        catch (err) {
            this.signin = { step: 'code', email, problem: this.failed(err), fields: fieldsOf(err) };
            this.render(true);
        }
    }
    async #setName(name) {
        const help = this.client();
        const member = this.member;
        if (!help)
            return;
        if (!member) {
            this.startSignIn();
            return;
        }
        const email = this.signin?.email ?? member.email;
        this.signin = { step: 'name', email, name, busy: true };
        this.render();
        try {
            const saved = await help.setName(name, { session: member.session });
            this.setMember({ ...member, name: saved.name });
            this.signin = undefined;
            this.signedIn();
        }
        catch (err) {
            if (isSignedOut(err)) {
                this.signedOut(err);
                return;
            }
            this.signin = { step: 'name', email, name, problem: this.failed(err), fields: fieldsOf(err) };
            this.render(true);
        }
    }
    /** The member is in: show what they came for. */
    signedIn() {
        this.render(true);
    }
    /** The session ended (signed_out): sign in again. */
    signedOut(err) {
        this.setMember(undefined);
        this.startSignIn(this.failed(err));
    }
    /** Signs the member out, at Help too. */
    async signOut() {
        const member = this.member;
        const help = this.client();
        if (member && help)
            await help.signOut({ session: member.session }).catch(() => undefined);
        this.setMember(undefined);
        this.signin = undefined;
        this.render(true);
    }
}
/**
 * <help-search for="ID">: a search field. It sets q of the <help-list> with
 * that id (and takes its page away), and sends help-search { query } first;
 * cancel that to search yourself. Attributes: for, q (to start with),
 * label, lang.
 */
class HelpSearch extends HelpElement {
    static get observedAttributes() {
        return ['lang', 'label'];
    }
    #timer;
    #query = '';
    #started = false;
    async load() {
        if (!this.#started) {
            this.#query = this.getAttribute('q') ?? '';
            this.#started = true;
        }
        this.render();
    }
    render() {
        this.show(searchView(this.#query, this.words, {
            submit: (query) => {
                clearTimeout(this.#timer);
                this.search(query);
            },
            input: (query) => {
                this.#query = query;
                clearTimeout(this.#timer);
                this.#timer = setTimeout(() => this.search(query), 350);
            },
        }, this.getAttribute('label')));
    }
    sessionChanged() { }
    /** Searches for query: the event, then the list of `for`. */
    search(query) {
        this.#query = query;
        if (!this.emit(EVENTS.search, { query }, true))
            return;
        const id = this.getAttribute('for');
        if (!id)
            return;
        const root = this.getRootNode();
        const list = root.getElementById?.(id) ?? document.getElementById(id);
        if (!list)
            return;
        if (query)
            list.setAttribute('q', query);
        else
            list.removeAttribute('q');
        list.removeAttribute('page');
    }
}
/**
 * <help-list>: a page of questions. Attributes: key, api, lang, sort (new,
 * popular, unanswered, solved), category, tag, q, page, mine (only the
 * member's own), link (such as /help/{ref}; else the address Help gives,
 * else a button that sends help-open).
 */
class HelpList extends HelpElement {
    static get observedAttributes() {
        return [...HelpElement.observedAttributes, 'sort', 'category', 'tag', 'q', 'page', 'mine', 'link'];
    }
    #list;
    #seq = 0;
    get #filtered() {
        return ['q', 'category', 'tag'].some((name) => (this.getAttribute(name) ?? '') !== '');
    }
    async load() {
        const help = this.client();
        if (!help)
            return;
        const seq = ++this.#seq;
        if (!this.#list)
            this.show(h('p', { class: 'help__muted' }, this.words.loading));
        const query = {};
        const sort = this.getAttribute('sort') ?? '';
        if (SORTS.includes(sort))
            query.sort = sort;
        const q = this.getAttribute('q');
        if (q)
            query.query = q;
        const category = this.getAttribute('category');
        if (category)
            query.category = category;
        const tag = this.getAttribute('tag');
        if (tag)
            query.tag = tag;
        const page = questionNumber(this.getAttribute('page'));
        if (page > 1)
            query.page = page;
        const member = this.member;
        if (this.hasAttribute('mine')) {
            if (!member) {
                this.#list = { questions: [], pinned: [], page: 1, more: false };
                this.render();
                return;
            }
            query.mine = true;
        }
        try {
            const list = await help.questions(query, member ? { session: member.session } : {});
            if (seq !== this.#seq)
                return;
            this.#list = list;
            this.render();
            this.announce(listStatus(list, this.words, this.#filtered));
            this.emit(EVENTS.loaded, { list });
        }
        catch (err) {
            if (seq !== this.#seq)
                return;
            if (member && isSignedOut(err)) {
                this.setMember(undefined);
                this.schedule();
                return;
            }
            this.show(problemView(this.failed(err)));
        }
    }
    render() {
        const list = this.#list;
        if (!list)
            return;
        this.show(listView(list, this.words, this.language, {
            link: this.getAttribute('link'),
            filtered: this.#filtered,
            page: (page) => this.setAttribute('page', String(page)),
            open: (q) => this.emit(EVENTS.open, { number: q.number, ref: q.ref, question: q }),
        }));
    }
}
/**
 * <help-question number="12">: a question with its answers; signed in, the
 * member answers, follows, marks and accepts. Attributes: key, api, lang,
 * number (or a ref such as 12-how-do-i-…; else the query parameter of
 * `param`, question by default), answers (best, newest), count ("0" to not
 * count a view).
 */
class HelpQuestion extends HelpElement {
    static get observedAttributes() {
        return [...HelpElement.observedAttributes, 'number', 'param', 'answers', 'count'];
    }
    #question;
    #state = {};
    get #number() {
        const own = this.getAttribute('number');
        if (own)
            return questionNumber(own);
        const param = this.getAttribute('param') || 'question';
        return questionNumber(new URLSearchParams(globalThis.location?.search ?? '').get(param));
    }
    async load() {
        const number = this.#number;
        if (!number) {
            this.show(problemView(this.words.noQuestion));
            return;
        }
        const help = this.client();
        if (!help)
            return;
        if (this.#question?.number !== number)
            this.show(h('p', { class: 'help__muted' }, this.words.loading));
        const member = this.member;
        // A view counts once: not again when the component reloads the question.
        const count = this.#question?.number !== number && this.getAttribute('count') !== '0';
        const answers = this.getAttribute('answers') === 'newest' ? 'newest' : 'best';
        try {
            const question = await help.question(number, { answers, count }, member ? { session: member.session } : {});
            this.#question = question;
            this.render();
            this.emit(EVENTS.loaded, { question });
        }
        catch (err) {
            if (member && isSignedOut(err)) {
                this.setMember(undefined);
                this.schedule();
                return;
            }
            this.#question = undefined;
            this.show(problemView(this.failed(err)));
        }
    }
    render(focus = false) {
        const q = this.#question;
        if (!q)
            return;
        const number = q.number;
        const signIn = this.signin
            ? this.signInNode(() => {
                this.signin = undefined;
                this.render();
            })
            : null;
        this.show(questionView(q, this.words, this.language, { ...this.#state, signedIn: this.member !== undefined, signIn }, {
            same: () => void this.#act((help, o) => help.toggleSame(number, o)),
            follow: () => void this.#act((help, o) => help.toggleFollow(number, o)),
            helpful: (a) => void this.#act((help, o) => help.toggleHelpful(number, a.id, o)),
            accept: (a) => void this.#act((help, o) => help.accept(number, a.id, o)),
            answer: (body) => void this.#answer(body),
            signIn: () => this.startSignIn(),
        }), focus);
    }
    signedIn() {
        void this.load();
    }
    async #act(call) {
        const help = this.client();
        const member = this.member;
        if (!help)
            return;
        if (!member) {
            this.startSignIn();
            return;
        }
        this.#state = { ...this.#state, busy: true };
        this.render();
        try {
            await call(help, { session: member.session });
            this.#state = { ...this.#state, busy: false };
            await this.load();
        }
        catch (err) {
            this.#state = { ...this.#state, busy: false };
            if (isSignedOut(err)) {
                this.signedOut(err);
                return;
            }
            this.#state = { ...this.#state, problem: this.failed(err) };
            this.render();
        }
    }
    async #answer(body) {
        const help = this.client();
        const member = this.member;
        const q = this.#question;
        if (!help || !q)
            return;
        if (!member) {
            this.startSignIn();
            return;
        }
        this.#state = { draft: body, busy: true };
        this.render();
        try {
            const answer = await help.answer(q.number, body, { session: member.session });
            this.#state = {};
            this.announce(this.words.posted);
            this.emit(EVENTS.answered, { number: q.number, answer });
            await this.load();
        }
        catch (err) {
            if (isSignedOut(err)) {
                this.#state = { draft: body };
                this.signedOut(err);
                return;
            }
            this.#state = { draft: body, problem: this.failed(err), fields: fieldsOf(err) };
            this.render(true);
        }
    }
}
/**
 * <help-ask>: the sign-in by mail code (address, code, a name for a new
 * member), then the question: in a sentence, more about it, a category.
 * Private until the team answers. Attributes: key, api, lang, link (the
 * address of the question asked, such as /help/{ref}).
 */
class HelpAsk extends HelpElement {
    static get observedAttributes() {
        return [...HelpElement.observedAttributes, 'link'];
    }
    #site;
    #state = {};
    #asked;
    #stopped = false;
    async load() {
        const help = this.client();
        if (!help)
            return;
        if (!this.#site) {
            try {
                this.#site = await help.site();
                this.#stopped = false;
            }
            catch (err) {
                // A key that does not work here: say so. Otherwise ask without categories.
                if (isHelpError(err) && (err.status === 401 || err.status === 403)) {
                    this.#stopped = true;
                    this.show(problemView(this.failed(err)));
                    return;
                }
            }
        }
        this.render();
    }
    sessionChanged() {
        // Signed in or out elsewhere on the page: a sign-in half done here is over.
        if (this.signin?.step !== 'name')
            this.signin = undefined;
        if (!this.#stopped)
            this.render();
    }
    render(focus = false) {
        if (this.#stopped)
            return;
        const member = this.member;
        if (!member || this.signin) {
            if (!this.signin)
                this.signin = { step: 'email', email: '' };
            this.show(this.signInNode(), focus);
            return;
        }
        const bar = memberView(member.name, member.email, this.words, () => void this.signOut());
        const asked = this.#asked;
        if (asked) {
            this.show([
                bar,
                askedView(asked, this.words, this.getAttribute('link'), () => {
                    this.#asked = undefined;
                    this.#state = {};
                    this.render(true);
                }),
            ], focus);
            return;
        }
        this.show([bar, askView(this.#site, this.#state, this.words, (input) => void this.#ask(input))], focus);
    }
    async #ask(input) {
        const help = this.client();
        const member = this.member;
        if (!help)
            return;
        if (!member) {
            this.#state = { ...input };
            this.startSignIn();
            return;
        }
        this.#state = { ...input, busy: true };
        this.render();
        try {
            const question = await help.ask(input.category ? input : { title: input.title, body: input.body }, {
                session: member.session,
            });
            this.#asked = question;
            this.#state = {};
            this.announce(this.words.askedTitle);
            this.emit(EVENTS.asked, { question });
            this.render(true);
        }
        catch (err) {
            // What they typed stays, also when they must sign in again.
            this.#state = { ...input };
            if (isSignedOut(err)) {
                this.signedOut(err);
                return;
            }
            this.#state = { ...input, problem: this.failed(err), fields: fieldsOf(err) };
            this.render(true);
        }
    }
}
/** The components and their names. */
const COMPONENTS = {
    'help-search': HelpSearch,
    'help-list': HelpList,
    'help-question': HelpQuestion,
    'help-ask': HelpAsk,
};
/** Registers the components, those not registered yet, in registry (the page's by default). */
function defineHelpComponents(registry = customElements) {
    for (const [name, element] of Object.entries(COMPONENTS)) {
        if (!registry.get(name))
            registry.define(name, element);
    }
}

defineHelpComponents();
})();
