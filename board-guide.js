(() => {
    const get = id => document.getElementById('board-' + id);
    const panel = get('workspace');
    const invite = get('invite');
    const documentView = get('document');
    const form = get('question');
    const submit = form.querySelector('[type="submit"]');
    const concernForm = get('concern');
    const token = new URLSearchParams(location.hash.slice(1)).get('invite');
    let activeUser;
    let accessRevision = 0;
    let sourceRevision = 0;
    let versions = [];
    let passages = [];
    let navigation = [];
    let visibleSection;
    const expandedSections = new Set();
    let activePassage;
    let selection = '';
    let concernContext;
    let concernDraft;
    let asking = false;
    let manualScrollUntil = 0;

    function message(id, text, error = false) {
        setPortalMessage(get(id), text, error ? 'error' : 'neutral');
    }

    const kindLabels = {
        operative: 'Operative text in this version', reader_guide: 'Reader guide · explanatory',
        scripture: 'Guiding scripture', front_matter: 'Front matter', printed_toc: 'Printed table of contents',
        adoption_form: 'Adoption record form', heading: 'Source heading', explanation: 'Explanation',
    };
    const statusLabels = {
        proposal_review: 'Proposal review', conformed_reference: 'Conformed reference copy',
        filed_verified: 'Filing verified', explanatory: 'Explanatory material',
    };

    function selectPassage(row) {
        activePassage = row;
        selection = '';
        get('selection').hidden = true;
        get('selection').replaceChildren();
        get('quote').disabled = !row;
        submit.disabled = !row || asking;
        get('new-concern').disabled = !row;
        const documentVersion = versions.find(version => version.id === get('version').value);
        const part = navigation.find(node => node.node_id === row?.part_id);
        message('context', row ? [
            documentVersion?.title, documentVersion?.version_label, part?.title === row.heading ? '' : part?.title,
            row.heading, 'page ' + row.page + ', line ' + row.first_line, kindLabels[row.content_kind],
        ].filter(Boolean).join(' · ') : 'Choose a section');
        get('sections').querySelectorAll('button').forEach(button => {
            if (button.dataset.section === row?.section_id) button.setAttribute('aria-current', 'true');
            else button.removeAttribute('aria-current');
        });
    }

    function sourceLink(version, ordinal) {
        const url = new URL(location.href);
        url.searchParams.set('version', version);
        url.hash = ordinal ? 'passage-' + ordinal : '';
        return url;
    }

    function bindSourceLink(link, version, ordinal) {
        link.href = sourceLink(version, ordinal);
        link.onclick = async event => {
            if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
            event.preventDefault();
            if (!versions.some(row => row.id === version)) return;
            if (get('version').value === version && ordinal) {
                navigate(ordinal);
                return;
            }
            get('version').value = version;
            await loadSource(ordinal, Boolean(ordinal));
        };
    }

    function sectionTrail(section) {
        const trail = new Set();
        for (let id = section; id && !trail.has(id); id = navigation.find(node => node.node_id === id)?.parent_id) {
            trail.add(id);
        }
        return trail;
    }

    function makeLegacyOutline(rows) {
        const nodes = new Map();
        for (const row of rows) {
            if (nodes.has(row.section_id)) continue;
            const section = row.section_id;
            const part = /^[ABD]\d/.test(section) ? 'part-' + section[0].toLowerCase() : null;
            const parent = section.includes('.') ? section.slice(0, section.lastIndexOf('.')) : part;
            nodes.set(section, { node_id: section, parent_id: parent, title: row.heading,
                kind: section.startsWith('part-') ? 'part' : 'section', first_ordinal: row.ordinal });
        }
        return [...nodes.values()].map(node => ({
            ...node, parent_id: nodes.has(node.parent_id) ? node.parent_id : null,
        }));
    }

    function syncIndex() {
        const searching = Boolean(get('search').value.trim());
        for (const button of get('sections').querySelectorAll('[aria-controls]')) {
            const children = document.getElementById(button.getAttribute('aria-controls'));
            const expanded = searching || expandedSections.has(button.dataset.section);
            button.setAttribute('aria-expanded', String(expanded));
            children.hidden = !expanded;
        }
    }

    function navigate(ordinal, { focus = true, writeUrl = true } = {}) {
        const row = passages.find(entry => entry.ordinal === ordinal);
        if (!row) return;
        const section = row.node_id || row.section_id;
        const trail = sectionTrail(section);
        expandedSections.clear();
        for (const id of trail) expandedSections.add(id);
        syncIndex();
        manualScrollUntil = 0;
        if (visibleSection !== section) {
            visibleSection = section;
            renderDocument(section);
        }
        selectPassage(row);
        if (focus) {
            const target = document.getElementById('passage-' + ordinal);
            target?.scrollIntoView({ block: 'nearest' });
            target?.focus({ preventScroll: true });
        }
        if (writeUrl) history.replaceState(null, '', sourceLink(get('version').value, ordinal));
    }

    function renderIndex() {
        const results = get('sections');
        const search = get('search').value.trim().toLowerCase();
        const matches = new Map();
        for (const row of passages) {
            const id = row.node_id || row.section_id;
            if (!matches.has(id) && (row.heading + '\n' + row.body).toLowerCase().includes(search)) matches.set(id, row);
        }
        results.replaceChildren();
        const childrenByParent = new Map();
        for (const node of navigation) {
            if (!childrenByParent.has(node.parent_id)) childrenByParent.set(node.parent_id, []);
            childrenByParent.get(node.parent_id).push(node);
        }

        function addChildren(parent, parentId) {
            for (const node of childrenByParent.get(parentId) || []) {
                const children = document.createElement('ul');
                children.className = 'board-part-index';
                addChildren(children, node.node_id);
                if (!matches.has(node.node_id) && !children.childElementCount) continue;
                const item = appendTextElement(parent, 'li');
                const button = appendTextElement(item, 'button', node.title, 'portal-primary-button');
                button.type = 'button';
                button.dataset.section = node.node_id;
                if (node.kind === 'part') button.classList.add('board-major-section');
                if (node.node_id === activePassage?.section_id) button.setAttribute('aria-current', 'true');
                if (children.childElementCount) {
                    children.id = 'board-children-' + node.first_ordinal;
                    button.setAttribute('aria-controls', children.id);
                    button.setAttribute('aria-expanded', 'false');
                    appendTextElement(button, 'span', '', 'board-expand-indicator').setAttribute('aria-hidden', 'true');
                    item.append(children);
                }
                button.onclick = () => {
                    if (!search && children.childElementCount && node.node_id === visibleSection && expandedSections.has(node.node_id)) {
                        expandedSections.delete(node.node_id);
                        syncIndex();
                        return;
                    }
                    navigate(search ? matches.get(node.node_id)?.ordinal || node.first_ordinal : node.first_ordinal,
                        { focus: false });
                    const target = document.getElementById('passage-' + activePassage.ordinal);
                    target?.scrollIntoView({ block: 'nearest' });
                };
            }
        }

        addChildren(results, null);
        if (!results.childElementCount) appendTextElement(results, 'li', 'No sections match.');
        syncIndex();
    }

    function renderDocument(section) {
        const version = get('version').value;
        documentView.replaceChildren();
        documentView.scrollTop = 0;
        for (const row of passages) {
            if (!sectionTrail(row.node_id || row.section_id).has(section)) continue;
            const entry = appendTextElement(documentView, 'article', '', 'board-passage');
            entry.id = 'passage-' + row.ordinal;
            entry.tabIndex = -1;
            if (row.content_kind) entry.dataset.contentKind = row.content_kind;
            appendTextElement(entry, 'small', ['Page ' + row.page, 'Extracted line ' + row.first_line,
                kindLabels[row.content_kind]].filter(Boolean).join(' · '));
            renderPassage(entry, row, version);
            entry.addEventListener('focusin', () => {
                if (activePassage?.ordinal !== row.ordinal) selectPassage(row);
            });
            entry.addEventListener('click', event => {
                if (event.target.closest('a')) return;
                if (activePassage?.ordinal !== row.ordinal) selectPassage(row);
            });
        }
    }

    function renderPassage(entry, row, version) {
        if (row.section_id !== 'contents') {
            if (row.section_id.startsWith('part-')) entry.classList.add('board-part-heading');
            appendTextElement(entry, 'p', row.body);
            return;
        }
        const lines = row.body.split('\n');
        const list = appendTextElement(entry, 'ul', '', 'board-printed-contents');
        for (let index = 0; index < lines.length; index++) {
            const line = lines[index];
            if (!line.trim()) continue;
            const target = passages.find(passage => passage.heading === line && passage.page >= 4);
            if (target && /^\d+$/.test(lines[index + 1])) {
                const item = appendTextElement(list, 'li');
                const link = appendTextElement(item, 'a', line);
                link.href = sourceLink(version, target.ordinal);
                link.onclick = event => {
                    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
                    event.preventDefault();
                    navigate(target.ordinal);
                };
                appendTextElement(item, 'span', lines[++index]);
            } else {
                appendTextElement(list, 'li', line);
            }
        }
    }

    async function loadSource(ordinal, focus = false) {
        const generation = ++sourceRevision;
        const current = versions.find(row => row.id === get('version').value);
        passages = [];
        navigation = [];
        visibleSection = null;
        expandedSections.clear();
        get('dependencies').replaceChildren();
        get('open-brief').hidden = true;
        get('download-source').hidden = true;
        message('download-status', '');
        selectPassage(null);
        documentView.replaceChildren();
        get('sections').replaceChildren();
        if (!current) return;
        if (!focus) {
            if (!location.hash.startsWith('#invite=')) history.replaceState(null, '', sourceLink(current.id));
        }
        message('source-status', statusLabels[current.source_status] || 'Source status unavailable');
        message('source-label', [current.title, current.version_label].join(' · '));
        message('reader-title', current.source_kind === 'explanation' ? current.title : 'Proposed bylaws');
        message('certification', current.source_kind === 'school_bylaws' && current.source_status === 'proposal_review'
            ? 'This copy contains no completed adoption certification. Adoption and effective status require separate verified evidence.'
            : current.source_kind === 'explanation'
                ? 'Explanatory overview. For exact rules, read the governing source and verify the referenced Articles and Network materials.'
                : '');
        const [source, outline, dependencies] = await Promise.all([
            portalClient.from('board_source_passages').select('ordinal,section_id,heading,page,first_line,body,node_id,part_id,content_kind')
                .eq('version_id', current.id).order('ordinal'),
            portalClient.from('board_source_nodes').select('node_id,parent_id,part_id,kind,title,first_ordinal')
                .eq('version_id', current.id).order('first_ordinal'),
            portalClient.from('board_source_dependencies').select('dependency_key,label,note,linked_version_id').eq('version_id', current.id).order('dependency_key'),
        ]);
        if (generation !== sourceRevision || panel.hidden) return;
        if (source.error || outline.error || dependencies.error || !source.data?.length) {
            message('status', 'This source is unavailable. Check your access and try again.', true);
            return;
        }
        passages = source.data;
        navigation = outline.data.length ? outline.data : makeLegacyOutline(passages);
        get('download-source').hidden = !current.pdf_path;
        for (const dependency of dependencies.data) {
            const linked = versions.find(version => version.id === dependency.linked_version_id);
            if (dependency.dependency_key === 'tldr' && linked) {
                const shortcut = get('open-brief');
                bindSourceLink(shortcut, linked.id);
                shortcut.hidden = false;
                continue;
            }
            const item = appendTextElement(get('dependencies'), 'li');
            if (linked) {
                const link = appendTextElement(item, 'a', dependency.label + ' · ' + statusLabels[linked.source_status]);
                bindSourceLink(link, linked.id);
            } else appendTextElement(item, 'strong', dependency.label);
            appendTextElement(item, 'p', dependency.note);
        }
        renderIndex();
        const initial = passages.find(row => row.ordinal === ordinal) || passages[0];
        navigate(initial.ordinal, { focus, writeUrl: focus });
    }

    async function loadHistory(revision) {
        const { data, error } = await portalClient.from('board_turns')
            .select('id,version_id,section_id,ordinal,selected_text,question,response,model,prompt_version,created_at,context_snapshot')
            .order('created_at', { ascending: false }).limit(30);
        if (revision !== accessRevision || panel.hidden) return;
        if (error) {
            message('question-status', 'Your question history could not be loaded.', true);
            return;
        }
        const list = get('history');
        list.replaceChildren();
        for (const turn of data) {
            const row = appendTextElement(list, 'li');
            const source = versions.find(version => version.id === turn.version_id);
            const snapshot = turn.context_snapshot;
            appendTextElement(row, 'small', [
                snapshot?.document, snapshot?.versionLabel || source?.version_label || turn.version_id,
                snapshot?.part, turn.section_id, snapshot?.page ? 'page ' + snapshot.page : '',
                snapshot?.firstLine ? 'line ' + snapshot.firstLine : '', turn.model, turn.prompt_version,
            ].filter(Boolean).join(' · '));
            appendTextElement(row, 'p', turn.question);
            appendTextElement(row, 'p', turn.response?.answer || 'No reply was saved.');
            if (turn.selected_text) appendTextElement(row, 'blockquote', turn.selected_text);
            if (source) {
                const draft = appendTextElement(row, 'button', 'Draft a concern from this question', 'portal-primary-button');
                draft.type = 'button';
                draft.onclick = () => openConcern(turn.version_id, turn.ordinal, turn.section_id, turn.question);
            }
            for (const citation of turn.response?.citations || []) {
                const excerpt = appendTextElement(row, 'blockquote');
                const citedVersion = citation.version || turn.version_id;
                const citedSource = versions.find(version => version.id === citedVersion);
                const label = citation.version && citedSource ? citedSource.title : citation.section;
                const link = appendTextElement(excerpt, 'a',
                    label + ' · page ' + citation.page + ' · lines ' + citation.firstLine + '–' + citation.lastLine);
                bindSourceLink(link, citedVersion, citation.ordinal);
                appendTextElement(excerpt, 'p', citation.quote);
            }
        }
    }

    function close() {
        ++sourceRevision;
        panel.hidden = true;
        passages = [];
        navigation = [];
        visibleSection = null;
        expandedSections.clear();
        versions = [];
        asking = false;
        form.reset();
        resetConcern();
        selectPassage(null);
        for (const node of [get('sections'), documentView, get('history'), get('version')]) node.replaceChildren();
        message('question-status', '');
        message('source-label', '');
        message('source-status', '');
        message('certification', '');
        get('dependencies').replaceChildren();
        get('open-brief').hidden = true;
        get('download-source').hidden = true;
        get('concern-list').replaceChildren();
    }

    async function refresh(session, force = false) {
        const user = session?.user?.id;
        if (user === activeUser && !force) return;
        activeUser = user;
        const revision = ++accessRevision;
        close();
        invite.hidden = !user || !/^[0-9a-f]{64}$/.test(token || '') || !location.hash.startsWith('#invite=');
        if (!user) return message('status', 'Sign in with an invited Board account.');
        message('status', 'Checking Board access…');
        const { data: authorized } = await portalClient.rpc('board_has_access', { p_scope: 'school' });
        if (revision !== accessRevision) return;
        if (!authorized) return message('status', 'An active Board Member designation is required.');
        const { data, error } = await portalClient.from('board_source_versions')
            .select('id,title,version_label,document_key,source_kind,source_status,pdf_path,pdf_sha256')
            .eq('scope', 'school').order('published_at', { ascending: false });
        if (revision !== accessRevision) return;
        if (error || !data?.length) return message('status', 'No proposal version is available for review.', true);
        versions = data;
        const versionSelect = get('version');
        versionSelect.replaceChildren();
        for (const key of new Set(data.map(row => row.document_key))) {
            const entries = data.filter(row => row.document_key === key);
            const group = document.createElement('optgroup');
            group.label = entries[0].title;
            group.append(...entries.map(row => new Option(row.version_label, row.id)));
            versionSelect.append(group);
        }
        const version = new URLSearchParams(location.search).get('version');
        if (versions.some(row => row.id === version)) get('version').value = version;
        else {
            const school = versions.find(row => row.document_key === 'school-bylaws');
            if (school) get('version').value = school.id;
        }
        message('status', '');
        panel.hidden = false;
        const ordinal = Number(/^#passage-(\d+)$/.exec(location.hash)?.[1]);
        await Promise.all([loadSource(ordinal, Number.isInteger(ordinal)), loadHistory(revision), loadConcerns(revision)]);
    }

    get('version').onchange = () => void loadSource();
    get('download-source').onclick = async () => {
        const button = get('download-source');
        const version = versions.find(row => row.id === get('version').value);
        if (button.hidden || button.disabled || !version?.pdf_path || !version.pdf_sha256) return;
        const revision = accessRevision;
        const source = sourceRevision;
        button.disabled = true;
        message('download-status', 'Checking the original PDF…');
        try {
            const { data, error } = await portalClient.storage.from('board-source-pdfs').download(version.pdf_path);
            if (error || !data) throw new Error('Download unavailable');
            const hash = new Uint8Array(await crypto.subtle.digest('SHA-256', await data.arrayBuffer()));
            const hex = Array.from(hash, byte => byte.toString(16).padStart(2, '0')).join('');
            if (hex !== version.pdf_sha256) throw new Error('PDF integrity check failed');
            const { data: allowed } = await portalClient.rpc('board_has_access', { p_scope: 'school' });
            if (revision !== accessRevision || source !== sourceRevision) return;
            if (!allowed) throw new Error('Access revoked');
            const url = URL.createObjectURL(data);
            const link = document.createElement('a');
            link.href = url;
            link.download = version.document_key + '.pdf';
            document.body.append(link);
            link.click();
            link.remove();
            setTimeout(() => URL.revokeObjectURL(url), 1500);
            message('download-status', 'Original PDF verified and downloaded.');
        } catch {
            if (revision === accessRevision && source === sourceRevision) {
                message('download-status', 'The original PDF could not be verified or downloaded.', true);
            }
        } finally {
            button.disabled = false;
        }
    };
    get('search').oninput = renderIndex;
    function noteManualScroll() {
        manualScrollUntil = performance.now() + 1100;
    }
    documentView.addEventListener('wheel', noteManualScroll, { passive: true });
    documentView.addEventListener('touchmove', noteManualScroll, { passive: true });
    documentView.addEventListener('keydown', event => {
        if (['ArrowUp', 'ArrowDown', 'PageUp', 'PageDown', 'Home', 'End', ' '].includes(event.key)) noteManualScroll();
    });
    documentView.addEventListener('scroll', () => {
        if (performance.now() > manualScrollUntil || !activePassage) return;
        const top = documentView.getBoundingClientRect().top + 24;
        const visible = [...documentView.children].find(node => node.getBoundingClientRect().bottom > top);
        const row = passages.find(entry => visible?.id === 'passage-' + entry.ordinal);
        if (row && row.section_id !== activePassage.section_id) selectPassage(row);
    }, { passive: true });
    get('quote').onpointerdown = event => event.preventDefault();
    get('quote').onclick = () => {
        const selected = getSelection();
        const quote = selected?.toString().trim();
        const ancestor = node => (node?.nodeType === Node.ELEMENT_NODE ? node : node?.parentElement)?.closest('.board-passage');
        const entry = ancestor(selected?.anchorNode);
        const row = passages.find(passage => entry?.id === 'passage-' + passage.ordinal);
        if (!quote || quote.length > 1000 || !entry || !documentView.contains(entry) ||
            entry !== ancestor(selected?.focusNode) || !row?.body.includes(quote)) {
            message('question-status', 'Select up to 1,000 characters in one source passage.', true);
            return;
        }
        selectPassage(row);
        selection = quote;
        get('selection').textContent = quote;
        get('selection').hidden = false;
        message('question-status', '');
    };

    form.onsubmit = async event => {
        event.preventDefault();
        if (!activePassage || submit.disabled) return;
        const revision = accessRevision;
        const { ordinal, section_id } = activePassage;
        const payload = { version: get('version').value, ordinal, section: section_id, selection, question: form.elements.question.value };
        asking = true;
        submit.disabled = true;
        message('question-status', 'Checking the proposal…');
        try {
            const { error } = await portalClient.functions.invoke('board-guide', { body: payload });
            if (revision !== accessRevision) return;
            if (error) {
                const detail = await error.context?.json?.().catch(() => null);
                if (revision !== accessRevision) return;
                message('question-status', detail?.message || 'Couldn’t submit this question.', true);
            } else {
                if (form.elements.question.value === payload.question) form.reset();
                message('question-status', '');
            }
            await loadHistory(revision);
        } finally {
            if (revision === accessRevision) {
                asking = false;
                submit.disabled = !activePassage;
            }
        }
    };

    function resetConcern() {
        concernContext = concernDraft = null;
        concernForm.reset();
        concernForm.hidden = true;
        get('concern-preview').close();
        message('concern-status', '');
    }

    function openConcern(version, ordinal, heading, draft = '') {
        resetConcern();
        concernContext = { version, ordinal };
        message('concern-context', heading);
        concernForm.elements.concern.value = draft;
        concernForm.elements.audience.onchange();
        concernForm.hidden = false;
        concernForm.elements.concern.focus();
    }

    get('new-concern').onclick = () => {
        if (activePassage) openConcern(get('version').value, activePassage.ordinal, activePassage.heading);
    };
    concernForm.elements.audience.onchange = () => {
        const restricted = concernForm.elements.audience.value === 'restricted';
        get('concern-recipient').hidden = !restricted;
        concernForm.elements.recipient.required = restricted;
    };
    concernForm.onsubmit = event => {
        event.preventDefault();
        if (!concernContext) return;
        const kind = concernForm.elements.audience.value;
        const recipient = kind === 'restricted' ? concernForm.elements.recipient.value.trim() : null;
        const text = concernForm.elements.concern.value.trim();
        if (!text) return message('concern-status', 'Enter a concern to preview.', true);
        concernDraft = {
            p_version: concernContext.version, p_ordinal: concernContext.ordinal,
            p_audience: kind, p_text: text, p_recipient_email: recipient,
        };
        message('preview-audience', 'Visible to ' +
            (kind === 'private' ? 'you only' : kind === 'board' ? 'active members of this Board scope' : 'you and ' + recipient));
        message('preview-text', text);
        get('concern-preview').showModal();
    };
    get('confirm-concern').onclick = async () => {
        const button = get('confirm-concern');
        if (!concernDraft || button.disabled) return;
        const revision = accessRevision;
        button.disabled = true;
        try {
            const { error } = await portalClient.rpc('board_submit_concern', concernDraft);
            if (revision !== accessRevision) return;
            if (error) {
                get('concern-preview').close();
                return message('concern-status', error.message, true);
            }
            resetConcern();
            message('concern-status', 'Concern submitted.');
            await loadConcerns(revision);
        } finally {
            button.disabled = false;
        }
    };

    async function loadConcerns(revision) {
        const { data, error } = await portalClient.from('board_concerns')
            .select('id,author,author_name,section_id,audience,original_text,status,created_at,board_concern_events(id,author_name,kind,body)')
            .order('created_at', { ascending: false }).limit(30);
        if (revision !== accessRevision || panel.hidden) return;
        if (error) return message('concern-status', 'Concerns couldn’t be loaded.', true);
        const list = get('concern-list');
        list.replaceChildren();
        if (!data.length) appendTextElement(list, 'li', 'No concerns are visible to you.');
        for (const concern of data) {
            const row = appendTextElement(list, 'li');
            appendTextElement(row, 'small', [concern.section_id, concern.author_name, concern.audience,
                concern.status.replace('_', ' ')].join(' · '));
            appendTextElement(row, 'p', concern.original_text);
            for (const item of concern.board_concern_events.sort((a, b) => a.id - b.id)) {
                appendTextElement(row, 'small', item.author_name + ' · ' + item.kind.replace('_', ' '));
                appendTextElement(row, 'p', item.body);
            }
            const details = appendTextElement(row, 'details');
            appendTextElement(details, 'summary', 'Add a note');
            const reply = appendTextElement(details, 'form');
            const label = appendTextElement(reply, 'label', 'Action ');
            const kind = appendTextElement(label, 'select');
            const choices = [['reply', 'Reply']];
            if (concern.author === activeUser) choices.push(['correction', 'Correct my wording'],
                ['in_review', 'Mark in review'], ['closed', 'Close concern'], ['open', 'Reopen concern']);
            kind.replaceChildren(...choices.map(([value, label]) => new Option(label, value)));
            const noteLabel = appendTextElement(reply, 'label', 'Note');
            const note = appendTextElement(noteLabel, 'textarea');
            note.required = true;
            note.maxLength = 4000;
            const save = appendTextElement(reply, 'button', 'Save note', 'portal-primary-button');
            reply.onsubmit = async event => {
                event.preventDefault();
                if (save.disabled) return;
                save.disabled = true;
                try {
                    const { error } = await portalClient.rpc('board_concern_event', {
                        p_id: concern.id, p_kind: kind.value, p_body: note.value,
                    });
                    if (revision !== accessRevision) return;
                    if (error) return message('concern-status', error.message, true);
                    message('concern-status', 'Note saved.');
                    await loadConcerns(revision);
                } finally {
                    save.disabled = false;
                }
            };
        }
    }

    get('export-concerns').onclick = async () => {
        const button = get('export-concerns');
        if (panel.hidden || button.disabled) return;
        button.disabled = true;
        const revision = accessRevision;
        try {
            const { data, error } = await portalClient.from('board_concerns')
                .select('version_id,section_id,author_name,audience,original_text,status,created_at,board_concern_events(id,author_name,kind,body,created_at)')
                .in('status', ['open', 'in_review']).order('created_at', { ascending: false }).limit(100);
            if (revision !== accessRevision) return;
            if (error) return message('concern-status', 'The concern export could not be prepared.', true);
            const { data: allowed } = await portalClient.rpc('board_has_access', { p_scope: 'school' });
            if (revision !== accessRevision || !allowed) return;
            const url = URL.createObjectURL(new Blob([JSON.stringify({
                scope: 'school', mode: 'proposal_review', exportedAt: new Date().toISOString(), concerns: data,
            }, null, 2)], { type: 'application/json' }));
            const link = document.createElement('a');
            link.download = 'zion-board-open-concerns.json';
            link.href = url;
            document.body.append(link);
            link.click();
            link.remove();
            setTimeout(() => URL.revokeObjectURL(url), 1500);
            message('concern-status', 'Exported ' + data.length + ' visible concerns.');
        } finally {
            button.disabled = false;
        }
    };

    get('accept').onclick = async () => {
        const button = get('accept');
        button.disabled = true;
        try {
            const { error } = await portalClient.rpc('board_accept_invitation', { p_token: token });
            if (error) return message('status', error.message, true);
            history.replaceState(null, '', location.pathname);
            await refresh(await getPortalSession(), true);
        } finally {
            button.disabled = false;
        }
    };
    async function verifyAccess() {
        if (panel.hidden || document.hidden) return;
        const revision = accessRevision;
        const { data, error } = await portalClient.rpc('board_has_access', { p_scope: 'school' });
        if (revision !== accessRevision || !error && data === true) return;
        ++accessRevision;
        close();
        message('status', 'Board access could not be verified. Reload to check your designation.', true);
    }
    document.addEventListener('DOMContentLoaded', async () => {
        if (!portalClient) return message('status', 'The sign-in service is unavailable.', true);
        portalClient.auth.onAuthStateChange((_event, session) => {
            if (session?.user?.id !== activeUser) {
                ++accessRevision;
                close();
                invite.hidden = true;
            }
            setTimeout(() => void refresh(session), 0);
        });
        document.addEventListener('visibilitychange', () => void verifyAccess());
        setInterval(() => void verifyAccess(), 60_000);
        await refresh(await getPortalSession(), true);
    });
})();
