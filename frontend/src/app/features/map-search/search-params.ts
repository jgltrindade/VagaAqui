import { Params } from '@angular/router';
import { ContractType, ExperienceLevel } from '../../core/models/job.model';
import { CONTRACT_TYPE_LABELS, EXPERIENCE_LEVEL_LABELS } from '../../core/models/labels';
import { DEFAULT_RADIUS_KM, ReferencePoint, SEARCH_RADII, SearchFilters } from '../../core/models/search.model';

/**
 * Estado da busca na URL (em português, para links legíveis e compartilháveis):
 * `/mapa?lat=-27.59&lng=-48.54&raio=5&local=Centro&categoria=4&contrato=Clt`.
 */
export interface MapSearchState {
  reference: ReferencePoint | null;
  radiusKm: number;
  filters: SearchFilters;
}

const list = (value: unknown): string[] =>
  value === undefined || value === null ? [] : Array.isArray(value) ? value.map(String) : [String(value)];

const num = (value: unknown): number | null => {
  if (value === undefined || value === null || value === '') return null;
  const n = Number(value);
  return Number.isFinite(n) ? n : null;
};

export function filtersFromParams(params: Params): SearchFilters {
  return {
    keyword: (params['palavra'] as string | undefined)?.trim() || null,
    title: (params['cargo'] as string | undefined)?.trim() || null,
    city: (params['cidade'] as string | undefined)?.trim() || null,
    categoryId: num(params['categoria']),
    contractTypes: list(params['contrato']).filter((c): c is ContractType => c in CONTRACT_TYPE_LABELS),
    experienceLevels: list(params['nivel']).filter((n): n is ExperienceLevel => n in EXPERIENCE_LEVEL_LABELS),
    salaryFrom: num(params['salarioDe']),
    salaryTo: num(params['salarioAte']),
    publishedWithinDays: num(params['dias']),
  };
}

export function filtersToQueryParams(f: SearchFilters): Params {
  return {
    palavra: f.keyword || null,
    cargo: f.title || null,
    cidade: f.city || null,
    categoria: f.categoryId ?? null,
    contrato: f.contractTypes?.length ? f.contractTypes : null,
    nivel: f.experienceLevels?.length ? f.experienceLevels : null,
    salarioDe: f.salaryFrom ?? null,
    salarioAte: f.salaryTo ?? null,
    dias: f.publishedWithinDays ?? null,
  };
}

export function stateFromParams(params: Params): MapSearchState {
  const lat = num(params['lat']);
  const lng = num(params['lng']);
  const radius = num(params['raio']);
  const validPoint = lat !== null && lng !== null && Math.abs(lat) <= 90 && Math.abs(lng) <= 180 && !(lat === 0 && lng === 0);
  return {
    reference: validPoint ? { latitude: lat!, longitude: lng!, label: (params['local'] as string) || 'Ponto selecionado' } : null,
    radiusKm: SEARCH_RADII.includes(radius as (typeof SEARCH_RADII)[number]) ? radius! : DEFAULT_RADIUS_KM,
    filters: filtersFromParams(params),
  };
}

export function stateToParams(state: MapSearchState): Params {
  return {
    lat: state.reference ? state.reference.latitude.toFixed(6) : null,
    lng: state.reference ? state.reference.longitude.toFixed(6) : null,
    local: state.reference?.label ?? null,
    raio: state.radiusKm,
    ...filtersToQueryParams(state.filters),
  };
}

/** Quantos filtros (além do raio) estão ativos, para o selo do botão "Filtros". */
export function activeFilterCount(f: SearchFilters): number {
  return [
    f.keyword,
    f.categoryId,
    f.contractTypes?.length,
    f.experienceLevels?.length,
    f.salaryFrom,
    f.salaryTo,
    f.publishedWithinDays,
  ].filter((v) => v !== null && v !== undefined && v !== 0 && v !== '').length;
}
