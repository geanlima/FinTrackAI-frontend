import { HttpErrorResponse } from '@angular/common/http';
import { Component, computed, effect, inject, signal, untracked } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatIconModule } from '@angular/material/icon';
import { ChartData, ChartOptions } from 'chart.js';
import { BaseChartDirective } from 'ng2-charts';
import { forkJoin, of, Subscription } from 'rxjs';
import { catchError, finalize, map } from 'rxjs/operators';
import { ResumoFinanceiro } from '../../core/models/resumo.model';
import { ContaPagarPendente } from '../../core/models/conta-pagar.model';
import { GastoCategoria } from '../../core/models/gasto-categoria.model';
import { LancamentoService } from '../../core/services/lancamento.service';
import { PeriodService } from '../../core/services/period.service';
import { formatBRL } from '../../core/utils/format-brl';
import { ultimosSeisMeses } from '../../core/utils/ultimos-meses';

const LEGEND_TEXT = '#e8e8ff';

const DONUT_COLORS = [
  '#6C63FF',
  '#03DAC6',
  '#4CAF50',
  '#FF9800',
  '#E040FB',
  '#00BCD4',
  '#FF5252',
  '#FFD740',
  '#7C4DFF',
  '#69F0AE',
];

@Component({
  selector: 'app-dashboard',
  standalone: true,
  imports: [
    MatCardModule,
    MatIconModule,
    MatButtonModule,
    BaseChartDirective,
  ],
  templateUrl: './dashboard.component.html',
  styleUrl: './dashboard.component.scss',
})
export class DashboardComponent {
  private readonly lancamentos = inject(LancamentoService);
  readonly period = inject(PeriodService);

  readonly loading = signal(true);
  readonly error = signal<string | null>(null);
  readonly resumo = signal<ResumoFinanceiro | null>(null);
  readonly gastos = signal<GastoCategoria[]>([]);
  readonly contas = signal<ContaPagarPendente[]>([]);
  readonly evolucao = signal<{ mes: number; ano: number; receitas: number; despesas: number }[]>([]);
  readonly showAllContas = signal(false);

  readonly contasVisiveis = computed(() => {
    const list = this.contas();
    return this.showAllContas() ? list : list.slice(0, 5);
  });

  readonly donutChartType = 'doughnut' as const;
  donutChartData: ChartData<'doughnut'> = { labels: [], datasets: [] };
  donutChartOptions: ChartOptions<'doughnut'> = this.buildDonutOptions([]);

  readonly barChartType = 'bar' as const;
  barChartData: ChartData<'bar'> = { labels: [], datasets: [] };
  barChartOptions: ChartOptions<'bar'> = this.buildBarOptions();

  private loadSub: Subscription | null = null;

  constructor() {
    effect(() => {
      const mes = this.period.mes();
      const ano = this.period.ano();
      untracked(() => this.reload(mes, ano));
    });
  }

  formatBRL = formatBRL;

  toggleContas(): void {
    this.showAllContas.update((v) => !v);
  }

  statusConta(c: ContaPagarPendente): 'vencida' | 'proxima' | 'ok' {
    const d = this.endOfDay(new Date(c.dataVencimento));
    const today = this.startOfDay(new Date());
    const diffDays = Math.floor((d.getTime() - today.getTime()) / 86400000);
    if (diffDays < 0) {
      return 'vencida';
    }
    if (diffDays <= 7) {
      return 'proxima';
    }
    return 'ok';
  }

  formatData(ms: number): string {
    return new Intl.DateTimeFormat('pt-BR').format(new Date(ms));
  }

  tituloDonut(): string {
    return `Gastos por categoria — ${this.period.labelMesAno()}`;
  }

  private reload(mes: number, ano: number): void {
    this.loadSub?.unsubscribe();
    this.loading.set(true);
    this.error.set(null);
    this.showAllContas.set(false);

    const meses = ultimosSeisMeses(mes, ano);

    this.loadSub = forkJoin({
      resumo: this.lancamentos.getResumo(mes, ano).pipe(
        catchError((err) => of({ erro: err as unknown, dados: null as ResumoFinanceiro | null })),
      ),
      gastos: this.lancamentos.getGastosPorCategoria(mes, ano).pipe(catchError(() => of([]))),
      contas: this.lancamentos.getContasPagarPendentes().pipe(catchError(() => of([]))),
      evoResumos: forkJoin(
        meses.map((p) =>
          this.lancamentos.getResumo(p.mes, p.ano).pipe(
            catchError(() =>
              of({ totalReceitas: 0, totalDespesas: 0, saldo: 0, mes: p.mes, ano: p.ano }),
            ),
          ),
        ),
      ),
    })
      .pipe(
        map((r) => {
          const resumoErro = r.resumo && 'erro' in r.resumo ? r.resumo.erro : null;
          const resumoOk =
            r.resumo && 'dados' in r.resumo
              ? r.resumo.dados
              : r.resumo && 'totalReceitas' in r.resumo
                ? (r.resumo as ResumoFinanceiro)
                : null;

          const resumo: ResumoFinanceiro =
            resumoOk ??
            ({ totalReceitas: 0, totalDespesas: 0, saldo: 0, mes, ano } satisfies ResumoFinanceiro);

          const evolucao = meses.map((p, i) => ({
            mes: p.mes,
            ano: p.ano,
            receitas: r.evoResumos[i]?.totalReceitas ?? 0,
            despesas: r.evoResumos[i]?.totalDespesas ?? 0,
          }));

          let aviso: string | null = null;
          if (resumoErro != null) {
            if (resumoErro instanceof HttpErrorResponse) {
              const det = typeof resumoErro.error === 'string' ? resumoErro.error : resumoErro.message;
              aviso = `Resumo indisponível (HTTP ${resumoErro.status}). ${det}. Demais dados abaixo podem estar incompletos. Verifique se a API está em execução e a URL em environment.`;
            } else {
              aviso =
                'Resumo indisponível. Verifique se a API está em execução e o endpoint /api/Lancamentos/resumo.';
            }
          }

          return { resumo, gastos: r.gastos, contas: r.contas, evolucao, aviso };
        }),
        finalize(() => this.loading.set(false)),
      )
      .subscribe({
        next: (data) => {
          this.error.set(data.aviso);
          this.resumo.set(data.resumo);
          this.gastos.set(data.gastos);
          this.contas.set(data.contas);
          this.evolucao.set(data.evolucao);
          this.patchCharts(data.gastos, data.evolucao);
        },
        error: (e: unknown) => {
          const msg = e instanceof Error ? e.message : 'Falha ao carregar o dashboard.';
          this.error.set(msg);
        },
      });
  }

  private patchCharts(g: GastoCategoria[], evo: { mes: number; ano: number; receitas: number; despesas: number }[]): void {
    const labels = g.map((x) => x.categoria);
    const values = g.map((x) => x.total);
    const colors = g.map((_, i) => DONUT_COLORS[i % DONUT_COLORS.length]);
    this.donutChartData = {
      labels,
      datasets: [{ data: values, backgroundColor: colors, borderWidth: 0 }],
    };
    this.donutChartOptions = this.buildDonutOptions(g);

    const barLabels = evo.map((p) =>
      new Intl.DateTimeFormat('pt-BR', { month: 'short', year: '2-digit' }).format(
        new Date(p.ano, p.mes - 1, 1),
      ),
    );
    this.barChartData = {
      labels: barLabels,
      datasets: [
        {
          label: 'Receitas',
          data: evo.map((p) => p.receitas),
          backgroundColor: '#4CAF50',
          borderRadius: 6,
        },
        {
          label: 'Despesas',
          data: evo.map((p) => p.despesas),
          backgroundColor: '#F44336',
          borderRadius: 6,
        },
      ],
    };
  }

  private buildDonutOptions(g: GastoCategoria[]): ChartOptions<'doughnut'> {
    const total = g.reduce((s, x) => s + x.total, 0);
    return {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: {
          position: 'right',
          labels: {
            color: LEGEND_TEXT,
            generateLabels: (chart) => {
              const data = chart.data;
              const labels = (data.labels as string[] | undefined) ?? [];
              if (!labels.length) {
                return [];
              }
              const ds = data.datasets[0];
              const arr = (ds?.data as number[]) ?? [];
              return labels.map((label, i) => {
                const value = arr[i] ?? 0;
                const pct = total > 0 ? ((value / total) * 100).toFixed(1) : '0.0';
                const fill = Array.isArray(ds?.backgroundColor)
                  ? (ds.backgroundColor as string[])[i]
                  : (ds?.backgroundColor as string);
                return {
                  text: `${label}: ${formatBRL(value)} (${pct}%)`,
                  fillStyle: fill,
                  fontColor: LEGEND_TEXT,
                  hidden: false,
                  index: i,
                };
              });
            },
          },
        },
        tooltip: {
          callbacks: {
            label: (ctx) => {
              const v = ctx.parsed;
              return typeof v === 'number' ? formatBRL(v) : '';
            },
          },
        },
      },
    };
  }

  private buildBarOptions(): ChartOptions<'bar'> {
    return {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: {
          labels: { color: LEGEND_TEXT },
        },
        tooltip: {
          callbacks: {
            label: (ctx) => {
              const v = typeof ctx.parsed === 'object' && ctx.parsed && 'y' in ctx.parsed
                ? (ctx.parsed as { y: number }).y
                : Number(ctx.raw);
              return Number.isFinite(v) ? `${ctx.dataset.label}: ${formatBRL(v)}` : '';
            },
          },
        },
      },
      scales: {
        x: {
          ticks: { color: '#8080A0' },
          grid: { color: 'rgba(255,255,255,0.06)' },
        },
        y: {
          ticks: {
            color: '#8080A0',
            callback: (val) => formatBRL(Number(val)),
          },
          grid: { color: 'rgba(255,255,255,0.06)' },
        },
      },
    };
  }

  private startOfDay(d: Date): Date {
    return new Date(d.getFullYear(), d.getMonth(), d.getDate());
  }

  private endOfDay(d: Date): Date {
    return new Date(d.getFullYear(), d.getMonth(), d.getDate(), 23, 59, 59, 999);
  }
}
