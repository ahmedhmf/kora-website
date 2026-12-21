import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { AnalyticsConsentComponent } from './core/analytics/analytics-consent.component';
import { CanonicalUrlService } from './core/seo/canonical-url.service';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [RouterOutlet, AnalyticsConsentComponent],
  templateUrl: './app.html',
  styleUrl: './app.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class App {
  constructor() {
    // Start listening before initial navigation (including prerendering).
    inject(CanonicalUrlService);
  }
}
