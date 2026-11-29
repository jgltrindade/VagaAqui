import { Routes } from '@angular/router';

export const routes: Routes = [
  {
    path: '',
    title: 'VagaAqui — Empregos presenciais perto de você',
    loadComponent: () => import('./features/home/home.page').then((m) => m.HomePage),
  },
  {
    path: '**',
    title: 'Página não encontrada · VagaAqui',
    loadComponent: () => import('./features/not-found/not-found.page').then((m) => m.NotFoundPage),
  },
];
