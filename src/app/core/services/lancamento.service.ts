import { HttpClient, HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Observable, catchError, map, throwError } from 'rxjs';
import { environment } from '../../../environments/environment';
import { ContaPagarPendente } from '../models/conta-pagar.model';
import { GastoCategoria } from '../models/gasto-categoria.model';
import { Lancamento } from '../models/lancamento.model';
import { ResumoFinanceiro } from '../models/resumo.model';

interface GastoCategoriaApi {
  nomeCategoria?: string;
  categoria?: string;
  total: number;
}

@Injectable({ providedIn: 'root' })
export class LancamentoService {
  private readonly http = inject(HttpClient);
  private readonly base = `${environment.apiUrl}/api`;

  getResumo(mes: number, ano: number): Observable<ResumoFinanceiro> {
    const params = new HttpParams().set('mes', String(mes)).set('ano', String(ano));
    return this.http
      .get<ResumoFinanceiro>(`${this.base}/Lancamentos/resumo`, { params })
      .pipe(catchError((err) => throwError(() => err)));
  }

  getGastosPorCategoria(mes: number, ano: number): Observable<GastoCategoria[]> {
    const params = new HttpParams().set('mes', String(mes)).set('ano', String(ano));
    return this.http.get<GastoCategoriaApi[]>(`${this.base}/Lancamentos/gastos-por-categoria`, {
      params,
    }).pipe(
      map((rows) =>
        rows.map((r) => ({
          categoria: r.nomeCategoria ?? r.categoria ?? 'Sem categoria',
          total: r.total,
        })),
      ),
      catchError((err) => throwError(() => err)),
    );
  }

  getLancamentos(mes: number, ano: number): Observable<Lancamento[]> {
    const params = new HttpParams().set('mes', String(mes)).set('ano', String(ano));
    return this.http
      .get<Lancamento[]>(`${this.base}/Lancamentos`, { params })
      .pipe(catchError((err) => throwError(() => err)));
  }

  getContasPagarPendentes(): Observable<ContaPagarPendente[]> {
    return this.http
      .get<ContaPagarPendente[]>(`${this.base}/ContasPagar/pendentes`)
      .pipe(catchError((err) => throwError(() => err)));
  }
}
