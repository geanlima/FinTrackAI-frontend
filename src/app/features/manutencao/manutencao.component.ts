import { HttpErrorResponse } from '@angular/common/http';
import {
  Component,
  ElementRef,
  OnDestroy,
  computed,
  effect,
  inject,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatDialog, MatDialogModule } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatSlideToggleModule } from '@angular/material/slide-toggle';
import { RouterLink } from '@angular/router';
import { Subscription } from 'rxjs';
import {
  AnthropicKeyStatus,
  ConexaoStatus,
  LogEvento,
  ResultadoIntegracao,
  StatusBanco,
} from '../../core/models/manutencao.model';
import { ManutencaoService } from '../../core/services/manutencao.service';
import { ConfirmDialogComponent, ConfirmDialogData } from './confirm-dialog.component';

const LOG_SCROLL_THRESHOLD_PX = 56;

@Component({
  selector: 'app-manutencao',
  standalone: true,
  imports: [
    MatCardModule,
    MatButtonModule,
    MatIconModule,
    MatFormFieldModule,
    MatInputModule,
    MatSlideToggleModule,
    MatDialogModule,
    RouterLink,
  ],
  templateUrl: './manutencao.component.html',
  styleUrl: './manutencao.component.scss',
})
export class ManutencaoComponent implements OnDestroy {
  private readonly api = inject(ManutencaoService);
  private readonly dialog = inject(MatDialog);
  private readonly logConsole = viewChild<ElementRef<HTMLElement>>('logConsole');

  readonly caminhoSqlite = signal('');
  /** Nome do arquivo escolhido no PC (apenas exibição). */
  readonly nomeArquivoLocal = signal<string | null>(null);
  readonly enviandoArquivo = signal(false);
  readonly statusSqlite = signal<ConexaoStatus | null>(null);
  readonly statusPostgres = signal<ConexaoStatus | null>(null);
  readonly statusBanco = signal<StatusBanco | null>(null);
  readonly statusLoading = signal(true);
  readonly statusError = signal<string | null>(null);

  readonly anthropicKeyStatus = signal<AnthropicKeyStatus | null>(null);
  readonly anthropicKeyInput = signal('');
  readonly anthropicKeySalvando = signal(false);
  readonly anthropicKeyMsg = signal<string | null>(null);

  readonly testando = signal<'sqlite' | 'postgres' | null>(null);
  readonly integrando = signal(false);
  readonly autoScroll = signal(true);

  readonly logs = signal<LogEvento[]>([]);
  readonly resultado = signal<ResultadoIntegracao | null>(null);

  readonly podeTestarSqlite = computed(
    () =>
      this.caminhoSqlite().trim().length > 0 &&
      this.testando() !== 'sqlite' &&
      !this.enviandoArquivo(),
  );
  readonly podeTestarPostgres = computed(() => this.testando() !== 'postgres');
  readonly podeIntegrar = computed(
    () =>
      this.statusSqlite()?.conectado === true &&
      this.statusPostgres()?.conectado === true &&
      !this.integrando(),
  );

  private integracaoSub: Subscription | null = null;

  constructor() {
    effect(() => {
      this.caminhoSqlite();
      untracked(() => this.statusSqlite.set(null));
    });

    effect(() => {
      this.logs();
      if (!this.autoScroll()) {
        return;
      }
      queueMicrotask(() => this.scrollLogToBottom());
    });

    this.carregarStatus();
    this.carregarAnthropicKeyStatus();
  }

  ngOnDestroy(): void {
    this.integracaoSub?.unsubscribe();
  }

  carregarAnthropicKeyStatus(): void {
    this.api.getAnthropicKeyStatus().subscribe({
      next: (s) => this.anthropicKeyStatus.set(s),
      error: () => this.anthropicKeyStatus.set(null),
    });
  }

  salvarAnthropicKey(): void {
    this.anthropicKeySalvando.set(true);
    this.anthropicKeyMsg.set(null);
    this.api.salvarAnthropicApiKey(this.anthropicKeyInput().trim()).subscribe({
      next: (r) => {
        this.anthropicKeyMsg.set(r.mensagem);
        this.anthropicKeyInput.set('');
        this.carregarAnthropicKeyStatus();
      },
      error: (e) => {
        this.anthropicKeyMsg.set(this.mensagemErroHttp(e));
      },
      complete: () => this.anthropicKeySalvando.set(false),
    });
  }

  limparAnthropicKeyMemoria(): void {
    this.anthropicKeySalvando.set(true);
    this.anthropicKeyMsg.set(null);
    this.api.salvarAnthropicApiKey('').subscribe({
      next: (r) => {
        this.anthropicKeyMsg.set(r.mensagem);
        this.carregarAnthropicKeyStatus();
      },
      error: (e) => {
        this.anthropicKeyMsg.set(this.mensagemErroHttp(e));
      },
      complete: () => this.anthropicKeySalvando.set(false),
    });
  }

  onAnthropicKeyInput(ev: Event): void {
    this.anthropicKeyInput.set((ev.target as HTMLInputElement).value);
  }

  textoOrigemChave(origem: string | undefined): string {
    switch (origem) {
      case 'memoria':
        return 'definida nesta tela (memória do servidor)';
      case 'ambiente':
        return 'variável de ambiente / appsettings';
      case 'nenhuma':
        return 'não configurada';
      default:
        return origem ?? '—';
    }
  }

  carregarStatus(): void {
    this.statusLoading.set(true);
    this.statusError.set(null);
    this.api.getStatus().subscribe({
      next: (s) => {
        this.statusBanco.set(s);
        this.statusLoading.set(false);
      },
      error: () => {
        this.statusError.set('Não foi possível carregar o status. Verifique a API.');
        this.statusLoading.set(false);
      },
    });
  }

  onCaminhoSqliteInput(ev: Event): void {
    this.nomeArquivoLocal.set(null);
    this.caminhoSqlite.set((ev.target as HTMLInputElement).value);
  }

  onSqliteFilePicked(ev: Event): void {
    const input = ev.target as HTMLInputElement;
    const f = input.files?.[0];
    input.value = '';
    if (!f) {
      return;
    }
    this.nomeArquivoLocal.set(f.name);
    this.statusSqlite.set(null);
    this.enviandoArquivo.set(true);
    this.api.uploadSqlite(f).subscribe({
      next: (r) => {
        this.caminhoSqlite.set(r.caminhoSqlite);
        this.enviandoArquivo.set(false);
        this.testarSqlite();
      },
      error: (e) => {
        this.enviandoArquivo.set(false);
        this.statusSqlite.set(this.erroParaConexaoStatus(e));
      },
    });
  }

  testarSqlite(): void {
    const c = this.caminhoSqlite().trim();
    if (!c) {
      return;
    }
    this.testando.set('sqlite');
    this.api.testarSqlite(c).subscribe({
      next: (r) => {
        this.statusSqlite.set(r);
        this.testando.set(null);
      },
      error: (e) => {
        this.statusSqlite.set(this.erroParaConexaoStatus(e));
        this.testando.set(null);
      },
    });
  }

  testarPostgres(): void {
    this.testando.set('postgres');
    this.api.testarPostgres().subscribe({
      next: (r) => {
        this.statusPostgres.set(r);
        this.testando.set(null);
      },
      error: (e) => {
        this.statusPostgres.set(this.erroParaConexaoStatus(e));
        this.testando.set(null);
      },
    });
  }

  onConsoleScroll(): void {
    const el = this.logConsole()?.nativeElement;
    if (!el) {
      return;
    }
    const dist = el.scrollHeight - el.scrollTop - el.clientHeight;
    if (dist > LOG_SCROLL_THRESHOLD_PX) {
      this.autoScroll.set(false);
    }
  }

  setAutoScroll(on: boolean): void {
    this.autoScroll.set(on);
    if (on) {
      queueMicrotask(() => this.scrollLogToBottom());
    }
  }

  limparConsole(): void {
    this.logs.set([]);
    this.resultado.set(null);
  }

  async confirmarEExecutar(): Promise<void> {
    if (!this.podeIntegrar()) {
      return;
    }
    const data: ConfirmDialogData = {
      titulo: 'Confirmar Integração',
      mensagem:
        'Esta operação irá APAGAR todos os dados atuais do PostgreSQL e substituir pelos dados do SQLite. Esta ação é irreversível.',
      confirmLabel: 'Sim, executar integração',
      cancelLabel: 'Cancelar',
      destructive: true,
    };
    const ref = this.dialog.open(ConfirmDialogComponent, {
      width: '460px',
      disableClose: true,
      data,
    });
    const ok = await new Promise<boolean | undefined>((resolve) => {
      ref.afterClosed().subscribe(resolve);
    });
    if (ok !== true) {
      return;
    }
    this.iniciarIntegracao();
  }

  private iniciarIntegracao(): void {
    const caminho = this.caminhoSqlite().trim();
    this.integracaoSub?.unsubscribe();
    this.integrando.set(true);
    this.resultado.set(null);
    this.logs.set([]);
    this.autoScroll.set(true);

    this.integracaoSub = this.api.executarIntegracao(caminho).subscribe({
      next: (ev) => {
        if (ev.kind === 'log') {
          this.logs.update((l) => [...l, ev.log]);
        } else {
          this.resultado.set(ev.dados);
        }
      },
      error: (e) => {
        this.integrando.set(false);
        const msg = e instanceof Error ? e.message : 'Falha na comunicação com a API.';
        this.logs.update((l) => [
          ...l,
          {
            nivel: 'erro',
            mensagem: msg,
            tabela: null,
            registros: null,
            timestamp: new Date().toISOString(),
          },
        ]);
      },
      complete: () => {
        this.integrando.set(false);
        this.carregarStatus();
      },
    });
  }

  textoSqlite(): string {
    const s = this.statusSqlite();
    if (!s) {
      return '';
    }
    if (s.conectado) {
      const parts: string[] = ['Conectado'];
      if (s.totalTabelas != null) {
        parts.push(`— ${s.totalTabelas} tabelas encontradas`);
      }
      if (s.mensagem) {
        parts.push(`(${s.mensagem})`);
      }
      return `✅ ${parts.join(' ')}`;
    }
    return `❌ ${s.mensagem ?? 'Não foi possível conectar.'}`;
  }

  textoPostgres(): string {
    const s = this.statusPostgres();
    if (!s) {
      return '';
    }
    if (s.conectado) {
      const parts: string[] = ['Conectado'];
      if (s.totalRegistros != null) {
        parts.push(`— ${this.formatarInteiro(s.totalRegistros)} registros`);
      }
      if (s.mensagem) {
        parts.push(`(${s.mensagem})`);
      }
      return `✅ ${parts.join(' ')}`;
    }
    return `❌ ${s.mensagem ?? 'Não foi possível conectar.'}`;
  }

  formatarDataStatus(s: string | null | undefined): string {
    if (!s) {
      return '—';
    }
    const d = new Date(s);
    if (Number.isNaN(d.getTime())) {
      return s;
    }
    return new Intl.DateTimeFormat('pt-BR', {
      dateStyle: 'short',
      timeStyle: s.includes('T') ? 'short' : undefined,
    }).format(d);
  }

  formatarInteiro(n: number): string {
    return new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 0 }).format(n);
  }

  formatarDecimal(n: number): string {
    return new Intl.NumberFormat('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 }).format(n);
  }

  horaLog(ts: string): string {
    const d = new Date(ts);
    if (Number.isNaN(d.getTime())) {
      return '--:--:--';
    }
    return new Intl.DateTimeFormat('pt-BR', {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: false,
    }).format(d);
  }

  iconeNivel(nivel: string): string {
    switch (nivel) {
      case 'sucesso':
        return '✅';
      case 'erro':
        return '❌';
      case 'aviso':
        return '⚠️';
      default:
        return 'ℹ️';
    }
  }

  classeNivel(nivel: string): string {
    switch (nivel) {
      case 'sucesso':
        return 'log-sucesso';
      case 'erro':
        return 'log-erro';
      case 'aviso':
        return 'log-aviso';
      default:
        return 'log-info';
    }
  }

  linhaLogExtra(ev: LogEvento): string {
    const parts: string[] = [];
    if (ev.tabela) {
      parts.push(ev.tabela);
    }
    if (ev.registros != null) {
      parts.push(`${this.formatarInteiro(ev.registros)} registros`);
    }
    return parts.length ? parts.join(' · ') : '';
  }

  resultadoSucessoPuro(): boolean {
    const r = this.resultado();
    return !!r && r.sucesso && !(r.erros && r.erros.length);
  }

  resultadoComErros(): boolean {
    const r = this.resultado();
    return !!r && r.sucesso && !!(r.erros && r.erros.length);
  }

  resultadoFalha(): boolean {
    const r = this.resultado();
    return !!r && !r.sucesso;
  }

  registrosPorTabelaLista(): { key: string; value: number }[] {
    const r = this.resultado()?.registrosPorTabela;
    if (!r) {
      return [];
    }
    return Object.entries(r)
      .map(([key, value]) => ({ key, value: Number(value) }))
      .sort((a, b) => b.value - a.value);
  }

  private scrollLogToBottom(): void {
    const el = this.logConsole()?.nativeElement;
    if (el) {
      el.scrollTop = el.scrollHeight;
    }
  }

  private mensagemErroHttp(err: unknown): string {
    if (err instanceof HttpErrorResponse) {
      const body = err.error as { mensagem?: string; message?: string } | string | null;
      if (typeof body === 'string' && body.length) {
        return body;
      }
      if (body && typeof body === 'object') {
        return body.mensagem ?? body.message ?? `HTTP ${err.status}`;
      }
      return `HTTP ${err.status}`;
    }
    if (err instanceof Error) {
      return err.message;
    }
    return 'Falha na requisição';
  }

  private erroParaConexaoStatus(err: unknown): ConexaoStatus {
    if (err instanceof HttpErrorResponse) {
      const body = err.error as { mensagem?: string; message?: string } | string | null;
      let msg = `HTTP ${err.status}`;
      if (typeof body === 'string' && body.length) {
        msg = body;
      } else if (body && typeof body === 'object') {
        msg = body.mensagem ?? body.message ?? msg;
      }
      return { conectado: false, mensagem: msg };
    }
    if (err instanceof Error) {
      return { conectado: false, mensagem: err.message };
    }
    return { conectado: false, mensagem: 'Erro desconhecido' };
  }
}
