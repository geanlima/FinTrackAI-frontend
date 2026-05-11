/** Status geral do banco (GET /status). */
export interface StatusBanco {
  totalLancamentos: number;
  totalCategorias: number;
  dataUltimoLancamento: string;
  ultimaImportacao: string | null;
}

/** Resposta dos endpoints de teste de conexão. */
export interface ConexaoStatus {
  conectado: boolean;
  mensagem?: string | null;
  totalTabelas?: number | null;
  totalRegistros?: number | null;
}

/** Evento de log vindo do SSE (sem `tipo`). */
export interface LogEvento {
  nivel: 'info' | 'sucesso' | 'erro' | 'aviso' | string;
  mensagem: string;
  tabela: string | null;
  registros: number | null;
  timestamp: string;
}

/** Payload final no stream SSE. */
export interface ResultadoIntegracao {
  sucesso: boolean;
  totalRegistros: number;
  tempoSegundos: number;
  mensagem?: string | null;
  registrosPorTabela?: Record<string, number> | null;
  erros?: string[] | null;
}

export type IntegracaoStreamEvent =
  | { kind: 'log'; log: LogEvento }
  | { kind: 'resultado'; dados: ResultadoIntegracao };

/** Resposta de POST /upload-sqlite. */
export interface UploadSqliteResponse {
  caminhoSqlite: string;
}

/** GET /anthropic-api-key/status */
export interface AnthropicKeyStatus {
  configurada: boolean;
  origem: 'memoria' | 'ambiente' | 'nenhuma' | string;
}

/** POST /anthropic-api-key */
export interface AnthropicKeyMensagem {
  mensagem: string;
}
