/** Gráfica pequeña de la demora media en el tiempo, con la meta de 3 estrellas. */
export function drawChart(
  canvas: HTMLCanvasElement,
  points: [number, number][],
  duration: number,
  target: number,
  xLabel: (seconds: number) => string = (s) => `${Math.round(s)} s`,
): void {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const w = canvas.clientWidth || 320;
  const h = canvas.clientHeight || 120;
  canvas.width = Math.round(w * dpr);
  canvas.height = Math.round(h * dpr);
  const g = canvas.getContext('2d')!;
  g.scale(dpr, dpr);
  g.clearRect(0, 0, w, h);
  const padL = 34, padB = 18, padT = 8, padR = 6;
  const maxY = Math.max(40, target * 1.8, ...points.map((p) => p[1]));
  const X = (t: number) => padL + (t / duration) * (w - padL - padR);
  const Y = (d: number) => padT + (1 - Math.min(d, maxY) / maxY) * (h - padT - padB);
  g.font = '11px system-ui, sans-serif';
  g.fillStyle = '#4a5368';
  g.strokeStyle = '#d9dde6';
  g.lineWidth = 1;
  for (const d of [0, Math.round(maxY / 2), Math.round(maxY)]) {
    g.beginPath(); g.moveTo(padL, Y(d)); g.lineTo(w - padR, Y(d)); g.stroke();
    g.textAlign = 'right';
    g.fillText(String(d), padL - 5, Y(d) + 4);
  }
  g.textAlign = 'center';
  for (const f of [0, 0.5, 1]) g.fillText(xLabel(duration * f), X(duration * f), h - 4);
  g.setLineDash([5, 4]);
  g.strokeStyle = '#1b7f4b';
  g.beginPath(); g.moveTo(padL, Y(target)); g.lineTo(w - padR, Y(target)); g.stroke();
  g.setLineDash([]);
  if (points.length > 1) {
    g.strokeStyle = '#0b5cad';
    g.lineWidth = 2.5;
    g.beginPath();
    points.forEach(([t, d], i) => (i ? g.lineTo(X(t), Y(d)) : g.moveTo(X(t), Y(d))));
    g.stroke();
  }
}
