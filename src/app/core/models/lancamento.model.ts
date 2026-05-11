export interface Lancamento {
  id: number;
  valor: number;
  descricao?: string | null;
  formaPagamento?: number | null;
  dataHora: number;
  dataHoraFormatada?: string | null;
  tipoMovimento?: number | null;
  idCategoriaPersonalizada?: number | null;
  nomeCategoria?: string | null;
  idSubcategoriaPersonalizada?: number | null;
  idCartao?: number | null;
  idConta?: number | null;
  pago: number;
}
