import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, shareReplay } from 'rxjs';
import { API_BASE_URL } from '../config/api.config';
import { Category, JobDetails, JobRequest, JobStatus } from '../models/job.model';

@Injectable({ providedIn: 'root' })
export class JobService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = inject(API_BASE_URL);

  /** Categorias mudam raramente: uma única requisição por sessão. */
  private readonly categories$ = this.http.get<Category[]>(`${this.baseUrl}/categories`).pipe(shareReplay(1));

  getCategories(): Observable<Category[]> {
    return this.categories$;
  }

  get(id: number): Observable<JobDetails> {
    return this.http.get<JobDetails>(`${this.baseUrl}/jobs/${id}`);
  }

  create(request: JobRequest): Observable<JobDetails> {
    return this.http.post<JobDetails>(`${this.baseUrl}/jobs`, request);
  }

  update(id: number, request: JobRequest): Observable<JobDetails> {
    return this.http.put<JobDetails>(`${this.baseUrl}/jobs/${id}`, request);
  }

  changeStatus(id: number, status: JobStatus): Observable<JobDetails> {
    return this.http.patch<JobDetails>(`${this.baseUrl}/jobs/${id}/status`, { status });
  }

  delete(id: number): Observable<void> {
    return this.http.delete<void>(`${this.baseUrl}/jobs/${id}`);
  }
}
