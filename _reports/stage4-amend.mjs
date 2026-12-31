import { execSync } from 'node:child_process';
const W = 'C:/Users/baima/Documents/study-wiki';
function run(cmd) { return execSync(cmd, { cwd: W, encoding: 'utf8' }); }
try { run('git rm --cached "content/99_系统/logs/lint-20261231.md" -q'); console.log('rm-cached ok'); }
catch (e) { console.log('rm-cached: ' + e.message.split('\n')[0]); }
run('git commit --amend --no-edit');
console.log('HASH=' + run('git rev-parse HEAD').trim());
const nameOnly = run('git show --name-only --format="" HEAD');
console.log('leadFilesInCommit=' + ((nameOnly.match(/99_系统\/logs|lint-verify-lead/g) || []).length));
console.log(run('git show --stat HEAD').trim().split('\n').slice(-2).join('\n'));
console.log('untracked:\n' + run('git status --short').split('\n').filter(l => l.startsWith('??')).join('\n'));
