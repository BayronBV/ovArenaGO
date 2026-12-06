import { Component, inject } from '@angular/core';
import { NavigationEnd, Router, RouterOutlet } from '@angular/router';
import { filter } from 'rxjs';

@Component({
  imports: [RouterOutlet],
  selector: 'app-root',
  templateUrl: './app.html',
})
export class App {
  private readonly router = inject(Router);

  constructor() {
    this.router.events.pipe(filter((event) => event instanceof NavigationEnd)).subscribe(() => this.syncShell());
    this.syncShell();
  }

  private syncShell(): void {
    const overlay = this.router.url.startsWith('/overlay');
    document.documentElement.classList.toggle('overlay-route', overlay);
    document.body.classList.toggle('overlay-route', overlay);
  }
}
