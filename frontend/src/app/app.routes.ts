import { Routes } from '@angular/router';
import { guestGuard, roleGuard } from './core/guards/auth.guards';

export const routes: Routes = [
  {
    path: '',
    title: 'VagaAqui — Empregos presenciais perto de você',
    loadComponent: () => import('./features/home/home.page').then((m) => m.HomePage),
  },

  // Busca (pública)
  {
    path: 'mapa',
    title: 'Vagas perto de você · VagaAqui',
    // Lista e mapa ocupam a tela inteira abaixo do cabeçalho: sem rodapé.
    data: { fullScreen: true },
    loadComponent: () => import('./features/map-search/map-search.page').then((m) => m.MapSearchPage),
  },
  {
    path: 'vagas',
    title: 'Buscar vagas · VagaAqui',
    loadComponent: () => import('./features/jobs/job-search/job-search.page').then((m) => m.JobSearchPage),
  },
  {
    path: 'vagas/:id',
    title: 'Vaga · VagaAqui',
    loadComponent: () => import('./features/jobs/job-details/job-details.page').then((m) => m.JobDetailsPage),
  },

  // Autenticação
  {
    path: 'entrar',
    title: 'Entrar · VagaAqui',
    canActivate: [guestGuard],
    loadComponent: () => import('./features/auth/login/login.page').then((m) => m.LoginPage),
  },
  {
    path: 'cadastro',
    title: 'Criar conta · VagaAqui',
    canActivate: [guestGuard],
    loadComponent: () => import('./features/auth/register/register.page').then((m) => m.RegisterPage),
  },
  {
    path: 'esqueci-senha',
    title: 'Recuperar senha · VagaAqui',
    canActivate: [guestGuard],
    loadComponent: () =>
      import('./features/auth/forgot-password/forgot-password.page').then((m) => m.ForgotPasswordPage),
  },
  {
    path: 'redefinir-senha',
    title: 'Criar nova senha · VagaAqui',
    loadComponent: () =>
      import('./features/auth/reset-password/reset-password.page').then((m) => m.ResetPasswordPage),
  },

  // Área do candidato
  {
    path: 'candidato',
    canActivate: [roleGuard('Candidate')],
    loadChildren: () => import('./features/candidate/candidate.routes').then((m) => m.CANDIDATE_ROUTES),
  },

  // Área da empresa
  {
    path: 'empresa',
    canActivate: [roleGuard('Company')],
    loadChildren: () => import('./features/company/company.routes').then((m) => m.COMPANY_ROUTES),
  },

  {
    path: '**',
    title: 'Página não encontrada · VagaAqui',
    loadComponent: () => import('./features/not-found/not-found.page').then((m) => m.NotFoundPage),
  },
];
