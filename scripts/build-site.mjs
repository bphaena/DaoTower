// Puts together everything that gets published, in the folder site/:
//   site/          the MAIN GAME: the version named by "main" in versions.json (open testing)
//   site/beta/     the BETA: the current code, which is the main branch (friends' testing)
//   site/alpha/    the ALPHA: the newest work, from the branch called alpha (the developer's testing)
//   site/v1/ ...   every frozen version listed in versions.json
//   site/versions/ a page that lists them all
// Old versions are rebuilt from the saved project history. Finished builds are kept in
// .version-cache so each one is only built once.
import { execSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

const SITE = '/DaoTower/';
const root = resolve('.');
const out = join(root, 'site');
const { main, versions } = JSON.parse(readFileSync('versions.json', 'utf8'));
const run = (cmd, cwd, env) => execSync(cmd, { cwd, stdio: 'inherit', env: { ...process.env, ...env } });

for (const v of versions) if (!/^[a-z0-9-]+$/.test(v.id) || !/^[0-9a-f]{7,40}$/.test(v.commit)) throw new Error(`Bad entry in versions.json: ${JSON.stringify(v)}`);
// "main": null means nothing has been released yet: the main link then shows a page pointing at the beta
const released = main === null ? null : versions.find((v) => v.id === main);
if (released === undefined) throw new Error(`versions.json: "main" is "${main}", which is not one of the listed versions`);

/** Build one saved point of the history to be served from `base`; returns the folder holding the result. */
function buildOld(commit, base, name, channel, extraEnv = {}, keep = true) {
  // a build that is not kept (the alpha) goes to a folder of its own, made new every time
  const cache = keep ? join(root, '.version-cache', `${name}-${commit}`) : join(tmpdir(), `dst-out-${name}-${process.pid}`);
  if (keep && existsSync(join(cache, 'index.html'))) return cache;
  const work = join(tmpdir(), `dst-build-${name}-${process.pid}`);
  console.log(`Building ${name} from ${commit}...`);
  run(`git worktree add --detach "${work}" ${commit}`, root);
  try {
    run('npm ci --no-audit --no-fund', work);
    // each copy of the game gets its own save slot, named after its channel
    run(`npx vite build --base=${base}`, work, { VITE_CHANNEL: channel, ...extraEnv });
    rmSync(cache, { recursive: true, force: true });
    mkdirSync(cache, { recursive: true });
    cpSync(join(work, 'dist'), cache, { recursive: true });
  } finally {
    try { run(`git worktree remove --force "${work}"`, root); } catch { /* cleaned up next time */ }
  }
  return cache;
}

rmSync(out, { recursive: true, force: true });
mkdirSync(out, { recursive: true });

// the main game
if (released) {
  cpSync(buildOld(released.commit, SITE, 'main', 'main'), out, { recursive: true });
  console.log(`Main game (${released.id}) ready at ${SITE}`);
}

// every frozen version
for (const v of versions) {
  cpSync(buildOld(v.commit, `${SITE}${v.id}/`, v.id, v.id), join(out, v.id), { recursive: true });
  console.log(`${v.id} ready at ${SITE}${v.id}/`);
}

// the beta: the code as it is right now
const stamp = new Date().toISOString().slice(0, 16).replace('T', ' ') + ' UTC';
run(`npx vite build --base=${SITE}beta/ --outDir site/beta`, root, { VITE_CHANNEL: 'beta', VITE_BUILT: stamp });
console.log(`Beta ready at ${SITE}beta/`);

// the alpha: the newest commit of the branch called alpha. A broken alpha must never stop the
// main game or the beta from being published, so a failed build leaves a short page in its place.
let alpha = null;
for (const ref of ['origin/alpha', 'alpha']) {
  try { alpha = execSync(`git rev-parse --verify --quiet ${ref}`, { cwd: root }).toString().trim(); break; } catch { /* try the next name */ }
}
let alphaNote = '';
if (alpha) {
  try {
    cpSync(buildOld(alpha, `${SITE}alpha/`, 'alpha', 'alpha', { VITE_BUILT: `${stamp}  ${alpha.slice(0, 7)}` }, false), join(out, 'alpha'), { recursive: true });
    alphaNote = `built ${stamp} from ${alpha.slice(0, 7)}`;
    console.log(`Alpha (${alpha.slice(0, 7)}) ready at ${SITE}alpha/`);
  } catch (e) {
    console.log(`ALPHA DID NOT BUILD (${alpha.slice(0, 7)}): ${e.message}`);
    alphaNote = `did not build (${alpha.slice(0, 7)})`;
  }
} else console.log('No branch called alpha: no alpha link.');

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const card = (cls, href, tag, name, notes) => `<a class="card ${cls}" href="${href}"><span class="tag">${esc(tag)}</span><b>${esc(name)}</b><p>${esc(notes)}</p></a>`;
const page = (title, body) => `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>${title}</title>
<style>
body{margin:0;background:#0a0710;color:#e8dcff;font-family:"Courier New",monospace;padding:40px 20px}
main{max-width:720px;margin:0 auto}
h1{color:#ffd23f;letter-spacing:2px;margin:0 0 6px}
h2{color:#a898c8;font-size:15px;letter-spacing:2px;margin:30px 0 12px}
.sub{color:#a898c8;margin:0 0 24px}
.card{display:block;border:2px solid #4a3a6a;padding:16px 18px;margin:0 0 14px;color:inherit;text-decoration:none;background:#140e20}
.card:hover,.card:focus{border-color:#2ee6d6;outline:none}
.card.main{border-color:#ffd23f}
.card.beta{border-color:#ff5ad1}
.card.alpha{border-color:#ff8a3d}
.card b{font-size:19px;color:#fff}
.card p{margin:8px 0 0;color:#c8b8e0;line-height:1.45}
.tag{float:right;color:#2ee6d6}
</style></head><body><main>
<h1>DAO! SPIRIT! TOWER!</h1>
${body}
</main></body></html>
`;
const betaCard = card('beta', `${SITE}beta/`, `built ${stamp}`, 'Beta', 'For friends to test: changes that are ready to be tried before they are released. May be rough.');
const alphaCard = alpha ? card('alpha', `${SITE}alpha/`, alphaNote, 'Alpha', 'The very newest work, as it is being built. Expect things to be broken or half done.') : '';
if (alpha && !existsSync(join(out, 'alpha', 'index.html'))) {
  mkdirSync(join(out, 'alpha'), { recursive: true });
  writeFileSync(join(out, 'alpha', 'index.html'), page('DAO! SPIRIT! TOWER! - alpha', `<p class="sub">The newest alpha did not build, so there is nothing to play here right now. The beta is not affected.</p>
${betaCard}`));
}
const html = page('DAO! SPIRIT! TOWER! - versions', `<p class="sub">Pick a version to play.</p>
${released ? card('main', SITE, `currently ${released.id}`, 'Main game', 'The link to share. It only changes when a new update is released.') : '<p class="sub">No version has been released yet.</p>'}
${betaCard}
${alphaCard}
${existsSync(join(out, 'beta', 'guide', 'index.html')) ? card('', `${SITE}beta/guide/`, 'for testers', "Testers' guide", 'How to play the beta, what is new in it, and what to look for.') : ''}
${versions.length ? '<h2>OLD VERSIONS (these never change)</h2>' : ''}
${versions.map((v) => card('', `${SITE}${v.id}/`, `${v.id} - ${v.date}`, v.name, v.notes)).join('\n')}`);
// nothing released yet: the main link explains that and points at the beta
if (!released) {
  writeFileSync(join(out, 'index.html'), page('DAO! SPIRIT! TOWER!', `<p class="sub">The first version has not been released yet. The game is being built and tested on the beta link.</p>
${betaCard}`));
  console.log(`No release yet: placeholder page ready at ${SITE}`);
}
mkdirSync(join(out, 'versions'), { recursive: true });
writeFileSync(join(out, 'versions', 'index.html'), html);
console.log(`Versions page ready at ${SITE}versions/`);
