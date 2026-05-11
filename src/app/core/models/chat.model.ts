export type ChatRole = 'user' | 'assistant' | 'system';

export interface MensagemChat {
  role: ChatRole;
  content: string;
}
