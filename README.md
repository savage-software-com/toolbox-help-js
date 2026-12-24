# @savage-software/toolbox-help

The JavaScript and TypeScript client of the API of
[Help](https://help.savage-software.com), the questions-and-answers tool of
the Savage Software Toolbox: the team's Help on its own site, its questions
and answers, searching and filtering, and its customers asking, answering
and marking, signed in with a code by mail. With the web components
`<help-search>`, `<help-list>`, `<help-question>` and `<help-ask>`, for a
site without a server of its own. No dependencies: it uses `fetch`.

## Keys

The team makes its keys in Help (Instellingen › Op je eigen site):

- `help_pk_…`, the **public key**, works only in a browser, on one of the
  sites the team added there. No key sees a private question: only its
  asker does, signed in.
- `help_sk_…`, the **secret key**, works only from a server. Never put it in
  a page; the client refuses it in a browser, and Help refuses it from one
  (`secret_in_browser`): revoke it and make a new one.

## Install

```sh
npm install --allow-git=root github:savage-software-com/toolbox-help-js#v0.2.1
```

npm fetches it from GitHub, built and all: `dist` is in the repository, and
no script runs on your side. From npm 12 a package from GitHub needs
`--allow-git=root`. A site without a server needs no install, see [the web components](#the-web-components).

## The client

```js
import { Help } from '@savage-software/toolbox-help';

const help = new Help({ key: 'help_pk_…', language: 'nl' });

const site = await help.site(); // name, intro, categories, tags
const { questions, pinned, more } = await help.questions({ sort: 'popular', query: 'band' });
const question = await help.question(questions[0].number); // with its answers, the accepted one first
```

A customer signs in with a code by mail; the session goes with every call
that needs a member, in the header `Help-Member`, never in an address:

```js
await help.requestCode('femke@example.com'); // the API's message, for the person
const { session, new: isNew } = await help.signIn('femke@example.com', '123456');

const femke = help.withSession(session); // or { session } per call
if (isNew) await femke.setName('Femke Visser');

const asked = await femke.ask({ title: 'How do I fix a flat tyre?', body: 'The back one.', category: 'repair' });
// asked.public is false: only Femke and the team see it, until the team answers.
```

| Method                                                  | What                                                       |
| ------------------------------------------------------- | ---------------------------------------------------------- |
| `site()`                                                | The Help: name, intro, address, categories and tags        |
| `questions({ sort, query, category, tag, page, mine })` | A page of 20; the first page of new has the pinned apart   |
| `question(number, { answers, count })`                  | A question with its answers; `count: false` counts no view |
| `ask({ title, body, category, tags })`                  | Asks, as the member: private until the team answers        |
| `answer(number, body)`                                  | Answers a public question, or the member's own             |
| `toggleSame(number)`, `toggleFollow(number)`            | The member's marks; whether they are on now                |
| `accept(number, answerId)`                              | The answer to the member's own question, or no longer      |
| `toggleHelpful(number, answerId)`                       | Marks an answer helpful, or no longer                      |
| `report(number, answerId, reason)`                      | Reports the question (`answerId` `''`) or an answer        |
| `requestCode(email)`                                    | Mails a code, which works a quarter of an hour             |
| `signIn(email, code)`                                   | The session: `{ session, expires_at, new, member }`        |
| `signOut()`, `me()`, `setName(name)`                    | The member's session and name                              |
| `uploadImage(name, contentType, data)`                  | An image for a text: put its `markdown` in the body        |

Every method takes `{ language, session, visitor }` last, the first two over
the client's own.
A method that needs a member, called without a session, is not sent: it
fails with a `HelpError` `sign_in` with status 0. The options of the
constructor are `key`, `baseUrl` (`https://help.savage-software.com/api/v1`
by default), `language`, `session` and `fetch`. Times are RFC 3339; a
question's `html` and an answer's `html` are safe HTML Help wrote from the
Markdown.

## Visitors, on a server

Help limits a secret key to 300 requests a minute, 30 of them changes, for
the whole site. Say for whom each call is, and one visitor cannot use that
up for everyone: they then have 100 a minute of their own, 10 of them
changes.

```js
await help.requestCode(email, { visitor: req.socket.remoteAddress });
```

Give the address of the connection, or the one your own proxy saw; never a
header a visitor can write themselves, such as `X-Forwarded-For` as it came
in. With a public key it is not sent: Help sees the browser itself.

## Languages

Ask for any language of the team, such as `da`: the language of the call,
or else that of the client. Questions and the names of categories and tags
come in it when the team has it (chosen at Account › Team › Talen), otherwise
in the team's main language. Help's own messages come in `nl`, `en` or `it`,
otherwise Dutch; the components' own words otherwise in English. The client
sends it as `lang` (and `Accept-Language`).

## Errors

A request Help refuses is a `HelpError`, with `status`, `code`, `message` (a
sentence for the person, in the language asked), `fields` and `retryAfter`:

```js
import { isHelpError, isSignedOut } from '@savage-software/toolbox-help';

try {
  await femke.ask(input);
} catch (err) {
  if (isSignedOut(err))
    signInAgain(); // sign_in or signed_out
  else if (isHelpError(err, 'invalid'))
    showFields(err.fields); // title, body, category, tags
  else throw err;
}
```

| Code                | Status | What                                                          |
| ------------------- | ------ | ------------------------------------------------------------- |
| `bad_key`           | 401    | No key, or one that is wrong or revoked                       |
| `secret_in_browser` | 403    | A secret key from a browser                                   |
| `origin`            | 403    | A public key from a site the team did not add                 |
| `ended`             | 403    | The team's access to Help has ended                           |
| `sign_in`           | 401    | The call needs a member: sign in with a code                  |
| `signed_out`        | 401    | The session ended: sign in again                              |
| `bad_json`          | 400    | Help did not understand the request                           |
| `invalid`           | 422    | Not everything is right; see `fields`                         |
| `code`              | 422    | The code of the mail is wrong or expired                      |
| `members_limit`     | 403    | The Help has as many members as its package allows            |
| `not_found`         | 404    | No such question or answer, or not for this visitor           |
| `forbidden`         | 403    | The visitor may not do this                                   |
| `too_large`         | 413    | The image is over 10 MB                                       |
| `bad_image`         | 400    | The image did not arrive well                                 |
| `too_many`          | 429    | Too many requests; `retryAfter` says how many seconds to wait |
| `server_error`      | 500    | Help could not do it now; the message holds a request ID      |

An answer that is no error of the API (a proxy in between) is a `HelpError`
with an empty `code` and its text as `message`.

## The web components

For a site without a server: one script, and the elements where they go.

```html
<script src="https://cdn.jsdelivr.net/gh/savage-software-com/toolbox-help-js@v0.2.1/dist/help-components.js" defer></script>

<help-search for="questions"></help-search>
<help-list id="questions" key="help_pk_…" link="/help/question.html?question={ref}"></help-list>
```

And on `/help/question.html`:

```html
<help-question key="help_pk_…"></help-question>
<help-ask key="help_pk_…" link="/help/question.html?question={ref}"></help-ask>
```

With a bundler, `import { defineHelpComponents } from
'@savage-software/toolbox-help/components'` and call it once.

Every component takes `key` (a public key), `api` (the API's address;
`https://help.savage-software.com/api/v1` by default) and `lang` (`nl`,
`en`, `it`; else the page's `lang`, else Dutch).

| Element           | Attributes                                                                                          |
| ----------------- | --------------------------------------------------------------------------------------------------- |
| `<help-search>`   | `for` (the id of a `<help-list>`), `q`, `label`, `lang`                                             |
| `<help-list>`     | `sort` (new, popular, unanswered, solved), `category`, `tag`, `q`, `page`, `mine`, `link`           |
| `<help-question>` | `number` (or a ref; else the query parameter of `param`, `question` by default), `answers`, `count` |
| `<help-ask>`      | `link`                                                                                              |

`link` is the address of a question on the site, with `{ref}`
(`12-how-do-i-…`) or `{number}`; without it a list links to the address Help
has for the question, else it sends `help-open`.

`<help-ask>` signs the customer in with a code by mail (the address, the
code, and a name for a new member), then asks the question: in a sentence,
more about it, a category. It says that the question is private until the
team answers. `<help-question>` lets a signed-in member answer, follow, mark
the same question or a helpful answer, and accept the answer to their own
question; a visitor signs in there too. The session stays in
`sessionStorage`, one per key, and the components of the same key on a page
follow each other.

| Event           | From                             | `detail`                     |
| --------------- | -------------------------------- | ---------------------------- |
| `help-search`   | `<help-search>` (cancelable)     | `{ query }`                  |
| `help-open`     | `<help-list>`                    | `{ number, ref, question }`  |
| `help-loaded`   | `<help-list>`, `<help-question>` | `{ list }` or `{ question }` |
| `help-asked`    | `<help-ask>`                     | `{ question }`               |
| `help-answered` | `<help-question>`                | `{ number, answer }`         |
| `help-session`  | any                              | `{ key, signedIn }`          |

The look is in an open shadow root; a site sets `--help-accent`,
`--help-radius` and `--help-font` (and `--help-ink`, `--help-muted`,
`--help-line`, `--help-surface`, `--help-soft`, `--help-bad`,
`--help-good`, `--help-on-accent`), or styles `::part(help)`.

## The contract

`openapi.json` is the contract of the API, as Help has it; `npm run sync`
takes it from Help's repository next to this one. The tests check every
request of the client and every answer of the fake Help against it.

`scripts/conformance.mjs` is the scenario toolbox-dev runs with the Go, the
JS and the PHP client against one Help:

```bash
npm run build
HELP_API=http://localhost:9960/api/v1 HELP_KEY=help_sk_… \
HELP_SESSION=… HELP_TITLE='A question of the JS client' node scripts/conformance.mjs
```

## Development

```bash
npm test
npm run lint
```
