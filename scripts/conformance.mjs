// The conformance scenario of Help's API clients: toolbox-dev runs the same
// steps with the Go, the JS and the PHP client against one Help, and
// compares what they print. Run it after `npm run build`:
//
//   HELP_API=http://localhost:9960/api/v1 HELP_KEY=help_sk_… \
//   HELP_SESSION=… HELP_TITLE='A question of the JS client' node scripts/conformance.mjs
//
// HELP_SESSION is the session of a member, made by the e2e test; HELP_TITLE
// is the title of the question this run asks, its own per client. It prints
// one JSON object on stdout; on anything unexpected it says what on stderr
// and exits 1.
import { Help, isHelpError } from '../dist/index.js';

function env(name) {
  const value = process.env[name];
  if (!value) throw new Error(`${name} is not set`);
  return value;
}

/** The error of a call that must fail, with code; anything else is a failure of the scenario. */
async function refused(step, code, call) {
  try {
    await call();
  } catch (err) {
    if (isHelpError(err, code)) return err;
    throw new Error(`${step}: wanted ${code}, got ${err?.code ?? ''} ${err?.message ?? err}`);
  }
  throw new Error(`${step}: wanted ${code}, it went through`);
}

async function main() {
  const baseUrl = env('HELP_API');
  const help = new Help({ key: env('HELP_KEY'), baseUrl });
  const session = env('HELP_SESSION');
  const title = env('HELP_TITLE');

  // (a) The Help, in Italian.
  const site = await help.site({ language: 'it' });

  // (b) The solved questions, in Italian; the first, without counting a view.
  const { questions } = await help.questions({ sort: 'solved' }, { language: 'it' });
  const first = questions[0];
  if (!first) throw new Error('questions: none solved');
  const solved = await help.question(first.number, { count: false });
  const reply = solved.replies[0];
  if (!reply) throw new Error(`question ${first.number}: solved without answers`);

  // (c) Ask, as the member.
  const asked = await help.ask({ title, body: 'Conformance js' }, { session });

  // (d) The member's own questions have it.
  const mine = await help.questions({ mine: true }, { session });

  // (e) Without the session, it is not there: private until the team answers.
  const hidden = await refused('question without the session', 'not_found', () => help.question(asked.number));

  // (f) Too short, in Italian: invalid.
  const invalid = await refused('ask too short', 'invalid', () =>
    help.ask({ title: 'Corta', body: '' }, { session, language: 'it' }),
  );

  // (g) A wrong key.
  const badKey = await new Help({ key: 'help_sk_wrong', baseUrl }).site().then(
    () => {
      throw new Error('site with a wrong key: it went through');
    },
    (err) => {
      if (!isHelpError(err)) throw err;
      return err;
    },
  );

  process.stdout.write(
    `${JSON.stringify({
      client: 'js',
      site: site.name,
      solved: solved.ref,
      accepted: reply.accepted,
      private: !asked.public,
      mine: mine.questions.some((q) => q.number === asked.number),
      hidden: hidden.code,
      invalid: invalid.message,
      bad_key: badKey.code,
    })}\n`,
  );
}

main().catch((err) => {
  process.stderr.write(`conformance js: ${err?.stack ?? err}\n`);
  process.exit(1);
});
