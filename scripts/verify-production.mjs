import { execFile } from 'node:child_process';
import { promisify, parseArgs } from 'node:util';
import { setTimeout as pause } from 'node:timers/promises';
import { pathToFileURL } from 'node:url';

const exec = promisify(execFile);
const base = 'https://zionoutschool.com/';
const smokeFiles = [
    'family-portal.html', 'grade-reports.html', 'gradebook.html', 'graduation-planner.html',
    'graduation-planner.css', 'supabase-portal.js', 'portal-admin.html', 'ai-workroom.html',
    'ai-workroom.js', 'ai-workroom.css',
    'student-portal.html', 'student/enrollment.js', 'student/enrollment.css', 'gradebook.js', 'student/portal.js', 'student/mentor.js', 'student/mentor.css', 'student/school.js', 'student/plan.js', 'student/plan.css', 'student/checkpoints.js', 'student/checkpoints.css', 'student/teacher-alert.js',
    'student-portal/word-weaver/index.html', 'student-portal/word-weaver/release.json',
];

function decodeProtectedEmail(hex) {
    if (!/^(?:[a-f0-9]{2}){2,}$/i.test(hex)) return;
    const bytes = Buffer.from(hex, 'hex');
    const email = Buffer.from(bytes.subarray(1).map(byte => byte ^ bytes[0])).toString('utf8');
    return /^[^\s<>"&]+@[^\s<>"&]+$/.test(email) ? email : undefined;
}

export function normalizeLinks(html, filename) {
    // Cloudflare rewrites mailto links and text independently, using different
    // XOR keys. Decode both so changed addresses still fail verification.
    html = html.replace(/href="\/cdn-cgi\/l\/email-protection#([a-f0-9]+)"/gi,
        (original, hex) => {
            const email = decodeProtectedEmail(hex);
            return email ? 'href="mailto:' + email + '"' : original;
        }).replace(/<span class="__cf_email__" data-cfemail="([a-f0-9]+)">[^<]*<\/span>/gi,
        (original, hex) => decodeProtectedEmail(hex) || original)
        .replace(/<script data-cfasync="false" src="\/cdn-cgi\/scripts\/[a-f0-9]+\/cloudflare-static\/email-decode\.min\.js"><\/script>/gi, '');
    const page = new URL(filename, base);
    return html.replace(/<a\b(?:[^>"']|"[^"]*"|'[^']*')*>/gi, tag => {
        const attributes = [...tag.slice(2, -1).matchAll(/([^\s=\/]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+)))?/g)];
        const normalized = attributes.map(([, name, doubleQuoted, singleQuoted, unquoted]) => {
            const key = name.toLowerCase();
            let value = doubleQuoted ?? singleQuoted ?? unquoted ?? null;
            if (value !== null) value = value.replace(/&(?:amp|quot|apos|#39|#34);/g, entity => (
                { '&amp;': '&', '&quot;': '"', '&apos;': "'", '&#39;': "'", '&#34;': '"' }[entity]
            ));
            if (key === 'href' && value) {
                const url = new URL(value, page);
                if (url.origin === page.origin) {
                    value = (url.pathname.replace(/\/index\.html$/, '/').replace(/\.html$/, '')) + url.search + url.hash;
                }
            }
            return [key, value];
        });
        return '<a' + JSON.stringify(normalized.sort(([first], [second]) => first.localeCompare(second))) + '>';
    }).replace(/\r\n/g, '\n');
}

async function git(args) {
    const result = await exec('git', args, { encoding: 'buffer', maxBuffer: 32 * 1024 * 1024 });
    return result.stdout;
}

function isWebsiteFile(path) {
    return !['package.json', 'package-lock.json'].includes(path) && !path.startsWith('.') && !/^(?:supabase|tests|scripts|artifacts|apps-script|apps|netlify)\//.test(path)
        && /\.(?:html|css|m?js|json|png|jpe?g|svg|webp|ico|woff2?|pdf)$/i.test(path);
}

export function releaseCheckUrl(file, revision, nonce = Date.now()) {
    const url = new URL(file.split('/').map(encodeURIComponent).join('/'), base);
    // A retry must not reuse a cached SPA fallback fetched before deployment.
    url.searchParams.set('release-check', revision.slice(0, 12) + '-' + nonce);
    return url;
}

async function checkFile(file, revision, bytes) {
    const url = releaseCheckUrl(file, revision);
    try {
        const result = await exec('curl', [
            '--fail', '--silent', '--show-error', '--location', '--max-time', '12', url.href,
        ], { encoding: 'buffer', maxBuffer: 32 * 1024 * 1024 });
        const matches = file.endsWith('.html')
            ? normalizeLinks(result.stdout.toString('utf8'), file) === normalizeLinks(bytes.toString('utf8'), file)
            : result.stdout.equals(bytes);
        return matches ? '' : file + ' differs from GitHub';
    } catch {
        return file + ' is unreachable on production';
    }
}

async function checkMissingAsset(revision) {
    const url = releaseCheckUrl('student-portal/word-weaver/assets/__missing_release_' + revision.slice(0, 12) + '.js', revision);
    try {
        const result = await exec('curl', [
            '--silent', '--show-error', '--location', '--max-time', '12',
            '--output', '/dev/null', '--write-out', '%{http_code}', url.href,
        ], { encoding: 'utf8' });
        return result.stdout.trim() === '404' ? '' : 'Missing writing assets must return HTTP 404, not the SPA document';
    } catch { return 'Missing-asset routing could not be verified'; }
}

async function main() {
    const { values } = parseArgs({ options: {
        revision: { type: 'string', default: 'HEAD' },
        before: { type: 'string' },
        wait: { type: 'string', default: '0' },
    } });
    const revision = (await git(['rev-parse', '--verify', values.revision + '^{commit}'])).toString().trim();
    const seconds = Number(values.wait);
    if (!Number.isInteger(seconds) || seconds < 0 || seconds > 600) throw new Error('Wait must be 0–600 seconds.');
    const files = new Set(smokeFiles);
    if (values.before && !/^0+$/.test(values.before)) {
        const before = (await git(['rev-parse', '--verify', values.before + '^{commit}'])).toString().trim();
        const changes = await git(['diff', '--name-only', '--diff-filter=AMCR', '-z', before, revision, '--']);
        for (const file of changes.toString().split('\0').filter(isWebsiteFile)) files.add(file);
    }
    const expected = await Promise.all([...files].map(async file => [file, await git(['show', revision + ':' + file])]));
    const manifest = JSON.parse((await git(['show', revision + ':student-portal/word-weaver/release.json'])).toString());
    for (const {file} of manifest.assets) {
        const path = 'student-portal/word-weaver/' + file;
        if (!files.has(path)) expected.push([path, await git(['show', revision + ':' + path])]);
    }
    // The nested application must support direct navigation and browser refresh.
    const appIndex = await git(['show', revision + ':student-portal/word-weaver/index.html']);
    expected.push(['student-portal/word-weaver/library', appIndex]);
    expected.push(['student-portal/word-weaver/', appIndex]);
    const deadline = Date.now() + seconds * 1000;
    do {
        const failed = [];
        for (let start = 0; start < expected.length; start += 8) {
            const group = expected.slice(start, start + 8);
            failed.push(...(await Promise.all(group.map(([file, bytes]) => checkFile(file, revision, bytes)))).filter(Boolean));
        }
        const missingAsset = await checkMissingAsset(revision);
        if (missingAsset) failed.push(missingAsset);
        if (!failed.length) {
            console.log(`Verified ${expected.length} production website files against Git commit ${revision.slice(0, 12)}.`);
            return;
        }
        if (Date.now() >= deadline) throw new Error(failed.join('\n'));
        await pause(5000);
    } while (true);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
    main().catch(error => {
        console.error(error.message);
        process.exitCode = 1;
    });
}
