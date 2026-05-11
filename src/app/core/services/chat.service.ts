import { Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import { MensagemChat } from '../models/chat.model';

function urlChatApi(): string {
  const base = (environment.apiUrl ?? '').replace(/\/$/, '');
  return base ? `${base}/api/Chat` : '/api/Chat';
}

/** SSE Python/agente: objetos { tipo, conteudo }; fallback legado .NET: string JSON. */
function extrairChunkChatSse(parsed: unknown): string | undefined {
  if (typeof parsed === 'string') {
    return parsed;
  }
  if (!parsed || typeof parsed !== 'object') {
    return undefined;
  }
  const o = parsed as Record<string, unknown>;
  const tipo = String(o['tipo'] ?? o['Tipo'] ?? '');

  if (tipo === 'agente' || tipo === 'fim') {
    return undefined;
  }
  if (tipo === 'token') {
    const c = o['conteudo'] ?? o['Conteudo'];
    return typeof c === 'string' ? c : '';
  }

  return undefined;
}

@Injectable({ providedIn: 'root' })
export class ChatService {
  enviarMensagem(mensagem: string, historico: MensagemChat[]): Observable<string> {
    return new Observable<string>((observer) => {
      let carry = '';
      let streamClosed = false;
      const url = urlChatApi();

      const finish = (): void => {
        if (!streamClosed) {
          streamClosed = true;
          observer.complete();
        }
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
        try {
          const parsed = JSON.parse(dados) as unknown;
          const texto = extrairChunkChatSse(parsed);
          if (texto !== undefined) {
            observer.next(texto);
          }
        } catch {
          observer.next(dados.replace(/^"|"$/g, ''));
        }
      };

      fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mensagem,
          historico: historico.map((h) => ({ role: h.role, content: h.content })),
        }),
      })
        .then((response) => {
          if (!response.ok) {
            observer.error(new Error(`HTTP ${response.status}`));
            return;
          }
          const reader = response.body?.getReader();
          if (!reader) {
            observer.error(new Error('Corpo da resposta sem stream'));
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
                  const line = carry.slice(0, nl);
                  carry = carry.slice(nl + 1);
                  emitLine(line);
                }
                if (done) {
                  if (carry.trim()) {
                    emitLine(carry);
                  }
                  finish();
                  return;
                }
                if (!streamClosed) {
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
