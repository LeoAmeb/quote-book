// Run after changing css/ or js/, before each commit: node scripts/version.mjs
// Browsers keep files for a few minutes. Marking them with a version makes every
// visit load files that belong together, instead of new ones mixed with old ones.
import { createHash } from 'node:crypto';
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';

const root = new URL('../', import.meta.url);
const read = (path) => readFileSync(new URL(path, root), 'utf8');
const modules = readdirSync(new URL('js/', root))
  .filter((name) => name.endsWith('.js'))
  .sort();

const hash = createHash('sha256').update(read('css/styles.css'));
for (const name of modules) hash.update(name).update(read('js/' + name));
const version = hash.digest('hex').slice(0, 8);

const imports = modules
  .filter((name) => name !== 'main.js')
  .map((name) => `          "./js/${name}": "./js/${name}?v=${version}"`)
  .join(',\n');
const block = `<!-- version: written by scripts/version.mjs -->
    <link rel="stylesheet" href="css/styles.css?v=${version}" />
    <script type="importmap">
      {
        "imports": {
${imports}
        }
      }
    </script>
    <script type="module" src="js/main.js?v=${version}"></script>
    <!-- /version -->`;

const page = read('index.html');
const next = page.replace(/<!-- version:[\s\S]*<!-- \/version -->/, () => block);
if (!next.includes(block)) throw Error('index.html has no version block');
writeFileSync(new URL('index.html', root), next);
console.log(version);
