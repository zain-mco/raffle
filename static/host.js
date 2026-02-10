(function () {
    // Build API path from current directory to avoid 404s on nested deployments
    const baseDir = window.location.pathname.replace(/[^\/]+$/, '');
    const api = baseDir + 'api/session.php';
    const sessionInput = document.getElementById('sessionInput');
    const startBtn = document.getElementById('startSessionBtn');
    const closeBtn = document.getElementById('closeSessionBtn');
    const wheelCanvas = document.getElementById('wheelCanvas');
    const wheelWrap = document.getElementById('wheelWrap');
    const spinBtn = document.getElementById('spinBtn');
    const winnerBox = document.getElementById('winnerBox');
    const postActions = document.getElementById('postActions');
    const deleteWinnerBtn = document.getElementById('deleteWinnerBtn');
    const continueBtn = document.getElementById('continueBtn');
    const participantsCountEl = document.getElementById('participantsCount');

    let sessionName = '';
    let participants = [];
    let pollTimer = null;
    let lastWinner = null;
    let pollingPaused = false;

    function resizeWheelCanvas(canvas, wrap) {
        const rect = wrap.getBoundingClientRect();
        const size = Math.floor(Math.min(rect.width, rect.height));
        if (canvas.width !== size || canvas.height !== size) {
            canvas.width = size; canvas.height = size;
        }
    }

    async function apiCall(payload) {
        const res = await fetch(api, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) });
        let data;
        try { data = await res.json(); } catch (_) { data = null; }
        if (!res.ok || !data || data.ok === false) {
            const msg = (data && data.error) ? data.error : ('Request failed: ' + res.status);
            throw new Error(msg);
        }
        return data;
    }
    function render() {
        if (participantsCountEl) {
            participantsCountEl.textContent = participants.length.toString();
        }
        resizeWheelCanvas(wheelCanvas, wheelWrap);
        Wheel.drawWheel(wheelCanvas, participants.map(p => p.full_name), 0);
    }
    async function poll() {
        if (!sessionName || pollingPaused) return;
        try {
            const data = await apiCall({ action: 'list', session: sessionName });
            participants = data.participants || [];
            render();
        } catch (e) {
            console.error('Polling failed:', e.message);
        }
    }
    function startPolling() {
        if (pollTimer) clearInterval(pollTimer);
        pollTimer = setInterval(poll, 2000);
        poll();
    }

    function pausePolling() { pollingPaused = true; }
    function resumePolling() { pollingPaused = false; }

    function showCenterModal(container, text, isOverlay, callbacks) {
        const modal = document.createElement('div');
        modal.className = 'wheel-center-modal' + (isOverlay ? ' wheel-center-modal--overlay' : '');
        const title = document.createElement('div');
        title.textContent = text;
        const actions = document.createElement('div');
        actions.className = 'actions';
        const delBtn = document.createElement('button');
        delBtn.textContent = 'Delete Winner';
        const contBtn = document.createElement('button');
        contBtn.textContent = 'Continue';
        actions.appendChild(delBtn);
        actions.appendChild(contBtn);
        modal.appendChild(title);
        modal.appendChild(actions);
        container.appendChild(modal);

        delBtn.addEventListener('click', async (e) => {
            e.stopPropagation();
            if (callbacks && callbacks.onDelete) { await callbacks.onDelete(); }
            try { container.removeChild(modal); } catch (_) { }
        });
        contBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            if (callbacks && callbacks.onContinue) { callbacks.onContinue(); }
            try { container.removeChild(modal); } catch (_) { }
        });

        return () => { try { container.removeChild(modal); } catch (e) { } };
    }

    startBtn.addEventListener('click', async () => {
        const s = (sessionInput.value || '').trim();
        if (!s) return alert('Enter a session name');
        sessionName = s;
        try {
            await apiCall({ action: 'create_session', session: sessionName });
        } catch (e) {
            alert('Failed to start/load session: ' + e.message);
            sessionName = '';
            return;
        }
        spinBtn.disabled = false;
        closeBtn.disabled = false;
        winnerBox.classList.add('hidden');
        postActions.classList.add('hidden');
        startPolling();
    });

    closeBtn.addEventListener('click', async () => {
        if (!sessionName) return;
        await apiCall({ action: 'close', session: sessionName });
        sessionName = '';
        participants = [];
        render();
        spinBtn.disabled = true;
        closeBtn.disabled = true;
        winnerBox.classList.add('hidden');
        postActions.classList.add('hidden');
        if (pollTimer) clearInterval(pollTimer);
    });

    function runSpin(targetCanvas, labels, targetIndex, onWinner) {
        Wheel.spinToIndex(targetCanvas, labels, targetIndex, onWinner);
    }

    function startSpinOnCanvas(targetCanvas) {
        if (participants.length === 0) { alert('No participants'); return; }
        winnerBox.classList.add('hidden');
        postActions.classList.add('hidden');
        // Take a snapshot to avoid index drift during spin due to polling
        pausePolling();
        const snapshot = participants.slice();
        const labels = snapshot.map(p => p.full_name);
        const targetIndex = Math.floor(Math.random() * labels.length);
        runSpin(targetCanvas, labels, targetIndex, (winnerName, winningIndex) => {
            // Map the winning index to the snapshot we spun with
            if (typeof winningIndex === 'number' && snapshot[winningIndex]) {
                lastWinner = snapshot[winningIndex];
            } else {
                const lower = (winnerName || '').toLowerCase();
                lastWinner = snapshot.find(p => (p.full_name || '').toLowerCase() === lower) || null;
            }
            const isAttendee = lastWinner.participant_type === 'attendee';
            const winnerDisplay = isAttendee
                ? (winnerName + ' [' + lastWinner.reg_no + ']')
                : winnerName;
            winnerBox.textContent = 'Winner: ' + winnerDisplay;
            winnerBox.classList.remove('hidden');
            postActions.classList.remove('hidden');
            showCenterModal(wheelWrap, 'Winner: ' + winnerDisplay, false, {
                onDelete: async () => {
                    if (!lastWinner || !sessionName) return;
                    await apiCall({ action: 'delete_participant', session: sessionName, reg_no: lastWinner.reg_no });
                    // update local state immediately
                    participants = participants.filter(p => p.reg_no !== lastWinner.reg_no);
                    render();
                    resumePolling();
                    await poll();
                },
                onContinue: () => { resumePolling(); }
            });
        });
    }

    // Spin button triggers spin on the normal canvas
    spinBtn.addEventListener('click', () => startSpinOnCanvas(wheelCanvas));

    deleteWinnerBtn.addEventListener('click', async () => {
        if (!lastWinner || !sessionName) return;
        pausePolling();
        await apiCall({ action: 'delete_participant', session: sessionName, reg_no: lastWinner.reg_no });
        // update local state immediately for consistency with modal path
        participants = participants.filter(p => p.reg_no !== lastWinner.reg_no);
        render();
        await poll();
        winnerBox.classList.add('hidden');
        postActions.classList.add('hidden');
        resumePolling();
    });

    continueBtn.addEventListener('click', () => {
        winnerBox.classList.add('hidden');
        postActions.classList.add('hidden');
        resumePolling();
    });

    // Click on the normal wheel to spin directly (no fullscreen overlay)
    wheelCanvas.addEventListener('click', () => {
        if (!spinBtn.disabled) {
            startSpinOnCanvas(wheelCanvas);
        }
    });

    window.addEventListener('resize', render);
    resizeWheelCanvas(wheelCanvas, wheelWrap);
})();
