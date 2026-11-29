import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { API_BASE_URL } from '../config/api.config';
import {
  ApplicationDetails,
  ApplicationStatus,
  FavoriteJob,
  JobApplicants,
  MyApplication,
} from '../models/application.model';

/** Candidaturas (candidato e empresa) e favoritos. As permissões são verificadas na API. */
@Injectable({ providedIn: 'root' })
export class ApplicationService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = inject(API_BASE_URL);

  apply(jobId: number, message: string | null): Observable<MyApplication> {
    return this.http.post<MyApplication>(`${this.baseUrl}/jobs/${jobId}/applications`, { message });
  }

  myApplications(): Observable<MyApplication[]> {
    return this.http.get<MyApplication[]>(`${this.baseUrl}/candidates/me/applications`);
  }

  cancel(applicationId: number): Observable<void> {
    return this.http.delete<void>(`${this.baseUrl}/applications/${applicationId}`);
  }

  jobApplicants(jobId: number, status: ApplicationStatus | null): Observable<JobApplicants> {
    const params = status ? new HttpParams().set('status', status) : undefined;
    return this.http.get<JobApplicants>(`${this.baseUrl}/jobs/${jobId}/applications`, { params });
  }

  details(applicationId: number): Observable<ApplicationDetails> {
    return this.http.get<ApplicationDetails>(`${this.baseUrl}/applications/${applicationId}`);
  }

  changeStatus(applicationId: number, status: ApplicationStatus): Observable<ApplicationDetails> {
    return this.http.patch<ApplicationDetails>(`${this.baseUrl}/applications/${applicationId}/status`, { status });
  }

  /** Download autenticado do currículo enviado na candidatura. */
  downloadResume(applicationId: number): Observable<Blob> {
    return this.http.get(`${this.baseUrl}/applications/${applicationId}/resume`, { responseType: 'blob' });
  }

  addFavorite(jobId: number): Observable<void> {
    return this.http.post<void>(`${this.baseUrl}/jobs/${jobId}/favorite`, null);
  }

  removeFavorite(jobId: number): Observable<void> {
    return this.http.delete<void>(`${this.baseUrl}/jobs/${jobId}/favorite`);
  }

  myFavorites(): Observable<FavoriteJob[]> {
    return this.http.get<FavoriteJob[]>(`${this.baseUrl}/candidates/me/favorites`);
  }
}

/** Salva um Blob como arquivo no navegador. */
export function saveBlob(blob: Blob, fileName: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
