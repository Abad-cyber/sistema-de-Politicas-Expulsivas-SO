// algorithms/rr.js — Round Robin (expulsivo)

export function ejecutarRR(procs, quantum) {
  const n = procs.length;
  const restante = procs.map(p => p.cpu);
  const inicio = new Array(n).fill(-1);
  const fin = new Array(n).fill(0);
  const timeline = [];
  const cola = [];
  const enCola = new Array(n).fill(false);
  let t = 0, completados = 0;

  const maxT = procs.reduce((a, p) => a + p.cpu, 0) + procs[procs.length - 1].llegada + 10;

  // Cargar procesos que llegan en t=0
  for (let i = 0; i < n; i++) {
    if (procs[i].llegada === 0) { cola.push(i); enCola[i] = true; }
  }

  while (completados < n && t < maxT) {
    if (cola.length === 0) {
      // Idle
      if (timeline.length && timeline[timeline.length - 1].id === 'IDLE') {
        timeline[timeline.length - 1].end = t + 1;
      } else {
        timeline.push({ id: 'IDLE', start: t, end: t + 1, idx: -1 });
      }
      t++;
      for (let i = 0; i < n; i++) {
        if (!enCola[i] && restante[i] > 0 && procs[i].llegada <= t) {
          cola.push(i); enCola[i] = true;
        }
      }
      continue;
    }

    const idx = cola.shift();
    if (inicio[idx] === -1) inicio[idx] = t;

    const slice = Math.min(quantum, restante[idx]);

    // Agregar bloque al timeline
    timeline.push({ id: procs[idx].id, start: t, end: t + slice, idx });

    // Simular tick a tick para capturar llegadas
    for (let q = 0; q < slice; q++) {
      t++;
      for (let i = 0; i < n; i++) {
        if (!enCola[i] && restante[i] > 0 && i !== idx && procs[i].llegada <= t) {
          cola.push(i); enCola[i] = true;
        }
      }
    }

    restante[idx] -= slice;

    if (restante[idx] === 0) {
      fin[idx] = t;
      completados++;
    } else {
      enCola[idx] = false;
      cola.push(idx);
      enCola[idx] = true;
    }
  }

  return { timeline, inicio, fin };
}
