/* Native anchors keep fragment URLs, browser Back, and PDFs working without JS.
   No analytics provider is configured for this page. Never infer a submission from a click. */
(() => {
    const toggle = document.querySelector('.mobile-menu');
    const nav = document.getElementById('nav-menu');
    function closeMenu() {
        nav.classList.remove('open', 'show');
        toggle.setAttribute('aria-expanded', 'false');
    }
    toggle.addEventListener('click', () => {
        const open = nav.classList.toggle('open');
        toggle.setAttribute('aria-expanded', String(open));
    });
    nav.querySelectorAll('a').forEach(link => link.addEventListener('click', closeMenu));
    document.addEventListener('click', event => {
        if (!nav.contains(event.target) && !toggle.contains(event.target)) closeMenu();
    });
    const print = document.querySelector('.kg-print');
    print.hidden = false;
    print.addEventListener('click', () => window.print());
    // Native fragment navigation scrolls and updates history; focus follows the heading section.
    function focusSection() {
        const target = document.getElementById(location.hash.slice(1));
        if (target?.hasAttribute('tabindex')) target.focus({ preventScroll: true });
    }
    window.addEventListener('hashchange', focusSection);
    focusSection();
})();
