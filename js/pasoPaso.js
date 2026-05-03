// pasoPaso.js — Renderiza la vista de ejecucion paso a paso
// Un "paso" = cada segmento continuo del mismo proceso en CPU

const PALETA = [
  '#5c2d91','#e05c1a','#1a7a4a','#2563eb','#b91c1c',
  '#0891b2','#7c3aed','#c2410c','#059669','#1d4ed8',
  '#9333ea','#ea580c','#10b981','#3b82f6','#ef4444',
  '#06b6d4','#8b5cf6','#f97316','#34d399','#60a5fa',
  '#a21caf','#d97706','#065f46','#1e40af','#991b1b',
  '#0e7490','#6d28d9','#9a3412','#047857','#1e3a8a',
];

// ── Construir lista de pasos desde timeline ──
// timeline ya viene comprimido (segmentos por cambio de proceso)
// procesos: array original [{id, llegada, cpu}]
export function buildPasos(timeline, procesos) {
  // mapa id -> cpu original para calcular tiempo restante
  const cpuMap = {};
  procesos.forEach(p => { cpuMap[p.id] = p.cpu; });

  // tiempo consumido acumulado por proceso
  const consumido = {};
  procesos.forEach(p => { consumido[p.id] = 0; });

  const pasos = [];

  for (let i = 0; i < timeline.length; i++) {
    const blk = timeline[i];
    const dur = blk.end - blk.start;

    // Cola de listos en blk.start: procesos que han llegado, no han terminado
    // y NO son el proceso actual
    // (aproximacion basada en datos del timeline)
    const cola = _colaEnT(blk.start, timeline, i, procesos, consumido);

    // Tiempo restante al iniciar este bloque
    const restante = blk.id === 'IDLE' ? null : cpuMap[blk.id] - consumido[blk.id];

    pasos.push({
      paso: i + 1,
      id:   blk.id,
      start: blk.start,
      end:   blk.end,
      dur,
      restante,
      cola,
      esUltimo: false,
    });

    // Actualizar consumido
    if (blk.id !== 'IDLE') consumido[blk.id] += dur;
  }

  // Marcar fin de cada proceso
  const vistos = new Set();
  for (let i = pasos.length - 1; i >= 0; i--) {
    if (pasos[i].id !== 'IDLE' && !vistos.has(pasos[i].id)) {
      pasos[i].esUltimo = true;
      vistos.add(pasos[i].id);
    }
  }

  return pasos;
}

// Cola de listos en tiempo t: procesos que han llegado y aun tienen cpu > consumido
function _colaEnT(t, timeline, stepIdx, procesos, consumidoSnap) {
  // Aproximar consumido hasta este paso
  const cons = { ...consumidoSnap };
  // Deshacer los bloques de este paso en adelante (ya sumados antes de llamar)
  // En realidad consumidoSnap refleja el estado ANTES del bloque actual
  const curId = timeline[stepIdx].id;

  // Cola: procesos que llegaron y no terminaron aún
  return procesos
    .filter(p => {
      if (p.id === curId) return false;          // el que esta en CPU no esta en cola
      if (p.llegada > t) return false;           // no ha llegado
      // calcular cuanto ha consumido hasta t basandonos en el timeline
      let consumidoHastaT = 0;
      for (let k = 0; k < stepIdx; k++) {
        if (timeline[k].id === p.id) {
          consumidoHastaT += timeline[k].end - timeline[k].start;
        }
      }
      return consumidoHastaT < p.cpu;            // aun tiene trabajo pendiente
    })
    .map(p => p.id);
}

// ════════════════════════════════════════════
//  RENDER TABLA
// ════════════════════════════════════════════
export function renderTabla(pasos, colorMap) {
  const tbody = document.getElementById('tablaPasoBody');
  tbody.innerHTML = '';

  pasos.forEach((paso, idx) => {
    const tr = document.createElement('tr');
    tr.style.animationDelay = `${Math.min(idx, 40) * 12}ms`;

    const isIdle = paso.id === 'IDLE';
    const color  = isIdle ? '#9a9591' : (colorMap[paso.id] || '#888');

    // Cola chips HTML
    const colaHtml = paso.cola.length === 0
      ? '<span style="color:var(--text-light);font-size:11px">vacía</span>'
      : paso.cola.map(id => {
          const c = colorMap[id] || '#888';
          return `<span class="cola-chip" style="background:${c}">${id}</span>`;
        }).join('');

    // Estado
    let estadoHtml;
    if (isIdle) {
      estadoHtml = '<span class="estado-badge estado-idle">CPU Idle</span>';
    } else if (paso.esUltimo) {
      estadoHtml = '<span class="estado-badge estado-fin">Finaliza</span>';
    } else {
      estadoHtml = '<span class="estado-badge estado-ejecutando">Ejecutando</span>';
    }

    tr.innerHTML = `
      <td style="color:var(--text-muted)">${paso.paso}</td>
      <td>${paso.start}</td>
      <td>${paso.end}</td>
      <td><strong>${paso.dur}</strong> u.t.</td>
      <td>
        ${isIdle
          ? '<span style="color:var(--text-muted);font-style:italic">— Idle —</span>'
          : `<span class="proc-badge" style="background:${color}">${paso.id}</span>`
        }
      </td>
      <td style="font-family:'IBM Plex Mono',monospace">
        ${isIdle ? '—' : `${paso.restante} u.t.`}
      </td>
      <td><div class="cola-chips">${colaHtml}</div></td>
      <td>${estadoHtml}</td>
    `;
    tbody.appendChild(tr);
  });

  document.getElementById('pasoCount').textContent = `${pasos.length} pasos`;
}

// ════════════════════════════════════════════
//  RENDER TIMELINE VERTICAL
// ════════════════════════════════════════════
export function renderTimeline(pasos, colorMap) {
  const wrap = document.getElementById('timelineWrap');
  wrap.innerHTML = '';

  pasos.forEach((paso, idx) => {
    const isIdle = paso.id === 'IDLE';
    const color  = isIdle ? '#a09b93' : (colorMap[paso.id] || '#888');

    const step = document.createElement('div');
    step.className = 'tl-step' + (isIdle ? ' idle' : '');
    step.style.animationDelay = `${Math.min(idx, 50) * 10}ms`;

    // Cola chips
    const colaHtml = paso.cola.length === 0
      ? '<span style="font-size:11px;color:var(--text-light)">Cola vacía</span>'
      : paso.cola.map(id => {
          const c = colorMap[id] || '#888';
          return `<span class="cola-chip" style="background:${c}">${id}</span>`;
        }).join('');

    // Etiqueta estado
    let estadoLabel = '';
    if (paso.esUltimo && !isIdle) estadoLabel = ' · <strong style="color:#5b21b6">✓ Proceso finaliza</strong>';

    step.innerHTML = `
      <div class="tl-time">
        <strong>t=${paso.start}</strong>
        → t=${paso.end}
      </div>

      <div class="tl-line-col">
        <div class="tl-dot" style="color:${color}; background:${color}"></div>
        <div class="tl-line"></div>
      </div>

      <div class="tl-content">
        <div class="tl-card" style="color:${color}; border-left-color:${color}">
          <div class="tl-card-header">
            ${isIdle
              ? `<span style="font-style:italic;color:var(--text-muted);font-size:14px">CPU en espera (Idle)</span>`
              : `<span class="tl-proc-badge" style="background:${color}">${paso.id}</span>
                 <span class="tl-proc-name">Proceso ${paso.id}${estadoLabel}</span>`
            }
            <span class="tl-dur-badge">⏱ ${paso.dur} u.t.</span>
          </div>

          <div class="tl-meta">
            <div class="tl-meta-item">Intervalo: <strong>${paso.start} → ${paso.end}</strong></div>
            ${!isIdle ? `<div class="tl-meta-item">T. restante al entrar: <strong>${paso.restante} u.t.</strong></div>` : ''}
            ${!isIdle && paso.esUltimo ? `<div class="tl-meta-item">T. restante al salir: <strong>0 u.t.</strong></div>` : ''}
          </div>

          <div class="tl-cola">
            <span class="tl-cola-label">Cola de listos:</span>
            ${colaHtml}
          </div>
        </div>
      </div>
    `;
    wrap.appendChild(step);
  });
}
