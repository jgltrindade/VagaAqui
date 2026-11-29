import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { API_BASE_URL } from '../../core/config/api.config';
import { CandidateProfile, ResumeInfo, UpdateCandidateProfileRequest } from '../../core/models/candidate.model';

@Injectable({ providedIn: 'root' })
export class CandidateService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = inject(API_BASE_URL);

  getMyProfile(): Observable<CandidateProfile> {
    return this.http.get<CandidateProfile>(`${this.baseUrl}/candidates/me`);
  }

  updateMyProfile(request: UpdateCandidateProfileRequest): Observable<CandidateProfile> {
    return this.http.put<CandidateProfile>(`${this.baseUrl}/candidates/me`, request);
  }

  uploadResume(file: File): Observable<ResumeInfo> {
    const form = new FormData();
    form.append('file', file, file.name);
    return this.http.post<ResumeInfo>(`${this.baseUrl}/candidates/me/resume`, form);
  }

  /** Download autenticado (o token vai no cabeçalho, por isso não é um link direto). */
  downloadResume(): Observable<Blob> {
    return this.http.get(`${this.baseUrl}/candidates/me/resume`, { responseType: 'blob' });
  }

  removeResume(): Observable<void> {
    return this.http.delete<void>(`${this.baseUrl}/candidates/me/resume`);
  }
}
