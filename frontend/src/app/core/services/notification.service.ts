import { Injectable, inject } from '@angular/core';
import { MatSnackBar } from '@angular/material/snack-bar';

/** Mensagens rápidas de feedback (sucesso, erro, informação). */
@Injectable({ providedIn: 'root' })
export class NotificationService {
  private readonly snackBar = inject(MatSnackBar);

  success(message: string): void {
    this.open(message, 'va-snack--success', 4000);
  }

  error(message: string): void {
    this.open(message, 'va-snack--error', 6000);
  }

  info(message: string): void {
    this.open(message, 'va-snack--info', 4000);
  }

  private open(message: string, panelClass: string, duration: number): void {
    this.snackBar.open(message, 'Fechar', { duration, panelClass, horizontalPosition: 'center', verticalPosition: 'bottom' });
  }
}
