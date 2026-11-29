import { HttpErrorResponse } from '@angular/common/http';
import { Component, input, output } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { of, throwError } from 'rxjs';
import { GeoPoint } from '../../../core/models/company.model';
import { GeocodingService } from '../../../core/services/geocoding.service';
import { NotificationService } from '../../../core/services/notification.service';
import { LocationPicker } from '../../../shared/components/map/location-picker';
import { CompanyService } from '../company.service';
import { EstablishmentFormPage } from './establishment-form.page';

/** Substitui o mapa Leaflet (que depende de APIs de navegador ausentes no jsdom). */
@Component({ selector: 'va-location-picker', template: '' })
class LocationPickerStub {
  readonly position = input<GeoPoint | null>(null);
  readonly ariaLabel = input('');
  readonly positionChange = output<GeoPoint>();
}

describe('EstablishmentFormPage', () => {
  let fixture: ComponentFixture<EstablishmentFormPage>;
  let companies: { createEstablishment: ReturnType<typeof vi.fn>; getEstablishments: ReturnType<typeof vi.fn> };
  let geocoding: { locateAddress: ReturnType<typeof vi.fn> };

  beforeEach(async () => {
    companies = { createEstablishment: vi.fn(), getEstablishments: vi.fn() };
    geocoding = { locateAddress: vi.fn() };
    await TestBed.configureTestingModule({
      imports: [EstablishmentFormPage],
      providers: [
        provideRouter([]),
        { provide: CompanyService, useValue: companies },
        { provide: GeocodingService, useValue: geocoding },
        { provide: NotificationService, useValue: { success: vi.fn(), error: vi.fn() } },
      ],
    })
      .overrideComponent(EstablishmentFormPage, { remove: { imports: [LocationPicker] }, add: { imports: [LocationPickerStub] } })
      .compileComponents();
    vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);
    fixture = TestBed.createComponent(EstablishmentFormPage);
    await fixture.whenStable();
  });

  const el = () => fixture.nativeElement as HTMLElement;
  const type = (name: string, value: string) => {
    const input = el().querySelector<HTMLInputElement>(`input[formcontrolname=${name}]`)!;
    input.value = value;
    input.dispatchEvent(new Event('input'));
  };
  const fillAddress = () => {
    type('name', 'Loja Centro');
    type('zipCode', '88010-001');
    type('street', 'Rua Felipe Schmidt');
    type('number', '300');
    type('neighborhood', 'Centro');
    type('city', 'Florianópolis');
  };
  const button = (text: string) =>
    [...el().querySelectorAll<HTMLButtonElement>('button')].find((b) => b.textContent?.includes(text))!;
  const picker = () => fixture.debugElement.query((d) => d.componentInstance instanceof LocationPickerStub).componentInstance as LocationPickerStub;

  it('does not save without a confirmed location', async () => {
    fillAddress();

    el().querySelector('form')!.dispatchEvent(new Event('submit'));
    await fixture.whenStable();

    expect(companies.createEstablishment).not.toHaveBeenCalled();
    expect(el().textContent).toContain('Confirme a localização no mapa');
  });

  it('locates the address through the API and saves with the confirmed coordinates', async () => {
    geocoding.locateAddress.mockReturnValue(of({ latitude: -27.5966, longitude: -48.5499, displayName: 'Centro' }));
    companies.createEstablishment.mockReturnValue(of({ id: 1 }));
    fillAddress();

    button('Localizar endereço').click();
    await fixture.whenStable();
    expect(geocoding.locateAddress).toHaveBeenCalledWith(
      expect.objectContaining({ street: 'Rua Felipe Schmidt', number: '300', city: 'Florianópolis', state: 'SC' }),
    );
    expect(picker().position()).toEqual({ latitude: -27.5966, longitude: -48.5499 });

    el().querySelector('form')!.dispatchEvent(new Event('submit'));
    await fixture.whenStable();

    expect(companies.createEstablishment).toHaveBeenCalledWith(
      expect.objectContaining({ name: 'Loja Centro', zipCode: '88010-001', latitude: -27.5966, longitude: -48.5499, complement: null }),
    );
  });

  it('uses the point chosen manually on the map when the address is not found', async () => {
    geocoding.locateAddress.mockReturnValue(throwError(() => new HttpErrorResponse({ status: 404, error: { detail: 'Endereço não localizado.' } })));
    companies.createEstablishment.mockReturnValue(of({ id: 1 }));
    fillAddress();

    button('Localizar endereço').click();
    await fixture.whenStable();
    expect(el().textContent).toContain('Endereço não localizado.');

    picker().positionChange.emit({ latitude: -27.6, longitude: -48.52 });
    el().querySelector('form')!.dispatchEvent(new Event('submit'));
    await fixture.whenStable();

    expect(companies.createEstablishment).toHaveBeenCalledWith(expect.objectContaining({ latitude: -27.6, longitude: -48.52 }));
  });

  it('validates the zip code format', async () => {
    type('zipCode', '123');
    el().querySelector('form')!.dispatchEvent(new Event('submit'));
    await fixture.whenStable();

    expect(el().textContent).toContain('Informe um CEP com 8 dígitos.');
  });
});
