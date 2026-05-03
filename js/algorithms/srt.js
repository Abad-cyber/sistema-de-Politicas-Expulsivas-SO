// algorithms/srt.js — Shortest Remaining Time (expulsivo)

export function ejecutarSRT(procs) {
  const n = procs.length;
  const restante = procs.map(p => p.cpu);
  const inicio = new Array(n).fill(-1);
  const fin = new Array(n).fill(0);
  const timeline = [];
  let completados = 0, t = 0;
  let prevIdx = -1;

  // Limite de seguridad: suma total de bursts + huecos
  const maxT = procs.reduce((a, p) => a + p.cpu, 0) + procs[procs.length - 1].llegada + 10;

  while (completados < n && t < maxT) {
    const candidates = [];
    for (let i = 0; i < n; i++) {
      if (procs[i].llegada <= t && restante[i] > 0) candidates.push(i);
    }

    if (candidates.length === 0) {
      // CPU idle
      if (timeline.length && timeline[timeline.length - 1].id === 'IDLE') {
        timeline[timeline.length - 1].end = t + 1;
      } else {
        timeline.push({ id: 'IDLE', start: t, end: t + 1, idx: -1 });
      }
      t++;
      continue;
    }

    // Menor tiempo restante; en empate, menor indice (FIFO)
    let idx = candidates[0];
    for (const c of candidates) {
      if (restante[c] < restante[idx]) idx = c;
    }

    if (inicio[idx] === -1) inicio[idx] = t;

    // Acumular en timeline (segmento continuo del mismo proceso)
    if (timeline.length && timeline[timeline.length - 1].id === procs[idx].id && timeline[timeline.length - 1].idx === idx) {
      timeline[timeline.length - 1].end = t + 1;
    } else {
      timeline.push({ id: procs[idx].id, start: t, end: t + 1, idx });
    }

    restante[idx]--;
    t++;

    if (restante[idx] === 0) {
      fin[idx] = t;
      completados++;
    }
  }

  return { timeline, inicio, fin };
}
