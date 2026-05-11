import { computed, Injectable, signal } from '@angular/core';

@Injectable({ providedIn: 'root' })
export class PeriodService {
  readonly mes = signal<number>(new Date().getMonth() + 1);
  readonly ano = signal<number>(new Date().getFullYear());

  readonly labelMesAno = computed(() => {
    const m = this.mes();
    const y = this.ano();
    const raw = new Intl.DateTimeFormat('pt-BR', { month: 'long', year: 'numeric' }).format(
      new Date(y, m - 1, 1),
    );
    return raw.charAt(0).toUpperCase() + raw.slice(1);
  });

  setMes(mes: number): void {
    this.mes.set(mes);
  }

  setAno(ano: number): void {
    this.ano.set(ano);
  }

  setPeriodo(mes: number, ano: number): void {
    this.mes.set(mes);
    this.ano.set(ano);
  }
}
