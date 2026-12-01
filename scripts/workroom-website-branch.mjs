import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { lstatSync, readFileSync, writeFileSync } from 'node:fs';
import { basename, dirname, join, resolve } from 'node:path';

const git = (...args) => execFileSync('git', args, { maxBuffer: 1024 * 1024 });
const id = /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i;
const siteFile = /^[a-z0-9][a-z0-9_-]*\.(html|css|js)$/i;

try {
    const [, , input, worktreePath] = process.argv;
    if (!input) throw new Error('Usage: node scripts/workroom-website-branch.mjs PROPOSAL.json [WORKTREE_PATH]');
    const proposal = JSON.parse(readFileSync(input, 'utf8'));
    if (!id.test(proposal.job) || !Number.isSafeInteger(proposal.version) || proposal.version < 1 ||
        typeof proposal.path !== 'string' || !siteFile.test(proposal.path) || typeof proposal.content !== 'string' ||
        !proposal.content.trim() || proposal.content.includes('\0') || proposal.content.length > 50000 ||
        !/^[a-f0-9]{64}$/.test(proposal.base)) {
        throw new Error('Select an approved website file export from the Workroom.');
    }

    const root = git('rev-parse', '--show-toplevel').toString().trim();
    const head = git('rev-parse', 'HEAD').toString().trim();
    const file = git('ls-tree', head, '--', proposal.path).toString();
    if (!/^100(?:644|755) blob /.test(file)) throw new Error('The proposal must update a regular site file already tracked in Git.');
    const original = git('show', `${head}:${proposal.path}`);
    const base = createHash('sha256').update(original).digest('hex');
    if (base !== proposal.base) {
        throw new Error('The tracked file has changed since the assignment. Start a new proposal with the current file.');
    }
    const branch = `workroom/${proposal.job}-v${proposal.version}`;
    const destination = worktreePath ? resolve(worktreePath) : join(dirname(root), `${basename(root)}-${branch.split('/')[1]}`);
    git('-c', 'core.hooksPath=/dev/null', 'worktree', 'add', '-b', branch, destination, head);
    const target = join(destination, proposal.path);
    if (!lstatSync(target).isFile()) throw new Error('The file in the new worktree must be a regular file.');
    writeFileSync(target, proposal.content);
    console.log(`Created ${branch} in ${destination}`);
    console.log('Open that folder in VS Code to review the Git diff and test the page.');
} catch (error) {
    console.error(error.message);
    process.exitCode = 1;
}
