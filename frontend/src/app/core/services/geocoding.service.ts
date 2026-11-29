import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { API_BASE_URL } from '../config/api.config';
import { AddressQuery, GeocodingResult } from '../models/company.model';

/**
 * Geocodificação sempre via API do VagaAqui (que aplica cache e controle de taxa do Nominatim).
 * O frontend nunca chama o serviço público diretamente.
 */
@Injectable({ providedIn: 'root' })
export class GeocodingService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = inject(API_BASE_URL);

  search(query: string): Observable<GeocodingResult[]> {
    return this.http.get<GeocodingResult[]>(`${this.baseUrl}/geocoding/search`, {
      params: new HttpParams().set('q', query.trim()),
    });
  }

  locateAddress(address: AddressQuery): Observable<GeocodingResult> {
    return this.http.post<GeocodingResult>(`${this.baseUrl}/geocoding/address`, address);
  }
}
