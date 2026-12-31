import { LocationGroup } from '../map-search.store';
import { summary } from '../map-search.testing';
import { popupHtml } from './results-map';

describe('popupHtml (cartão do local)', () => {
  const render = (group: LocationGroup) => {
    const host = document.createElement('div');
    host.innerHTML = popupHtml(group);
    return host;
  };

  it('shows the place once and one row per job with salary, contract and a link to the job', () => {
    const jobs = [
      { ...summary(1, 10, 0.05), title: 'Atendente', companyName: 'Padaria Pão da Ilha', salaryMin: 1700, salaryMax: 1900 },
      { ...summary(2, 10, 0.05), title: 'Padeiro(a)', companyName: 'Padaria Pão da Ilha', contractType: 'Temporary' as const },
    ];
    const card = render({ establishmentId: 10, latitude: 0, longitude: 0, jobs });

    expect(card.querySelector('.va-place__company')!.textContent).toContain('Padaria Pão da Ilha');
    expect(card.querySelector('.va-place__count')!.textContent).toBe('2 vagas');
    expect(card.querySelector('.va-place__where')!.textContent).toContain('50 m');
    expect(card.textContent!.match(/Padaria Pão da Ilha/g)).toHaveLength(1); // empresa não se repete por vaga

    const links = [...card.querySelectorAll<HTMLAnchorElement>('a.va-place__job')];
    expect(links.map((a) => a.dataset['jobId'])).toEqual(['1', '2']);
    expect(links[0].getAttribute('href')).toBe('/vagas/1');
    expect(links[0].querySelector('.va-place__salary')!.textContent).toContain('1.700');
    expect(links[0].textContent).toContain('CLT');
    expect(links[1].textContent).toContain('Temporário');
  });

  it('builds the job links with the base path of the site', () => {
    const group = { establishmentId: 10, latitude: 0, longitude: 0, jobs: [summary(7, 10)] };
    const host = document.createElement('div');
    host.innerHTML = popupHtml(group, (id) => `/VagaAqui/vagas/${id}`);

    expect(host.querySelector('a.va-place__job')!.getAttribute('href')).toBe('/VagaAqui/vagas/7');
  });

  it('omits the count for a single job and escapes text from the API', () => {
    const job = { ...summary(1, 10), title: '<img src=x onerror=alert(1)>', companyName: 'A & B' };
    const card = render({ establishmentId: 10, latitude: 0, longitude: 0, jobs: [job] });

    expect(card.querySelector('.va-place__count')).toBeNull();
    expect(card.querySelector('img')).toBeNull();
    expect(card.querySelector('.va-place__title')!.textContent).toBe('<img src=x onerror=alert(1)>');
    expect(card.querySelector('.va-place__company')!.textContent).toBe('A & B');
  });
});
