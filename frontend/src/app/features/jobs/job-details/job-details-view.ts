import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { RouterLink } from '@angular/router';
import { JobDetails } from '../../../core/models/job.model';
import { CONTRACT_TYPE_LABELS, EXPERIENCE_LEVEL_LABELS } from '../../../core/models/labels';
import { JobStatusChip } from '../../../shared/components/job-status-chip/job-status-chip';
import { LocationPicker } from '../../../shared/components/map/location-picker';
import { RelativeDatePipe, SalaryPipe } from '../../../shared/pipes/format.pipes';
import { CompanyService } from '../../company/company.service';
import { ApplyPanel } from './apply-panel';

/**
 * Conteúdo dos detalhes de uma vaga. Usado na página `/vagas/:id` (duas colunas) e no painel
 * da busca por mapa (`compact`: uma coluna, sem mini-mapa, pois o mapa principal está ao lado).
 */
@Component({
  selector: 'va-job-details-view',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [DatePipe, RouterLink, MatButtonModule, MatIconModule, JobStatusChip, LocationPicker, SalaryPipe, RelativeDatePipe, ApplyPanel],
  host: { '[class.is-compact]': 'compact()' },
  template: `
    @let j = job();
    @if (j.status !== 'Published' || j.isExpired) {
      <div class="alert alert--warning" role="status">
        <mat-icon>visibility</mat-icon>
        <span>Pré-visualização: esta vaga não está visível ao público.</span>
        <va-job-status-chip [status]="j.status" [expired]="j.isExpired" />
      </div>
    }

    <div class="layout">
      <article class="main">
        <header class="hero">
          <div class="hero__logo" aria-hidden="true">
            @if (j.company.hasLogo) {
              <img [src]="logoUrl()" alt="" />
            } @else {
              <mat-icon>{{ j.category.icon }}</mat-icon>
            }
          </div>
          <div>
            <p class="hero__category">{{ j.category.name }}</p>
            <h1 [id]="headingId()">{{ j.title }}</h1>
            <p class="hero__company">{{ j.company.tradeName }}</p>
          </div>
        </header>

        <ul class="facts" aria-label="Resumo da vaga">
          <li><mat-icon>payments</mat-icon><span>{{ j.salaryMin | salary: j.salaryMax }}</span></li>
          <li><mat-icon>handshake</mat-icon><span>{{ contract() }}</span></li>
          <li><mat-icon>trending_up</mat-icon><span>{{ level() }}</span></li>
          <li><mat-icon>schedule</mat-icon><span>{{ j.workSchedule }}</span></li>
          <li><mat-icon>location_on</mat-icon><span>Presencial · {{ j.establishment.neighborhood }}, {{ j.establishment.city }}</span></li>
          <li><mat-icon>event</mat-icon><span>Candidaturas até {{ j.applicationDeadline | date: 'dd/MM/yyyy' }}</span></li>
        </ul>

        @if (compact()) {
          <va-apply-panel [job]="j" />
        }

        <section>
          <h2>Sobre a vaga</h2>
          <p class="text">{{ j.description }}</p>
        </section>
        <section>
          <h2>Responsabilidades</h2>
          <p class="text">{{ j.responsibilities }}</p>
        </section>
        <section>
          <h2>Requisitos</h2>
          <p class="text">{{ j.requirements }}</p>
        </section>
        @if (j.desirableRequirements) {
          <section>
            <h2>Diferenciais</h2>
            <p class="text">{{ j.desirableRequirements }}</p>
          </section>
        }
        @if (j.benefits) {
          <section>
            <h2>Benefícios</h2>
            <p class="text">{{ j.benefits }}</p>
          </section>
        }
        @if (j.publishedAt) {
          <p class="published">Publicada {{ j.publishedAt | relativeDate }}</p>
        }
      </article>

      <aside class="side">
        @if (!compact()) {
          <va-apply-panel [job]="j" />
        }

        <section class="panel">
          <h2><mat-icon>place</mat-icon> Local de trabalho</h2>
          <p class="address">
            {{ j.establishment.street }}, {{ j.establishment.number }}{{ j.establishment.complement ? ' — ' + j.establishment.complement : '' }}<br />
            {{ j.establishment.neighborhood }} · {{ j.establishment.city }} - {{ j.establishment.state }}
          </p>
          @if (!compact()) {
            <va-location-picker
              class="mini-map"
              [position]="{ latitude: j.establishment.latitude, longitude: j.establishment.longitude }"
              [readonly]="true"
              ariaLabel="Mapa com o local de trabalho"
            />
            <a mat-button [routerLink]="['/mapa']" [queryParams]="nearbyParams()">
              <mat-icon>travel_explore</mat-icon> Ver vagas próximas a este local
            </a>
          }
        </section>

        <section class="panel">
          <h2><mat-icon>domain</mat-icon> Sobre a empresa</h2>
          <p class="company-name">{{ j.company.tradeName }}</p>
          @if (j.company.description) {
            <p class="text">{{ j.company.description }}</p>
          }
          @if (j.company.website) {
            <a [href]="j.company.website" target="_blank" rel="noopener noreferrer nofollow">
              <mat-icon inline>open_in_new</mat-icon> Site da empresa
            </a>
          }
        </section>
      </aside>
    </div>
  `,
  styleUrl: '../../../shared/styles/page.scss',
  styles: `
    .layout { display: grid; grid-template-columns: minmax(0, 1fr) 360px; gap: 32px; align-items: start; }
    .hero { display: flex; gap: 16px; align-items: center; margin-bottom: 20px; }
    .hero__logo {
      display: grid; place-items: center; flex: none; width: 72px; height: 72px; overflow: hidden;
      border-radius: var(--va-radius-md); border: 1px solid var(--mat-sys-outline-variant);
      background: var(--va-brand-primary-soft); color: var(--va-brand-primary);
    }
    .hero__logo img { width: 100%; height: 100%; object-fit: contain; background: #fff; }
    .hero__logo mat-icon { width: 36px; height: 36px; font-size: 36px; }
    .hero h1 { margin: 2px 0; font-size: clamp(1.5rem, 3.5vw, 2.25rem); font-weight: 800; letter-spacing: -0.02em; line-height: 1.15; }
    .hero__category { margin: 0; color: var(--va-brand-primary); font: var(--mat-sys-label-large); text-transform: uppercase; letter-spacing: 0.06em; }
    .hero__company { margin: 0; color: var(--mat-sys-on-surface-variant); font: var(--mat-sys-title-medium); }
    .facts {
      display: grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap: 10px; margin: 0 0 28px; padding: 16px;
      list-style: none; border-radius: var(--va-radius-md); background: var(--mat-sys-surface-container-low);
    }
    .facts li { display: flex; align-items: center; gap: 8px; }
    .facts mat-icon { color: var(--va-brand-primary); }
    .main section h2 { margin: 24px 0 8px; font: var(--mat-sys-title-large); font-weight: 700; }
    .text { margin: 0; white-space: pre-line; line-height: 1.6; color: var(--mat-sys-on-surface); }
    .published { margin-top: 24px; color: var(--mat-sys-on-surface-variant); font: var(--mat-sys-body-small); }
    .side { display: grid; gap: 20px; position: sticky; top: calc(var(--va-header-height) + 16px); }
    .side .panel + .panel { margin-top: 0; }
    .address { margin: 4px 0 12px; color: var(--mat-sys-on-surface-variant); }
    .mini-map { --va-map-height: 200px; margin-bottom: 8px; }
    .company-name { margin: 4px 0; font-weight: 700; }
    .alert { align-items: center; }
    @media (max-width: 960px) {
      .layout { grid-template-columns: 1fr; }
      .side { position: static; }
    }

    /* Painel da busca por mapa: uma coluna, tipografia menor. */
    :host(.is-compact) .layout { grid-template-columns: 1fr; gap: 16px; }
    :host(.is-compact) .side { position: static; gap: 16px; }
    :host(.is-compact) .hero__logo { width: 56px; height: 56px; }
    :host(.is-compact) .hero h1 { font-size: 1.375rem; }
    :host(.is-compact) .facts { grid-template-columns: 1fr; margin-bottom: 16px; padding: 12px; }
    :host(.is-compact) .main section h2 { margin-top: 18px; font: var(--mat-sys-title-medium); font-weight: 700; }
  `,
})
export class JobDetailsView {
  private readonly companies = inject(CompanyService);

  readonly job = input.required<JobDetails>();
  readonly compact = input(false);
  /** Id do título, para o painel referenciar como rótulo acessível. */
  readonly headingId = input('job-title');

  protected readonly contract = computed(() => CONTRACT_TYPE_LABELS[this.job().contractType]);
  protected readonly level = computed(() => EXPERIENCE_LEVEL_LABELS[this.job().experienceLevel]);
  protected readonly logoUrl = computed(() => this.companies.logoUrl(this.job().company.id));
  protected readonly nearbyParams = computed(() => {
    const e = this.job().establishment;
    return { lat: e.latitude, lng: e.longitude, raio: 5, local: `${e.neighborhood}, ${e.city}` };
  });
}
