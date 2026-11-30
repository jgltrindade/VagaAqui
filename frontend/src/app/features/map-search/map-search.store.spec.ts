import { TestBed } from '@angular/core/testing';
import { HttpErrorResponse } from '@angular/common/http';
import { Subject, of, throwError } from 'rxjs';
import { PagedResult } from '../../core/models/job.model';
import { JobSummary } from '../../core/models/search.model';
import { JobSearchService } from '../../core/services/job-search.service';
import { MapSearchStore, PAGE_SIZE, groupByLocation } from './map-search.store';

export function summary(id: number, establishmentId: number, distanceKm: number | null = 1): JobSummary {
  return {
    id,
    title: `Vaga ${id}`,
    companyId: 1,
    companyName: 'Empresa',
    companyHasLogo: false,
    categoryId: 1,
    categoryName: 'Categoria',
    categoryIcon: 'work',
    contractType: 'Clt',
    experienceLevel: 'Junior',
    salaryMin: null,
    salaryMax: null,
    establishmentId,
    neighborhood: 'Centro',
    city: 'Florianópolis',
    state: 'SC',
    latitude: -27.59 + establishmentId / 1000,
    longitude: -48.54,
    publishedAt: new Date().toISOString(),
    applicationDeadline: '2030-01-01',
    distanceKm,
  };
}

const page = (items: JobSummary[], totalCount: number, pageNumber = 1): PagedResult<JobSummary> => ({
  items,
  totalCount,
  page: pageNumber,
  pageSize: PAGE_SIZE,
  totalPages: Math.ceil(totalCount / PAGE_SIZE),
  hasNextPage: pageNumber * PAGE_SIZE < totalCount,
});

const point = { latitude: -27.59, longitude: -48.54, label: 'Centro' };

describe('groupByLocation', () => {
  it('groups jobs of the same establishment keeping distance order', () => {
    const groups = groupByLocation([summary(1, 10, 0.5), summary(2, 20, 1), summary(3, 10, 0.5)]);

    expect(groups.map((g) => g.establishmentId)).toEqual([10, 20]);
    expect(groups[0].jobs.map((j) => j.id)).toEqual([1, 3]);
  });
});

describe('MapSearchStore', () => {
  let store: MapSearchStore;
  let api: { nearby: ReturnType<typeof vi.fn> };

  beforeEach(() => {
    api = { nearby: vi.fn() };
    TestBed.configureTestingModule({ providers: [MapSearchStore, { provide: JobSearchService, useValue: api }] });
    store = TestBed.inject(MapSearchStore);
  });

  it('does not search without a reference point', () => {
    store.setRadius(10);
    expect(api.nearby).not.toHaveBeenCalled();
  });

  it('searches when the point is set and keeps list and markers from the same results', () => {
    api.nearby.mockReturnValue(of(page([summary(1, 10), summary(2, 20), summary(3, 10)], 3)));

    store.setReference(point);

    expect(api.nearby).toHaveBeenCalledWith(point, 5, {}, 1, PAGE_SIZE);
    const listIds = store.items().map((j) => j.id);
    const markerIds = store.groups().flatMap((g) => g.jobs.map((j) => j.id));
    expect(markerIds.sort()).toEqual(listIds.sort());
    expect(store.groups()).toHaveLength(2);
    expect(store.hasMore()).toBe(false);
  });

  it('reuses radius and filters on every new search and resets selection', () => {
    api.nearby.mockReturnValue(of(page([summary(1, 10)], 1)));
    store.setReference(point);
    store.select(1, 'list');

    store.setFilters({ contractTypes: ['Pj'] });
    store.setRadius(25);

    expect(api.nearby).toHaveBeenLastCalledWith(point, 25, { contractTypes: ['Pj'] }, 1, PAGE_SIZE);
    expect(store.selectedJobId()).toBeNull();
    expect(store.searchVersion()).toBe(3);
  });

  it('appends the next page so the map also shows the new markers', () => {
    const first = Array.from({ length: PAGE_SIZE }, (_, i) => summary(i + 1, i + 1));
    api.nearby.mockReturnValueOnce(of(page(first, PAGE_SIZE + 1)));
    store.setReference(point);
    expect(store.hasMore()).toBe(true);

    api.nearby.mockReturnValueOnce(of(page([summary(99, 99, 4)], PAGE_SIZE + 1, 2)));
    store.loadMore();

    expect(api.nearby).toHaveBeenLastCalledWith(point, 5, {}, 2, PAGE_SIZE);
    expect(store.items()).toHaveLength(PAGE_SIZE + 1);
    expect(store.groups().some((g) => g.establishmentId === 99)).toBe(true);
    expect(store.hasMore()).toBe(false);
    expect(store.searchVersion()).toBe(1); // carregar mais não reenquadra o mapa
  });

  it('ignores results of a cancelled search (latest request wins)', () => {
    const slow = new Subject<PagedResult<JobSummary>>();
    api.nearby.mockReturnValueOnce(slow).mockReturnValueOnce(of(page([summary(2, 20)], 1)));

    store.setReference(point);
    store.setRadius(10);
    slow.next(page([summary(1, 10)], 1));

    expect(store.items().map((j) => j.id)).toEqual([2]);
  });

  it('exposes the API error and stops loading', () => {
    api.nearby.mockReturnValue(throwError(() => new HttpErrorResponse({ status: 400, error: { detail: 'Raio inválido.' } })));

    store.setReference(point);

    expect(store.loading()).toBe(false);
    expect(store.error()).toBe('Raio inválido.');
  });

  it('finds the marker group of a selected job', () => {
    api.nearby.mockReturnValue(of(page([summary(1, 10), summary(2, 10)], 2)));
    store.setReference(point);

    store.select(2, 'list');

    expect(store.groupOf(2)?.establishmentId).toBe(10);
    expect(store.selectionSource()).toBe('list');
  });

  it('highlights every job of a location chosen on the map, but only the clicked job from the list', () => {
    api.nearby.mockReturnValue(of(page([summary(1, 10), summary(2, 10), summary(3, 20)], 3)));
    store.setReference(point);

    store.select(1, 'map');
    expect([...store.highlightedJobIds()]).toEqual([1, 2]);

    store.select(2, 'list');
    expect([...store.highlightedJobIds()]).toEqual([2]);

    store.select(null, 'list');
    expect(store.highlightedJobIds().size).toBe(0);
  });
});
