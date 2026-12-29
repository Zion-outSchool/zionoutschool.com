import test from 'node:test';
import assert from 'node:assert/strict';
import {normalizeLinks,releaseCheckUrl} from '../scripts/verify-production.mjs';

test('release retries use fresh cache keys without losing their commit identity', () => {
    const file='student-portal/word-weaver/assets/example.js',sha='abcdef1234567890';
    const first=releaseCheckUrl(file,sha,100),retry=releaseCheckUrl(file,sha,101);
    assert.notEqual(first.href,retry.href);
    assert.equal(first.pathname,retry.pathname);
    assert.equal(first.searchParams.get('release-check'),'abcdef123456-100');
});

const protectedEmail = '<a class="home-footer-email" href="/cdn-cgi/l/email-protection#670f020b0b08271d0e080908121314040f08080b4904080a"><span class="__cf_email__" data-cfemail="c4aca1a8a8ab84beadabaaabb1b0b7a7acababa8eaa7aba9">[email&#160;protected]</span></a>';
const originalEmail = '<a class="home-footer-email" href="mailto:hello@zionoutschool.com">hello@zionoutschool.com</a>';
const decodeScript = '<script data-cfasync="false" src="/cdn-cgi/scripts/5c5dd728/cloudflare-static/email-decode.min.js"></script>';
const canonical = html => normalizeLinks(html,'index.html');

test('Cloudflare email protection and its decoder compare equal to the original email', () => {
    assert.equal(canonical(protectedEmail + decodeScript),canonical(originalEmail));
});

test('email verification continues to detect changed addresses, invalid protection and unrelated script changes', () => {
    assert.notEqual(canonical(protectedEmail),canonical(originalEmail.replaceAll('hello@','other@')));
    assert.notEqual(canonical(protectedEmail.replace('c4aca1','c4aca2')),canonical(originalEmail));
    assert.notEqual(canonical(protectedEmail.replace('data-cfemail="c4','data-cfemail="zz')),canonical(originalEmail));
    assert.notEqual(canonical(protectedEmail + '<script src="/unexpected.js"></script>'),canonical(originalEmail));
});

test('Netlify pretty-link rewriting is still normalized while link destination changes are detected', () => {
    assert.equal(canonical('<a href="foundation.html" class="nav">Faith</a>'),canonical("<a class='nav' href='/foundation'>Faith</a>"));
    assert.notEqual(canonical('<a href="foundation.html">Faith</a>'),canonical('<a href="other.html">Faith</a>'));
});
