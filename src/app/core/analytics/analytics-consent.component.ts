import { Component, afterNextRender, inject, signal } from '@angular/core';
import { AnalyticsService } from './analytics.service';

@Component({
  selector: 'app-analytics-consent',
  template: `
    @if (analytics.available()) {
      @if (analytics.choice() === null || open()) {
        <aside class="notice" [attr.dir]="analytics.arabic() ? 'rtl' : 'ltr'" aria-labelledby="analytics-heading">
          <h2 id="analytics-heading">{{ pick('Optional analytics', 'تحليلات اختيارية') }}</h2>
          <p>{{ pick('Allow Google Analytics to help us understand visits and improve our shop? You can change your choice at any time.', 'هل تسمح بتحليلات Google لمساعدتنا في فهم الزيارات وتحسين متجرنا؟ يمكنك تغيير اختيارك في أي وقت.') }}
            <a href="/privacy-policy">{{ pick('Privacy policy', 'سياسة الخصوصية (بالإنجليزية)') }}</a>
          </p>
          <div class="actions">
            <button type="button" (click)="choose('denied')">{{ pick('Decline', 'رفض') }}</button>
            <button type="button" (click)="choose('granted')">{{ pick('Allow analytics', 'السماح بالتحليلات') }}</button>
          </div>
        </aside>
      } @else {
        <button type="button" class="settings" (click)="open.set(true)">{{ pick('Analytics settings', 'إعدادات التحليلات') }}</button>
      }
    }
  `,
  styles: [`
    :host { font-family: system-ui, sans-serif; color: #fff; }
    .notice { position: fixed; inset-inline-start: 1rem; bottom: max(1rem, env(safe-area-inset-bottom)); z-index: 10000; width: min(25rem, calc(100vw - 2rem)); box-sizing: border-box; background: #171717; color: #fff; border: 1px solid #666; padding: 1rem; border-radius: .5rem; box-shadow: 0 8px 32px #0006; }
    h2 { font-size: 1.1rem; margin: 0 0 .5rem; } p { font-size: .9rem; line-height: 1.5; margin: 0 0 .8rem; }
    a { color: inherit; text-decoration: underline; }
    .actions { display: flex; flex-wrap: wrap; gap: .5rem; }
    button { font: inherit; cursor: pointer; color: #fff; background: #303030; border: 1px solid #aaa; border-radius: .25rem; padding: .6rem .8rem; }
    button:focus-visible, a:focus-visible { outline: 2px solid #fff; outline-offset: 3px; }
    .settings { position: fixed; inset-inline-start: .5rem; bottom: max(.5rem, env(safe-area-inset-bottom)); z-index: 9999; font-size: .72rem; padding: .3rem .5rem; }
  `],
})
export class AnalyticsConsentComponent {
  protected readonly analytics = inject(AnalyticsService);
  protected readonly open = signal(false);
  constructor() { afterNextRender(() => this.analytics.initialize()); }
  protected pick(en: string, ar: string): string { return this.analytics.arabic() ? ar : en; }
  protected choose(choice: 'granted' | 'denied'): void {
    this.analytics.choose(choice);
    this.open.set(false);
  }
}
