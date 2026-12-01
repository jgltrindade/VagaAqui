import { JobSummary } from '../../core/models/search.model';

/**
 * Dados de teste compartilhados pelos specs da busca por mapa. Fica fora dos arquivos .spec: importar um
 * spec em outro faz os describe dele rodarem também no arquivo que importa (contagem e falhas instáveis).
 */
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
