import { TranslocoPipe, TranslocoService } from '@jsverse/transloco';
import { RouterLink } from '@angular/router';
import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { ScrollStore } from '../../core/store/scroll.store';

@Component({
  selector: 'app-navbar',
  standalone: true,
  imports: [TranslocoPipe, RouterLink],
  templateUrl: './navbar.component.html',
  styleUrl: './navbar.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class NavbarComponent {
  protected readonly scrollStore = inject(ScrollStore);

  private readonly transloco = inject(TranslocoService);
  protected readonly isArabic = computed(() => this.transloco.activeLang() === 'ar');
  protected sectionFragment(): string | undefined {
    const section = this.scrollStore.sections()[this.scrollStore.activeSectionIndex()];
    return !section || section.id === 'hero' ? undefined : section.id === 'footer' ? 'contact' : section.id;
  }

  onLogoClick(): void {
    this.scrollStore.requestScrollToSection(0);
  }

}
