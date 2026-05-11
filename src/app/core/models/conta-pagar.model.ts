export interface ContaPagarPendente {
  id: number;
  descricao?: string | null;
  valor: number;
  dataVencimento: number;
  formaPagamento: number;
  idCartao: number;
  idConta: number;
}
