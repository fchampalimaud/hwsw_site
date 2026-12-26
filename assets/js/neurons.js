// Animated neuron background, shared by index.html and harp.html.
// Shapes that look the same are collected into one path and drawn with a single stroke/fill,
// and it redraws 24 times a second, so it does not take time from the rest of the page.
(function () {
    const canvas = document.getElementById('bg-canvas');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const FRAME_MS = 1000 / 24;      // redraw interval; the drift is slow, so this looks the same as 60
    const MAX_NEURONS = 140;         // upper limit for very large screens
    const MAX_PIXELS = 1536 * 864;   // larger screens draw at a lower resolution
    const LEVELS = 8;                // opacity steps for the connections
    const TAU = Math.PI * 2;
    const still = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    let width, height, neurons = [];
    const mouse = { x: null, y: null, radius: 120 };    // the mouse acts as a stimulus
    window.addEventListener('mousemove', function (e) { mouse.x = e.clientX; mouse.y = e.clientY; }, { passive: true });
    window.addEventListener('mouseout', function () { mouse.x = mouse.y = null; });

    function makeNeuron() {
        const size = Math.random() * 1.5 + 1.2;
        const count = Math.floor(Math.random() * 4) + 4;    // 4 to 7 dendrites
        const lines = [];                                   // x1, y1, x2, y2 around the cell body
        for (let i = 0; i < count; i++) {
            const angle = (i / count) * TAU + (Math.random() * 0.5 - 0.25);
            const length = Math.random() * size * 6 + size * 4;
            const branchAngle = angle + (Math.random() > 0.5 ? 1 : -1) * (Math.random() * 0.5 + 0.2);
            const branchPos = length * (Math.random() * 0.4 + 0.4);
            const branchLength = length * (Math.random() * 0.5 + 0.3);
            const bx = Math.cos(angle) * branchPos, by = Math.sin(angle) * branchPos;
            lines.push(0, 0, Math.cos(angle) * length, Math.sin(angle) * length,
                bx, by, bx + Math.cos(branchAngle) * branchLength, by + Math.sin(branchAngle) * branchLength);
        }
        return {
            size: size, lines: lines,
            x: Math.random() * width, y: Math.random() * height,
            vx: (Math.random() - 0.5) * 0.4, vy: (Math.random() - 0.5) * 0.4,
            rotation: Math.random() * TAU, spin: (Math.random() - 0.5) * 0.01,
            firing: false, progress: 0, cooldown: Math.random() * 300 + 100
        };
    }

    function setup() {
        width = window.innerWidth;
        height = window.innerHeight;
        const scale = Math.min(1, Math.sqrt(MAX_PIXELS / (width * height)));   // CSS stretches it back to full size
        canvas.width = Math.round(width * scale);
        canvas.height = Math.round(height * scale);
        ctx.setTransform(canvas.width / width, 0, 0, canvas.height / height, 0, 0);
        const count = Math.min(MAX_NEURONS, (width * height) / 15000);
        neurons = [];
        for (let i = 0; i < count; i++) { neurons.push(makeNeuron()); neurons[i].id = i; }
    }

    // k = elapsed time in 1/60 s steps
    function move(n, k) {
        n.x += n.vx * k; n.y += n.vy * k; n.rotation += n.spin * k;
        if (n.x > width) n.vx = -Math.abs(n.vx); else if (n.x < 0) n.vx = Math.abs(n.vx);
        if (n.y > height) n.vy = -Math.abs(n.vy); else if (n.y < 0) n.vy = Math.abs(n.vy);
        if (n.firing) {
            n.progress += 0.015 * k;
            if (n.progress >= 1) { n.firing = false; n.progress = 0; n.cooldown = Math.random() * 200 + 100; }
        } else if (n.cooldown > 0) {
            n.cooldown -= k;
        } else {
            const dx = mouse.x - n.x, dy = mouse.y - n.y;
            if ((mouse.x !== null && dx * dx + dy * dy < mouse.radius * mouse.radius) || Math.random() < 0.003 * k) n.firing = true;
        }
    }

    function drawConnections() {
        const max = (width / 10) * (height / 10), reach = Math.sqrt(max);
        const curves = [], sparks = [];
        for (let i = 0; i < LEVELS; i++) { curves.push(new Path2D()); sparks.push(null); }
        const byX = neurons.slice().sort(function (a, b) { return a.x - b.x; });
        for (let a = 0; a < byX.length; a++) {
            for (let b = a + 1; b < byX.length && byX[b].x - byX[a].x < reach; b++) {
                const p = byX[a], q = byX[b], dx = p.x - q.x, dy = p.y - q.y, d = dx * dx + dy * dy;
                if (d >= max) continue;
                const opacity = 1 - d / max, level = Math.min(LEVELS - 1, Math.floor(opacity * LEVELS));
                const cx = (p.x + q.x) / 2 + dy * 0.15, cy = (p.y + q.y) / 2 - dx * 0.15;
                curves[level].moveTo(p.x, p.y);
                curves[level].quadraticCurveTo(cx, cy, q.x, q.y);
                // a spark travels away from a firing neuron, along about half of its connections
                if (opacity > 0.1) [[p, q], [q, p]].forEach(function (pair) {
                    const from = pair[0], to = pair[1];
                    if (!from.firing || from.id > to.id) return;
                    const t = from.progress, u = 1 - t, r = opacity * 2.5;
                    const x = u * u * from.x + 2 * u * t * cx + t * t * to.x, y = u * u * from.y + 2 * u * t * cy + t * t * to.y;
                    const path = sparks[level] || (sparks[level] = new Path2D());
                    path.moveTo(x + r, y); path.arc(x, y, r, 0, TAU);
                });
            }
        }
        for (let i = 0; i < LEVELS; i++) {
            const o = (i + 0.5) / LEVELS;
            ctx.strokeStyle = 'rgba(15, 23, 42, ' + o * 0.3 + ')';
            ctx.lineWidth = o * 1.5;
            ctx.stroke(curves[i]);
        }
        for (let i = 0; i < LEVELS; i++) if (sparks[i]) {
            ctx.fillStyle = 'rgba(14, 165, 233, ' + Math.min(1, (i + 0.5) / LEVELS + 0.2) + ')';
            ctx.fill(sparks[i]);
        }
    }

    function drawNeurons(firing) {
        const dendrites = new Path2D(), bodies = new Path2D(), nuclei = new Path2D();
        let any = false;
        neurons.forEach(function (n) {
            if (n.firing !== firing) return;
            any = true;
            const c = Math.cos(n.rotation), s = Math.sin(n.rotation), l = n.lines;
            for (let i = 0; i < l.length; i += 4) {
                dendrites.moveTo(n.x + l[i] * c - l[i + 1] * s, n.y + l[i] * s + l[i + 1] * c);
                dendrites.lineTo(n.x + l[i + 2] * c - l[i + 3] * s, n.y + l[i + 2] * s + l[i + 3] * c);
            }
            for (let i = 0; i < 6; i++) {       // slightly irregular cell body
                const a = (i / 6) * TAU, r = n.size * 2.5 + Math.sin(a * 3 + n.rotation * 2) * 1.5;
                const x = n.x + Math.cos(a + n.rotation) * r, y = n.y + Math.sin(a + n.rotation) * r;
                if (i) bodies.lineTo(x, y); else bodies.moveTo(x, y);
            }
            bodies.closePath();
            nuclei.moveTo(n.x + n.size, n.y); nuclei.arc(n.x, n.y, n.size, 0, TAU);
        });
        if (!any) return;
        ctx.lineWidth = 1;
        ctx.strokeStyle = firing ? 'rgba(14, 165, 233, 0.6)' : 'rgba(15, 23, 42, 0.15)';
        ctx.stroke(dendrites);
        ctx.fillStyle = firing ? 'rgba(14, 165, 233, 0.2)' : 'rgba(248, 250, 252, 0.9)';
        ctx.fill(bodies);
        ctx.lineWidth = 0.5;
        ctx.strokeStyle = firing ? 'rgba(14, 165, 233, 0.8)' : 'rgba(15, 23, 42, 0.25)';
        ctx.stroke(bodies);
        ctx.fillStyle = firing ? '#0ea5e9' : 'rgba(15, 23, 42, 0.6)';
        ctx.fill(nuclei);
    }

    function draw() {
        ctx.clearRect(0, 0, width, height);
        drawConnections();
        drawNeurons(false);
        drawNeurons(true);
    }

    let last = 0;
    function loop(now) {
        requestAnimationFrame(loop);
        const elapsed = now - last;
        if (elapsed < FRAME_MS - 4) return;
        last = now;
        const k = Math.min(elapsed, 100) / (1000 / 60);
        for (let i = 0; i < neurons.length; i++) move(neurons[i], k);
        draw();
    }

    let resizeTimer;
    window.addEventListener('resize', function () {
        // phones fire this when the address bar hides: only start over if the width changed
        clearTimeout(resizeTimer);
        resizeTimer = setTimeout(function () {
            if (window.innerWidth === width && Math.abs(window.innerHeight - height) < 150) return;
            setup(); draw();
        }, 150);
    });

    setup();
    draw();
    if (!still) requestAnimationFrame(loop);
})();
