import { HttpErrorResponse, HttpRequest, HttpResponse, provideHttpClient, withInterceptors } from '@angular/common/http';
import { Type } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Observable, firstValueFrom, of } from 'rxjs';
import { authInterceptor } from '../core/interceptors/auth.interceptor';
import { JobRequest } from '../core/models/job.model';
import { ApplicationService } from '../core/services/application.service';
import { AuthService } from '../core/services/auth.service';
import { DemoService } from '../core/services/demo.service';
import { GeocodingService } from '../core/services/geocoding.service';
import { JobSearchService } from '../core/services/job-search.service';
import { JobService } from '../core/services/job.service';
import { CandidateService } from '../features/candidate/candidate.service';
import { CompanyService } from '../features/company/company.service';
import { demoApiInterceptor } from './demo-api.interceptor';
import { brazilToday, createDb } from './demo-db';
import { locateAddress, searchPlaces } from './demo-places';

const ANA = { email: 'candidata.ana@vagaaqui.test', password: 'VagaAqui@2026' };
const BAKERY = { email: 'padaria@vagaaqui.test', password: 'VagaAqui@2026' };
const TRINDADE = { latitude: -27.5893, longitude: -48.5197 };

/** Usa os serviços reais do site: a simulação precisa responder ao que eles pedem. */
describe('DemoApi (API simulada do GitHub Pages)', () => {
  const get = <T>(source: Observable<T>) => firstValueFrom(source);
  const service = <T>(type: Type<T>): T => TestBed.inject(type);
  const status = async (call: Promise<unknown>) => {
    const error = await call.then(
      () => null,
      (e: unknown) => e as HttpErrorResponse,
    );
    return error?.status ?? 200;
  };

  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({
      providers: [provideHttpClient(withInterceptors([authInterceptor, demoApiInterceptor]))],
    });
  });
  afterEach(() => localStorage.clear());

  const newJob = async (changes: Partial<JobRequest> = {}): Promise<JobRequest> => {
    const [establishment] = await get(service(CompanyService).getEstablishments());
    return {
      title: 'Forneiro(a)',
      description: 'Descrição',
      responsibilities: 'Responsabilidades',
      requirements: 'Requisitos',
      desirableRequirements: ' ',
      salaryMin: 2000,
      salaryMax: 2500,
      contractType: 'Clt',
      workSchedule: '44h',
      benefits: null,
      experienceLevel: 'Junior',
      categoryId: 4,
      establishmentId: establishment.id,
      applicationDeadline: brazilToday(Date.now() + 10 * 86_400_000),
      ...changes,
    };
  };

  it('finds jobs inside the radius, nearest first', async () => {
    const page = await get(service(JobSearchService).nearby(TRINDADE, 5, {}, 1, 50));
    const distances = page.items.map((j) => j.distanceKm!);

    expect(page.totalCount).toBeGreaterThan(3);
    expect(distances).toEqual([...distances].sort((a, b) => a - b));
    expect(Math.max(...distances)).toBeLessThanOrEqual(5);
    const wider = await get(service(JobSearchService).nearby(TRINDADE, 50, {}, 1, 50));
    expect(wider.totalCount).toBeGreaterThan(page.totalCount);
  });

  it('only lists published jobs within the deadline and ignores accents in the keyword', async () => {
    const search = service(JobSearchService);
    const all = await get(search.search({}, 1, 50));
    const today = brazilToday();

    expect(all.items.every((j) => j.applicationDeadline >= today && j.publishedAt)).toBe(true);
    const withoutAccent = await get(search.search({ keyword: 'pao da ilha' }, 1, 50));
    expect(withoutAccent.totalCount).toBeGreaterThan(0);
    expect(withoutAccent.items.every((j) => j.companyName === 'Padaria Pão da Ilha')).toBe(true);
    const paged = await get(search.search({ contractTypes: ['Clt'] }, 1, 2));
    expect(paged.items).toHaveLength(2);
    expect(paged.hasNextPage).toBe(true);
    expect(paged.items.every((j) => j.contractType === 'Clt')).toBe(true);
  });

  it('runs the whole flow: company publishes, candidate applies, company decides, candidate sees it', async () => {
    const auth = service(AuthService);
    const jobs = service(JobService);
    const applications = service(ApplicationService);

    await get(auth.login(BAKERY));
    const draft = await get(jobs.create(await newJob()));
    expect(draft.status).toBe('Draft');
    expect(draft.desirableRequirements).toBeNull();
    await get(jobs.changeStatus(draft.id, 'Published'));

    await get(auth.login(ANA));
    await get(service(CandidateService).uploadResume(new File(['%PDF-1.7 teste'], 'ana.pdf')));
    await get(applications.addFavorite(draft.id));
    const mine = await get(applications.apply(draft.id, ' Olá '));
    expect(mine).toMatchObject({ status: 'Submitted', message: 'Olá', hasResume: true });
    expect(await status(get(applications.apply(draft.id, null)))).toBe(409);
    expect((await get(jobs.get(draft.id))).viewer).toEqual({
      isFavorite: true,
      applicationId: mine.id,
      applicationStatus: 'Submitted',
    });

    await get(auth.login(BAKERY));
    const applicants = await get(applications.jobApplicants(draft.id, null));
    expect(applicants.applications.map((a) => a.candidateName)).toEqual(['Ana Beatriz Teste']);
    expect(await (await get(applications.downloadResume(mine.id))).text()).toBe('%PDF-1.7 teste');
    const details = await get(applications.changeStatus(mine.id, 'InSelection'));
    expect(details.allowedNextStatuses).toEqual(['Approved', 'Rejected']);
    expect(await status(get(applications.changeStatus(mine.id, 'UnderReview')))).toBe(422);
    expect(await status(get(jobs.delete(draft.id)))).toBe(409);

    await get(auth.login(ANA));
    const updated = (await get(applications.myApplications())).find((a) => a.id === mine.id);
    expect(updated?.status).toBe('InSelection');
  });

  it('enforces credentials, roles and ownership', async () => {
    const auth = service(AuthService);
    const companies = service(CompanyService);
    expect(await status(get(auth.login({ ...ANA, password: 'errada123' })))).toBe(401);
    expect(await status(get(companies.getDashboard()))).toBe(401);

    await get(auth.login(ANA));
    expect(await status(get(companies.getDashboard()))).toBe(403);

    await get(auth.login(BAKERY));
    const others = (await get(service(JobSearchService).search({}, 1, 50))).items.find((j) => j.companyId !== 1)!;
    expect(await status(get(service(JobService).changeStatus(others.id, 'Closed')))).toBe(404);
    expect(await status(get(service(JobService).create(await newJob({ establishmentId: others.establishmentId }))))).toBe(400);
  });

  it('registers visitors without storing their password', async () => {
    const auth = service(AuthService);
    const user = await get(
      auth.register({ role: 'Company', email: 'Nova@Empresa.dev', password: 'segredo-123', legalName: 'Nova Ltda', tradeName: 'Nova' }),
    );

    expect(user).toMatchObject({ role: 'Company', email: 'nova@empresa.dev', displayName: 'Nova' });
    expect(JSON.stringify({ ...localStorage })).not.toContain('segredo-123');
    expect((await get(service(CompanyService).getDashboard())).totalJobs).toBe(0);
  });

  it('rejects files that are not what they claim to be', async () => {
    await get(service(AuthService).login(ANA));
    const fake = new File(['<html>'], 'curriculo.pdf', { type: 'application/pdf' });
    expect(await status(get(service(CandidateService).uploadResume(fake)))).toBe(400);
  });

  it('restores the sample data', async () => {
    await get(service(AuthService).login(ANA));
    const applications = service(ApplicationService);
    await get(applications.cancel((await get(applications.myApplications())).find((a) => a.status === 'Submitted')!.id));

    await get(service(DemoService).reset());

    expect((await get(applications.myApplications())).map((a) => a.status).sort()).toEqual(['InSelection', 'Submitted', 'UnderReview']);
  });

  it('knows the neighborhoods of the sample data and explains when it does not find a place', async () => {
    const [first] = await get(service(GeocodingService).search('trindade florianopolis'));
    expect(first).toMatchObject({ neighborhood: 'Trindade', city: 'Florianópolis' });
    expect(searchPlaces('Florianópolis')[0].neighborhood).toBe('Centro');
    expect(searchPlaces('Rua Felipe Schmidt, 300')[0].street).toBe('Rua Felipe Schmidt');
    expect(searchPlaces('123')).toEqual([]);
    expect(await status(get(service(GeocodingService).search('Avenida Paulista')))).toBe(404);

    const address = { street: 'Rua Nova', number: '1', neighborhood: 'Kobrasol', city: 'São José', state: 'SC', zipCode: null };
    expect(locateAddress(address)?.neighborhood).toBe('Kobrasol');
    expect(locateAddress({ ...address, city: 'Curitiba' })).toBeNull();
  });

  it('leaves requests to other addresses alone', async () => {
    const next = vi.fn(() => of(new HttpResponse({ status: 200 })));
    const request = new HttpRequest<unknown>('GET', 'https://exemplo.test/api/jobs');

    await get(TestBed.runInInjectionContext(() => demoApiInterceptor(request, next)));

    expect(next).toHaveBeenCalledWith(request);
  });

  it('keeps the sample deadlines relative to the current day', () => {
    const future = Date.UTC(2030, 0, 31, 15);
    const db = createDb(future);
    expect(db.jobs.filter((j) => j.status === 'Published' && j.applicationDeadline > '2030-01-31').length).toBeGreaterThan(30);
    expect(db.candidates[0].experiences[0].endDate).toBe('2029-11-30');
  });
});
