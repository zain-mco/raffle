(function () {
    const baseDir = window.location.pathname.replace(/[^\/]+$/, '');

    function init() {
        const form = document.getElementById('joinForm');
        const statusEl = document.getElementById('status');
        const sessionEl = document.getElementById('session');
        const participantTypeEl = document.getElementById('participant_type');
        const regNoLabel = document.getElementById('reg_no_label');
        const regNoInput = document.getElementById('reg_no');
        const params = new URLSearchParams(location.search);
        const presetSession = params.get('session');
        if (presetSession && sessionEl) sessionEl.value = presetSession;

        function updateRegNoVisibility() {
            const type = participantTypeEl.value;
            const needsRegNo = type === 'attendee';
            regNoLabel.style.display = needsRegNo ? 'block' : 'none';
            regNoInput.required = needsRegNo;
            if (!needsRegNo) regNoInput.value = '';
        }

        participantTypeEl.addEventListener('change', updateRegNoVisibility);
        updateRegNoVisibility();

        async function apiCall(payload) {
            const res = await fetch(baseDir + 'api/session.php', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) });
            let data;
            try { data = await res.json(); } catch (_) { data = null; }
            if (!res.ok || !data || data.ok === false) {
                const msg = (data && data.error) ? data.error : ('Request failed: ' + res.status);
                throw new Error(msg);
            }
            return data;
        }
        form.addEventListener('submit', async (e) => {
            e.preventDefault();
            const session = form.session.value.trim();
            const participant_type = form.participant_type.value;
            const reg_no = form.reg_no.value.trim();
            const full_name = form.full_name.value.trim();

            if (!session || !participant_type || !full_name) {
                statusEl.className = 'status error';
                statusEl.textContent = 'Please fill all required fields.';
                return;
            }

            if (participant_type === 'attendee' && !reg_no) {
                statusEl.className = 'status error';
                statusEl.textContent = 'Registration number is required for attendees.';
                return;
            }

            const payload = {
                action: 'add_participant',
                session,
                participant_type,
                full_name
            };

            if (participant_type === 'attendee') {
                payload.reg_no = reg_no;
            } else {
                payload.reg_no = full_name;
            }

            try {
                const resp = await apiCall(payload);
                statusEl.className = 'status ' + (resp.added ? 'success' : 'success');
                statusEl.textContent = resp.added ? 'Added! You are in the draw.' : 'Already registered for this session.';
                form.reset();
                if (presetSession) sessionEl.value = presetSession;
                updateRegNoVisibility();
            } catch (err) {
                statusEl.className = 'status error';
                statusEl.textContent = 'Failed: ' + err.message;
            }
        });
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init);
    } else {
        init();
    }
})();
