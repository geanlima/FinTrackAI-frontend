import { BreakpointObserver } from '@angular/cdk/layout';
import { TitleCasePipe } from '@angular/common';
import { Component, inject, output } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatSelectChange, MatSelectModule } from '@angular/material/select';
import { MatToolbarModule } from '@angular/material/toolbar';
import { map } from 'rxjs';
import { PeriodService } from '../../../core/services/period.service';

@Component({
  selector: 'app-header',
  standalone: true,
  imports: [
    MatToolbarModule,
    MatButtonModule,
    MatIconModule,
    MatFormFieldModule,
    MatSelectModule,
    TitleCasePipe,
  ],
  templateUrl: './header.component.html',
  styleUrl: './header.component.scss',
})
export class HeaderComponent {
  readonly period = inject(PeriodService);
  private readonly breakpoint = inject(BreakpointObserver);

  readonly menuClick = output<void>();

  readonly isHandset = toSignal(
    this.breakpoint.observe('(max-width: 959px)').pipe(map((r) => r.matches)),
    { initialValue: false },
  );

  readonly meses = Array.from({ length: 12 }, (_, i) => i + 1);
  readonly anos = this.buildAnos();

  onMesChange(ev: MatSelectChange): void {
    this.period.setMes(Number(ev.value));
  }

  onAnoChange(ev: MatSelectChange): void {
    this.period.setAno(Number(ev.value));
  }

  nomeMes(m: number): string {
    return new Intl.DateTimeFormat('pt-BR', { month: 'long' }).format(new Date(2000, m - 1, 1));
  }

  private buildAnos(): number[] {
    const y = new Date().getFullYear();
    const out: number[] = [];
    for (let a = y - 2; a <= y + 1; a++) {
      out.push(a);
    }
    return out;
  }
}
