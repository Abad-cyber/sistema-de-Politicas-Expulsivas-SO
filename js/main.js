// main.js — Orquestador principal
import { parseFile, validateProcesses } from './parser.js';
import { ejecutarSRT } from './algorithms/srt.js';
import { ejecutarRR }  from './algorithms/rr.js';
import { calcularMetricas, calcularStats } from './stats.js';
import { GanttRenderer } from './gantt.js';
import { buildPasos, renderTabla as renderPasoTabla, renderTimeline } from './pasoPaso.js';

// ── Estado global ──
let procesos  = [];
let resultados = [];
let gantt = null;
let colorMap = {};

// ── Inicializar Gantt renderer ──
function initGantt() {
  gantt = new GanttRenderer({
    canvasId:   'ganttCanvas',
    wrapId:     'ganttWrap',
    progressId: 'ganttProgBar',
    legendId:   'ganttLegend',
    tooltipId:  'tooltip',
  });
}

// ════════════════════════════════════════════
//  ARCHIVO
// ════════════════════════════════════════════
function handleFile(file) {
  if (!file) return;
  const ext = file.name.split('.').pop().toLowerCase();
  if (!['csv','txt'].includes(ext)) {
    showToast('Solo se aceptan archivos .csv o .txt', 'error'); return;
  }
  const reader = new FileReader();
  reader.onload = (e) => {
    procesos = parseFile(e.target.result);
    const err = validateProcesses(procesos);
    if (err) {
      showToast(err, 'error');
      document.getElementById('fileName').textContent = 'Sin archivo seleccionado';
      document.getElementById('btnRun').disabled = true;
      return;
    }
    document.getElementById('fileName').textContent = `📂 ${file.name}  (${procesos.length} procesos)`;
    document.getElementById('btnRun').disabled = false;
    showToast(`✓ ${procesos.length} proceso(s) cargados`, 'success');
  };
  reader.readAsText(file);
}

// ════════════════════════════════════════════
//  SIMULACIÓN
// ════════════════════════════════════════════
function ejecutar() {
  if (!procesos.length) { showToast('Carga un archivo primero.', 'error'); return; }

  const algo    = document.querySelector('input[name=algo]:checked').value;
  const quantum = parseInt(document.getElementById('quantumVal').value) || 2;

  // Ejecutar algoritmo
  let sim;
  try {
    sim = algo === 'srt' ? ejecutarSRT(procesos) : ejecutarRR(procesos, quantum);
  } catch(e) {
    showToast('Error en simulación: ' + e.message, 'error'); return;
  }

  resultados = calcularMetricas(procesos, sim.inicio, sim.fin);
  const stats = calcularStats(resultados, sim.timeline);

  // Actualizar badge del header
  const pill = document.getElementById('headerAlgoPill');
  pill.textContent = algo.toUpperCase() + (algo === 'rr' ? ` (q=${quantum})` : '');
  pill.classList.add('active');

  // Mostrar secciones
  ['secResultados','secTabla','secGantt','secPasoPaso'].forEach(id =>
    document.getElementById(id).classList.remove('hidden')
  );

  // Color map global — asignar ANTES de renderizar
  colorMap = {};
  procesos.forEach((p, i) => { colorMap[p.id] = PALETA[i % PALETA.length]; });

  // Renderizar
  renderStats(stats);
  renderTabla(resultados);

  // Paso a paso
  const pasos = buildPasos(sim.timeline, procesos);
  renderPasoTabla(pasos, colorMap);
  renderTimeline(pasos, colorMap);

  // Gantt — pequeño delay para que el DOM esté listo
  setTimeout(() => {
    gantt.setSpeed(parseInt(document.getElementById('speedSlider').value));
    gantt.load(sim.timeline, procesos);
  }, 100);

  // Scroll suave
  setTimeout(() => {
    document.getElementById('secResultados').scrollIntoView({ behavior: 'smooth', block: 'start' });
  }, 150);

  showToast(`Simulación ${algo.toUpperCase()} completada — ${procesos.length} procesos`, 'success');
}

// ════════════════════════════════════════════
//  RENDER STATS
// ════════════════════════════════════════════
function renderStats({ avgEspera, avgRetorno, cpuPct, n }) {
  const set = (id, val) => {
    const el = document.getElementById(id);
    el.textContent = val;
    el.parentElement.classList.add('loaded');
  };
  set('statCPU',     cpuPct.toFixed(1) + '%');
  set('statProc',    n);
  set('statEspera',  avgEspera.toFixed(2));
  set('statRetorno', avgRetorno.toFixed(2));
}

// ════════════════════════════════════════════
//  RENDER TABLA
// ════════════════════════════════════════════
const PALETA = [
  '#5c2d91','#e05c1a','#1a7a4a','#2563eb','#b91c1c',
  '#0891b2','#7c3aed','#c2410c','#059669','#1d4ed8',
  '#9333ea','#ea580c','#10b981','#3b82f6','#ef4444',
  '#06b6d4','#8b5cf6','#f97316','#34d399','#60a5fa',
  '#a21caf','#d97706','#065f46','#1e40af','#991b1b',
  '#0e7490','#6d28d9','#9a3412','#047857','#1e3a8a',
];

function renderTabla(res) {
  const tbody = document.getElementById('tablaBody');
  tbody.innerHTML = '';
  // Usa colorMap global (ya asignado en ejecutar())
  res.forEach((r, rowIdx) => {
    const tr = document.createElement('tr');
    tr.style.animationDelay = `${Math.min(rowIdx, 30) * 15}ms`;
    tr.style.animation = 'fadeUp .3s ease both';
    const color = colorMap[r.id] || '#888';
    tr.innerHTML = `
      <td><span class="proc-badge" style="background:${color}">${r.id}</span></td>
      <td>${r.llegada}</td>
      <td>${r.cpu}</td>
      <td>${r.retorno}</td>
      <td>${r.espera}</td>
      <td>${r.inicio === -1 ? '—' : r.inicio}</td>
      <td>${r.fin}</td>
    `;
    tbody.appendChild(tr);
  });
}

// ════════════════════════════════════════════
//  UI EVENTOS
// ════════════════════════════════════════════
document.addEventListener('DOMContentLoaded', () => {
  initGantt();

  // Archivo
  const fileInput = document.getElementById('fileInput');
  const dropZone  = document.getElementById('dropZone');

  fileInput.addEventListener('change', e => handleFile(e.target.files[0]));
  dropZone.addEventListener('dragover',  e => { e.preventDefault(); dropZone.classList.add('drag-over'); });
  dropZone.addEventListener('dragleave', () => dropZone.classList.remove('drag-over'));
  dropZone.addEventListener('drop', e => {
    e.preventDefault();
    dropZone.classList.remove('drag-over');
    handleFile(e.dataTransfer.files[0]);
  });

  // Algoritmo radio
  document.querySelectorAll('input[name=algo]').forEach(radio => {
    radio.addEventListener('change', function() {
      document.getElementById('cardSRT').classList.toggle('selected', this.value === 'srt');
      document.getElementById('cardRR').classList.toggle('selected',  this.value === 'rr');
      document.getElementById('quantumBox').classList.toggle('hidden', this.value !== 'rr');
    });
  });

  // Quantum stepper
  document.getElementById('btnQMinus').addEventListener('click', () => {
    const inp = document.getElementById('quantumVal');
    if (parseInt(inp.value) > 1) inp.value = parseInt(inp.value) - 1;
  });
  document.getElementById('btnQPlus').addEventListener('click', () => {
    const inp = document.getElementById('quantumVal');
    inp.value = parseInt(inp.value) + 1;
  });

  // Run
  document.getElementById('btnRun').addEventListener('click', ejecutar);

  // Gantt view toggle
  document.getElementById('btnCompact').addEventListener('click', () => {
    document.getElementById('btnCompact').classList.add('active');
    document.getElementById('btnFull').classList.remove('active');
    if (gantt) gantt.setView('compact');
  });
  document.getElementById('btnFull').addEventListener('click', () => {
    document.getElementById('btnFull').classList.add('active');
    document.getElementById('btnCompact').classList.remove('active');
    if (gantt) gantt.setView('full');
  });

  // Replay
  document.getElementById('btnReplay').addEventListener('click', () => {
    if (gantt) gantt.animate();
  });

  // Speed
  const speedLabels = { 1:'Muy lento', 2:'Lento', 3:'Normal', 4:'Rapido', 5:'Maximo' };
  document.getElementById('speedSlider').addEventListener('input', function() {
    document.getElementById('speedVal').textContent = speedLabels[this.value];
    if (gantt) gantt.setSpeed(parseInt(this.value));
  });

  // Tabs paso a paso
  document.querySelectorAll('.paso-tab').forEach(tab => {
    tab.addEventListener('click', function() {
      document.querySelectorAll('.paso-tab').forEach(t => t.classList.remove('active'));
      this.classList.add('active');
      const target = this.dataset.tab;
      document.getElementById('panelTabla').classList.toggle('hidden',    target !== 'tabla');
      document.getElementById('panelTimeline').classList.toggle('hidden', target !== 'timeline');
    });
  });
});

// ════════════════════════════════════════════
//  TOAST
// ════════════════════════════════════════════
let toastTimer = null;
function showToast(msg, type = '') {
  const el = document.getElementById('toast');
  el.textContent = msg;
  el.className = 'show ' + type;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { el.className = ''; }, 3000);
}

window.showToast = showToast;
