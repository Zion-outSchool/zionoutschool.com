(() => {
    const section = document.querySelector('[data-stories]');
    if (!section) return;
    const endpoint = '/.netlify/functions/zion-stories';
    const labels = {home:'Life at Zion', learning:'How we learn', families:'School and home', faith:'Faith in daily life'};
    const channel = section.dataset.stories;
    const date = new Intl.DateTimeFormat('en-US', {timeZone:'America/Chicago',month:'short', day:'numeric', year:'numeric'});
    const imageURL = slide => endpoint + '?image=' + encodeURIComponent(slide.id);
    function el(tag, css, text) {
        const node = document.createElement(tag);
        node.className = css;
        if (text) node.textContent = text;
        return node;
    }
    function button(css, text, action) {
        const b = el('button', css, text);
        b.type = 'button';
        b.onclick = action;
        return b;
    }
    function title(post) {
        const first = post.caption.split(/\n/)[0].trim();
        return first.length <= 86 ? first : first.slice(0,83).replace(/\s+\S*$/, '') + '…';
    }
    const label = p => labels[p.topics.find(t => t !== 'home') || 'home'];
    const dialog = el('dialog','zs-reader');
    dialog.setAttribute('aria-labelledby','zs-story-title');
    document.body.append(dialog);
    dialog.onclose = () => dialog.replaceChildren();
    dialog.onclick = e => { if (e.target === dialog) dialog.close(); };

    function read(post) {
        const frame = el('div','zs-frame');
        const media = el('div','zs-media');
        const image = el('img','zs-slide');
        const controls = el('div','zs-controls');
        const count = el('span','zs-count');
        count.setAttribute('aria-live','polite');
        const story = el('div','zs-content');
        story.tabIndex = 0;
        const heading = el('h2','zs-title',title(post));
        heading.id = 'zs-story-title';
        const close = button('zs-close','×', () => dialog.close());
        close.setAttribute('aria-label','Close story');
        const copy = el('p','zs-caption');
        const caption = post.caption.startsWith(heading.textContent) ?
            post.caption.slice(heading.textContent.length).trim() : post.caption;
        // Keep URLs in resource posts usable without treating caption text as HTML.
        for (const part of caption.split(/(https?:\/\/[^\s<>]+)/i)) {
            if (!/^https?:\/\//i.test(part)) { copy.append(part); continue; }
            const url = part.replace(/[.,!?)]+$/, '');
            const link = el('a','',url);
            link.href = url;
            link.target = '_blank';
            link.rel = 'noopener noreferrer';
            copy.append(link, part.slice(url.length));
        }
        story.append(el('div','zs-meta',label(post) + '  ·  ' + date.format(new Date(post.date))), heading, copy);
        let index = 0;
        const n = post.slides.length;
        function show(i) {
            index = (i + n) % n;
            const slide = post.slides[index];
            image.alt = slide.alt || title(post) + ', image ' + (index+1) + ' of ' + n;
            image.src = imageURL(slide);
            count.textContent = (index+1) + ' / ' + n;
        }
        const prev = button('zs-arrow','←', () => show(index-1));
        const next = button('zs-arrow','→', () => show(index+1));
        prev.setAttribute('aria-label','Previous image');
        next.setAttribute('aria-label','Next image');
        controls.append(prev,count,next);
        media.append(image);
        if (n > 1) media.append(controls);
        let start;
        image.ontouchstart = e => { start = e.touches[0].clientX; };
        image.ontouchend = e => {
            const delta = e.changedTouches[0].clientX - start;
            if (Math.abs(delta) > 50) show(index + (delta < 0 ? 1 : -1));
        };
        dialog.onkeydown = e => {
            if (e.key === 'ArrowLeft') show(index-1);
            if (e.key === 'ArrowRight') show(index+1);
        };
        show(0);
        frame.append(close,media,story);
        dialog.replaceChildren(frame);
        dialog.showModal();
        dialog.scrollTop = 0;
    }

    function card(post) {
        const item = button('zs-card','', () => read(post));
        const photo = el('span','zs-photo');
        const img = el('img','');
        img.alt = '';
        img.loading = 'lazy';
        img.src = imageURL(post.slides[0]);
        photo.append(img);
        if (post.slides.length > 1) photo.append(el('span','zs-stack',post.slides.length + ' slides'));
        item.append(photo, el('span','zs-meta',label(post) + '  ·  ' + date.format(new Date(post.date))),
            el('span','zs-title',title(post)), el('span','zs-link','Read the story →'));
        return item;
    }

    function mount(posts) {
        const featured = posts.filter(p => p.topics.includes(channel)).slice(0,3);
        if (!featured.length && (channel !== 'home' || !posts.length)) return;
        const box = el('div','zs-wrap');
        const head = el('div','zs-head');
        const heading = el('h2','',labels[channel]);
        heading.id = 'stories-heading';
        const grid = el('div','zs-grid');
        const filters = el('div','zs-filters');
        const search = el('input','');
        search.type = 'search';
        search.setAttribute('aria-label','Search all stories');
        search.placeholder = 'Search stories';
        const select = el('select','');
        select.setAttribute('aria-label','Filter by topic');
        select.add(new Option('All topics',''));
        for (const [key,name] of Object.entries(labels)) select.add(new Option(name,key));
        const status = el('div','zs-status');
        status.setAttribute('role','status');
        filters.append(search,select,status);
        const more = button('zs-more','Show more stories', () => { limit += 9; render(); });
        let expanded = false, limit = 9;
        const toggle = button('zs-toggle','', () => {
            expanded = !expanded;
            render();
            if (expanded) search.focus();
        });
        head.append(heading,toggle);
        box.append(head,filters,grid,more);
        function render() {
            filters.hidden = !expanded;
            toggle.textContent = expanded ? (featured.length ? 'Back to highlights ↑' : 'Close stories ↑') : 'Explore all stories →';
            toggle.setAttribute('aria-expanded',String(expanded));
            const q = search.value.trim().toLowerCase();
            const filtered = expanded ? posts.filter(p =>
                (!select.value || p.topics.includes(select.value)) && p.caption.toLowerCase().includes(q)) : featured;
            status.textContent = filtered.length === 0 ? 'No stories match. Try another word or topic.' :
                filtered.length + (filtered.length === 1 ? ' story' : ' stories');
            grid.replaceChildren(...filtered.slice(0,limit).map(card));
            more.hidden = !expanded || filtered.length <= limit;
        }
        search.oninput = select.onchange = () => { limit = 9; render(); };
        render();
        section.replaceChildren(box);
        section.hidden = false;
    }
    fetch(endpoint).then(r => r.ok ? r.json() : []).then(mount).catch(() => {
        section.hidden = true;
    });
})();
