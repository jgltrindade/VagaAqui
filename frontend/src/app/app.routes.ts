import { Routes } from '@angular/router';
import { guestGuard, roleGuard } from './core/guards/auth.guards';

export const routes: Routes = [
  {
    path: '',
    title: 'VagaAqui — Empregos presenciais perto de você',
    loadComponent: () => import('./features/home/home.page').then((m) => m.HomePage),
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
    children: [
      {
        path: '',
        title: 'Meu painel · VagaAqui',
        loadComponent: () =>
          import('./features/candidate/dashboard/candidate-dashboard.page').then((m) => m.CandidateDashboardPage),
      },
    ],
  },

  // Área da empresa
  {
    path: 'empresa',
    canActivate: [roleGuard('Company')],
    children: [
      {
        path: '',
        title: 'Painel da empresa · VagaAqui',
        loadComponent: () =>
          import('./features/company/dashboard/company-dashboard.page').then((m) => m.CompanyDashboardPage),
      },
    ],
  },

  {
    path: '**',
    title: 'Página não encontrada · VagaAqui',
    loadComponent: () => import('./features/not-found/not-found.page').then((m) => m.NotFoundPage),
  },
];
