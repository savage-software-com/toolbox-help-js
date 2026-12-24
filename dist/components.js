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
import { DEFAULT_BASE_URL, Help, isHelpError, isSignedOut, } from './index.js';
import { askedView, askView, h, languageOf, listStatus, listView, loadSession, memberView, mount, problemView, questionNumber, questionView, STYLES, saveSession, searchView, signInView, WORDS, wordsLanguageOf, } from './views.js';
/** The events of the components; all bubble out of their shadow root. */
export const EVENTS = {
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
export class HelpSearch extends HelpElement {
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
export class HelpList extends HelpElement {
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
export class HelpQuestion extends HelpElement {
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
export class HelpAsk extends HelpElement {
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
export const COMPONENTS = {
    'help-search': HelpSearch,
    'help-list': HelpList,
    'help-question': HelpQuestion,
    'help-ask': HelpAsk,
};
/** Registers the components, those not registered yet, in registry (the page's by default). */
export function defineHelpComponents(registry = customElements) {
    for (const [name, element] of Object.entries(COMPONENTS)) {
        if (!registry.get(name))
            registry.define(name, element);
    }
}
