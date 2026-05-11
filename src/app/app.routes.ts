import { Routes } from '@angular/router';

export const routes: Routes = [
  { path: '', pathMatch: 'full', redirectTo: 'dashboard' },
  {
    path: 'dashboard',
    loadComponent: () =>
      import('./features/dashboard/dashboard.component').then((m) => m.DashboardComponent),
  },
  {
    path: 'chat',
    loadComponent: () => import('./features/chat/chat.component').then((m) => m.ChatComponent),
  },
  {
    path: 'manutencao',
    loadComponent: () =>
      import('./features/manutencao/manutencao.component').then((m) => m.ManutencaoComponent),
  },
  { path: '**', redirectTo: 'dashboard' },
];
