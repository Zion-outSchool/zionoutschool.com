(() => {
    const get = id => document.getElementById('board-admin-' + id);
    const form = get('form');
    const main = document.querySelector('[data-portal-page-content]');
    let requestVersion = 0;

    async function request(action, fields = {}) {
        const { data, error } = await portalClient.rpc('board_manage_access', {
            p_action: action, p_scope: form.elements.scope.value, ...fields,
        });
        if (error) throw error;
        return data;
    }

    async function emailInvitation(fields) {
        const { data, error } = await portalClient.functions.invoke('board-guide', {
            body: { action: 'email_invitation', scope: form.elements.scope.value, ...fields },
        });
        if (error) {
            const detail = await error.context?.json?.().catch(() => null);
            throw new Error(detail?.message || 'The invitation request could not be confirmed.');
        }
        return data;
    }

    function resetLink() {
        get('link').value = '';
        get('link-block').hidden = true;
    }

    function showLink(token) {
        const link = new URL('board-guide.html', location.href);
        link.hash = 'invite=' + token;
        const input = get('link');
        input.value = link.href;
        get('link-block').hidden = false;
        input.focus();
        input.select();
    }

    function action(parent, title, operation) {
        const node = appendTextElement(parent, 'button', title, 'portal-primary-button');
        node.type = 'button';
        node.onclick = () => void run(node, operation);
    }

    async function refresh(version) {
        const data = await request('list');
        if (version !== requestVersion) return;
        const invites = get('invitations');
        const members = get('members');
        const date = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' });
        invites.replaceChildren();
        members.replaceChildren();
        if (!data.invitations.length) appendTextElement(invites, 'li', 'No invitations.');
        for (const item of data.invitations) {
            const row = appendTextElement(invites, 'li',
                item.name + ' · ' + item.email + ' · ' + item.status + ' · expires ' + date.format(new Date(item.expiresAt)));
            if (item.status === 'pending' || item.status === 'expired') {
                action(row, 'Replace invitation link', async () => request('resend', { p_id: item.id }));
                action(row, 'Replace and email invitation', () => emailInvitation({ invitationId: item.id }));
                action(row, 'Revoke invitation', async () => request('revoke_invitation', { p_id: item.id }));
            }
        }
        if (!data.members.length) appendTextElement(members, 'li', 'No active Board designations.');
        for (const member of data.members) {
            const row = appendTextElement(members, 'li', member.name + ' · ' + member.email);
            action(row, 'Revoke Board access', async () => {
                if (window.confirm('Revoke Board access for ' + member.name + '?')) {
                    return request('revoke_member', { p_id: member.id });
                }
            });
        }
    }

    async function run(control, operation) {
        if (main.hidden || control.disabled) return;
        const version = requestVersion;
        control.disabled = true;
        setPortalMessage(get('status'), '');
        try {
            const result = await operation();
            if (version !== requestVersion || main.hidden || !result) return;
            resetLink();
            await refresh(version);
            if (version !== requestVersion || main.hidden) return;
            if (result.token) {
                showLink(result.token);
                const delivery = {
                    accepted: 'Email accepted by the delivery service.',
                    disabled: 'Email delivery is disabled. Share the link manually.',
                    failed: 'Email delivery failed. Share the link manually or replace the invitation.',
                    uncertain: 'Email delivery could not be confirmed.',
                }[result.delivery] || '';
                setPortalMessage(get('status'), ['Invitation link created. It expires in 72 hours.', delivery].filter(Boolean).join(' '));
            } else setPortalMessage(get('status'), 'Board access updated.');
        } catch (error) {
            if (version === requestVersion) {
                setPortalMessage(get('status'), portalActionMessage(error, 'update Board access', 'Try again.'), 'error');
            }
        } finally {
            control.disabled = false;
        }
    }

    form.onsubmit = event => {
        event.preventDefault();
        const name = form.elements.name.value;
        const email = form.elements.email.value;
        void run(event.submitter, () => form.elements.email_delivery.checked
            ? emailInvitation({ name, email })
            : request('invite', { p_name: name, p_email: email }));
    };
    document.addEventListener('DOMContentLoaded', () => {
        if (!portalClient) return;
        new MutationObserver(() => {
            const version = ++requestVersion;
            resetLink();
            get('invitations').replaceChildren();
            get('members').replaceChildren();
            if (!main.hidden) void refresh(version).catch(error => {
                if (version === requestVersion) {
                    setPortalMessage(get('status'), portalActionMessage(error, 'load Board access', 'Try again.'), 'error');
                }
            });
        }).observe(main, { attributes: true, attributeFilter: ['hidden'] });
    });
})();
