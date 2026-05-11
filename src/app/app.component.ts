import { BreakpointObserver } from '@angular/cdk/layout';
import { Component, computed, effect, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { MatIconModule } from '@angular/material/icon';
import { MatSidenavModule } from '@angular/material/sidenav';
import { RouterOutlet } from '@angular/router';
import { map } from 'rxjs';
import { HeaderComponent } from './shared/components/header/header.component';
import { SidebarComponent } from './shared/components/sidebar/sidebar.component';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [MatSidenavModule, MatIconModule, RouterOutlet, SidebarComponent, HeaderComponent],
  templateUrl: './app.component.html',
  styleUrl: './app.component.scss',
})
export class AppComponent {
  private readonly breakpoint = inject(BreakpointObserver);

  readonly isHandset = toSignal(
    this.breakpoint.observe('(max-width: 959px)').pipe(map((r) => r.matches)),
    { initialValue: false },
  );

  /** Em telas pequenas o menu começa fechado e é controlado pelo botão. */
  private readonly mobileSidenavOpen = signal(false);

  constructor() {
    effect(() => {
      if (!this.isHandset()) {
        this.mobileSidenavOpen.set(false);
      }
    });
  }

  readonly sidenavOpened = computed(() => (this.isHandset() ? this.mobileSidenavOpen() : true));

  toggleSidenav(): void {
    if (this.isHandset()) {
      this.mobileSidenavOpen.update((v) => !v);
    }
  }

  closeSidenavMobile(): void {
    this.mobileSidenavOpen.set(false);
  }
}
