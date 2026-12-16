// Fails if tracked files or commit metadata look like they contain personal info or secrets.
// Runs locally as a pre-commit hook (.githooks) and in CI before deploy. Usage: npm run check:public
import { execFileSync } from 'node:child_process';
const git = (...args) => execFileSync('git', args, { encoding: 'utf8' });
import { readFileSync } from 'node:fs';

const RULES = [
  ['email address', /[A-Za-z0-9._%+-]+@(?!users\.noreply\.github\.com|anthropic\.com)[A-Za-z0-9-]+\.[A-Za-z.]{2,}/],
  ['local user path', /[A-Za-z]:[\\/]+Users[\\/]+[^\\/\s'"]+|\/(?:Users|home)\/[a-z][\w-]+\//],
  ['phone number', /(?<![\w.])\+?\d{1,2}[ .-]?\(?\d{3}\)?[ .-]\d{3}[ .-]\d{4}(?![\w.])/],
  ['GitHub token', /gh[pousr]_[A-Za-z0-9]{30,}/],
  ['API key / secret', /(?:api[_-]?key|secret|password)\s*[:=]\s*['"][^'"]{8,}['"]/i],
  ['private key', /-----BEGIN [A-Z ]*PRIVATE KEY-----/],
];
const SKIP = /(^|\/)package-lock\.json$|\.(png|jpg|jpeg|gif|ico|webp)$/;

const problems = [];
const staged = process.argv.includes('--staged');
const files = (staged ? git('diff', '--cached', '--name-only', '--diff-filter=ACM') : git('ls-files'))
  .split('\n').filter((f) => f && !SKIP.test(f));
for (const f of files) {
  let text;
  try { text = staged ? git('show', `:${f}`) : readFileSync(f, 'utf8'); } catch { continue; }
  text.split('\n').forEach((line, i) => {
    for (const [what, re] of RULES) if (re.test(line)) problems.push(`${f}:${i + 1}  ${what}`);
  });
}
// Commit author emails must be GitHub's private noreply address.
const emails = (staged ? git('config', 'user.email') : git('log', '--format=%ae%n%ce'))
  .split('\n').filter(Boolean);
for (const e of new Set(emails)) if (!/@users\.noreply\.github\.com$|^noreply@/.test(e)) problems.push(`commit email is not a noreply address`);

if (problems.length) {
  console.error('Possible personal info or secrets found (this repo is public):');
  for (const p of problems) console.error('  ' + p);
  console.error('Remove them, or adjust scripts/check-public.mjs if this is a false alarm.');
  process.exit(1);
}
console.log(`check:public OK (${files.length} files)`);
