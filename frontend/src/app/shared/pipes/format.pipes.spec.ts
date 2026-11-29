import { HttpParams } from '@angular/common/http';
import { filtersToParams } from '../../core/services/job-search.service';
import { escapeHtml, formatDistance, formatRelativeDate, formatSalary } from './format.pipes';

describe('format helpers', () => {
  it('formats salary ranges in BRL', () => {
    expect(formatSalary(2000, 2500)).toMatch(/R\$\s?2\.000 – R\$\s?2\.500/);
    expect(formatSalary(2000, null)).toMatch(/^A partir de R\$\s?2\.000$/);
    expect(formatSalary(null, 3000)).toMatch(/^Até R\$\s?3\.000$/);
    expect(formatSalary(null, null)).toBe('Salário a combinar');
  });

  it('formats distances in meters below 1 km', () => {
    expect(formatDistance(0.43)).toBe('430 m');
    expect(formatDistance(0.001)).toBe('10 m');
    expect(formatDistance(2.37)).toBe('2,4 km');
    expect(formatDistance(null)).toBe('');
  });

  it('formats relative publication dates', () => {
    const now = new Date('2026-11-28T12:00:00Z');
    expect(formatRelativeDate('2026-11-28T08:00:00Z', now)).toBe('hoje');
    expect(formatRelativeDate('2026-11-27T08:00:00Z', now)).toBe('ontem');
    expect(formatRelativeDate('2026-11-23T12:00:00Z', now)).toBe('há 5 dias');
    expect(formatRelativeDate('2026-10-01T12:00:00Z', now)).toBe('há 1 mês');
  });

  it('escapes HTML used in map popups', () => {
    expect(escapeHtml('<img src=x onerror="alert(1)">')).toBe('&lt;img src=x onerror=&quot;alert(1)&quot;&gt;');
  });

  it('serializes filters repeating list parameters and skipping empty values', () => {
    const params: HttpParams = filtersToParams({ contractTypes: ['Clt', 'Pj'], keyword: '  padaria ', city: '', categoryId: null });

    expect(params.getAll('contractTypes')).toEqual(['Clt', 'Pj']);
    expect(params.get('keyword')).toBe('padaria');
    expect(params.has('city')).toBe(false);
    expect(params.has('categoryId')).toBe(false);
  });
});
