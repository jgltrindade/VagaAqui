import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, catchError, map, of } from 'rxjs';
import { API_BASE_URL } from '../config/api.config';
import { ApiConnectionState, HealthResponse } from '../models/health.model';

@Injectable({ providedIn: 'root' })
export class HealthService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = inject(API_BASE_URL);

  /** Consulta `GET /api/health` e traduz a resposta em um estado de conectividade. */
  check(): Observable<ApiConnectionState> {
    return this.http.get<HealthResponse>(`${this.baseUrl}/health`).pipe(
      map((response) => (response.database === 'up' ? 'online' : 'degraded') as ApiConnectionState),
      catchError((error: HttpErrorResponse) =>
        // 503 com corpo = API no ar, banco indisponível.
        of<ApiConnectionState>(error.status === 503 ? 'degraded' : 'offline'),
      ),
    );
  }
}
