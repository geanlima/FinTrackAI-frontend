import { HttpClient, HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Observable, catchError, throwError } from 'rxjs';
import { environment } from '../../../environments/environment';
import {
  AnthropicKeyMensagem,
  AnthropicKeyStatus,
  ConexaoStatus,
  IntegracaoStreamEvent,
  LogEvento,
  ResultadoIntegracao,
  StatusBanco,
  UploadSqliteResponse,
} from '../models/manutencao.model';

@Injectable({ providedIn: 'root' })
export class ManutencaoService {
  private readonly http = inject(HttpClient);
  private readonly base = `${environment.apiUrl}/api/Manutencao`;

  getStatus(): Observable<StatusBanco> {
    return this.http.get<StatusBanco>(`${this.base}/status`).pipe(
      catchError((err) => throwError(() => err)),
    );
  }

  getAnthropicKeyStatus(): Observable<AnthropicKeyStatus> {
    return this.http.get<AnthropicKeyStatus>(`${this.base}/anthropic-api-key/status`).pipe(
      catchError((err) => throwError(() => err)),
    );
  }

  salvarAnthropicApiKey(apiKey: string): Observable<AnthropicKeyMensagem> {
    return this.http
      .post<AnthropicKeyMensagem>(`${this.base}/anthropic-api-key`, { apiKey })
      .pipe(catchError((err) => throwError(() => err)));
  }

  testarSqlite(caminho: string): Observable<ConexaoStatus> {
    const params = new HttpParams().set('caminho', caminho);
    return this.http.get<ConexaoStatus>(`${this.base}/testar-sqlite`, { params }).pipe(
      catchError((err) => throwError(() => err)),
    );
  }

  testarPostgres(): Observable<ConexaoStatus> {
    return this.http.get<ConexaoStatus>(`${this.base}/testar-postgres`).pipe(
      catchError((err) => throwError(() => err)),
    );
  }

  /** Envia o .db para a API; o retorno é o caminho no servidor para testar/integrar. */
  uploadSqlite(arquivo: File): Observable<UploadSqliteResponse> {
    const body = new FormData();
    body.append('file', arquivo, arquivo.name);
    return this.http.post<UploadSqliteResponse>(`${this.base}/upload-sqlite`, body).pipe(
      catchError((err) => throwError(() => err)),
    );
  }

  /**
   * SSE via fetch + ReadableStream (não usar HttpClient).
   */
  executarIntegracao(caminhoSqlite: string): Observable<IntegracaoStreamEvent> {
    return new Observable<IntegracaoStreamEvent>((observer) => {
      let carry = '';
      let closed = false;
      const finish = (): void => {
        if (!closed) {
          closed = true;
          observer.complete();
        }
      };

      const parsePayload = (raw: string): void => {
        let obj: unknown;
        try {
          obj = JSON.parse(raw);
        } catch {
          return;
        }
        if (!obj || typeof obj !== 'object') {
          return;
        }
        const o = obj as Record<string, unknown>;
        if (o['tipo'] === 'resultado' && o['dados'] && typeof o['dados'] === 'object') {
          observer.next({ kind: 'resultado', dados: o['dados'] as ResultadoIntegracao });
          return;
        }
        const tab = o['tabela'];
        const log: LogEvento = {
          nivel: typeof o['nivel'] === 'string' ? o['nivel'] : 'info',
          mensagem: typeof o['mensagem'] === 'string' ? o['mensagem'] : '',
          tabela: tab == null || tab === '' ? null : String(tab),
          registros: typeof o['registros'] === 'number' ? o['registros'] : null,
          timestamp:
            typeof o['timestamp'] === 'string'
              ? o['timestamp']
              : new Date().toISOString(),
        };
        observer.next({ kind: 'log', log });
      };

      const emitLine = (line: string): void => {
        const trimmed = line.trim();
        if (!trimmed.startsWith('data:')) {
          return;
        }
        const dados = trimmed.slice(5).trim();
        if (dados === '[DONE]') {
          finish();
          return;
        }
        parsePayload(dados);
      };

      fetch(`${this.base}/integrar`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ caminhoSqlite }),
      })
        .then((response) => {
          if (!response.ok) {
            observer.error(new Error(`HTTP ${response.status}`));
            return;
          }
          const reader = response.body?.getReader();
          if (!reader) {
            observer.error(new Error('Resposta sem stream'));
            return;
          }
          const decoder = new TextDecoder();

          const read = (): void => {
            reader
              .read()
              .then(({ done, value }) => {
                if (value) {
                  carry += decoder.decode(value, { stream: true });
                }
                let nl: number;
                while ((nl = carry.indexOf('\n')) >= 0) {
                  const ln = carry.slice(0, nl);
                  carry = carry.slice(nl + 1);
                  emitLine(ln);
                }
                if (done) {
                  if (carry.trim()) {
                    emitLine(carry);
                  }
                  finish();
                  return;
                }
                if (!closed) {
                  read();
                }
              })
              .catch((e) => observer.error(e));
          };

          read();
        })
        .catch((e) => observer.error(e));
    });
  }
}
