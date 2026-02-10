(function () {
    function drawSlice(ctx, cx, cy, radius, startAngle, endAngle, color) {
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.arc(cx, cy, radius, startAngle, endAngle);
        ctx.closePath();
        // Create a subtle radial gradient for depth per slice
        const grad = ctx.createRadialGradient(cx, cy, radius * 0.15, cx, cy, radius);
        grad.addColorStop(0, color);
        grad.addColorStop(1, shade(color, -0.15));
        ctx.fillStyle = grad;
        ctx.fill();
    }
    function drawText(ctx, cx, cy, radius, angle, text) {
        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate(angle);
        ctx.textAlign = 'right';
        ctx.fillStyle = '#fff';
        const size = Math.max(24, Math.min(30, Math.floor(radius * 0.12)));
        ctx.font = `600 ${size}px Poppins, system-ui, sans-serif`;

        // Limit names to 14 characters maximum
        const maxLength = 14;
        let displayText = text.length > maxLength ? text.substring(0, maxLength) : text;

        ctx.fillText(displayText, radius - 10, size * 0.35);
        ctx.restore();
    }
    function shuffle(arr) {
        for (let i = arr.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [arr[i], arr[j]] = [arr[j], arr[i]];
        }
        return arr;
    }
    function pickColor(i) {
        // Professional burgundy/gold theme gradient palette
        const colors = [
            '#8b3a3a', // Deep burgundy
            '#a04848', // Burgundy red
            '#6b2d2d', // Dark burgundy
            '#d4af37', // Gold
            '#b8942c', // Dark gold
            '#c9a87c', // Bronze
            '#9d7a54', // Dark bronze
            '#5c1e2d'  // Theme burgundy
        ];
        return colors[i % colors.length];
    }
    // Utility to shade a hex color by a factor (-1..1)
    function shade(hex, lum) {
        // Accept short or long hex
        let c = hex.replace(/[^0-9a-f]/gi, '');
        if (c.length < 6) c = c[0] + c[0] + c[1] + c[1] + c[2] + c[2];
        let rgb = '#';
        for (let i = 0; i < 3; i++) {
            let v = parseInt(c.substr(i * 2, 2), 16);
            v = Math.round(Math.min(255, Math.max(0, v + (255 * lum))));
            rgb += ('00' + v.toString(16)).slice(-2);
        }
        return rgb;
    }
    function drawRim(ctx, cx, cy, radius) {
        // Outer glossy rim with cyan theme
        const outer = radius;
        const rimWidth = Math.max(10, Math.floor(radius * 0.04));
        const grad = ctx.createLinearGradient(cx, cy - outer, cx, cy + outer);
        grad.addColorStop(0, '#f5d98f');
        grad.addColorStop(0.5, '#d4af37');
        grad.addColorStop(1, '#b8942c');
        ctx.beginPath();
        ctx.arc(cx, cy, outer, 0, Math.PI * 2);
        ctx.lineWidth = rimWidth;
        ctx.strokeStyle = grad;
        ctx.stroke();
        // Inner subtle ring
        ctx.beginPath();
        ctx.arc(cx, cy, outer - rimWidth * 1.2, 0, Math.PI * 2);
        ctx.lineWidth = Math.max(2, Math.floor(rimWidth * 0.4));
        ctx.strokeStyle = 'rgba(212, 175, 55, 0.5)';
        ctx.stroke();
    }
    function drawSeparators(ctx, cx, cy, radius, n, rotation) {
        const step = (Math.PI * 2) / n;
        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate(rotation);
        ctx.beginPath();
        for (let i = 0; i < n; i++) {
            const a = i * step;
            ctx.moveTo(0, 0);
            ctx.lineTo(Math.cos(a) * radius, Math.sin(a) * radius);
        }
        ctx.lineWidth = Math.max(1, Math.floor(radius * 0.01));
        ctx.strokeStyle = 'rgba(0,0,0,0.25)';
        ctx.stroke();
        ctx.restore();
    }
    function drawTicks(ctx, cx, cy, radius) {
        const tickCount = 64;
        const tickOuter = radius + Math.max(6, radius * 0.02);
        const tickInner = tickOuter - Math.max(6, radius * 0.02);
        ctx.save();
        ctx.translate(cx, cy);
        ctx.beginPath();
        for (let i = 0; i < tickCount; i++) {
            const a = (i / tickCount) * Math.PI * 2;
            const cos = Math.cos(a), sin = Math.sin(a);
            ctx.moveTo(cos * tickInner, sin * tickInner);
            ctx.lineTo(cos * tickOuter, sin * tickOuter);
        }
        ctx.strokeStyle = 'rgba(212, 175, 55, 0.3)';
        ctx.lineWidth = Math.max(1, Math.floor(radius * 0.006));
        ctx.stroke();
        ctx.restore();
    }
    function drawCenterHub(ctx, cx, cy, radius) {
        const hubR = Math.max(18, radius * 0.12);
        const grad = ctx.createRadialGradient(cx - hubR * 0.4, cy - hubR * 0.4, hubR * 0.2, cx, cy, hubR);
        grad.addColorStop(0, '#f5d98f');
        grad.addColorStop(0.5, '#d4af37');
        grad.addColorStop(1, '#b8942c');
        ctx.beginPath();
        ctx.arc(cx, cy, hubR, 0, Math.PI * 2);
        ctx.fillStyle = grad;
        ctx.fill();
        // Inner bolt
        ctx.beginPath();
        ctx.arc(cx, cy, hubR * 0.28, 0, Math.PI * 2);
        ctx.fillStyle = '#5c1e2d';
        ctx.fill();
    }
    function drawWheel(canvas, labels, rotation) {
        const ctx = canvas.getContext('2d');
        const w = canvas.width, h = canvas.height;
        const cx = w / 2, cy = h / 2;
        const radius = Math.min(w, h) / 2 - 14;
        const rot = rotation || 0;
        ctx.clearRect(0, 0, w, h);

        // Soft drop shadow for the whole wheel
        ctx.save();
        ctx.shadowColor = 'rgba(0,0,0,0.45)';
        ctx.shadowBlur = Math.max(20, radius * 0.15);
        ctx.shadowOffsetY = Math.max(12, radius * 0.06);

        // Draw slices with rotation applied via transform
        const n = Math.max(labels.length, 1);
        const step = (Math.PI * 2) / n;
        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate(rot);
        for (let i = 0; i < n; i++) {
            const start = i * step;
            const end = start + step;
            drawSlice(ctx, 0, 0, radius, start, end, pickColor(i));
        }
        // Labels on top of slices
        for (let i = 0; i < n; i++) {
            const mid = i * step + step / 2;
            const label = labels[i] || '';
            drawText(ctx, 0, 0, radius * 0.92, mid, label);
        }
        ctx.restore();

        // Remove shadow for overlay strokes
        ctx.restore();

        // Slice separators and rim
        drawSeparators(ctx, cx, cy, radius, n, rot);
        drawRim(ctx, cx, cy, radius);
        drawTicks(ctx, cx, cy, radius);
        drawCenterHub(ctx, cx, cy, radius);

        // Refined pointer at the top (fixed, not rotating)
        const pointerBase = Math.max(26, Math.floor(radius * 0.08));
        const pointerHeight = Math.max(42, Math.floor(radius * 0.22));
        ctx.save();
        // Pointer shadow
        ctx.shadowColor = 'rgba(0,0,0,0.35)';
        ctx.shadowBlur = Math.max(8, radius * 0.06);
        ctx.shadowOffsetY = Math.max(4, radius * 0.03);
        // Body
        ctx.beginPath();
        ctx.moveTo(cx, cy - radius - 8);
        ctx.lineTo(cx - pointerBase, cy - radius - 8 - pointerHeight);
        ctx.lineTo(cx + pointerBase, cy - radius - 8 - pointerHeight);
        ctx.closePath();
        const pGrad = ctx.createLinearGradient(cx, cy - radius - 8 - pointerHeight, cx, cy - radius - 8);
        pGrad.addColorStop(0, '#f5d98f');
        pGrad.addColorStop(1, '#d4af37');
        ctx.fillStyle = pGrad;
        ctx.fill();
        // Base circle
        ctx.beginPath();
        ctx.arc(cx, cy - radius - 8, Math.max(8, pointerBase * 0.6), 0, Math.PI * 2);
        ctx.fillStyle = '#b8942c';
        ctx.fill();
        ctx.restore();
    }
    function normalizeAngle(a) {
        const two = Math.PI * 2;
        return ((a % two) + two) % two;
    }
    function indexUnderTopPointer(rotation, n) {
        const step = (Math.PI * 2) / n;
        const top = -Math.PI / 2; // absolute angle of pointer
        const rel = normalizeAngle(top - normalizeAngle(rotation));
        return Math.floor(rel / step) % n;
    }
    function spinToIndex(canvas, labels, _ignoredTargetIndex, onDone) {
        const n = labels.length;
        if (n === 0) { onDone(null); return; }
        const spins = 5 + Math.floor(Math.random() * 2);
        const finalRotation = Math.random() * Math.PI * 2;
        const total = (Math.PI * 2) * spins + finalRotation;
        let angle = 0;
        const start = performance.now();
        const duration = 7000;
        
        function tick(now) {
            const t = (now - start) / duration;
            const progress = Math.min(1, t);
            
            // Single smooth continuous curve - pure rolling motion with no interruptions
            // Quintic ease-out for natural physics-like deceleration
            const eased = 1 - Math.pow(1 - progress, 5);
            
            angle = eased * total;
            drawWheel(canvas, labels, angle);
            if (progress < 1) requestAnimationFrame(tick); else {
                const idx = indexUnderTopPointer(angle, n);
                onDone(labels[idx], idx);
            }
        }
        requestAnimationFrame(tick);
    }
    window.Wheel = { drawWheel, spinToIndex, shuffle };
})();
