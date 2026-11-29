import { Component } from '@angular/core';
import { Routes } from '@angular/router';
import { AreaLink, AreaShell } from '../../shared/components/area-shell/area-shell';

@Component({
  selector: 'va-candidate-area',
  imports: [AreaShell],
  template: `<va-area-shell [links]="links" label="Área do candidato" />`,
})
export class CandidateArea {
  protected readonly links: AreaLink[] = [
    { path: '/candidato', label: 'Painel', icon: 'dashboard', exact: true },
    { path: '/candidato/perfil', label: 'Meu perfil', icon: 'person' },
  ];
}

export const CANDIDATE_ROUTES: Routes = [
  {
    path: '',
    component: CandidateArea,
    children: [
      {
        path: '',
        title: 'Meu painel · VagaAqui',
        loadComponent: () => import('./dashboard/candidate-dashboard.page').then((m) => m.CandidateDashboardPage),
      },
      {
        path: 'perfil',
        title: 'Meu perfil · VagaAqui',
        loadComponent: () => import('./profile/candidate-profile.page').then((m) => m.CandidateProfilePage),
      },
    ],
  },
];
