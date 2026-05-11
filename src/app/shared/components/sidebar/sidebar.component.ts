import { BreakpointObserver } from '@angular/cdk/layout';
import { Component, inject, output } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { MatIconModule } from '@angular/material/icon';
import { MatListModule } from '@angular/material/list';
import { RouterLink, RouterLinkActive } from '@angular/router';
import { map } from 'rxjs';
import { PeriodService } from '../../../core/services/period.service';

@Component({
  selector: 'app-sidebar',
  standalone: true,
  imports: [MatListModule, MatIconModule, RouterLink, RouterLinkActive],
  templateUrl: './sidebar.component.html',
  styleUrl: './sidebar.component.scss',
})
export class SidebarComponent {
  readonly period = inject(PeriodService);
  private readonly breakpoint = inject(BreakpointObserver);

  readonly closeMobile = output<void>();

  private readonly isHandset = toSignal(
    this.breakpoint.observe('(max-width: 959px)').pipe(map((r) => r.matches)),
    { initialValue: false },
  );

  navigate(): void {
    if (this.isHandset()) {
      this.closeMobile.emit();
    }
  }
}
