import { Component, input, output } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, Router, provideRouter } from '@angular/router';
import { of, throwError } from 'rxjs';
import { GeoPoint } from '../../core/models/company.model';
import { GeocodingService } from '../../core/services/geocoding.service';
import { GeolocationService } from '../../core/services/geolocation.service';
import { JobSearchService } from '../../core/services/job-search.service';
import { JobService } from '../../core/services/job.service';
import { MapSearchPage, distinctPlaces, shortLabel } from './map-search.page';
import { LocationGroup } from './map-search.store';
import { summary } from './map-search.store.spec';
import { JobPanel } from './job-panel/job-panel';
import { RadiusSlider } from './radius-slider/radius-slider';
import { ResultsMap } from './results-map/results-map';
import { stateFromParams, stateToParams } from './search-params';

/** Substitui o mapa Leaflet nos testes, expondo as entradas que ele receberia. */
@Component({ selector: 'va-results-map', template: '' })
class ResultsMapStub {
  readonly reference = input<unknown>(null);
  readonly radiusKm = input(0);
  readonly groups = input<LocationGroup[]>([]);
  readonly selectedJobId = input<number | null>(null);
  readonly selectionSource = input<string | null>(null);
  readonly searchVersion = input(0);
  readonly leftInset = input(0);
  readonly pointPick = output<GeoPoint>();
  readonly jobSelect = output<number>();
  readonly jobOpen = output<number>();
}

/** Substitui o painel da vaga (que carrega os detalhes pela API). */
@Component({ selector: 'va-job-panel', template: '' })
class JobPanelStub {
  readonly jobId = input.required<number>();
  readonly close = output<void>();
}

describe('MapSearchPage', () => {
  let fixture: ComponentFixture<MapSearchPage>;
  let api: { nearby: ReturnType<typeof vi.fn> };
  let geocoding: { search: ReturnType<typeof vi.fn> };
  let geolocation: { current: ReturnType<typeof vi.fn> };

  async function render(queryParams: Record<string, string> = {}) {
    api = { nearby: vi.fn().mockReturnValue(of({ items: [summary(1, 10, 0.4), summary(2, 20, 2.1), summary(3, 10, 0.4)], totalCount: 3, page: 1, pageSize: 20, totalPages: 1, hasNextPage: false })) };
    geocoding = { search: vi.fn() };
    geolocation = { current: vi.fn() };
    await TestBed.configureTestingModule({
      imports: [MapSearchPage],
      providers: [
        provideRouter([]),
        { provide: ActivatedRoute, useValue: { snapshot: { queryParams } } },
        { provide: JobSearchService, useValue: api },
        { provide: GeocodingService, useValue: geocoding },
        { provide: GeolocationService, useValue: geolocation },
        { provide: JobService, useValue: { getCategories: () => of([]) } },
      ],
    })
      .overrideComponent(MapSearchPage, { remove: { imports: [ResultsMap, JobPanel] }, add: { imports: [ResultsMapStub, JobPanelStub] } })
      .compileComponents();
    vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    fixture = TestBed.createComponent(MapSearchPage);
    await fixture.whenStable();
  }

  const el = () => fixture.nativeElement as HTMLElement;
  const map = () => fixture.debugElement.query((d) => d.componentInstance instanceof ResultsMapStub).componentInstance as ResultsMapStub;
  const panel = () => fixture.debugElement.query((d) => d.componentInstance instanceof JobPanelStub)?.componentInstance as JobPanelStub | undefined;
  const lastQueryParams = () => (vi.mocked(TestBed.inject(Router).navigate).mock.lastCall![1] as { queryParams: Record<string, unknown> }).queryParams;
  const cards = () => [...el().querySelectorAll<HTMLElement>('va-job-card')];
  const typeAddress = async (value: string) => {
    const input = el().querySelector<HTMLInputElement>('.address input')!;
    input.value = value;
    input.dispatchEvent(new Event('input'));
    el().querySelector<HTMLFormElement>('form.address')!.dispatchEvent(new Event('submit'));
    await fixture.whenStable();
  };

  it('shows instructions before a point is chosen', async () => {
    await render();
    expect(el().textContent).toContain('Onde você quer trabalhar?');
    expect(api.nearby).not.toHaveBeenCalled();
  });

  it('restores the search from the URL and renders the same results in list and map', async () => {
    await render({ lat: '-27.59', lng: '-48.54', raio: '10', local: 'Centro' });

    expect(api.nearby).toHaveBeenCalledWith(expect.objectContaining({ latitude: -27.59, longitude: -48.54 }), 10, expect.anything(), 1, 20);
    const listIds = cards().map((c) => Number(c.dataset['jobId']));
    const markerIds = map().groups().flatMap((g) => g.jobs.map((j) => j.id));
    expect(listIds).toEqual([1, 2, 3]);
    expect(markerIds.sort()).toEqual(listIds.sort());
    expect(map().radiusKm()).toBe(10);
    expect(el().textContent).toContain('3 vagas');
  });

  it('selecting a card highlights its marker and selecting a marker highlights the card', async () => {
    await render({ lat: '-27.59', lng: '-48.54' });

    cards()[1].querySelector('article')!.click();
    await fixture.whenStable();
    expect(map().selectedJobId()).toBe(2);
    expect(map().selectionSource()).toBe('list');

    map().jobSelect.emit(3);
    await fixture.whenStable();
    expect(cards()[2].classList).toContain('is-selected');
    expect(map().selectionSource()).toBe('map');
  });

  it('opens the job in the side panel from the card title without navigating', async () => {
    await render({ lat: '-27.59', lng: '-48.54' });

    const click = new MouseEvent('click', { bubbles: true, cancelable: true, button: 0 });
    cards()[1].querySelector('h3 a')!.dispatchEvent(click);
    await fixture.whenStable();

    expect(click.defaultPrevented).toBe(true);
    expect(panel()?.jobId()).toBe(2);
    expect(map().leftInset()).toBeGreaterThan(0);
    expect(map().selectedJobId()).toBe(2);
    expect(lastQueryParams()['vaga']).toBe(2);
  });

  it('keeps the regular link behavior for Ctrl+click on the card title', async () => {
    await render({ lat: '-27.59', lng: '-48.54' });

    const click = new MouseEvent('click', { bubbles: true, cancelable: true, button: 0, ctrlKey: true });
    cards()[0].querySelector('h3 a')!.dispatchEvent(click);
    await fixture.whenStable();

    expect(panel()).toBeUndefined();
  });

  it('opens the panel from a map popup and closes it returning focus to the card', async () => {
    await render({ lat: '-27.59', lng: '-48.54' });

    map().jobOpen.emit(3);
    await fixture.whenStable();
    expect(panel()?.jobId()).toBe(3);

    panel()!.close.emit();
    await fixture.whenStable();
    expect(panel()).toBeUndefined();
    expect(map().leftInset()).toBe(0);
    expect(document.activeElement).toBe(cards()[2].querySelector('h3 a'));
    expect(lastQueryParams()['vaga']).toBeNull();
  });

  it('restores the opened job from the URL', async () => {
    await render({ lat: '-27.59', lng: '-48.54', vaga: '2' });

    expect(panel()?.jobId()).toBe(2);
  });

  it('searches again when the radius slider changes', async () => {
    await render({ lat: '-27.59', lng: '-48.54', raio: '10' });

    const slider = fixture.debugElement.query((d) => d.componentInstance instanceof RadiusSlider).componentInstance as RadiusSlider;
    expect(slider.value()).toBe(10);
    slider.valueChange.emit(25);
    await fixture.whenStable();

    expect(api.nearby).toHaveBeenLastCalledWith(expect.anything(), 25, expect.anything(), 1, 20);
    expect(map().radiusKm()).toBe(25);
  });

  it('clicking the map sets a new reference point and searches again', async () => {
    await render();

    map().pointPick.emit({ latitude: -27.6, longitude: -48.52 });
    await fixture.whenStable();

    expect(api.nearby).toHaveBeenCalledWith(
      { latitude: -27.6, longitude: -48.52, label: 'Ponto selecionado no mapa' },
      5,
      expect.anything(),
      1,
      20,
    );
  });

  it('uses a single geocoding result directly and caches repeated addresses', async () => {
    await render();
    geocoding.search.mockReturnValue(of([{ displayName: 'Trindade', latitude: -27.6, longitude: -48.52, street: null, number: null, neighborhood: 'Trindade', city: 'Florianópolis', state: 'SC', zipCode: null }]));

    await typeAddress('Trindade, Florianópolis');
    await typeAddress('trindade, florianópolis');

    expect(geocoding.search).toHaveBeenCalledTimes(1);
    expect(api.nearby).toHaveBeenLastCalledWith(expect.objectContaining({ label: 'Trindade, Florianópolis - SC' }), 5, expect.anything(), 1, 20);
  });

  it('lets the user choose when the address is ambiguous', async () => {
    await render();
    geocoding.search.mockReturnValue(of([
      { displayName: 'Centro, Florianópolis', latitude: -27.59, longitude: -48.54, street: null, number: null, neighborhood: 'Centro', city: 'Florianópolis', state: 'SC', zipCode: null },
      { displayName: 'Centro, São José', latitude: -27.61, longitude: -48.63, street: null, number: null, neighborhood: 'Centro', city: 'São José', state: 'SC', zipCode: null },
    ]));

    await typeAddress('Centro');
    expect(api.nearby).not.toHaveBeenCalled();

    el().querySelectorAll<HTMLButtonElement>('.suggestions button')[1].click();
    await fixture.whenStable();
    expect(api.nearby).toHaveBeenCalledWith(expect.objectContaining({ latitude: -27.61, longitude: -48.63 }), 5, expect.anything(), 1, 20);
  });

  it('explains when location permission is denied', async () => {
    await render();
    geolocation.current.mockReturnValue(throwError(() => new Error('Você não autorizou o acesso à localização.')));

    [...el().querySelectorAll<HTMLButtonElement>('button')].find((b) => b.textContent?.includes('Usar minha localização'))!.click();
    await fixture.whenStable();

    expect(el().textContent).toContain('Você não autorizou o acesso à localização.');
    expect(api.nearby).not.toHaveBeenCalled();
  });

  it('suggests a larger radius when nothing is found', async () => {
    await render();
    api.nearby.mockReturnValue(of({ items: [], totalCount: 0, page: 1, pageSize: 20, totalPages: 0, hasNextPage: false }));

    map().pointPick.emit({ latitude: -27.6, longitude: -48.52 });
    await fixture.whenStable();
    expect(el().textContent).toContain('Nenhuma vaga em até 5 km');

    [...el().querySelectorAll<HTMLButtonElement>('button')].find((b) => b.textContent?.includes('Buscar em até 10 km'))!.click();
    await fixture.whenStable();
    expect(api.nearby).toHaveBeenLastCalledWith(expect.anything(), 10, expect.anything(), 1, 20);
  });
});

describe('search URL state', () => {
  it('round-trips point, radius and filters', () => {
    const params = stateToParams({
      reference: { latitude: -27.5, longitude: -48.5, label: 'Centro' },
      radiusKm: 15,
      filters: { contractTypes: ['Clt', 'Pj'], categoryId: 4, keyword: 'padaria' },
    });
    const state = stateFromParams(params);

    expect(state.reference).toEqual({ latitude: -27.5, longitude: -48.5, label: 'Centro' });
    expect(state.radiusKm).toBe(15);
    expect(state.filters).toEqual(expect.objectContaining({ contractTypes: ['Clt', 'Pj'], categoryId: 4, keyword: 'padaria' }));
  });

  it('ignores invalid radius, coordinates and enum values', () => {
    const state = stateFromParams({ lat: '200', lng: '-48', raio: '7', contrato: ['Clt', 'Hacker'] });

    expect(state.reference).toBeNull();
    expect(state.radiusKm).toBe(5);
    expect(state.filters.contractTypes).toEqual(['Clt']);
  });

  it('removes duplicated places returned by the geocoder', () => {
    const place = { displayName: 'Trindade, Florianópolis, SC', latitude: -27.6, longitude: -48.52, street: null, number: null, neighborhood: 'Trindade', city: 'Florianópolis', state: 'SC', zipCode: null };
    expect(distinctPlaces([place, { ...place, latitude: -27.601 }, { ...place, displayName: 'Trindade, Goiás' }])).toHaveLength(2);
  });

  it('builds a short label from geocoding results', () => {
    expect(shortLabel({ displayName: 'x', latitude: 0, longitude: 0, street: 'Rua A', number: null, neighborhood: 'Centro', city: 'Florianópolis', state: 'SC', zipCode: null }))
      .toBe('Rua A, Centro, Florianópolis - SC');
  });
});
