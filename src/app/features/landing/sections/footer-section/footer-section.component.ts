import { AnalyticsService } from '../../../../core/analytics/analytics.service';
import { TranslocoPipe } from '@jsverse/transloco';
import { afterNextRender, ChangeDetectionStrategy, Component, DestroyRef, ElementRef, inject, input, signal } from '@angular/core';

interface TurnstileApi {
  render(container: HTMLElement, options: { sitekey: string; callback: (token: string) => void; 'expired-callback': () => void; 'error-callback': () => void }): string;
  reset(widgetId: string): void;
  remove(widgetId: string): void;
}

@Component({
  selector: 'app-footer-section',
  standalone: true,
  imports: [TranslocoPipe],
  templateUrl: './footer-section.component.html',
  styleUrl: './footer-section.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class FooterSectionComponent {
  private readonly analytics = inject(AnalyticsService);
  private readonly host = inject(ElementRef<HTMLElement>);
  private readonly destroyRef = inject(DestroyRef);
  private readonly verificationAbort = new AbortController();
  private verificationStarted = false;
  private verificationObserver?: IntersectionObserver;
  private destroyed = false;
  private turnstileWidgetId = '';
  private newsletterWidgetId = '';
  private turnstileApi?: TurnstileApi;
  readonly isActive = input(false);
  readonly progress = input(0);
  protected readonly name = signal('');
  protected readonly email = signal('');
  protected readonly contactMessage = signal('');
  protected readonly status = signal('');
  protected readonly contactSending = signal(false);
  protected readonly turnstileToken = signal('');
  protected readonly newsletterToken = signal('');
  protected readonly verificationStatus = signal('footer.status.loading');
  protected readonly newsletterVerificationStatus = signal('footer.status.loading');
  protected readonly honeypot = signal('');
  protected readonly newsletterHoneypot = signal('');
  protected readonly newsletterSending = signal(false);
  protected readonly newsletterEmail = signal('');
  protected readonly consented = signal(false);
  protected readonly newsletterStatus = signal('');

  constructor() {
    afterNextRender(() => {
      if (new URLSearchParams(window.location.search).get('newsletter') === 'confirmed') {
        this.newsletterStatus.set('footer.status.confirmed');
      }
      this.observeVerification();
    });
    this.destroyRef.onDestroy(() => {
      this.destroyed = true;
      this.verificationAbort.abort();
      this.verificationObserver?.disconnect();
      if (this.turnstileWidgetId) this.turnstileApi?.remove(this.turnstileWidgetId);
      if (this.newsletterWidgetId) this.turnstileApi?.remove(this.newsletterWidgetId);
    });
  }

  private observeVerification(): void {
    const footer = this.host.nativeElement.querySelector('footer');
    if (!footer || typeof IntersectionObserver === 'undefined') {
      this.startVerification();
      return;
    }
    // The landing scrolls in its own viewport, not on the document. Start one
    // chapter ahead; direct fragment navigation and keyboard focus also work.
    this.verificationObserver = new IntersectionObserver((entries) => {
      if (entries.some((entry) => entry.isIntersecting)) this.startVerification();
    }, {
      root: footer.closest('.landing-shell__viewport'),
      rootMargin: '100% 0px',
    });
    this.verificationObserver.observe(footer);
  }

  protected startVerification(): void {
    if (this.verificationStarted || this.destroyed) return;
    this.verificationStarted = true;
    this.verificationObserver?.disconnect();
    void this.initializeTurnstile();
  }

  private async initializeTurnstile(): Promise<void> {
    try {
      const response = await fetch('/turnstile-sitekey.php', { cache: 'no-store', signal: this.verificationAbort.signal });
      if (!response.ok) throw new Error('Turnstile not configured');
      const config = await response.json() as { siteKey?: string };
      if (!config.siteKey) throw new Error('Turnstile not configured');

      if (this.destroyed) return;
      const browser = window as Window & { turnstile?: TurnstileApi };
      const url = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
      if (!browser.turnstile && !document.querySelector('script[src="' + url + '"]')) {
        const script = document.createElement('script');
        script.src = url;
        script.async = true;
        script.addEventListener('error', () => script.remove(), { once: true });
        document.head.appendChild(script);
      }
      const deadline = Date.now() + 12000;
      while (!browser.turnstile && !this.destroyed && Date.now() < deadline) {
        await new Promise((resolve) => setTimeout(resolve, 100));
      }
      if (this.destroyed) return;
      const api = browser.turnstile;
      const container = this.host.nativeElement.querySelector('#kora-contact-turnstile') as HTMLElement | null;
      if (!api || !container) throw new Error('Turnstile unavailable');
      this.turnstileApi = api;
      this.turnstileWidgetId = api.render(container, {
        sitekey: config.siteKey,
        callback: token => { this.turnstileToken.set(token); this.verificationStatus.set(''); },
        'expired-callback': () => { this.turnstileToken.set(''); this.verificationStatus.set('footer.status.expired'); },
        'error-callback': () => { this.turnstileToken.set(''); this.verificationStatus.set('footer.status.failed'); },
      });
      this.verificationStatus.set('');
      const newsletterContainer = this.host.nativeElement.querySelector('#kora-newsletter-turnstile') as HTMLElement | null;
      if (newsletterContainer) {
        this.newsletterWidgetId = api.render(newsletterContainer, {
          sitekey: config.siteKey,
          callback: token => { this.newsletterToken.set(token); this.newsletterVerificationStatus.set(''); },
          'expired-callback': () => { this.newsletterToken.set(''); this.newsletterVerificationStatus.set('footer.status.expired'); },
          'error-callback': () => { this.newsletterToken.set(''); this.newsletterVerificationStatus.set('footer.status.failed'); },
        });
        this.newsletterVerificationStatus.set('');
      }
    } catch {
      if (this.destroyed) return;
      this.verificationStatus.set('footer.status.unavailableContact');
      this.newsletterVerificationStatus.set('footer.status.unavailableNewsletter');
    }
  }

  protected onHoneypotInput(event: Event): void {
    this.honeypot.set((event.target as HTMLInputElement).value);
  }

  protected onNewsletterHoneypotInput(event: Event): void {
    this.newsletterHoneypot.set((event.target as HTMLInputElement).value);
  }

  protected onNewsletterEmailInput(event: Event): void {
    this.newsletterEmail.set((event.target as HTMLInputElement).value);
    this.newsletterStatus.set('');
  }

  protected onConsentChange(event: Event): void {
    this.consented.set((event.target as HTMLInputElement).checked);
    this.newsletterStatus.set('');
  }

  protected async onSubscribe(event: Event): Promise<void> {
    event.preventDefault();
    if (this.newsletterSending()) return;
    if (!this.consented() || !this.newsletterEmail().trim() || !this.newsletterToken()) {
      this.newsletterStatus.set('footer.status.accept');
      return;
    }
    this.newsletterSending.set(true);
    this.newsletterStatus.set('footer.status.confirmSending');
    try {
      const response = await fetch('/subscribe.php', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: this.newsletterEmail().trim(),
          consent: this.consented(),
          website: this.newsletterHoneypot(),
          turnstileToken: this.newsletterToken(),
        }),
      });
      if (!response.ok) throw new Error('Subscription unavailable');
      this.newsletterEmail.set('');
      this.consented.set(false);
      this.newsletterStatus.set('footer.status.confirmInbox');
      this.analytics.lead('newsletter_request');
    } catch {
      this.newsletterStatus.set('footer.status.subscribeFailed');
    } finally {
      this.newsletterToken.set('');
      if (this.newsletterWidgetId) this.turnstileApi?.reset(this.newsletterWidgetId);
      this.newsletterSending.set(false);
    }
  }

  protected onFieldInput(event: Event, field: 'name' | 'email' | 'message'): void {
    const value = (event.target as HTMLInputElement | HTMLTextAreaElement).value;
    if (field === 'name') this.name.set(value);
    if (field === 'email') this.email.set(value);
    if (field === 'message') this.contactMessage.set(value);
    this.status.set('');
  }

  protected async onContact(event: Event): Promise<void> {
    event.preventDefault();
    if (this.contactSending()) return;
    if (!this.turnstileToken()) {
      this.status.set('footer.status.verify');
      return;
    }
    this.contactSending.set(true);
    this.status.set('footer.status.contactSending');
    try {
      const response = await fetch('/contact.php', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: this.name().trim(),
          email: this.email().trim(),
          message: this.contactMessage().trim(),
          website: this.honeypot(),
          turnstileToken: this.turnstileToken(),
        }),
      });
      if (!response.ok) throw new Error('Unable to send');
      this.name.set('');
      this.email.set('');
      this.contactMessage.set('');
      this.status.set('footer.status.contactSent');
      this.analytics.lead('generate_lead');
    } catch {
      this.status.set('footer.status.contactFailed');
    } finally {
      this.turnstileToken.set('');
      if (this.turnstileWidgetId) this.turnstileApi?.reset(this.turnstileWidgetId);
      this.contactSending.set(false);
    }
  }
}
