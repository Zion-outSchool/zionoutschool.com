/* global portalClient, getPortalSession, setPortalMessage */

function initBoardInviteSetup(token, onAccepted) {
    const box = document.getElementById('board-invite-setup');
    const sendForm = document.getElementById('board-setup-email');
    const finishForm = document.getElementById('board-setup-finish');
    const status = document.getElementById('board-setup-status');
    const codeField = finishForm.elements.code;
    const storageKey = 'zion-board-setup:' + token;
    let email = '';
    let verifiedUser;
    let busy = false;

    try { if (token) verifiedUser = sessionStorage.getItem(storageKey); } catch {}

    function inform(message, error = false) {
        setPortalMessage(status, message, error ? 'error' : 'neutral');
    }

    function needsSetup(session) {
        return Boolean(session && session.user.id === verifiedUser);
    }

    function render(session, hasInvitation) {
        const finishing = needsSetup(session);
        box.hidden = !hasInvitation || Boolean(session && !finishing && !busy);
        sendForm.hidden = finishing;
        finishForm.hidden = !email && !finishing;
        const codeLabel = codeField.closest('label');
        codeLabel.hidden = codeField.disabled = finishing;
        codeField.required = !finishing;
    }

    sendForm.onsubmit = async event => {
        event.preventDefault();
        if (busy) return;
        const button = sendForm.querySelector('button');
        const address = sendForm.elements.email.value.trim().toLowerCase();
        busy = button.disabled = true;
        inform('Requesting a verification code…');
        try {
            const { data, error } = await portalClient.functions.invoke('board-onboarding', { body: { token, email: address } });
            if (error) {
                const detail = await error.context?.json?.().catch(() => null);
                inform(detail?.message || 'Could not request a code. Check the invitation and try again.', true);
                return;
            }
            if (data?.state === 'sign_in') {
                email = '';
                render(null, true);
                inform(data.message);
                document.querySelector('[data-portal-login-form] [name="email"]').focus();
                return;
            }
            if (data?.state !== 'sent') throw new Error('Unexpected setup response');
            if (email !== address) finishForm.reset();
            codeField.value = '';
            email = address;
            render(null, true);
            inform(data.message);
            codeField.focus();
        } catch {
            inform('Could not request a code. Try again shortly.', true);
        } finally {
            busy = button.disabled = false;
        }
    };

    finishForm.onsubmit = async event => {
        event.preventDefault();
        if (busy) return;
        const button = finishForm.querySelector('button');
        const password = finishForm.elements.password.value;
        if (password !== finishForm.elements.confirm.value) {
            inform('The passwords do not match.', true);
            return;
        }
        busy = button.disabled = true;
        inform('Finishing account setup…');
        try {
            let session = await getPortalSession();
            if (!needsSetup(session)) {
                if (session || !email) {
                    inform('Sign out of the current account and reopen your Board invitation.', true);
                    return;
                }
                const code = codeField.value.trim();
                const { data, error } = await portalClient.auth.verifyOtp({ email, token: code, type: 'email' });
                if (error || !data.session || data.user?.email?.toLowerCase() !== email) {
                    inform('That code could not be verified. Use the latest code sent to your invited email.', true);
                    return;
                }
                session = data.session;
                verifiedUser = session.user.id;
                try { sessionStorage.setItem(storageKey, verifiedUser); } catch {}
                render(session, true);
            }
            const current = await getPortalSession();
            if (!needsSetup(current)) {
                inform('The signed-in account changed. Reopen your invitation.', true);
                return;
            }
            const { error } = await portalClient.auth.updateUser({ password });
            if (error) {
                inform(error.message || 'Could not save your password. Try again.', true);
                return;
            }
            verifiedUser = undefined;
            try { sessionStorage.removeItem(storageKey); } catch {}
            finishForm.reset();
            const accepted = await portalClient.rpc('board_accept_invitation', { p_token: token });
            if (accepted.error) {
                await onAccepted(current, false);
                inform('Password saved. Try accepting your Board invitation again.', true);
                return;
            }
            inform('');
            await onAccepted(current, true);
        } catch {
            inform('Could not complete setup. Try again shortly.', true);
        } finally {
            busy = button.disabled = false;
            render(await getPortalSession(), location.hash.startsWith('#invite='));
        }
    };

    return { render, needsSetup };
}
