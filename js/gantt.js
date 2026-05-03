// gantt.js — Renderizado del diagrama de Gantt con Canvas + animacion

const PALETA = [
  '#5c2d91','#e05c1a','#1a7a4a','#2563eb','#b91c1c',
  '#0891b2','#7c3aed','#c2410c','#059669','#1d4ed8',
  '#9333ea','#ea580c','#10b981','#3b82f6','#ef4444',
  '#06b6d4','#8b5cf6','#f97316','#34d399','#60a5fa',
  '#a21caf','#d97706','#065f46','#1e40af','#991b1b',
  '#0e7490','#6d28d9','#9a3412','#047857','#1e3a8a',
];

const CELL_W      = 28;
const LABEL_W     = 64;
const HEADER_H    = 26;
const H_COMPACT   = 48;
const H_FULL      = 34;
const SPEED_MS    = { 1: 100, 2: 50, 3: 20, 4: 8, 5: 2 };

export class GanttRenderer {
  constructor({ canvasId, wrapId, progressId, legendId, tooltipId }) {
    this.canvas   = document.getElementById(canvasId);
    this.ctx      = this.canvas.getContext('2d');
    this.wrap     = document.getElementById(wrapId);
    this.progress = document.getElementById(progressId);
    this.legend   = document.getElementById(legendId);
    this.tooltip  = document.getElementById(tooltipId);

    this.timeline  = [];
    this.colores   = {};
    this.procIds   = [];
    this.view      = 'compact';
    this.animTimer = null;
    this.speed     = 3;

    this._bindTooltip();
  }

  load(timeline, procesos) {
    this.timeline = timeline;
    this.procIds  = [...new Set(timeline.filter(b => b.id !== 'IDLE').map(b => b.id))];
    // Asignar colores
    this.colores  = {};
    procesos.forEach((p, i) => { this.colores[p.id] = PALETA[i % PALETA.length]; });
    this._renderLegend(procesos);
    this._setup();
    this.animate();
  }

  setView(v) { this.view = v; this._setup(); this.animate(); }
  setSpeed(s) { this.speed = s; }

  animate() {
    if (this.animTimer) clearTimeout(this.animTimer);
    this.progress.style.width = '0%';
    const total = this.timeline.length > 0 ? this.timeline[this.timeline.length - 1].end : 0;
    // Chunk size anti-lag: para timelines grandes, saltamos varios ticks a la vez
    const chunk = total > 300 ? Math.ceil(total / 200) : total > 100 ? 2 : 1;
    let cur = 0;
    const ms = SPEED_MS[this.speed] || 20;

    const step = () => {
      if (cur > total) { this._draw(total); this.progress.style.width = '100%'; return; }
      this._draw(cur);
      this.progress.style.width = ((cur / total) * 100).toFixed(1) + '%';
      cur += chunk;
      this.animTimer = setTimeout(() => requestAnimationFrame(step), ms);
    };
    requestAnimationFrame(step);
  }

  // ── Setup canvas size ──
  _setup() {
    const total = this.timeline.length > 0 ? this.timeline[this.timeline.length - 1].end : 0;
    const minW  = this.wrap.clientWidth || 600;
    const contentW = LABEL_W + total * CELL_W + 24;
    const w = Math.max(contentW, minW);

    if (this.view === 'compact') {
      this.canvas.width  = w;
      this.canvas.height = HEADER_H + H_COMPACT + 30;
    } else {
      this.canvas.width  = w;
      this.canvas.height = HEADER_H + this.procIds.length * H_FULL + 30;
    }
  }

  // ── Draw up to time t ──
  _draw(upTo) {
    const ctx   = this.ctx;
    const total = this.timeline.length > 0 ? this.timeline[this.timeline.length - 1].end : 0;
    ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);

    // Fondo general
    ctx.fillStyle = '#f5f4f0';
    ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);

    if (this.view === 'compact') {
      this._drawCompact(ctx, upTo, total);
    } else {
      this._drawFull(ctx, upTo, total);
    }
    this._drawTimeAxis(ctx, upTo, total);
  }

  _drawCompact(ctx, upTo, total) {
    const y = HEADER_H, h = H_COMPACT;
    const w = total * CELL_W;

    // Fondo fila
    ctx.fillStyle = '#e2dfd9';
    this._roundRect(ctx, LABEL_W, y, w, h, 6);
    ctx.fill();

    // Label
    ctx.fillStyle = '#6b6760';
    ctx.font = 'bold 11px "IBM Plex Mono", monospace';
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    ctx.fillText('CPU', LABEL_W - 10, y + h / 2);

    // Bloques
    for (const blk of this.timeline) {
      if (blk.start >= upTo) break;
      const drawEnd = Math.min(blk.end, upTo);
      const bx = LABEL_W + blk.start * CELL_W;
      const bw = (drawEnd - blk.start) * CELL_W;
      const color = blk.id === 'IDLE' ? '#c4c0ba' : this.colores[blk.id] || '#888';

      ctx.fillStyle = color;
      this._roundRect(ctx, bx + 1, y + 4, bw - 2, h - 8, 4);
      ctx.fill();

      if (bw > 22) {
        ctx.fillStyle = blk.id === 'IDLE' ? '#6b6760' : '#fff';
        ctx.font = `bold ${bw > 40 ? 11 : 9}px "IBM Plex Mono", monospace`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(blk.id.length > 4 ? blk.id.slice(0,3) : blk.id, bx + bw / 2, y + h / 2);
      }
    }
  }

  _drawFull(ctx, upTo, total) {
    const h = H_FULL;

    this.procIds.forEach((id, row) => {
      const y = HEADER_H + row * h;
      const color = this.colores[id] || '#888';

      // Fondo alternado
      ctx.fillStyle = row % 2 === 0 ? '#eae7e2' : '#e2dfd9';
      ctx.fillRect(LABEL_W, y, total * CELL_W, h);

      // Etiqueta proceso
      ctx.fillStyle = color;
      this._roundRect(ctx, 4, y + 5, LABEL_W - 14, h - 10, 5);
      ctx.fill();
      ctx.fillStyle = '#fff';
      ctx.font = 'bold 10px "IBM Plex Mono", monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(id.length > 5 ? id.slice(0,4) : id, 4 + (LABEL_W - 14) / 2, y + h / 2);

      // Bloques
      for (const blk of this.timeline) {
        if (blk.id !== id) continue;
        if (blk.start >= upTo) continue;
        const drawEnd = Math.min(blk.end, upTo);
        const bx = LABEL_W + blk.start * CELL_W;
        const bw = (drawEnd - blk.start) * CELL_W;

        ctx.fillStyle = color;
        this._roundRect(ctx, bx + 1, y + 3, bw - 2, h - 6, 3);
        ctx.fill();

        // Mini label si cabe
        if (bw > 18) {
          ctx.fillStyle = 'rgba(255,255,255,0.9)';
          ctx.font = '8px "IBM Plex Mono", monospace';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(blk.end - blk.start, bx + bw / 2, y + h / 2);
        }
      }

      // Linea separadora
      ctx.fillStyle = '#ccc8c2';
      ctx.fillRect(0, y + h - 1, LABEL_W + total * CELL_W, 1);
    });
  }

  _drawTimeAxis(ctx, upTo, total) {
    const step = total > 200 ? 20 : total > 80 ? 10 : total > 40 ? 5 : 2;
    const yAxis = this.view === 'compact' ? HEADER_H + H_COMPACT + 14 : this.canvas.height - 8;
    const gridH = this.view === 'compact' ? H_COMPACT : this.procIds.length * H_FULL;

    ctx.fillStyle = '#9a9691';
    ctx.font = '9px "IBM Plex Mono", monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';

    for (let t = 0; t <= Math.min(upTo, total); t += step) {
      const x = LABEL_W + t * CELL_W;
      // Linea grid
      ctx.fillStyle = 'rgba(0,0,0,0.06)';
      ctx.fillRect(x, HEADER_H, 1, gridH);
      // Numero
      ctx.fillStyle = '#9a9691';
      ctx.fillText(t, x, this.view === 'compact' ? HEADER_H + H_COMPACT + 4 : this.canvas.height - 14);
    }

    // Header "t=" label
    ctx.fillStyle = '#6b6760';
    ctx.font = 'bold 9px "IBM Plex Mono", monospace';
    ctx.textAlign = 'right';
    ctx.fillText('t=', LABEL_W - 2, this.view === 'compact' ? HEADER_H + H_COMPACT + 4 : this.canvas.height - 14);
  }

  // ── Tooltip ──
  _bindTooltip() {
    this.canvas.addEventListener('mousemove', (e) => {
      const rect = this.canvas.getBoundingClientRect();
      const mx = e.clientX - rect.left;
      const my = e.clientY - rect.top;
      const blk = this._hitTest(mx, my);

      if (blk) {
        this.tooltip.style.opacity = '1';
        this.tooltip.style.left = (e.clientX + 14) + 'px';
        this.tooltip.style.top  = (e.clientY - 10) + 'px';
        const dur = blk.end - blk.start;
        this.tooltip.innerHTML = blk.id === 'IDLE'
          ? `<b>CPU Idle</b><br>t = ${blk.start} &rarr; ${blk.end} &nbsp;(${dur} u.t.)`
          : `<b>Proceso ${blk.id}</b><br>t = ${blk.start} &rarr; ${blk.end} &nbsp;(${dur} u.t.)`;
      } else {
        this.tooltip.style.opacity = '0';
      }
    });
    this.canvas.addEventListener('mouseleave', () => { this.tooltip.style.opacity = '0'; });
  }

  _hitTest(mx, my) {
    if (!this.timeline.length) return null;
    const t = Math.floor((mx - LABEL_W) / CELL_W);
    if (t < 0) return null;

    if (this.view === 'compact') {
      if (my < HEADER_H || my > HEADER_H + H_COMPACT) return null;
      return this.timeline.find(b => b.start <= t && b.end > t) || null;
    } else {
      const row = Math.floor((my - HEADER_H) / H_FULL);
      const id  = this.procIds[row];
      if (!id) return null;
      return this.timeline.find(b => b.id === id && b.start <= t && b.end > t) || null;
    }
  }

  _renderLegend(procesos) {
    this.legend.innerHTML = '';
    procesos.forEach(p => {
      const div = document.createElement('div');
      div.className = 'legend-item';
      div.innerHTML = `<div class="legend-color" style="background:${this.colores[p.id]}"></div><span>${p.id}</span>`;
      this.legend.appendChild(div);
    });
  }

  _roundRect(ctx, x, y, w, h, r) {
    if (w < 0) w = 0;
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + r);
    ctx.lineTo(x + w, y + h - r);
    ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    ctx.lineTo(x + r, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - r);
    ctx.lineTo(x, y + r);
    ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.closePath();
  }
}
