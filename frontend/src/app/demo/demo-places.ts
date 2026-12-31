import { AddressQuery, GeocodingResult } from '../core/models/company.model';
import { DEMO_SEED } from './demo-db';

/**
 * Substitui o Nominatim na demonstração: só conhece os endereços e bairros dos estabelecimentos de exemplo.
 * Assim, a página pública não faz geocodificação em um serviço de terceiros.
 */

/** Palavras que não ajudam a identificar o local. */
const IGNORED = new Set(['rua', 'r', 'avenida', 'av', 'rodovia', 'rod', 'bairro', 'de', 'da', 'do', 'das', 'dos', 'e', 'sc', 'santa', 'catarina', 'brasil']);

export function normalizeText(text: string): string {
  return text
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase();
}

function tokens(text: string): string[] {
  return normalizeText(text)
    .split(/[^a-z0-9]+/)
    .filter((t) => t && !IGNORED.has(t) && !/^\d+$/.test(t));
}

const PLACES = DEMO_SEED.establishments.map((e) => ({
  establishment: e,
  street: tokens(e.street),
  neighborhood: tokens(e.neighborhood),
  city: tokens(e.city),
}));

function toResult(e: (typeof PLACES)[number]['establishment'], withStreet: boolean): GeocodingResult {
  const area = `${e.neighborhood}, ${e.city}, ${e.state}`;
  return {
    displayName: withStreet ? `${e.street}, ${area}` : area,
    street: withStreet ? e.street : null,
    number: null,
    neighborhood: e.neighborhood,
    city: e.city,
    state: e.state,
    zipCode: withStreet ? e.zipCode : null,
    latitude: e.latitude,
    longitude: e.longitude,
  };
}

/** Todas as palavras digitadas precisam existir no endereço (aceita o início da palavra). */
export function searchPlaces(query: string, limit = 5): GeocodingResult[] {
  const words = tokens(query);
  if (words.length === 0) {
    return [];
  }

  const matches = (list: string[]) => words.filter((w) => list.some((t) => t.startsWith(w))).length;
  const found = PLACES.filter((p) => matches([...p.street, ...p.neighborhood, ...p.city]) === words.length)
    .map((p) => {
      const byNeighborhood = matches(p.neighborhood);
      const byStreet = matches(p.street);
      const isCenter = p.neighborhood.includes('centro') ? 0.5 : 0;
      return { place: p, withStreet: byStreet > byNeighborhood, score: byNeighborhood * 3 + byStreet * 2 + isCenter };
    })
    .sort((a, b) => b.score - a.score);

  const unique = new Map<string, GeocodingResult>();
  for (const { place, withStreet } of found) {
    const result = toResult(place.establishment, withStreet);
    if (!unique.has(result.displayName)) {
      unique.set(result.displayName, result);
    }
  }
  return [...unique.values()].slice(0, limit);
}

/** Endereço estruturado: tenta rua, depois bairro e por fim a cidade, como faz a API real. */
export function locateAddress(address: AddressQuery): GeocodingResult | null {
  const same = (a: string | null, b: string) => !!a && normalizeText(a.trim()) === normalizeText(b);
  const inCity = DEMO_SEED.establishments.filter((e) => same(address.city, e.city));
  const match =
    inCity.find((e) => same(address.street, e.street)) ??
    inCity.find((e) => same(address.neighborhood, e.neighborhood)) ??
    inCity[0];
  return match ? toResult(match, same(address.street, match.street)) : null;
}
