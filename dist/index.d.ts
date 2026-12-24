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
export declare const VERSION = "0.2.1";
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
export declare const LANGUAGES: readonly ["nl", "en", "it"];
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
export declare const ERROR_CODES: readonly ["bad_key", "secret_in_browser", "origin", "ended", "sign_in", "signed_out", "bad_json", "invalid", "code", "members_limit", "not_found", "forbidden", "too_large", "bad_image", "too_many", "server_error"];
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
export declare class HelpError extends Error {
    readonly name = "HelpError";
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
    constructor(init: HelpErrorInit);
    /** The error as the API sent it. */
    toProblem(): Problem;
}
/** Whether err is an error of the API, with code when one is given. */
export declare function isHelpError(err: unknown, code?: ErrorCode): err is HelpError;
/** Whether err says the member must sign in (again): sign_in or signed_out. */
export declare function isSignedOut(err: unknown): err is HelpError;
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
export declare const DEFAULT_BASE_URL = "https://help.savage-software.com/api/v1";
/** The header with the session of a member. */
export declare const MEMBER_HEADER = "Help-Member";
/** The header with the internet address of the visitor a server asks for. */
export declare const VISITOR_HEADER = "Help-Visitor";
/** The prefixes of the keys. */
export declare const PUBLIC_PREFIX = "help_pk_";
export declare const SECRET_PREFIX = "help_sk_";
/** The client of Help's API. */
export declare class Help {
    #private;
    constructor(options: HelpOptions);
    /** Whether the client has a secret key. */
    get secret(): boolean;
    /** A copy of the client with a member's session ('' for none) for every call. */
    withSession(session: string): Help;
    /** The Help: its name, intro, address on the team's site, categories and tags. */
    site(options?: CallOptions): Promise<Site>;
    /**
     * A page of the questions the visitor may see: the public ones, and with a
     * session the member's own. The first page of new without a search or
     * filter has the pinned questions apart.
     */
    questions(query?: ListQuery, options?: CallOptions): Promise<QuestionList>;
    /** A question with its answers, the accepted one first. A private one is only its asker's. */
    question(number: number, query?: QuestionQuery, options?: CallOptions): Promise<Question>;
    /** Asks a question as the member: private, until the team makes it public. */
    ask(input: NewQuestion, options?: CallOptions): Promise<QuestionSummary>;
    /** Answers a public question, or the member's own; the body is Markdown. */
    answer(number: number, body: string, options?: CallOptions): Promise<AnswerResult>;
    /** Marks the question as the member's question too, or no longer; whether the mark is on now. */
    toggleSame(number: number, options?: CallOptions): Promise<boolean>;
    /** Makes the member follow the question, or no longer; whether they follow it now. */
    toggleFollow(number: number, options?: CallOptions): Promise<boolean>;
    /** Marks an answer as the answer to the member's own question, or takes the mark away; whether it is now. */
    accept(number: number, answerId: string, options?: CallOptions): Promise<boolean>;
    /** Marks an answer as helpful for the member, or no longer; whether the mark is on now. */
    toggleHelpful(number: number, answerId: string, options?: CallOptions): Promise<boolean>;
    /** Reports the question (answerId '') or one of its answers to the team, with what is wrong. */
    report(number: number, answerId: string, reason: string, options?: CallOptions): Promise<void>;
    /**
     * Mails a code to the address, which works a quarter of an hour; the
     * answer is the same whether the address is a member's or not: the API's
     * message, for the person.
     */
    requestCode(email: string, options?: CallOptions): Promise<string>;
    /** Signs a member in with the code of the mail: the session, for the calls that take one. */
    signIn(email: string, code: string, options?: CallOptions): Promise<Session>;
    /** Ends the member's session. */
    signOut(options?: CallOptions): Promise<void>;
    /** The member signed in. */
    me(options?: CallOptions): Promise<Member>;
    /** Changes the name the member goes by; Help cuts a longer one at 80 characters. */
    setName(name: string, options?: CallOptions): Promise<Member>;
    /**
     * Uploads an image (PNG, JPEG, WebP or GIF) for the member's question or
     * answer: put its `markdown` in the text. contentType '' takes the type of
     * a Blob or File.
     */
    uploadImage(name: string, contentType: string, data: Blob | ArrayBuffer | Uint8Array, options?: CallOptions): Promise<Image>;
}
