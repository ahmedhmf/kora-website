import { ChangeDetectionStrategy, Component, DestroyRef, inject } from '@angular/core';
import { Meta } from '@angular/platform-browser';
import { RouterLink } from '@angular/router';

@Component({
  selector: 'app-not-found-page',
  standalone: true,
  imports: [RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <main class="not-found">
      <img src="/assets/kora/Logo.svg" width="132" height="40" alt="KORA" />
      <p class="not-found__code">404</p>
      <h1>Page not found</h1>
      <p>The page you requested could not be found.</p>
      <a routerLink="/">Back to homepage</a>
    </main>
  `,
  styles: `
    .not-found {
      min-height: 100dvh;
      display: grid;
      align-content: center;
      justify-items: center;
      gap: 1rem;
      padding: 2rem;
      text-align: center;
      color: #141414;
      background: #f0f0f0;
    }
    .not-found__code { color: #c90008; font-size: 4rem; font-weight: 700; margin: 0; }
    h1, p { margin: 0; }
    a { color: inherit; text-decoration: underline; }
  `,
})
export class NotFoundPageComponent {
  constructor() {
    const meta = inject(Meta);
    const previous = meta.getTag('name="robots"')?.content;
    meta.updateTag({ name: 'robots', content: 'noindex, follow' });
    inject(DestroyRef).onDestroy(() => {
      if (previous === undefined) meta.removeTag('name="robots"');
      else meta.updateTag({ name: 'robots', content: previous });
    });
  }
}
