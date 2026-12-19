// Takes the contract from Help's repository (the folder given, ../help by
// default): api/openapi.json is Help's, and this package carries it as it
// is.
import { copyFileSync } from 'node:fs';
import { join } from 'node:path';

const help = process.argv[2] ?? '../help';

copyFileSync(join(help, 'api/openapi.json'), 'openapi.json');
