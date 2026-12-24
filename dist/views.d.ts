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
export declare function h(tag: string, attrs?: Attrs, ...children: Array<Child | Child[]>): VNode;
/** A node whose content is HTML Help wrote: the `html` of a question or answer. */
export declare function raw(tag: string, attrs: Attrs, html: string): VNode;
/** The node as HTML, without its handlers. */
export declare function toHTML(node: VNode | string): string;
/** The text of a node, as a screen reader would read it, roughly. */
export declare function textOf(node: VNode | string): string;
/** Every node of a tree for which test holds, depth first. */
export declare function findAll(node: VNode | string, test: (n: VNode) => boolean): VNode[];
/** The node as elements of doc, with its handlers. */
export declare function mount(node: VNode | string, doc: Document): Node;
/** The words of the components. */
export declare const WORDS: {
    readonly nl: {
        readonly loading: "Even geduld…";
        readonly failed: "Er ging iets mis. Probeer het zo opnieuw.";
        readonly noKey: "Geef een openbare sleutel van Help: key=\"help_pk_…\".";
        readonly search: "Zoek in de vragen";
        readonly searchButton: "Zoeken";
        readonly questions: "Vragen";
        readonly pinned: "Vastgezet";
        readonly solved: "Opgelost";
        readonly private: "Privé";
        readonly byTeam: "team";
        readonly answers0: "Nog geen antwoorden";
        readonly answers1: "1 antwoord";
        readonly answersN: "%d antwoorden";
        readonly none: "Nog geen vragen.";
        readonly noneFound: "Geen vragen gevonden.";
        readonly found1: "1 vraag";
        readonly foundN: "%d vragen";
        readonly previous: "Vorige";
        readonly next: "Volgende";
        readonly page: "Pagina %d";
        readonly pages: "Bladeren";
        readonly noQuestion: "Welke vraag? Geef number=\"…\".";
        readonly asked: "Gevraagd door %s op %s";
        readonly privateNote: "Je vraag is privé: alleen jij en het team zien hem, tot het team hem beantwoordt.";
        readonly accepted: "Het antwoord";
        readonly helpful: "Nuttig";
        readonly helpfulCount: "%d vinden dit nuttig";
        readonly accept: "Dit is het antwoord";
        readonly same: "Ik heb deze vraag ook";
        readonly sameCount: "%d hebben deze vraag ook";
        readonly follow: "Volgen";
        readonly yourAnswer: "Jouw antwoord";
        readonly post: "Plaatsen";
        readonly posted: "Je antwoord staat erbij.";
        readonly signInToTakePart: "Log in om te antwoorden of te volgen";
        readonly signInTitle: "Log in met een code per mail";
        readonly signInText: "Geen wachtwoord: je krijgt een code per mail.";
        readonly email: "E-mailadres";
        readonly sendCode: "Stuur me een code";
        readonly code: "Code uit de mail";
        readonly codeHelp: "De 6 cijfers uit de mail aan %s. De code werkt een kwartier.";
        readonly signIn: "Inloggen";
        readonly otherEmail: "Ander adres";
        readonly newCode: "Stuur een nieuwe code";
        readonly nameTitle: "Hoe wil je heten?";
        readonly nameText: "Deze naam zien anderen bij je vragen en antwoorden.";
        readonly name: "Naam";
        readonly save: "Opslaan";
        readonly signedInAs: "Ingelogd als %s";
        readonly signOut: "Uitloggen";
        readonly askTitle: "Stel je vraag";
        readonly title: "Je vraag in een zin";
        readonly body: "Vertel er meer over";
        readonly category: "Onderwerp";
        readonly noCategory: "Kies een onderwerp (mag leeg)";
        readonly ask: "Vraag stellen";
        readonly askedTitle: "Je vraag is gesteld";
        readonly askedText: "Je volgt hem: je hoort het als er een antwoord is.";
        readonly view: "Bekijk je vraag";
        readonly another: "Nog een vraag stellen";
        readonly cancel: "Annuleren";
    };
    readonly en: {
        readonly loading: "One moment…";
        readonly failed: "Something went wrong. Try again in a moment.";
        readonly noKey: "Give a public key of Help: key=\"help_pk_…\".";
        readonly search: "Search the questions";
        readonly searchButton: "Search";
        readonly questions: "Questions";
        readonly pinned: "Pinned";
        readonly solved: "Solved";
        readonly private: "Private";
        readonly byTeam: "team";
        readonly answers0: "No answers yet";
        readonly answers1: "1 answer";
        readonly answersN: "%d answers";
        readonly none: "No questions yet.";
        readonly noneFound: "No questions found.";
        readonly found1: "1 question";
        readonly foundN: "%d questions";
        readonly previous: "Previous";
        readonly next: "Next";
        readonly page: "Page %d";
        readonly pages: "Pages";
        readonly noQuestion: "Which question? Give number=\"…\".";
        readonly asked: "Asked by %s on %s";
        readonly privateNote: "Your question is private: only you and the team see it, until the team answers it.";
        readonly accepted: "The answer";
        readonly helpful: "Helpful";
        readonly helpfulCount: "%d find this helpful";
        readonly accept: "This is the answer";
        readonly same: "I have this question too";
        readonly sameCount: "%d have this question too";
        readonly follow: "Follow";
        readonly yourAnswer: "Your answer";
        readonly post: "Post";
        readonly posted: "Your answer is there.";
        readonly signInToTakePart: "Sign in to answer or follow";
        readonly signInTitle: "Sign in with a code by mail";
        readonly signInText: "No password: you get a code by mail.";
        readonly email: "Email address";
        readonly sendCode: "Send me a code";
        readonly code: "Code from the mail";
        readonly codeHelp: "The 6 digits from the mail to %s. The code works for a quarter of an hour.";
        readonly signIn: "Sign in";
        readonly otherEmail: "Another address";
        readonly newCode: "Send a new code";
        readonly nameTitle: "What should we call you?";
        readonly nameText: "Others see this name with your questions and answers.";
        readonly name: "Name";
        readonly save: "Save";
        readonly signedInAs: "Signed in as %s";
        readonly signOut: "Sign out";
        readonly askTitle: "Ask your question";
        readonly title: "Your question in a sentence";
        readonly body: "Tell us more";
        readonly category: "Topic";
        readonly noCategory: "Choose a topic (optional)";
        readonly ask: "Ask";
        readonly askedTitle: "Your question is asked";
        readonly askedText: "You follow it: you hear when there is an answer.";
        readonly view: "See your question";
        readonly another: "Ask another question";
        readonly cancel: "Cancel";
    };
    readonly it: {
        readonly loading: "Un momento…";
        readonly failed: "Qualcosa è andato storto. Riprova tra poco.";
        readonly noKey: "Indica una chiave pubblica di Help: key=\"help_pk_…\".";
        readonly search: "Cerca tra le domande";
        readonly searchButton: "Cerca";
        readonly questions: "Domande";
        readonly pinned: "In evidenza";
        readonly solved: "Risolta";
        readonly private: "Privata";
        readonly byTeam: "team";
        readonly answers0: "Ancora nessuna risposta";
        readonly answers1: "1 risposta";
        readonly answersN: "%d risposte";
        readonly none: "Ancora nessuna domanda.";
        readonly noneFound: "Nessuna domanda trovata.";
        readonly found1: "1 domanda";
        readonly foundN: "%d domande";
        readonly previous: "Precedente";
        readonly next: "Successiva";
        readonly page: "Pagina %d";
        readonly pages: "Pagine";
        readonly noQuestion: "Quale domanda? Indica number=\"…\".";
        readonly asked: "Chiesto da %s il %s";
        readonly privateNote: "La tua domanda è privata: solo tu e il team la vedete, finché il team non risponde.";
        readonly accepted: "La risposta";
        readonly helpful: "Utile";
        readonly helpfulCount: "%d la trovano utile";
        readonly accept: "Questa è la risposta";
        readonly same: "Ho anch’io questa domanda";
        readonly sameCount: "%d hanno anche questa domanda";
        readonly follow: "Segui";
        readonly yourAnswer: "La tua risposta";
        readonly post: "Pubblica";
        readonly posted: "La tua risposta è stata aggiunta.";
        readonly signInToTakePart: "Accedi per rispondere o seguire";
        readonly signInTitle: "Accedi con un codice via email";
        readonly signInText: "Nessuna password: ricevi un codice via email.";
        readonly email: "Indirizzo email";
        readonly sendCode: "Mandami un codice";
        readonly code: "Codice dell’email";
        readonly codeHelp: "Le 6 cifre dell’email a %s. Il codice vale un quarto d’ora.";
        readonly signIn: "Accedi";
        readonly otherEmail: "Altro indirizzo";
        readonly newCode: "Manda un nuovo codice";
        readonly nameTitle: "Come vuoi chiamarti?";
        readonly nameText: "Gli altri vedono questo nome con le tue domande e risposte.";
        readonly name: "Nome";
        readonly save: "Salva";
        readonly signedInAs: "Connesso come %s";
        readonly signOut: "Esci";
        readonly askTitle: "Fai la tua domanda";
        readonly title: "La tua domanda in una frase";
        readonly body: "Raccontaci di più";
        readonly category: "Argomento";
        readonly noCategory: "Scegli un argomento (facoltativo)";
        readonly ask: "Invia la domanda";
        readonly askedTitle: "La tua domanda è stata inviata";
        readonly askedText: "La segui: saprai quando c’è una risposta.";
        readonly view: "Vedi la tua domanda";
        readonly another: "Fai un’altra domanda";
        readonly cancel: "Annulla";
    };
};
/** The words of one language. */
export type Words = {
    readonly [K in keyof (typeof WORDS)['nl']]: string;
};
/** A text with its %s and %d filled in, in order. */
export declare function fill(text: string, ...values: Array<string | number>): string;
/** The language of a component: its lang, else the page's (da of da-DK), else Dutch. */
export declare function languageOf(lang: string | null | undefined, page?: string | null): Language;
/** The language of a component's own words: its language when Help has words in it, else English. */
export declare function wordsLanguageOf(lang: Language): MessageLanguage;
/** The day of an RFC 3339 time, in the language. */
export declare function dayOf(time: string, lang: Language): string;
/**
 * The address of a question: the template of the `link` attribute with
 * {ref} and {number} filled in, else the address Help gives (the team's
 * own), else none.
 */
export declare function linkFor(template: string | null | undefined, q: Pick<QuestionSummary, 'ref' | 'number' | 'url'>): string;
/** The number of a question: from a number or a ref such as 12-how-do-i-…; 0 for none. */
export declare function questionNumber(value: string | null | undefined): number;
/** A message in red, read out at once. */
export declare function problemView(text: string): VNode;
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
/** A page of questions: the pinned ones first, then the page, then the way to the other pages. */
export declare function listView(list: QuestionList, w: Words, lang: Language, options?: ListOptions): VNode;
/** What a list says to a screen reader once it is there: how many questions. */
export declare function listStatus(list: QuestionList, w: Words, filtered: boolean): string;
/** A search form: a label, a search field, a button. */
export declare function searchView(query: string, w: Words, on: {
    submit: (query: string) => void;
    input?: (query: string) => void;
}, label?: string | null): VNode;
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
/** A question with its text, its answers, the marks, and the form to answer. */
export declare function questionView(q: Question, w: Words, lang: Language, state: QuestionState, on?: QuestionActions): VNode;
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
/** The sign-in by mail code: the address, then the code, then for a new member a name. */
export declare function signInView(state: SignInState, w: Words, on: SignInActions): VNode;
/** Who is signed in, and the way out. */
export declare function memberView(name: string, email: string, w: Words, signOut: () => void): VNode;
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
export declare function askView(site: Pick<Site, 'categories'> | undefined, state: AskState, w: Words, ask: (input: {
    title: string;
    body: string;
    category: string;
}) => void): VNode;
/** The question just asked: private until the team answers. */
export declare function askedView(q: QuestionSummary, w: Words, link: string | null | undefined, again: () => void): VNode;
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
export declare function storageKey(key: string): string;
/** The session kept for key, while it lasts. */
export declare function loadSession(store: SessionStore | undefined, key: string, now?: number): StoredSession | undefined;
/** Keeps the session for key; without a store (a browser that refuses one) it lasts as long as the page. */
export declare function saveSession(store: SessionStore | undefined, key: string, session: StoredSession | undefined): void;
/** The look of the components, in their shadow root. A site sets --help-accent, --help-radius and --help-font. */
export declare const STYLES = "\n:host {\n  display: block;\n}\n:host([hidden]) {\n  display: none;\n}\n.help {\n  --accent: var(--help-accent, #1f5f8b);\n  --on-accent: var(--help-on-accent, #fff);\n  --ink: var(--help-ink, #17212b);\n  --muted: var(--help-muted, #5c6670);\n  --line: var(--help-line, #d9dee3);\n  --surface: var(--help-surface, #fff);\n  --soft: var(--help-soft, #f3f6f8);\n  --bad: var(--help-bad, #b42318);\n  --good: var(--help-good, #1f6f50);\n  --radius: var(--help-radius, 10px);\n  color: var(--ink);\n  font-family: var(--help-font, inherit);\n  line-height: 1.5;\n}\n.help * {\n  box-sizing: border-box;\n}\n.help [hidden] {\n  display: none;\n}\n.help__live {\n  position: absolute;\n  width: 1px;\n  height: 1px;\n  margin: -1px;\n  padding: 0;\n  overflow: hidden;\n  clip: rect(0 0 0 0);\n  white-space: nowrap;\n  border: 0;\n}\n.help__title {\n  font-size: 1.4rem;\n  margin: 0 0 0.3rem;\n}\n.help__subtitle {\n  font-size: 1.15rem;\n  margin: 1.2rem 0 0.5rem;\n}\n.help__muted {\n  color: var(--muted);\n}\n.help__small {\n  font-size: 0.88rem;\n  margin: 0;\n}\n.help__items,\n.help__replies,\n.help__tags {\n  list-style: none;\n  margin: 0;\n  padding: 0;\n}\n.help__item {\n  border-bottom: 1px solid var(--line);\n  padding: 0.8rem 0;\n}\n.help__item-head {\n  font-size: 1.05rem;\n  margin: 0;\n}\n.help__item-title {\n  color: var(--accent);\n  font: inherit;\n  font-weight: 600;\n  text-align: left;\n}\n.help__excerpt {\n  margin: 0.2rem 0;\n  color: var(--muted);\n  overflow-wrap: anywhere;\n}\n.help__meta {\n  display: flex;\n  flex-wrap: wrap;\n  align-items: center;\n  gap: 0.3rem 0.7rem;\n  font-size: 0.88rem;\n  color: var(--muted);\n  margin: 0.2rem 0;\n}\n.help__badge {\n  display: inline-block;\n  font-size: 0.78rem;\n  font-weight: 600;\n  border-radius: 999px;\n  padding: 0.05rem 0.55rem;\n  background: var(--soft);\n  color: var(--ink);\n}\n.help__badge--solved {\n  background: var(--good);\n  color: #fff;\n}\n.help__badge--private {\n  background: var(--ink);\n  color: var(--surface);\n}\n.help__category {\n  font-weight: 600;\n}\n.help__tags {\n  display: flex;\n  flex-wrap: wrap;\n  gap: 0.35rem;\n  margin: 0.6rem 0;\n}\n.help__tag {\n  font-size: 0.82rem;\n  border: 1px solid var(--line);\n  border-radius: 999px;\n  padding: 0.05rem 0.6rem;\n}\n.help__text {\n  overflow-wrap: anywhere;\n}\n.help__text img {\n  max-width: 100%;\n  height: auto;\n}\n.help__text pre {\n  overflow-x: auto;\n  background: var(--soft);\n  padding: 0.6rem;\n  border-radius: calc(var(--radius) * 0.6);\n}\n.help__answer {\n  border: 1px solid var(--line);\n  border-radius: var(--radius);\n  padding: 0.7rem 1rem;\n  margin: 0.7rem 0;\n}\n.help__answer--accepted {\n  border-color: var(--good);\n  border-width: 2px;\n}\n.help__note {\n  border-left: 3px solid var(--accent);\n  background: var(--soft);\n  padding: 0.5rem 0.8rem;\n  border-radius: 0 calc(var(--radius) * 0.6) calc(var(--radius) * 0.6) 0;\n}\n.help__form {\n  display: grid;\n  gap: 0.9rem;\n  max-width: 40rem;\n}\n.help__field {\n  display: grid;\n  gap: 0.3rem;\n}\n.help__label {\n  font-weight: 600;\n}\n.help__row {\n  display: flex;\n  gap: 0.5rem;\n}\n.help__row .help__input {\n  flex: 1 1 auto;\n}\n.help__input {\n  width: 100%;\n  font: inherit;\n  color: inherit;\n  background: var(--surface);\n  border: 1px solid var(--line);\n  border-radius: calc(var(--radius) * 0.7);\n  padding: 0.55rem 0.7rem;\n}\n.help__input--code {\n  max-width: 10rem;\n  letter-spacing: 0.2em;\n}\n.help__input[aria-invalid=\"true\"] {\n  border-color: var(--bad);\n}\ntextarea.help__input {\n  resize: vertical;\n}\n.help__buttons,\n.help__actions,\n.help__pager {\n  display: flex;\n  flex-wrap: wrap;\n  align-items: center;\n  gap: 0.6rem;\n  margin: 0.5rem 0;\n}\n.help__button {\n  display: inline-block;\n  font: inherit;\n  font-weight: 600;\n  text-decoration: none;\n  border: 1px solid var(--accent);\n  background: var(--accent);\n  color: var(--on-accent);\n  border-radius: calc(var(--radius) * 0.7);\n  padding: 0.5rem 1rem;\n  cursor: pointer;\n}\n.help__button--ghost {\n  background: transparent;\n  color: var(--accent);\n}\n.help__button:disabled,\n.help__toggle[aria-disabled=\"true\"] {\n  opacity: 0.6;\n  cursor: progress;\n}\n.help__toggle {\n  font: inherit;\n  font-size: 0.9rem;\n  border: 1px solid var(--line);\n  background: var(--surface);\n  color: var(--ink);\n  border-radius: 999px;\n  padding: 0.25rem 0.8rem;\n  cursor: pointer;\n}\n.help__toggle[aria-pressed=\"true\"] {\n  border-color: var(--accent);\n  background: var(--accent);\n  color: var(--on-accent);\n}\n.help__link {\n  font: inherit;\n  background: none;\n  border: 0;\n  padding: 0;\n  color: var(--accent);\n  text-decoration: underline;\n  cursor: pointer;\n}\n.help__member {\n  display: flex;\n  flex-wrap: wrap;\n  gap: 0.6rem;\n  justify-content: space-between;\n  font-size: 0.92rem;\n  border-bottom: 1px solid var(--line);\n  padding-bottom: 0.5rem;\n}\n.help__problem,\n.help__error {\n  color: var(--bad);\n  margin: 0;\n}\n.help__problem {\n  font-weight: 600;\n}\n.help__error {\n  font-size: 0.9rem;\n}\n.help__card {\n  border: 1px solid var(--line);\n  border-radius: var(--radius);\n  padding: 0.7rem 1rem;\n}\n.help a:focus-visible,\n.help button:focus-visible,\n.help input:focus-visible,\n.help select:focus-visible,\n.help textarea:focus-visible,\n.help [tabindex]:focus-visible {\n  outline: 2px solid var(--accent);\n  outline-offset: 2px;\n}\n@media (prefers-reduced-motion: no-preference) {\n  .help__button,\n  .help__toggle {\n    transition: background-color 0.15s, color 0.15s;\n  }\n}\n";
