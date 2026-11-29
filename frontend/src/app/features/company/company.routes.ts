import { Component } from '@angular/core';
import { Routes } from '@angular/router';
import { AreaLink, AreaShell } from '../../shared/components/area-shell/area-shell';

@Component({
  selector: 'va-company-area',
  imports: [AreaShell],
  template: `<va-area-shell [links]="links" label="Área da empresa" />`,
})
export class CompanyArea {
  protected readonly links: AreaLink[] = [
    { path: '/empresa', label: 'Painel', icon: 'dashboard', exact: true },
    { path: '/empresa/vagas', label: 'Vagas', icon: 'work' },
    { path: '/empresa/estabelecimentos', label: 'Estabelecimentos', icon: 'storefront' },
    { path: '/empresa/perfil', label: 'Perfil da empresa', icon: 'domain' },
  ];
}

export const COMPANY_ROUTES: Routes = [
  {
    path: '',
    component: CompanyArea,
    children: [
      {
        path: '',
        title: 'Painel da empresa · VagaAqui',
        loadComponent: () => import('./dashboard/company-dashboard.page').then((m) => m.CompanyDashboardPage),
      },
      {
        path: 'vagas',
        title: 'Vagas · VagaAqui',
        loadComponent: () => import('./jobs/company-job-list.page').then((m) => m.CompanyJobListPage),
      },
      {
        path: 'vagas/nova',
        title: 'Nova vaga · VagaAqui',
        loadComponent: () => import('./jobs/job-form.page').then((m) => m.JobFormPage),
      },
      {
        path: 'vagas/:id/editar',
        title: 'Editar vaga · VagaAqui',
        loadComponent: () => import('./jobs/job-form.page').then((m) => m.JobFormPage),
      },
      {
        path: 'vagas/:id/candidaturas',
        title: 'Candidaturas · VagaAqui',
        loadComponent: () => import('./applications/job-applicants.page').then((m) => m.JobApplicantsPage),
      },
      {
        path: 'candidaturas/:id',
        title: 'Candidatura · VagaAqui',
        loadComponent: () => import('./applications/application-review.page').then((m) => m.ApplicationReviewPage),
      },
      {
        path: 'estabelecimentos',
        title: 'Estabelecimentos · VagaAqui',
        loadComponent: () => import('./establishments/establishment-list.page').then((m) => m.EstablishmentListPage),
      },
      {
        path: 'estabelecimentos/novo',
        title: 'Novo estabelecimento · VagaAqui',
        loadComponent: () => import('./establishments/establishment-form.page').then((m) => m.EstablishmentFormPage),
      },
      {
        path: 'estabelecimentos/:id/editar',
        title: 'Editar estabelecimento · VagaAqui',
        loadComponent: () => import('./establishments/establishment-form.page').then((m) => m.EstablishmentFormPage),
      },
      {
        path: 'perfil',
        title: 'Perfil da empresa · VagaAqui',
        loadComponent: () => import('./profile/company-profile.page').then((m) => m.CompanyProfilePage),
      },
    ],
  },
];
