// Makes dist/help-components.js: the client, the views and the components
// compiled by tsc, in one script that registers <help-search>, <help-list>,
// <help-question> and <help-ask>, for a site that loads it with a plain
// <script> tag. No bundler: the three modules import only each other, so
// their imports go and their exports become declarations in one scope.
import { readFileSync, writeFileSync } from 'node:fs';

const modules = ['index.js', 'views.js', 'components.js'];
const version = JSON.parse(readFileSync('package.json', 'utf8')).version;

const parts = modules.map((file) => {
  const source = readFileSync(`dist/${file}`, 'utf8');
  const code = source
    .replace(/^import\s[\s\S]*?from\s+'\.\/[\w-]+\.js';\n/gm, '')
    .replace(/^export (?=(const|let|class|function|async function|abstract class)\s)/gm, '')
    .replace(/^export \{\};\n/gm, '')
    .replace(/^\/\/# sourceMappingURL=.*$/gm, '');

  const left = code.match(/^\s*(import|export)\b.*$/m);
  if (left) throw new Error(`bundle: ${file} still has «${left[0].trim()}»`);
  return `// ${file}\n${code.trim()}\n`;
});

// One scope for the three: a name declared twice would break the script.
const names = new Map();
for (const [i, part] of parts.entries()) {
  for (const [, name] of part.matchAll(/^(?:const|let|class|function|async function)\s+([\w$]+)/gm)) {
    if (names.has(name)) throw new Error(`bundle: ${name} is in ${names.get(name)} and ${modules[i]}`);
    names.set(name, modules[i]);
  }
}

writeFileSync(
  'dist/help-components.js',
  `/*! @savage-software/toolbox-help ${version} · MIT · https://github.com/savage-software-com/toolbox-help-js
 * <help-search>, <help-list>, <help-question> and <help-ask>: load this
 * script and use the elements. */
(() => {
'use strict';
${parts.join('\n')}
defineHelpComponents();
})();
`,
);
