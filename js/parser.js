// parser.js — Parsea archivos CSV o TXT
// Formato: proceso,llegada,cpu  (separadores: coma, punto y coma, tabulacion)

export function parseFile(text) {
  const lines = text.trim().split(/\r?\n/).filter(l => l.trim() !== '');
  const result = [];
  const sep = /[,;\t]/;

  for (const line of lines) {
    const parts = line.trim().split(sep).map(p => p.trim());
    if (parts.length < 3) continue;
    if (isNaN(Number(parts[1])) || isNaN(Number(parts[2]))) continue;
    const llegada = parseInt(parts[1]);
    const cpu = parseInt(parts[2]);
    if (isNaN(llegada) || isNaN(cpu) || cpu <= 0 || llegada < 0) continue;
    result.push({ id: parts[0], llegada, cpu });
  }

  result.sort((a, b) => a.llegada - b.llegada || a.id.localeCompare(b.id));
  return result;
}

export function validateProcesses(procs) {
  if (!procs.length) return 'No se encontraron procesos validos.';
  if (procs.length > 500) return 'Maximo 500 procesos permitidos.';
  const ids = procs.map(p => p.id);
  const unique = new Set(ids);
  if (ids.length !== unique.size) return 'Existen IDs de proceso duplicados.';
  return null;
}
