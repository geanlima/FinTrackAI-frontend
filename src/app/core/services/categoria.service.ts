import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Observable, catchError, throwError } from 'rxjs';
import { environment } from '../../../environments/environment';
import { Categoria } from '../models/categoria.model';

@Injectable({ providedIn: 'root' })
export class CategoriaService {
  private readonly http = inject(HttpClient);
  private readonly base = `${environment.apiUrl}/api`;

  getCategorias(): Observable<Categoria[]> {
    return this.http
      .get<Categoria[]>(`${this.base}/Categorias`)
      .pipe(catchError((err) => throwError(() => err)));
  }
}
