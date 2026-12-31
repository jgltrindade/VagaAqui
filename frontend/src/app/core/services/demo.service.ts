import { HttpClient } from '@angular/common/http';
import { Injectable, computed, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { Observable, catchError, of } from 'rxjs';
import { API_BASE_URL } from '../config/api.config';
import { UserRole } from '../models/auth.model';

export interface DemoAccount {
  role: UserRole;
  label: string;
  email: string;
  password: string;
}

export interface DemoInfo {
  enabled: boolean;
  /** Sem servidor: a API é simulada no navegador (GitHub Pages). */
  simulated?: boolean;
  /** Hora de Brasília da restauração diária dos dados (null: sem restauração). */
  resetHour: number | null;
  accounts: DemoAccount[];
}

const DISABLED: DemoInfo = { enabled: false, resetHour: null, accounts: [] };

/**
 * Demonstração pública (Demo:Enabled na API): contas de exemplo para entrar em um clique e aviso de que
 * os dados são fictícios e restaurados diariamente. Fora da demonstração, nada muda na interface.
 */
@Injectable({ providedIn: 'root' })
export class DemoService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = inject(API_BASE_URL);

  readonly info = toSignal(this.http.get<DemoInfo>(`${this.baseUrl}/demo`).pipe(catchError(() => of(DISABLED))), {
    initialValue: DISABLED,
  });
  readonly enabled = computed(() => this.info().enabled);
  readonly simulated = computed(() => this.info().simulated === true);

  /** "Os dados são fictícios e restaurados todo dia às 4h." */
  readonly notice = computed(() => {
    if (this.simulated()) {
      return 'Os dados são fictícios e a API é simulada: o que você fizer fica só neste navegador.';
    }
    const hour = this.info().resetHour;
    return hour === null ? 'Os dados são fictícios.' : `Os dados são fictícios e restaurados todo dia às ${hour}h.`;
  });

  /** Apaga o que o visitante fez e volta aos dados de exemplo (somente com a API simulada). */
  reset(): Observable<void> {
    return this.http.post<void>(`${this.baseUrl}/demo/reset`, null);
  }
}
