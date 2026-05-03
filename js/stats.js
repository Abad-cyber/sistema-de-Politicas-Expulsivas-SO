// stats.js — Calculos de metricas

export function calcularMetricas(procs, inicio, fin) {
  return procs.map((p, i) => {
    const retorno = fin[i] - p.llegada;
    const espera  = retorno - p.cpu;
    return { ...p, inicio: inicio[i], fin: fin[i], retorno, espera };
  });
}

export function calcularStats(resultados, timeline) {
  const n = resultados.length;
  const avgEspera   = resultados.reduce((a, r) => a + r.espera,   0) / n;
  const avgRetorno  = resultados.reduce((a, r) => a + r.retorno,  0) / n;
  const totalTime   = timeline[timeline.length - 1].end;
  const cpuBusy     = timeline.filter(t => t.id !== 'IDLE').reduce((a, t) => a + (t.end - t.start), 0);
  const cpuPct      = (cpuBusy / totalTime) * 100;
  return { avgEspera, avgRetorno, totalTime, cpuPct, n };
}
