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
import { Help, type Language } from './index.js';
import { type SignInState, type StoredSession, type VNode, type Words } from './views.js';
/** The events of the components; all bubble out of their shadow root. */
export declare const EVENTS: {
    /** <help-search>: detail { query }; cancel it to leave the help-list of `for` alone. */
    readonly search: "help-search";
    /** <help-list>: a question without an address was chosen; detail { number, ref, question }. */
    readonly open: "help-open";
    /** <help-list>, <help-question>: the questions or the question are there; detail { list } or { question }. */
    readonly loaded: "help-loaded";
    /** <help-ask>: detail { question }, private until the team answers. */
    readonly asked: "help-asked";
    /** <help-question>: detail { number, answer }. */
    readonly answered: "help-answered";
    /** A member signed in or out; detail { key, signedIn }. The components of the same key follow. */
    readonly session: "help-session";
};
/** HTMLElement in a browser; in Node, where the tests read the views, a stand-in. */
declare const Base: typeof HTMLElement;
/** What the components have in common: the key, the language, the shadow root, the session and the sign-in. */
declare abstract class HelpElement extends Base {
    #private;
    static get observedAttributes(): string[];
    /** The sign-in by mail code, while it goes on. */
    protected signin: SignInState | undefined;
    connectedCallback(): void;
    disconnectedCallback(): void;
    attributeChangedCallback(_name: string, old: string | null, value: string | null): void;
    /** Loads once for all the attributes changed at the same time. */
    protected schedule(): void;
    /** Gets what the component shows, and shows it. */
    protected abstract load(): Promise<void>;
    /** Shows the state; focus moves to the first field that is wrong, or to the new step. */
    protected abstract render(focus?: boolean): void;
    /** Another component of the same key signed in or out. */
    protected sessionChanged(): void;
    get language(): Language;
    get words(): Words;
    get helpKey(): string;
    /** The client of the key; none, with the reason shown, when the key is missing or a secret one. */
    protected client(): Help | undefined;
    /** Puts view in the shadow root, keeping the focus on the same control when it is still there. */
    protected show(view: VNode | VNode[], focus?: boolean): void;
    /** Says text to a screen reader. */
    protected announce(text: string): void;
    /** Sends an event out of the shadow root; false when a listener cancelled it. */
    protected emit(name: string, detail: unknown, cancelable?: boolean): boolean;
    /** The sentence for an error: Help's own, in the language asked, else a general one. */
    protected failed(err: unknown): string;
    /** The member signed in with this key, while the session lasts. */
    protected get member(): StoredSession | undefined;
    /** Keeps the member's session (or none) for this key, and tells the other components. */
    protected setMember(member: StoredSession | undefined): void;
    /** Starts the sign-in, at the address. */
    protected startSignIn(problem?: string): void;
    /** The sign-in's current step. */
    protected signInNode(cancel?: () => void): VNode;
    /** The member is in: show what they came for. */
    protected signedIn(): void;
    /** The session ended (signed_out): sign in again. */
    protected signedOut(err: unknown): void;
    /** Signs the member out, at Help too. */
    protected signOut(): Promise<void>;
}
/**
 * <help-search for="ID">: a search field. It sets q of the <help-list> with
 * that id (and takes its page away), and sends help-search { query } first;
 * cancel that to search yourself. Attributes: for, q (to start with),
 * label, lang.
 */
export declare class HelpSearch extends HelpElement {
    #private;
    static get observedAttributes(): string[];
    protected load(): Promise<void>;
    protected render(): void;
    protected sessionChanged(): void;
    /** Searches for query: the event, then the list of `for`. */
    search(query: string): void;
}
/**
 * <help-list>: a page of questions. Attributes: key, api, lang, sort (new,
 * popular, unanswered, solved), category, tag, q, page, mine (only the
 * member's own), link (such as /help/{ref}; else the address Help gives,
 * else a button that sends help-open).
 */
export declare class HelpList extends HelpElement {
    #private;
    static get observedAttributes(): string[];
    protected load(): Promise<void>;
    protected render(): void;
}
/**
 * <help-question number="12">: a question with its answers; signed in, the
 * member answers, follows, marks and accepts. Attributes: key, api, lang,
 * number (or a ref such as 12-how-do-i-…; else the query parameter of
 * `param`, question by default), answers (best, newest), count ("0" to not
 * count a view).
 */
export declare class HelpQuestion extends HelpElement {
    #private;
    static get observedAttributes(): string[];
    protected load(): Promise<void>;
    protected render(focus?: boolean): void;
    protected signedIn(): void;
}
/**
 * <help-ask>: the sign-in by mail code (address, code, a name for a new
 * member), then the question: in a sentence, more about it, a category.
 * Private until the team answers. Attributes: key, api, lang, link (the
 * address of the question asked, such as /help/{ref}).
 */
export declare class HelpAsk extends HelpElement {
    #private;
    static get observedAttributes(): string[];
    protected load(): Promise<void>;
    protected sessionChanged(): void;
    protected render(focus?: boolean): void;
}
/** The components and their names. */
export declare const COMPONENTS: {
    readonly 'help-search': typeof HelpSearch;
    readonly 'help-list': typeof HelpList;
    readonly 'help-question': typeof HelpQuestion;
    readonly 'help-ask': typeof HelpAsk;
};
/** Registers the components, those not registered yet, in registry (the page's by default). */
export declare function defineHelpComponents(registry?: CustomElementRegistry): void;
export {};
