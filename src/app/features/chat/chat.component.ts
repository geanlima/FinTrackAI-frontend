import { Component, ElementRef, inject, signal, viewChild } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatToolbarModule } from '@angular/material/toolbar';
import { environment } from '../../../environments/environment';
import { MensagemChat } from '../../core/models/chat.model';
import { ChatService } from '../../core/services/chat.service';
import { ChatMarkdownPipe } from '../../shared/pipes/chat-markdown.pipe';

interface UiMsg {
  role: 'user' | 'assistant';
  content: string;
  streaming?: boolean;
}

@Component({
  selector: 'app-chat',
  standalone: true,
  imports: [
    FormsModule,
    MatToolbarModule,
    MatButtonModule,
    MatIconModule,
    MatFormFieldModule,
    MatInputModule,
    ChatMarkdownPipe,
  ],
  templateUrl: './chat.component.html',
  styleUrl: './chat.component.scss',
})
export class ChatComponent {
  private readonly chat = inject(ChatService);
  private readonly bottom = viewChild<ElementRef<HTMLElement>>('bottomAnchor');

  readonly messages = signal<UiMsg[]>([
    {
      role: 'assistant',
      content:
        'Olá! Sou o **FinTrack AI**. Como posso ajudar com suas finanças hoje?',
    },
  ]);
  readonly input = signal('');
  readonly sending = signal(false);

  readonly sugestoes = [
    'Quanto gastei esse mês?',
    'Quais são minhas maiores despesas?',
    'Tenho contas pendentes?',
    'Como está meu saldo?',
  ];

  enviar(): void {
    const texto = this.input().trim();
    if (!texto || this.sending()) {
      return;
    }

    const historico: MensagemChat[] = this.messages()
      .filter((m) => !m.streaming && (m.role === 'user' || m.role === 'assistant'))
      .map((m) => ({ role: m.role, content: m.content }));

    this.messages.update((m) => [...m, { role: 'user', content: texto }]);
    this.input.set('');
    this.messages.update((m) => [...m, { role: 'assistant', content: '', streaming: true }]);
    this.sending.set(true);
    this.scheduleScroll();

    this.chat.enviarMensagem(texto, historico).subscribe({
      next: (chunk) => {
        this.messages.update((list) => {
          const next = [...list];
          const last = next[next.length - 1];
          if (last?.role === 'assistant') {
            next[next.length - 1] = { ...last, content: last.content + chunk, streaming: true };
          }
          return next;
        });
        this.scheduleScroll();
      },
      complete: () => {
        this.messages.update((list) => {
          const next = [...list];
          const last = next[next.length - 1];
          if (last?.role === 'assistant') {
            next[next.length - 1] = { ...last, streaming: false };
          }
          return next;
        });
        this.sending.set(false);
        this.scheduleScroll();
      },
      error: (err: unknown) => {
        const detalhe = err instanceof Error ? err.message : 'Erro de rede ou resposta inválida.';
        const ondeApi = environment.apiUrl
          ? `API em \`${environment.apiUrl}\`.`
          : 'Requisição em `/api/Chat` (mesmo site; no `ng serve` o proxy encaminha para a porta 5000).';
        const fallback =
          `**Não foi possível obter resposta.** ${detalhe}\n\n${ondeApi} Se usar Docker, confira o backend, o Nginx e se **ANTHROPIC_API_KEY** está definida.`;

        this.messages.update((list) => {
          const next = [...list];
          const last = next[next.length - 1];
          if (last?.role === 'assistant') {
            next[next.length - 1] = {
              ...last,
              content: last.content || fallback,
              streaming: false,
            };
          }
          return next;
        });
        this.sending.set(false);
        this.scheduleScroll();
      },
    });
  }

  onKeydown(ev: KeyboardEvent): void {
    if (ev.key === 'Enter' && !ev.shiftKey) {
      ev.preventDefault();
      this.enviar();
    }
  }

  novoChat(): void {
    if (this.sending()) {
      return;
    }
    this.messages.set([
      {
        role: 'assistant',
        content:
          'Olá! Sou o **FinTrack AI**. Como posso ajudar com suas finanças hoje?',
      },
    ]);
    this.input.set('');
  }

  usarSugestao(texto: string): void {
    this.input.set(texto);
    this.enviar();
  }

  private scheduleScroll(): void {
    queueMicrotask(() => {
      this.bottom()?.nativeElement.scrollIntoView({ behavior: 'smooth', block: 'end' });
    });
  }
}
