import { GeoPoint } from './company.model';
import { ContractType, ExperienceLevel } from './job.model';

/** Resumo de vaga retornado pelas buscas (`GET /api/jobs` e `/api/jobs/nearby`). */
export interface JobSummary {
  id: number;
  title: string;
  companyId: number;
  companyName: string;
  companyHasLogo: boolean;
  categoryId: number;
  categoryName: string;
  categoryIcon: string;
  contractType: ContractType;
  experienceLevel: ExperienceLevel;
  salaryMin: number | null;
  salaryMax: number | null;
  establishmentId: number;
  neighborhood: string;
  city: string;
  state: string;
  latitude: number;
  longitude: number;
  publishedAt: string | null;
  applicationDeadline: string;
  /** Distância em linha reta até o ponto de referência (somente na busca por proximidade). */
  distanceKm: number | null;
}

/** Filtros comuns às buscas tradicional e geográfica. */
export interface SearchFilters {
  keyword?: string | null;
  title?: string | null;
  city?: string | null;
  categoryId?: number | null;
  contractTypes?: ContractType[];
  experienceLevels?: ExperienceLevel[];
  salaryFrom?: number | null;
  salaryTo?: number | null;
  publishedWithinDays?: number | null;
}

export interface ReferencePoint extends GeoPoint {
  /** Descrição do ponto (endereço escolhido, "Sua localização" ou "Ponto no mapa"). */
  label: string;
}

export interface MapBounds {
  minLatitude: number;
  maxLatitude: number;
  minLongitude: number;
  maxLongitude: number;
}

export interface JobMapMarker {
  id: number;
  title: string;
  companyName: string;
  establishmentId: number;
  latitude: number;
  longitude: number;
}

export interface JobMapResponse {
  markers: JobMapMarker[];
  truncated: boolean;
}

/** Raios oferecidos (iguais aos aceitos pela API). */
export const SEARCH_RADII = [1, 3, 5, 10, 15, 25, 50] as const;
export const DEFAULT_RADIUS_KM = 5;
