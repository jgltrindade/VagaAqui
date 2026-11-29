import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { API_BASE_URL } from '../../core/config/api.config';

export interface CompanyProfile {
  id: number;
  legalName: string;
  tradeName: string;
  email: string;
  cnpj: string | null;
  description: string | null;
  website: string | null;
  phone: string | null;
}

@Injectable({ providedIn: 'root' })
export class CompanyService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = inject(API_BASE_URL);

  getMyProfile(): Observable<CompanyProfile> {
    return this.http.get<CompanyProfile>(`${this.baseUrl}/companies/me`);
  }
}
