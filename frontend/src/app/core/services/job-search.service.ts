import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { API_BASE_URL } from '../config/api.config';
import { GeoPoint } from '../models/company.model';
import { PagedResult } from '../models/job.model';
import { JobMapResponse, JobSummary, MapBounds, SearchFilters } from '../models/search.model';

/** Converte filtros em query string, repetindo parâmetros de lista (`contractTypes=Clt&contractTypes=Pj`). */
export function filtersToParams(filters: SearchFilters, params = new HttpParams()): HttpParams {
  for (const [key, value] of Object.entries(filters)) {
    if (value === null || value === undefined || value === '') {
      continue;
    }
    if (Array.isArray(value)) {
      value.forEach((item) => (params = params.append(key, String(item))));
    } else {
      params = params.set(key, typeof value === 'string' ? value.trim() : String(value));
    }
  }
  return params;
}

@Injectable({ providedIn: 'root' })
export class JobSearchService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = inject(API_BASE_URL);

  /** Busca tradicional (mais recentes primeiro). */
  search(filters: SearchFilters, page: number, pageSize: number): Observable<PagedResult<JobSummary>> {
    const params = filtersToParams(filters).set('page', page).set('pageSize', pageSize);
    return this.http.get<PagedResult<JobSummary>>(`${this.baseUrl}/jobs`, { params });
  }

  /** Busca por proximidade: vagas dentro do raio, ordenadas pela distância. */
  nearby(point: GeoPoint, radiusKm: number, filters: SearchFilters, page: number, pageSize: number): Observable<PagedResult<JobSummary>> {
    const params = filtersToParams(filters)
      .set('latitude', point.latitude)
      .set('longitude', point.longitude)
      .set('radiusKm', radiusKm)
      .set('page', page)
      .set('pageSize', pageSize);
    return this.http.get<PagedResult<JobSummary>>(`${this.baseUrl}/jobs/nearby`, { params });
  }

  /** Marcadores das vagas na área visível do mapa. */
  map(bounds: MapBounds): Observable<JobMapResponse> {
    const params = new HttpParams({ fromObject: { ...bounds } });
    return this.http.get<JobMapResponse>(`${this.baseUrl}/jobs/map`, { params });
  }
}
