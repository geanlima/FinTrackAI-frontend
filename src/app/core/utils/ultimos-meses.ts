/** Seis meses consecutivos terminando em (fimMes, fimAno), do mais antigo ao mais recente. */
export function ultimosSeisMeses(fimMes: number, fimAno: number): { mes: number; ano: number }[] {
  const out: { mes: number; ano: number }[] = [];
  for (let i = 5; i >= 0; i--) {
    const d = new Date(fimAno, fimMes - 1, 1);
    d.setMonth(d.getMonth() - i);
    out.push({ mes: d.getMonth() + 1, ano: d.getFullYear() });
  }
  return out;
}
