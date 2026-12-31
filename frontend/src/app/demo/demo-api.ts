import { HttpErrorResponse, HttpRequest, HttpResponse } from '@angular/common/http';
import { Injectable } from '@angular/core';
import {
  ApplicationDetails,
  ApplicationStatus,
  FavoriteJob,
  JobApplicants,
  MyApplication,
  isOpenApplication,
} from '../core/models/application.model';
import { AuthResponse, LoginRequest, RegisterRequest, UserRole } from '../core/models/auth.model';
import { CandidateProfile, ResumeInfo, UpdateCandidateProfileRequest } from '../core/models/candidate.model';
import {
  AddressQuery,
  CompanyDashboard,
  CompanyProfile,
  Establishment,
  EstablishmentRequest,
  UpdateCompanyProfileRequest,
} from '../core/models/company.model';
import { CompanyJobListItem, JobDetails, JobRequest, JobStatus, PagedResult } from '../core/models/job.model';
import { JobMapResponse, JobSummary, SEARCH_RADII } from '../core/models/search.model';
import { DemoInfo } from '../core/services/demo.service';
import { ApplicationRow, CandidateRow, CompanyRow, DemoDb, JobRow, brazilToday, clearDb, loadDb, saveDb } from './demo-db';
import { locateAddress, normalizeText, searchPlaces } from './demo-places';

/** Contas de exemplo, públicas: as mesmas do seed do backend. */
const SAMPLE_PASSWORD = 'VagaAqui@2026';
const SAMPLE_DOMAIN = '@vagaaqui.test';
const SESSION_MS = 60 * 60_000;
const MAX_MAP_MARKERS = 300;
const MAX_MAP_SPAN_DEGREES = 2.5;

/** Status que a empresa pode definir a partir do atual (`JobApplication.CompanyTransitionsFrom` no backend). */
const COMPANY_TRANSITIONS: Record<ApplicationStatus, ApplicationStatus[]> = {
  Submitted: ['UnderReview', 'InSelection', 'Approved', 'Rejected'],
  UnderReview: ['InSelection', 'Approved', 'Rejected'],
  InSelection: ['Approved', 'Rejected'],
  Approved: [],
  Rejected: [],
  Cancelled: [],
};

/** Erro no formato ProblemDetails, como o da API. */
class Problem extends Error {
  constructor(
    readonly status: number,
    detail: string,
    readonly errors?: Record<string, string[]>,
  ) {
    super(detail);
  }
}

interface Session {
  role: UserRole;
  profileId: number;
}

interface StoredResume {
  info: ResumeInfo;
  candidateId: number;
  file: Blob;
  isCurrent: boolean;
}

interface Context {
  request: HttpRequest<unknown>;
  db: DemoDb;
  /** Números da rota, na ordem em que aparecem. */
  ids: number[];
}

type Handler = (context: Context) => unknown;

/**
 * API do VagaAqui simulada no navegador, usada só na demonstração do GitHub Pages (build `demo`), que não
 * tem servidor. Reproduz as rotas e as principais regras do backend .NET, que continua sendo a implementação
 * de referência. Nada sai do navegador: os dados ficam no localStorage, e os arquivos enviados (currículo e
 * logotipo), só na memória, até a página ser recarregada.
 */
@Injectable({ providedIn: 'root' })
export class DemoApi {
  private readonly resumes = new Map<number, StoredResume>();
  private readonly logos = new Map<number, string>();

  private readonly routes: [method: string, pattern: RegExp, handler: Handler][] = [
    ['GET', /^\/demo$/, () => this.info()],
    ['POST', /^\/demo\/reset$/, () => this.reset()],
    ['GET', /^\/health$/, () => ({ status: 'healthy', database: 'up' })],

    ['POST', /^\/auth\/login$/, (c) => this.login(c)],
    ['POST', /^\/auth\/register$/, (c) => this.register(c)],
    ['POST', /^\/auth\/forgot-password$/, () => ({ message: 'Na demonstração não há envio de e-mails. Use uma conta de exemplo.' })],
    ['POST', /^\/auth\/reset-password$/, () => fail(400, 'Na demonstração não há redefinição de senha.')],

    ['GET', /^\/categories$/, ({ db }) => [...db.categories].sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'))],
    ['GET', /^\/geocoding\/search$/, (c) => this.searchAddress(c)],
    ['POST', /^\/geocoding\/address$/, (c) => this.locateAddress(c)],

    ['GET', /^\/jobs$/, (c) => this.searchJobs(c)],
    ['GET', /^\/jobs\/nearby$/, (c) => this.nearbyJobs(c)],
    ['GET', /^\/jobs\/map$/, (c) => this.mapMarkers(c)],
    ['GET', /^\/jobs\/(\d+)$/, (c) => this.jobDetails(c)],
    ['POST', /^\/jobs$/, (c) => this.createJob(c)],
    ['PUT', /^\/jobs\/(\d+)$/, (c) => this.updateJob(c)],
    ['PATCH', /^\/jobs\/(\d+)\/status$/, (c) => this.changeJobStatus(c)],
    ['DELETE', /^\/jobs\/(\d+)$/, (c) => this.deleteJob(c)],
    ['GET', /^\/jobs\/(\d+)\/applications$/, (c) => this.jobApplicants(c)],
    ['POST', /^\/jobs\/(\d+)\/applications$/, (c) => this.apply(c)],
    ['POST', /^\/jobs\/(\d+)\/favorite$/, (c) => this.addFavorite(c)],
    ['DELETE', /^\/jobs\/(\d+)\/favorite$/, (c) => this.removeFavorite(c)],

    ['GET', /^\/candidates\/me$/, (c) => this.candidateProfile(this.candidate(c))],
    ['PUT', /^\/candidates\/me$/, (c) => this.updateCandidate(c)],
    ['GET', /^\/candidates\/me\/applications$/, (c) => this.myApplications(c)],
    ['GET', /^\/candidates\/me\/favorites$/, (c) => this.myFavorites(c)],
    ['POST', /^\/candidates\/me\/resume$/, (c) => this.uploadResume(c)],
    ['GET', /^\/candidates\/me\/resume$/, (c) => this.currentResume(this.candidate(c).id)?.file ?? fail(404, 'Você ainda não enviou um currículo.')],
    ['DELETE', /^\/candidates\/me\/resume$/, (c) => this.removeResume(c)],

    ['GET', /^\/applications\/(\d+)$/, (c) => this.applicationDetails(c, this.companyApplication(c))],
    ['PATCH', /^\/applications\/(\d+)\/status$/, (c) => this.changeApplicationStatus(c)],
    ['DELETE', /^\/applications\/(\d+)$/, (c) => this.cancelApplication(c)],
    ['GET', /^\/applications\/(\d+)\/resume$/, (c) => this.applicationResume(c)],

    ['GET', /^\/companies\/me$/, (c) => this.companyProfile(this.company(c))],
    ['PUT', /^\/companies\/me$/, (c) => this.updateCompany(c)],
    ['PUT', /^\/companies\/me\/logo$/, (c) => this.uploadLogo(c)],
    ['DELETE', /^\/companies\/me\/logo$/, (c) => this.removeLogo(c)],
    ['GET', /^\/companies\/me\/dashboard$/, (c) => this.dashboard(c)],
    ['GET', /^\/companies\/me\/jobs$/, (c) => this.companyJobs(c)],
    ['GET', /^\/companies\/establishments$/, (c) => this.establishments(c)],
    ['POST', /^\/companies\/establishments$/, (c) => this.createEstablishment(c)],
    ['PUT', /^\/companies\/establishments\/(\d+)$/, (c) => this.updateEstablishment(c)],
    ['DELETE', /^\/companies\/establishments\/(\d+)$/, (c) => this.deleteEstablishment(c)],
  ];

  /** Atende uma requisição. `path` é o caminho sem a URL base da API (ex.: `/jobs/12`). */
  async handle(request: HttpRequest<unknown>, path: string): Promise<HttpResponse<unknown>> {
    try {
      for (const [method, pattern, handler] of this.routes) {
        const match = method === request.method ? pattern.exec(path) : null;
        if (match) {
          const db = loadDb();
          const result = await handler({ request, db, ids: match.slice(1).map(Number) });
          if (request.method !== 'GET' && path !== '/demo/reset') {
            saveDb(db);
          }
          // Cópia: a tela nunca compartilha objetos com o "banco".
          const body = result === undefined ? null : result instanceof Blob ? result : structuredClone(result);
          return new HttpResponse({ status: body === null ? 204 : 200, body, url: request.url });
        }
      }
      return fail(404, 'Recurso não disponível na demonstração.');
    } catch (error) {
      if (!(error instanceof Problem)) {
        throw error;
      }
      throw new HttpErrorResponse({
        status: error.status,
        url: request.url,
        error: { status: error.status, detail: error.message, errors: error.errors },
      });
    }
  }

  logoUrl(companyId: number): string {
    return this.logos.get(companyId) ?? '';
  }

  // ---------- Demonstração e contas ----------

  private info(): DemoInfo {
    const account = (role: UserRole, label: string, user: string) => ({
      role,
      label,
      email: user + SAMPLE_DOMAIN,
      password: SAMPLE_PASSWORD,
    });
    return {
      enabled: true,
      simulated: true,
      resetHour: null,
      accounts: [
        account('Candidate', 'Candidata de exemplo', 'candidata.ana'),
        account('Company', 'Empresa de exemplo', 'padaria'),
      ],
    };
  }

  private reset(): void {
    clearDb();
    this.resumes.clear();
    this.logos.forEach((url) => URL.revokeObjectURL(url));
    this.logos.clear();
  }

  private login({ request, db }: Context): AuthResponse {
    const { email, password } = request.body as LoginRequest;
    const address = normalizeEmail(email);
    const company = db.companies.find((c) => c.email === address);
    const candidate = db.candidates.find((c) => c.email === address);
    // Contas criadas pelo visitante aceitam qualquer senha: a digitada no cadastro nunca é guardada.
    const validPassword = !address.endsWith(SAMPLE_DOMAIN) || password === SAMPLE_PASSWORD;
    if (!validPassword || (!company && !candidate)) {
      return fail(401, 'E-mail ou senha inválidos.');
    }
    return company ? authResponse('Company', company) : authResponse('Candidate', candidate!);
  }

  private register({ request, db }: Context): AuthResponse {
    const data = request.body as RegisterRequest;
    const email = normalizeEmail(data.email);
    if ([...db.companies, ...db.candidates].some((u) => u.email === email)) {
      return fail(409, 'Já existe uma conta cadastrada com este e-mail.');
    }

    const id = db.nextId++;
    if (data.role === 'Company') {
      const company: CompanyRow = {
        id,
        email,
        legalName: data.legalName!.trim(),
        tradeName: data.tradeName!.trim(),
        cnpj: null,
        description: null,
        website: null,
        phone: null,
        updatedAt: nowIso(),
      };
      db.companies.push(company);
      return authResponse('Company', company);
    }

    const candidate: CandidateRow = {
      id,
      email,
      fullName: data.fullName!.trim(),
      phone: null,
      city: null,
      state: null,
      professionalSummary: null,
      experiences: [],
      educations: [],
      skills: [],
    };
    db.candidates.push(candidate);
    return authResponse('Candidate', candidate);
  }

  private company(context: Context): CompanyRow {
    const session = requireSession(context.request, 'Company');
    return context.db.companies.find((c) => c.id === session.profileId) ?? fail(401, 'Sessão inválida.');
  }

  private candidate(context: Context): CandidateRow {
    const session = requireSession(context.request, 'Candidate');
    return context.db.candidates.find((c) => c.id === session.profileId) ?? fail(401, 'Sessão inválida.');
  }

  // ---------- Endereços ----------

  private searchAddress({ request }: Context) {
    const results = searchPlaces(request.params.get('q') ?? '');
    return results.length > 0
      ? results
      : fail(404, 'A demonstração só conhece bairros da Grande Florianópolis, como Trindade, Kobrasol e Campeche. Você também pode clicar no mapa.');
  }

  private locateAddress(context: Context) {
    this.company(context);
    return (
      locateAddress(context.request.body as AddressQuery) ??
      fail(404, 'A demonstração só localiza endereços da Grande Florianópolis. Marque o local manualmente no mapa.')
    );
  }

  // ---------- Buscas públicas ----------

  private searchJobs({ request, db }: Context): PagedResult<JobSummary> {
    const jobs = this.publicJobs(db, request)
      .map((j) => this.summary(db, j))
      .sort(byNewest);
    return paginate(jobs, request, 20);
  }

  private nearbyJobs({ request, db }: Context): PagedResult<JobSummary> {
    const latitude = Number(request.params.get('latitude'));
    const longitude = Number(request.params.get('longitude'));
    const radius = Number(request.params.get('radiusKm'));
    if (!SEARCH_RADII.some((r) => r === radius)) {
      return fail(400, `Raio inválido. Use ${SEARCH_RADII.join(', ')} km.`);
    }

    const jobs = this.publicJobs(db, request)
      .map((j) => {
        const summary = this.summary(db, j);
        const distance = haversineKm(latitude, longitude, summary.latitude, summary.longitude);
        return { ...summary, distanceKm: Math.round(distance * 100) / 100 };
      })
      .filter((j) => j.distanceKm <= radius)
      .sort((a, b) => a.distanceKm - b.distanceKm || byNewest(a, b));
    return paginate<JobSummary>(jobs, request, 20);
  }

  private mapMarkers({ request, db }: Context): JobMapResponse {
    const bound = (name: string) => Number(request.params.get(name));
    const [south, north] = [bound('minLatitude'), bound('maxLatitude')];
    const [west, east] = [bound('minLongitude'), bound('maxLongitude')];
    if (north - south > MAX_MAP_SPAN_DEGREES || east - west > MAX_MAP_SPAN_DEGREES) {
      return fail(400, 'Aproxime o mapa para ver as vagas da região.');
    }

    const markers = this.publicJobs(db, request)
      .map((j) => this.summary(db, j))
      .filter((j) => j.latitude >= south && j.latitude <= north && j.longitude >= west && j.longitude <= east)
      .sort(byNewest)
      .map(({ id, title, companyName, establishmentId, latitude, longitude }) => ({
        id,
        title,
        companyName,
        establishmentId,
        latitude,
        longitude,
      }));
    return { markers: markers.slice(0, MAX_MAP_MARKERS), truncated: markers.length > MAX_MAP_MARKERS };
  }

  /** Vagas publicadas e no prazo que atendem aos filtros da query string. */
  private publicJobs(db: DemoDb, { params }: HttpRequest<unknown>): JobRow[] {
    const today = brazilToday();
    const text = (name: string) => normalizeText(params.get(name)?.trim() ?? '');
    const number = (name: string) => (params.has(name) ? Number(params.get(name)) : null);
    const contains = (value: string, term: string) => normalizeText(value).includes(term);

    const [keyword, title, city] = [text('keyword'), text('title'), text('city')];
    const [categoryId, salaryFrom, salaryTo] = [number('categoryId'), number('salaryFrom'), number('salaryTo')];
    const contractTypes = params.getAll('contractTypes') ?? [];
    const levels = params.getAll('experienceLevels') ?? [];
    const days = number('publishedWithinDays');
    const since = days === null ? null : new Date(Date.now() - days * 86_400_000).toISOString();

    return db.jobs.filter((j) => {
      const { company, category, establishment } = related(db, j);
      const highest = j.salaryMax ?? j.salaryMin;
      const lowest = j.salaryMin ?? j.salaryMax;
      return (
        isPublic(j, today) &&
        (!keyword || [j.title, j.description, company.tradeName, category.name].some((v) => contains(v, keyword))) &&
        (!title || contains(j.title, title)) &&
        (!city || contains(establishment.city, city)) &&
        (categoryId === null || j.categoryId === categoryId) &&
        (contractTypes.length === 0 || contractTypes.includes(j.contractType)) &&
        (levels.length === 0 || levels.includes(j.experienceLevel)) &&
        (salaryFrom === null || (highest !== null && highest >= salaryFrom)) &&
        (salaryTo === null || (lowest !== null && lowest <= salaryTo)) &&
        (since === null || j.publishedAt! >= since)
      );
    });
  }

  private summary(db: DemoDb, j: JobRow): JobSummary {
    const { company, category, establishment: e } = related(db, j);
    return {
      id: j.id,
      title: j.title,
      companyId: j.companyId,
      companyName: company.tradeName,
      companyHasLogo: this.logos.has(j.companyId),
      categoryId: j.categoryId,
      categoryName: category.name,
      categoryIcon: category.icon,
      contractType: j.contractType,
      experienceLevel: j.experienceLevel,
      salaryMin: j.salaryMin,
      salaryMax: j.salaryMax,
      establishmentId: j.establishmentId,
      neighborhood: e.neighborhood,
      city: e.city,
      state: e.state,
      latitude: e.latitude,
      longitude: e.longitude,
      publishedAt: j.publishedAt,
      applicationDeadline: j.applicationDeadline,
      distanceKm: null,
    };
  }

  // ---------- Vagas ----------

  private jobDetails({ request, db, ids: [id] }: Context): JobDetails {
    const job = db.jobs.find((j) => j.id === id);
    const session = readSession(request);
    const candidateId = session?.role === 'Candidate' ? session.profileId : null;
    const applied = db.applications.find((a) => a.jobId === id && a.candidateId === candidateId);
    const isOwner = session?.role === 'Company' && job?.companyId === session.profileId;
    // Quem já se candidatou continua vendo a vaga depois de encerrada.
    if (!job || !(isOwner || applied || isPublic(job, brazilToday()))) {
      return fail(404, 'Vaga não encontrada ou não está mais disponível.');
    }

    return {
      ...this.details(db, job),
      viewer:
        candidateId === null
          ? null
          : {
              isFavorite: db.favorites.some((f) => f.jobId === id && f.candidateId === candidateId),
              applicationId: applied?.id ?? null,
              applicationStatus: applied?.status ?? null,
            },
    };
  }

  private details(db: DemoDb, job: JobRow): JobDetails {
    const { company, category, establishment } = related(db, job);
    // Sem as chaves estrangeiras, que não fazem parte da resposta da API.
    const { companyId, establishmentId: _establishment, categoryId: _category, ...fields } = job;
    return {
      ...fields,
      isExpired: job.applicationDeadline < brazilToday(),
      category,
      company: {
        id: companyId,
        tradeName: company.tradeName,
        description: company.description,
        website: company.website,
        hasLogo: this.logos.has(companyId),
      },
      establishment,
      viewer: null,
    };
  }

  private createJob(context: Context): JobDetails {
    const company = this.company(context);
    const { db } = context;
    const job: JobRow = {
      ...this.jobFields(context, company.id),
      id: db.nextId++,
      companyId: company.id,
      status: 'Draft',
      publishedAt: null,
      updatedAt: nowIso(),
    };
    if (job.applicationDeadline < brazilToday()) {
      return invalid('applicationDeadline', 'A data limite não pode estar no passado.');
    }
    db.jobs.push(job);
    return this.details(db, job);
  }

  private updateJob(context: Context): JobDetails {
    const job = this.ownedJob(context);
    if (job.status === 'Closed') {
      return fail(422, 'Vagas encerradas não podem ser editadas.');
    }
    const fields = this.jobFields(context, job.companyId);
    if (fields.applicationDeadline < brazilToday()) {
      if (job.status === 'Draft') {
        return invalid('applicationDeadline', 'A data limite não pode estar no passado.');
      }
      if (job.status === 'Published') {
        return fail(422, 'A data limite para candidatura já passou. Defina um novo prazo para publicar a vaga.');
      }
    }
    Object.assign(job, fields, { updatedAt: nowIso() });
    return this.details(context.db, job);
  }

  private jobFields({ request, db }: Context, companyId: number) {
    const r = request.body as JobRequest;
    if (!db.establishments.some((e) => e.id === r.establishmentId && e.companyId === companyId)) {
      return invalid('establishmentId', 'Selecione um estabelecimento da sua empresa.');
    }
    if (!db.categories.some((c) => c.id === r.categoryId)) {
      return invalid('categoryId', 'Categoria inválida.');
    }
    if (r.salaryMin !== null && r.salaryMax !== null && r.salaryMin > r.salaryMax) {
      return fail(422, 'O salário mínimo não pode ser maior que o salário máximo.');
    }
    return {
      title: r.title.trim(),
      description: r.description.trim(),
      responsibilities: r.responsibilities.trim(),
      requirements: r.requirements.trim(),
      desirableRequirements: clean(r.desirableRequirements),
      salaryMin: r.salaryMin,
      salaryMax: r.salaryMax,
      contractType: r.contractType,
      workSchedule: r.workSchedule.trim(),
      benefits: clean(r.benefits),
      experienceLevel: r.experienceLevel,
      categoryId: r.categoryId,
      establishmentId: r.establishmentId,
      applicationDeadline: r.applicationDeadline,
    };
  }

  private changeJobStatus(context: Context): JobDetails {
    const job = this.ownedJob(context);
    const { status } = context.request.body as { status: JobStatus };
    if (status === job.status) {
      return fail(422, 'A vaga já está com este status.');
    }
    if (job.status === 'Closed') {
      return fail(422, 'Vagas encerradas não podem ser reabertas. Crie uma nova vaga.');
    }
    if (status === 'Draft') {
      return fail(422, 'Uma vaga não pode voltar a ser rascunho.');
    }
    if (status === 'Paused' && job.status !== 'Published') {
      return fail(422, 'Somente vagas publicadas podem ser pausadas.');
    }
    if (status === 'Published') {
      if (job.applicationDeadline < brazilToday()) {
        return fail(422, 'A data limite para candidatura já passou. Defina um novo prazo para publicar a vaga.');
      }
      job.publishedAt ??= nowIso();
    }
    job.status = status;
    job.updatedAt = nowIso();
    return this.details(context.db, job);
  }

  private deleteJob(context: Context): void {
    const job = this.ownedJob(context);
    const { db } = context;
    if (db.applications.some((a) => a.jobId === job.id)) {
      return fail(409, 'Esta vaga já recebeu candidaturas e não pode ser excluída. Encerre a vaga para preservar o histórico.');
    }
    db.jobs = db.jobs.filter((j) => j !== job);
    db.favorites = db.favorites.filter((f) => f.jobId !== job.id);
  }

  private ownedJob(context: Context): JobRow {
    const company = this.company(context);
    return context.db.jobs.find((j) => j.id === context.ids[0] && j.companyId === company.id) ?? fail(404, 'Vaga não encontrada.');
  }

  // ---------- Candidato ----------

  private candidateProfile(c: CandidateRow): CandidateProfile {
    return { ...c, resume: this.currentResume(c.id)?.info ?? null };
  }

  private updateCandidate(context: Context): CandidateProfile {
    const candidate = this.candidate(context);
    const r = context.request.body as UpdateCandidateProfileRequest;
    const skills = new Map(r.skills.map((s) => [normalizeText(s.trim()), s.trim()]));
    skills.delete('');
    Object.assign(candidate, {
      fullName: r.fullName.trim(),
      phone: digits(r.phone),
      city: clean(r.city),
      state: clean(r.state)?.toUpperCase() ?? null,
      professionalSummary: clean(r.professionalSummary),
      experiences: r.experiences,
      educations: r.educations,
      skills: [...skills.values()].sort((a, b) => a.localeCompare(b, 'pt-BR')),
    });
    return this.candidateProfile(candidate);
  }

  private async uploadResume(context: Context): Promise<ResumeInfo> {
    const candidate = this.candidate(context);
    const file = await readUpload(context.request, 5, 'PDF', (bytes) => ascii(bytes, 0, 5) === '%PDF-');
    this.replaceCurrentResume(candidate.id);
    const info: ResumeInfo = { id: context.db.nextId++, fileName: file.name, sizeBytes: file.size, uploadedAt: nowIso() };
    this.resumes.set(info.id, { info, candidateId: candidate.id, file, isCurrent: true });
    return info;
  }

  private removeResume(context: Context): void {
    this.replaceCurrentResume(this.candidate(context).id);
  }

  /** O currículo enviado em uma candidatura continua disponível para a empresa, como na API. */
  private replaceCurrentResume(candidateId: number): void {
    const current = this.currentResume(candidateId);
    if (current) {
      current.isCurrent = false;
    }
  }

  private currentResume(candidateId: number): StoredResume | undefined {
    return [...this.resumes.values()].find((r) => r.candidateId === candidateId && r.isCurrent);
  }

  private apply(context: Context): MyApplication {
    const candidate = this.candidate(context);
    const { db, request, ids } = context;
    const job = db.jobs.find((j) => j.id === ids[0]);
    if (!job || job.status === 'Draft' || job.status === 'Paused') {
      return fail(404, 'Vaga não encontrada ou não está mais disponível.');
    }
    if (!isPublic(job, brazilToday())) {
      return fail(422, 'Esta vaga não está mais recebendo candidaturas.');
    }
    if (db.applications.some((a) => a.jobId === job.id && a.candidateId === candidate.id)) {
      return fail(409, 'Você já se candidatou a esta vaga. Acompanhe o andamento em "Minhas candidaturas".');
    }

    const now = nowIso();
    const application: ApplicationRow = {
      id: db.nextId++,
      candidateId: candidate.id,
      jobId: job.id,
      resumeId: this.currentResume(candidate.id)?.info.id ?? null,
      message: clean((request.body as { message: string | null }).message),
      status: 'Submitted',
      appliedAt: now,
      statusUpdatedAt: now,
    };
    db.applications.push(application);
    return this.myApplication(db, application);
  }

  private myApplications(context: Context): MyApplication[] {
    const candidate = this.candidate(context);
    return context.db.applications
      .filter((a) => a.candidateId === candidate.id)
      .sort(byLatestApplication)
      .map((a) => this.myApplication(context.db, a));
  }

  private myApplication(db: DemoDb, a: ApplicationRow): MyApplication {
    const job = db.jobs.find((j) => j.id === a.jobId)!;
    const { company, establishment } = related(db, job);
    return {
      id: a.id,
      status: a.status,
      appliedAt: a.appliedAt,
      statusUpdatedAt: a.statusUpdatedAt,
      message: a.message,
      hasResume: this.hasResume(a),
      jobId: job.id,
      jobTitle: job.title,
      jobStatus: job.status,
      jobIsExpired: job.applicationDeadline < brazilToday(),
      companyName: company.tradeName,
      neighborhood: establishment.neighborhood,
      city: establishment.city,
      state: establishment.state,
    };
  }

  private cancelApplication(context: Context): void {
    const candidate = this.candidate(context);
    const application = context.db.applications.find((a) => a.id === context.ids[0] && a.candidateId === candidate.id);
    if (!application) {
      return fail(404, 'Candidatura não encontrada.');
    }
    if (!isOpenApplication(application.status)) {
      return fail(422, 'O processo seletivo desta candidatura já foi finalizado.');
    }
    application.status = 'Cancelled';
    application.statusUpdatedAt = nowIso();
  }

  private addFavorite(context: Context): void {
    const candidate = this.candidate(context);
    const { db, ids } = context;
    if (db.favorites.some((f) => f.jobId === ids[0] && f.candidateId === candidate.id)) {
      return;
    }
    const job = db.jobs.find((j) => j.id === ids[0]);
    if (!job || !isPublic(job, brazilToday())) {
      return fail(404, 'Vaga não encontrada ou não está mais disponível.');
    }
    db.favorites.push({ candidateId: candidate.id, jobId: job.id, createdAt: nowIso() });
  }

  private removeFavorite(context: Context): void {
    const candidate = this.candidate(context);
    context.db.favorites = context.db.favorites.filter((f) => f.jobId !== context.ids[0] || f.candidateId !== candidate.id);
  }

  private myFavorites(context: Context): FavoriteJob[] {
    const candidate = this.candidate(context);
    const { db } = context;
    const today = brazilToday();
    return db.favorites
      .filter((f) => f.candidateId === candidate.id)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .map((f) => {
        const job = db.jobs.find((j) => j.id === f.jobId)!;
        return { savedAt: f.createdAt, isAvailable: isPublic(job, today), job: this.summary(db, job) };
      });
  }

  // ---------- Empresa ----------

  private companyProfile(c: CompanyRow): CompanyProfile {
    return { ...c, hasLogo: this.logos.has(c.id) };
  }

  private updateCompany(context: Context): CompanyProfile {
    const company = this.company(context);
    const r = context.request.body as UpdateCompanyProfileRequest;
    const cnpj = digits(r.cnpj);
    if (cnpj && context.db.companies.some((c) => c.cnpj === cnpj && c.id !== company.id)) {
      return fail(409, 'Este CNPJ já está cadastrado em outra conta.');
    }
    const website = clean(r.website);
    if (website && !/^https?:\/\//i.test(website)) {
      return invalid('website', 'Informe um endereço completo, começando com https://.');
    }
    Object.assign(company, {
      legalName: r.legalName.trim(),
      tradeName: r.tradeName.trim(),
      cnpj,
      description: clean(r.description),
      website,
      phone: digits(r.phone),
      updatedAt: nowIso(),
    });
    return this.companyProfile(company);
  }

  private async uploadLogo(context: Context): Promise<CompanyProfile> {
    const company = this.company(context);
    const file = await readUpload(
      context.request,
      2,
      'PNG, JPG, WEBP',
      (b) =>
        (b[0] === 0x89 && ascii(b, 1, 4) === 'PNG') ||
        (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) ||
        (ascii(b, 0, 4) === 'RIFF' && ascii(b, 8, 12) === 'WEBP'),
    );
    this.discardLogo(company.id);
    this.logos.set(company.id, URL.createObjectURL(file));
    company.updatedAt = nowIso();
    return this.companyProfile(company);
  }

  private removeLogo(context: Context): void {
    this.discardLogo(this.company(context).id);
  }

  private discardLogo(companyId: number): void {
    const url = this.logos.get(companyId);
    if (url) {
      URL.revokeObjectURL(url);
      this.logos.delete(companyId);
    }
  }

  private dashboard(context: Context): CompanyDashboard {
    const { id } = this.company(context);
    const { db } = context;
    const today = brazilToday();
    const jobs = db.jobs.filter((j) => j.companyId === id);
    const jobIds = new Set(jobs.map((j) => j.id));
    const applications = db.applications.filter((a) => jobIds.has(a.jobId));
    const count = (predicate: (j: JobRow) => boolean) => jobs.filter(predicate).length;
    return {
      totalJobs: jobs.length,
      activeJobs: count((j) => isPublic(j, today)),
      draftJobs: count((j) => j.status === 'Draft'),
      pausedJobs: count((j) => j.status === 'Paused'),
      closedOrExpiredJobs: count((j) => j.status === 'Closed' || (j.status === 'Published' && !isPublic(j, today))),
      establishments: db.establishments.filter((e) => e.companyId === id).length,
      totalApplications: applications.length,
      pendingApplications: applications.filter(isPending).length,
    };
  }

  private companyJobs(context: Context): PagedResult<CompanyJobListItem> {
    const { id } = this.company(context);
    const { db, request } = context;
    const status = request.params.get('status');
    const today = brazilToday();
    const items = db.jobs
      .filter((j) => j.companyId === id && (!status || j.status === status))
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt) || b.id - a.id)
      .map((j): CompanyJobListItem => {
        const { category, establishment } = related(db, j);
        const applications = db.applications.filter((a) => a.jobId === j.id);
        return {
          id: j.id,
          title: j.title,
          status: j.status,
          isExpired: j.applicationDeadline < today,
          applicationDeadline: j.applicationDeadline,
          publishedAt: j.publishedAt,
          updatedAt: j.updatedAt,
          categoryName: category.name,
          establishmentId: establishment.id,
          establishmentName: establishment.name,
          city: establishment.city,
          applicationsCount: applications.length,
          pendingApplicationsCount: applications.filter(isPending).length,
        };
      });
    return paginate(items, request, 20);
  }

  private establishments(context: Context): Establishment[] {
    const { id } = this.company(context);
    return context.db.establishments
      .filter((e) => e.companyId === id)
      .sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'))
      .map((e) => this.establishment(context.db, e.id));
  }

  private establishment(db: DemoDb, id: number): Establishment {
    const row = db.establishments.find((e) => e.id === id)!;
    const jobs = db.jobs.filter((j) => j.establishmentId === id);
    return { ...row, jobsCount: jobs.length, publishedJobsCount: jobs.filter((j) => j.status === 'Published').length };
  }

  private createEstablishment(context: Context): Establishment {
    const company = this.company(context);
    const id = context.db.nextId++;
    context.db.establishments.push({ ...establishmentFields(context.request), id, companyId: company.id });
    return this.establishment(context.db, id);
  }

  private updateEstablishment(context: Context): Establishment {
    const row = this.ownedEstablishment(context);
    Object.assign(row, establishmentFields(context.request));
    return this.establishment(context.db, row.id);
  }

  private deleteEstablishment(context: Context): void {
    const row = this.ownedEstablishment(context);
    if (context.db.jobs.some((j) => j.establishmentId === row.id)) {
      return fail(409, 'Este estabelecimento possui vagas vinculadas. Exclua ou transfira as vagas antes de removê-lo.');
    }
    context.db.establishments = context.db.establishments.filter((e) => e !== row);
  }

  private ownedEstablishment(context: Context) {
    const company = this.company(context);
    return (
      context.db.establishments.find((e) => e.id === context.ids[0] && e.companyId === company.id) ??
      fail(404, 'Estabelecimento não encontrado.')
    );
  }

  // ---------- Processo seletivo ----------

  private jobApplicants(context: Context): JobApplicants {
    const job = this.ownedJob(context);
    const { db, request } = context;
    const status = request.params.get('status');
    const cancelledLast = (a: ApplicationRow) => (a.status === 'Cancelled' ? 1 : 0);
    return {
      jobId: job.id,
      jobTitle: job.title,
      jobStatus: job.status,
      applications: db.applications
        .filter((a) => a.jobId === job.id && (!status || a.status === status))
        .sort((a, b) => cancelledLast(a) - cancelledLast(b) || byLatestApplication(a, b))
        .map((a) => {
          const candidate = db.candidates.find((c) => c.id === a.candidateId)!;
          return {
            id: a.id,
            status: a.status,
            appliedAt: a.appliedAt,
            statusUpdatedAt: a.statusUpdatedAt,
            hasResume: this.hasResume(a),
            candidateName: candidate.fullName,
            city: candidate.city,
            state: candidate.state,
            professionalSummary: candidate.professionalSummary,
            skills: candidate.skills,
          };
        }),
    };
  }

  private companyApplication(context: Context): ApplicationRow {
    const company = this.company(context);
    const application = context.db.applications.find((a) => a.id === context.ids[0]);
    const job = context.db.jobs.find((j) => j.id === application?.jobId);
    return application && job?.companyId === company.id ? application : fail(404, 'Candidatura não encontrada.');
  }

  private applicationDetails({ db }: Context, a: ApplicationRow): ApplicationDetails {
    const { id: _id, ...candidate } = db.candidates.find((c) => c.id === a.candidateId)!;
    return {
      id: a.id,
      status: a.status,
      appliedAt: a.appliedAt,
      statusUpdatedAt: a.statusUpdatedAt,
      message: a.message,
      hasResume: this.hasResume(a),
      resumeFileName: this.resumes.get(a.resumeId ?? 0)?.info.fileName ?? null,
      jobId: a.jobId,
      jobTitle: db.jobs.find((j) => j.id === a.jobId)!.title,
      allowedNextStatuses: COMPANY_TRANSITIONS[a.status],
      candidate,
    };
  }

  private changeApplicationStatus(context: Context): ApplicationDetails {
    const application = this.companyApplication(context);
    const { status } = context.request.body as { status: ApplicationStatus };
    if (!COMPANY_TRANSITIONS[application.status].includes(status)) {
      return fail(422, 'Mudança de status não permitida para esta candidatura.');
    }
    application.status = status;
    application.statusUpdatedAt = nowIso();
    return this.applicationDetails(context, application);
  }

  private applicationResume({ request, db, ids: [id] }: Context): Blob {
    const session = readSession(request) ?? fail(401, 'Não autorizado');
    const application = db.applications.find((a) => a.id === id);
    const job = db.jobs.find((j) => j.id === application?.jobId);
    const allowed = session.role === 'Company' ? job?.companyId === session.profileId : application?.candidateId === session.profileId;
    const resume = allowed ? this.resumes.get(application?.resumeId ?? 0) : undefined;
    return resume?.file ?? fail(404, 'Currículo não encontrado para esta candidatura.');
  }

  private hasResume(a: ApplicationRow): boolean {
    return a.resumeId !== null && this.resumes.has(a.resumeId);
  }
}

// ---------- Auxiliares ----------

function fail(status: number, detail: string): never {
  throw new Problem(status, detail);
}

function invalid(field: string, message: string): never {
  throw new Problem(400, message, { [field]: [message] });
}

function nowIso(): string {
  return new Date().toISOString();
}

function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

function clean(value: string | null | undefined): string | null {
  return value?.trim() || null;
}

function digits(value: string | null): string | null {
  return value?.replace(/\D/g, '') || null;
}

/** O "token" só identifica o perfil neste navegador; não é um JWT e não protege nada. */
function authResponse(role: UserRole, profile: CompanyRow | CandidateRow): AuthResponse {
  return {
    accessToken: `demo.${role}.${profile.id}`,
    expiresAt: new Date(Date.now() + SESSION_MS).toISOString(),
    user: {
      id: profile.id,
      email: profile.email,
      role,
      displayName: 'tradeName' in profile ? profile.tradeName : profile.fullName,
    },
  };
}

function readSession(request: HttpRequest<unknown>): Session | null {
  const match = /^Bearer demo\.(Candidate|Company)\.(\d+)$/.exec(request.headers.get('Authorization') ?? '');
  return match ? { role: match[1] as UserRole, profileId: Number(match[2]) } : null;
}

function requireSession(request: HttpRequest<unknown>, role: UserRole): Session {
  const session = readSession(request) ?? fail(401, 'Não autorizado');
  return session.role === role ? session : fail(403, 'Esta operação não está disponível para o seu tipo de conta.');
}

function related(db: DemoDb, job: JobRow) {
  return {
    company: db.companies.find((c) => c.id === job.companyId)!,
    category: db.categories.find((c) => c.id === job.categoryId)!,
    establishment: db.establishments.find((e) => e.id === job.establishmentId)!,
  };
}

function isPublic(job: JobRow, today: string): boolean {
  return job.status === 'Published' && job.applicationDeadline >= today;
}

function isPending(a: ApplicationRow): boolean {
  return a.status === 'Submitted' || a.status === 'UnderReview';
}

function byNewest(a: JobSummary, b: JobSummary): number {
  return (b.publishedAt ?? '').localeCompare(a.publishedAt ?? '') || b.id - a.id;
}

function byLatestApplication(a: ApplicationRow, b: ApplicationRow): number {
  return b.appliedAt.localeCompare(a.appliedAt);
}

function paginate<T>(items: T[], { params }: HttpRequest<unknown>, defaultSize: number): PagedResult<T> {
  const page = Math.max(1, Number(params.get('page')) || 1);
  const pageSize = Math.min(50, Math.max(1, Number(params.get('pageSize')) || defaultSize));
  const totalPages = Math.ceil(items.length / pageSize);
  return {
    items: items.slice((page - 1) * pageSize, page * pageSize),
    totalCount: items.length,
    page,
    pageSize,
    totalPages,
    hasNextPage: page < totalPages,
  };
}

/** Distância em linha reta, com a mesma fórmula e o mesmo raio da Terra do backend (`GeoMath`). */
function haversineKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const rad = Math.PI / 180;
  const a =
    Math.sin(((lat2 - lat1) * rad) / 2) ** 2 +
    Math.cos(lat1 * rad) * Math.cos(lat2 * rad) * Math.sin(((lon2 - lon1) * rad) / 2) ** 2;
  return 6371.0088 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function establishmentFields(request: HttpRequest<unknown>) {
  const r = request.body as EstablishmentRequest;
  return {
    name: r.name.trim(),
    zipCode: digits(r.zipCode) ?? '',
    street: r.street.trim(),
    number: r.number.trim(),
    complement: clean(r.complement),
    neighborhood: r.neighborhood.trim(),
    city: r.city.trim(),
    state: r.state.trim().toUpperCase(),
    latitude: r.latitude,
    longitude: r.longitude,
  };
}

function ascii(bytes: Uint8Array, start: number, end: number): string {
  return String.fromCharCode(...bytes.slice(start, end));
}

/** Valida o arquivo pelo tamanho e pela assinatura binária, como a API. */
async function readUpload(
  request: HttpRequest<unknown>,
  maxMb: number,
  formats: string,
  matches: (header: Uint8Array) => boolean,
): Promise<File> {
  const file = (request.body as FormData).get('file') as File;
  if (file.size > maxMb * 1024 * 1024) {
    return invalid('file', `O arquivo deve ter no máximo ${maxMb} MB.`);
  }
  const header = new Uint8Array(await file.slice(0, 16).arrayBuffer());
  return matches(header) ? file : invalid('file', `Formato de arquivo não permitido. Envie: ${formats}.`);
}
