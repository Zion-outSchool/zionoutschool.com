// Enhance only public resource navigation. Portal routes and authentication stay intact.
(() => {
    const header = document.querySelector('header');
    if (!header) return;
    const groups = [...header.querySelectorAll('.nav-group')];
    const close = group => {
        group.classList.remove('is-open');
        group.querySelector('.nav-group-toggle').setAttribute('aria-expanded', 'false');
        group.querySelector('.nav-dropdown-menu').hidden = true;
    };
    groups.forEach((group, index) => {
        const toggle = group.querySelector('.nav-group-toggle');
        const menu = group.querySelector('.nav-dropdown-menu');
        menu.id ||= 'public-menu-' + index;
        toggle.setAttribute('aria-controls', menu.id);
        close(group);
        // Homepage already has its own disclosure controller.
        if (document.body.classList.contains('homepage')) return;
        toggle.addEventListener('click', () => {
            const open = toggle.getAttribute('aria-expanded') !== 'true';
            groups.forEach(close);
            group.classList.toggle('is-open', open);
            toggle.setAttribute('aria-expanded', String(open));
            menu.hidden = !open;
        });
        group.addEventListener('focusout', event => {
            if (!group.contains(event.relatedTarget)) close(group);
        });
    });
    if (!document.body.classList.contains('homepage')) {
        const nav = header.querySelector('nav');
        const mobile = header.querySelector('.mobile-menu');
        if (nav && mobile) new MutationObserver(() => {
            mobile.setAttribute('aria-label', nav.classList.contains('open') ? 'Close navigation' : 'Open navigation');
            if (!nav.classList.contains('open')) groups.forEach(close);
        }).observe(nav, {attributes:true, attributeFilter:['class']});
        document.addEventListener('click', event => { if (!header.contains(event.target)) groups.forEach(close); });
        document.addEventListener('keydown', event => {
            if (event.key !== 'Escape') return;
            const group = groups.find(group => group.classList.contains('is-open'));
            if (group) { close(group); group.querySelector('.nav-group-toggle').focus(); }
            else if (header.querySelector('nav.open')) {
                header.querySelector('nav').classList.remove('open','show');
                const toggle = header.querySelector('.mobile-menu');
                toggle.setAttribute('aria-expanded','false'); toggle.focus();
            }
        });
    }
})();
