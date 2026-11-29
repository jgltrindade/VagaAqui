import { ChangeDetectionStrategy, Component, OnInit, inject, input, signal } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatSelectModule } from '@angular/material/select';
import { Router, RouterLink } from '@angular/router';
import { finalize } from 'rxjs';
import { applyServerErrors, parseApiError } from '../../../core/http/api-error';
import { EstablishmentRequest, GeoPoint } from '../../../core/models/company.model';
import { BRAZILIAN_STATES } from '../../../core/models/labels';
import { GeocodingService } from '../../../core/services/geocoding.service';
import { NotificationService } from '../../../core/services/notification.service';
import { LocationPicker } from '../../../shared/components/map/location-picker';
import { controlErrorMessage } from '../../../shared/forms/form-errors';
import { CompanyService } from '../company.service';

type Field = 'name' | 'zipCode' | 'street' | 'number' | 'complement' | 'neighborhood' | 'city' | 'state';

/**
 * Cadastro/edição de estabelecimento. A localização é obrigatória: a empresa localiza o endereço
 * (geocodificação pela API) e confirma ou ajusta o ponto no mapa antes de salvar.
 */
@Component({
  selector: 'va-establishment-form-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    ReactiveFormsModule,
    RouterLink,
    MatButtonModule,
    MatFormFieldModule,
    MatIconModule,
    MatInputModule,
    MatProgressSpinnerModule,
    MatSelectModule,
    LocationPicker,
  ],
  template: `
    <a class="back-link" routerLink="/empresa/estabelecimentos"><mat-icon>arrow_back</mat-icon> Estabelecimentos</a>
    <header class="page__header">
      <div>
        <h1>{{ id() ? 'Editar estabelecimento' : 'Novo estabelecimento' }}</h1>
        <p>Informe o endereço da unidade e confirme a localização no mapa.</p>
      </div>
    </header>

    @if (loading()) {
      <div class="state" role="status"><mat-progress-spinner mode="indeterminate" diameter="40" /> Carregando…</div>
    } @else {
      @if (errorMessage(); as message) {
        <div class="alert alert--error" role="alert"><mat-icon>error</mat-icon><span>{{ message }}</span></div>
      }

      <form [formGroup]="form" (ngSubmit)="save()" novalidate>
        <section class="panel">
          <h2><mat-icon>badge</mat-icon> Identificação</h2>
          <p class="panel__hint">Um nome para você reconhecer a unidade (ex.: "Loja Centro").</p>
          <mat-form-field appearance="outline">
            <mat-label>Nome da unidade</mat-label>
            <input matInput formControlName="name" maxlength="150" />
            <mat-error>{{ error('name') }}</mat-error>
          </mat-form-field>
        </section>

        <section class="panel">
          <h2><mat-icon>home_pin</mat-icon> Endereço</h2>
          <p class="panel__hint">Usado para localizar a unidade no mapa e exibido nas vagas.</p>
          <div class="form-grid">
            <mat-form-field appearance="outline" class="span-4">
              <mat-label>CEP</mat-label>
              <input matInput formControlName="zipCode" inputmode="numeric" maxlength="9" placeholder="00000-000" />
              <mat-error>{{ error('zipCode') }}</mat-error>
            </mat-form-field>
            <mat-form-field appearance="outline" class="span-8">
              <mat-label>Logradouro</mat-label>
              <input matInput formControlName="street" maxlength="150" placeholder="Rua, avenida…" />
              <mat-error>{{ error('street') }}</mat-error>
            </mat-form-field>
            <mat-form-field appearance="outline" class="span-3">
              <mat-label>Número</mat-label>
              <input matInput formControlName="number" maxlength="20" />
              <mat-error>{{ error('number') }}</mat-error>
            </mat-form-field>
            <mat-form-field appearance="outline" class="span-4">
              <mat-label>Complemento</mat-label>
              <input matInput formControlName="complement" maxlength="100" />
            </mat-form-field>
            <mat-form-field appearance="outline" class="span-4">
              <mat-label>Bairro</mat-label>
              <input matInput formControlName="neighborhood" maxlength="100" />
              <mat-error>{{ error('neighborhood') }}</mat-error>
            </mat-form-field>
            <mat-form-field appearance="outline" class="span-8">
              <mat-label>Cidade</mat-label>
              <input matInput formControlName="city" maxlength="100" />
              <mat-error>{{ error('city') }}</mat-error>
            </mat-form-field>
            <mat-form-field appearance="outline" class="span-4">
              <mat-label>Estado</mat-label>
              <mat-select formControlName="state">
                @for (uf of states; track uf) {
                  <mat-option [value]="uf">{{ uf }}</mat-option>
                }
              </mat-select>
              <mat-error>{{ error('state') }}</mat-error>
            </mat-form-field>
          </div>
        </section>

        <section class="panel">
          <h2><mat-icon>map</mat-icon> Localização no mapa</h2>
          <p class="panel__hint">
            Localize o endereço e confira o marcador. Se precisar, clique no mapa ou arraste o marcador até a entrada da unidade.
          </p>

          <div class="locate">
            <button mat-stroked-button type="button" (click)="locate()" [disabled]="locating()">
              @if (locating()) {
                <mat-progress-spinner mode="indeterminate" diameter="18" />
              } @else {
                <mat-icon>travel_explore</mat-icon>
              }
              Localizar endereço no mapa
            </button>
            @if (locateMessage(); as message) {
              <span class="locate__message" [class.locate__message--warn]="locateFailed()" role="status">{{ message }}</span>
            }
          </div>

          <va-location-picker
            [position]="position()"
            (positionChange)="onPositionChange($event)"
            ariaLabel="Mapa do estabelecimento: clique para marcar o local"
          />
          @if (position(); as p) {
            <p class="coords">Coordenadas: {{ p.latitude.toFixed(6) }}, {{ p.longitude.toFixed(6) }}</p>
          } @else if (submitted()) {
            <p class="coords coords--error" role="alert">Confirme a localização no mapa antes de salvar.</p>
          }
        </section>

        <div class="form-actions">
          <a mat-button routerLink="/empresa/estabelecimentos">Cancelar</a>
          <button mat-flat-button type="submit" [disabled]="saving()">
            @if (saving()) {
              <mat-progress-spinner mode="indeterminate" diameter="18" />
            }
            Salvar estabelecimento
          </button>
        </div>
      </form>
    }
  `,
  styleUrl: '../../../shared/styles/page.scss',
  styles: `
    .locate { display: flex; flex-wrap: wrap; align-items: center; gap: 12px; margin-bottom: 16px; }
    .locate mat-progress-spinner { display: inline-block; margin-right: 6px; }
    .locate__message { font: var(--mat-sys-body-medium); color: var(--va-success); }
    .locate__message--warn { color: var(--va-warning); }
    .coords { margin: 8px 0 0; font: var(--mat-sys-body-small); color: var(--mat-sys-on-surface-variant); }
    .coords--error { color: var(--mat-sys-error); font-weight: 600; }
  `,
})
export class EstablishmentFormPage implements OnInit {
  private readonly companies = inject(CompanyService);
  private readonly geocoding = inject(GeocodingService);
  private readonly router = inject(Router);
  private readonly notifications = inject(NotificationService);

  /** Id na rota de edição (`:id/editar`). */
  readonly id = input<string>();

  protected readonly states = BRAZILIAN_STATES;
  protected readonly form = inject(NonNullableFormBuilder).group({
    name: ['', [Validators.required, Validators.maxLength(150)]],
    zipCode: ['', [Validators.required, Validators.pattern(/^\d{5}-?\d{3}$/)]],
    street: ['', [Validators.required, Validators.maxLength(150)]],
    number: ['', [Validators.required, Validators.maxLength(20)]],
    complement: [''],
    neighborhood: ['', [Validators.required, Validators.maxLength(100)]],
    city: ['', [Validators.required, Validators.maxLength(100)]],
    state: ['SC', Validators.required],
  });

  protected readonly position = signal<GeoPoint | null>(null);
  protected readonly loading = signal(false);
  protected readonly saving = signal(false);
  protected readonly locating = signal(false);
  protected readonly submitted = signal(false);
  protected readonly locateMessage = signal<string | null>(null);
  protected readonly locateFailed = signal(false);
  protected readonly errorMessage = signal<string | null>(null);

  ngOnInit(): void {
    const id = Number(this.id());
    if (!id) {
      return;
    }
    this.loading.set(true);
    this.companies
      .getEstablishments()
      .pipe(finalize(() => this.loading.set(false)))
      .subscribe({
        next: (list) => {
          const establishment = list.find((e) => e.id === id);
          if (!establishment) {
            this.notifications.error('Estabelecimento não encontrado.');
            void this.router.navigateByUrl('/empresa/estabelecimentos');
            return;
          }
          this.form.patchValue({ ...establishment, complement: establishment.complement ?? '' });
          this.position.set({ latitude: establishment.latitude, longitude: establishment.longitude });
        },
        error: (error: unknown) => this.errorMessage.set(parseApiError(error).message),
      });
  }

  protected error(field: Field): string | null {
    const control = this.form.controls[field];
    if (field === 'zipCode' && control.hasError('pattern')) {
      return 'Informe um CEP com 8 dígitos.';
    }
    return controlErrorMessage(control);
  }

  protected onPositionChange(point: GeoPoint): void {
    this.position.set(point);
    this.locateFailed.set(false);
    this.locateMessage.set('Local marcado manualmente.');
  }

  protected locate(): void {
    const { street, number, neighborhood, city, state, zipCode } = this.form.getRawValue();
    if (!street.trim() || !city.trim() || !state) {
      this.form.controls.street.markAsTouched();
      this.form.controls.city.markAsTouched();
      this.locateFailed.set(true);
      this.locateMessage.set('Preencha ao menos logradouro, cidade e estado.');
      return;
    }

    this.locating.set(true);
    this.geocoding
      .locateAddress({ street, number: number || null, neighborhood: neighborhood || null, city, state, zipCode: zipCode || null })
      .pipe(finalize(() => this.locating.set(false)))
      .subscribe({
        next: (result) => {
          this.position.set({ latitude: result.latitude, longitude: result.longitude });
          this.locateFailed.set(false);
          this.locateMessage.set('Endereço localizado. Confira se o marcador está no lugar certo.');
        },
        error: (error: unknown) => {
          this.locateFailed.set(true);
          this.locateMessage.set(
            parseApiError(error, 'Não encontramos este endereço. Clique no mapa para marcar o local.').message,
          );
        },
      });
  }

  protected save(): void {
    this.submitted.set(true);
    const position = this.position();
    if (this.form.invalid || !position || this.saving()) {
      this.form.markAllAsTouched();
      return;
    }

    const value = this.form.getRawValue();
    const request: EstablishmentRequest = { ...value, complement: value.complement || null, ...position };
    const id = Number(this.id());
    const save$ = id ? this.companies.updateEstablishment(id, request) : this.companies.createEstablishment(request);

    this.saving.set(true);
    this.errorMessage.set(null);
    save$.pipe(finalize(() => this.saving.set(false))).subscribe({
      next: () => {
        this.notifications.success(id ? 'Estabelecimento atualizado.' : 'Estabelecimento cadastrado.');
        void this.router.navigateByUrl('/empresa/estabelecimentos');
      },
      error: (error: unknown) => {
        const apiError = parseApiError(error);
        const unmatched = applyServerErrors(this.form, apiError.fieldErrors);
        this.errorMessage.set(unmatched.length ? unmatched.join(' ') : apiError.message);
      },
    });
  }
}
