import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { API_BASE_URL, COMPANY_LOGO_URL } from '../../core/config/api.config';
import {
  CompanyDashboard,
  CompanyProfile,
  Establishment,
  EstablishmentRequest,
  UpdateCompanyProfileRequest,
} from '../../core/models/company.model';
import { CompanyJobListItem, JobStatus, PagedResult } from '../../core/models/job.model';

@Injectable({ providedIn: 'root' })
export class CompanyService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = inject(API_BASE_URL);
  private readonly companyLogoUrl = inject(COMPANY_LOGO_URL);

  getMyProfile(): Observable<CompanyProfile> {
    return this.http.get<CompanyProfile>(`${this.baseUrl}/companies/me`);
  }

  updateMyProfile(request: UpdateCompanyProfileRequest): Observable<CompanyProfile> {
    return this.http.put<CompanyProfile>(`${this.baseUrl}/companies/me`, request);
  }

  uploadLogo(file: File): Observable<CompanyProfile> {
    const form = new FormData();
    form.append('file', file, file.name);
    return this.http.put<CompanyProfile>(`${this.baseUrl}/companies/me/logo`, form);
  }

  removeLogo(): Observable<void> {
    return this.http.delete<void>(`${this.baseUrl}/companies/me/logo`);
  }

  /** URL pública do logotipo; `version` evita a imagem antiga em cache após uma troca. */
  logoUrl(companyId: number, version?: string): string {
    const url = this.companyLogoUrl(companyId);
    return version && !url.startsWith('blob:') ? `${url}?v=${encodeURIComponent(version)}` : url;
  }

  getDashboard(): Observable<CompanyDashboard> {
    return this.http.get<CompanyDashboard>(`${this.baseUrl}/companies/me/dashboard`);
  }

  getMyJobs(status: JobStatus | null, page: number, pageSize: number): Observable<PagedResult<CompanyJobListItem>> {
    let params = new HttpParams().set('page', page).set('pageSize', pageSize);
    if (status) {
      params = params.set('status', status);
    }
    return this.http.get<PagedResult<CompanyJobListItem>>(`${this.baseUrl}/companies/me/jobs`, { params });
  }

  getEstablishments(): Observable<Establishment[]> {
    return this.http.get<Establishment[]>(`${this.baseUrl}/companies/establishments`);
  }

  createEstablishment(request: EstablishmentRequest): Observable<Establishment> {
    return this.http.post<Establishment>(`${this.baseUrl}/companies/establishments`, request);
  }

  updateEstablishment(id: number, request: EstablishmentRequest): Observable<Establishment> {
    return this.http.put<Establishment>(`${this.baseUrl}/companies/establishments/${id}`, request);
  }

  deleteEstablishment(id: number): Observable<void> {
    return this.http.delete<void>(`${this.baseUrl}/companies/establishments/${id}`);
  }
}
