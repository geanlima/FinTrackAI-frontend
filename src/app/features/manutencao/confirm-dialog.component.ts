import { Component, inject } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import {
  MAT_DIALOG_DATA,
  MatDialogActions,
  MatDialogClose,
  MatDialogContent,
  MatDialogTitle,
} from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';

export interface ConfirmDialogData {
  titulo: string;
  mensagem: string;
  confirmLabel: string;
  cancelLabel: string;
  destructive?: boolean;
}

@Component({
  selector: 'app-confirm-dialog',
  standalone: true,
  imports: [
    MatDialogTitle,
    MatDialogContent,
    MatDialogActions,
    MatDialogClose,
    MatButtonModule,
    MatIconModule,
  ],
  template: `
    <h2 mat-dialog-title class="dlg-title">
      @if (data.destructive) {
        <mat-icon class="dlg-title__icon" color="warn">warning</mat-icon>
      }
      {{ data.titulo }}
    </h2>
    <mat-dialog-content class="dlg-body">
      <p>{{ data.mensagem }}</p>
    </mat-dialog-content>
    <mat-dialog-actions align="end">
      <button mat-button [matDialogClose]="false" type="button">{{ data.cancelLabel }}</button>
      <button
        mat-flat-button
        [color]="data.destructive ? 'warn' : 'primary'"
        [matDialogClose]="true"
        type="button"
      >
        {{ data.confirmLabel }}
      </button>
    </mat-dialog-actions>
  `,
  styles: `
    .dlg-title {
      display: flex;
      align-items: center;
      gap: 0.5rem;
      margin: 0;
      font-size: 1.15rem;
    }
    .dlg-title__icon {
      flex-shrink: 0;
    }
    .dlg-body {
      padding-top: 0.35rem;
      max-width: 440px;
      line-height: 1.55;
      color: rgba(255, 255, 255, 0.85);
    }
    .dlg-body p {
      margin: 0;
    }
  `,
})
export class ConfirmDialogComponent {
  readonly data = inject<ConfirmDialogData>(MAT_DIALOG_DATA);
}
