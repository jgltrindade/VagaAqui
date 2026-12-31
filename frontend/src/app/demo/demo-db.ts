import { ApplicationStatus } from '../core/models/application.model';
import { Education, EducationLevel, Experience } from '../core/models/candidate.model';
import { Category, ContractType, ExperienceLevel, JobStatus } from '../core/models/job.model';
import seedJson from './demo-data.json';

/**
 * "Banco de dados" da demonstração do GitHub Pages: um JSON no localStorage do visitante, criado a partir
 * de `demo-data.json`. Esse arquivo é gerado do seed do backend (teste `DemoSnapshotTests`), com datas
 * relativas a hoje para nunca vencer.
 */

const STORAGE_KEY = 'va.demo.db';
/** Depois disso os dados são recriados: senão os prazos das vagas de exemplo venceriam. */
const MAX_AGE_DAYS = 7;
const DAY_MS = 86_400_000;

export interface CompanyRow {
  id: number;
  email: string;
  legalName: string;
  tradeName: string;
  cnpj: string | null;
  description: string | null;
  website: string | null;
  phone: string | null;
  updatedAt: string;
}

export interface EstablishmentRow {
  id: number;
  companyId: number;
  name: string;
  zipCode: string;
  street: string;
  number: string;
  complement: string | null;
  neighborhood: string;
  city: string;
  state: string;
  latitude: number;
  longitude: number;
}

export interface JobRow {
  id: number;
  companyId: number;
  establishmentId: number;
  categoryId: number;
  title: string;
  description: string;
  responsibilities: string;
  requirements: string;
  desirableRequirements: string | null;
  salaryMin: number | null;
  salaryMax: number | null;
  contractType: ContractType;
  workSchedule: string;
  benefits: string | null;
  experienceLevel: ExperienceLevel;
  status: JobStatus;
  publishedAt: string | null;
  /** `yyyy-MM-dd` */
  applicationDeadline: string;
  updatedAt: string;
}

export interface CandidateRow {
  id: number;
  email: string;
  fullName: string;
  phone: string | null;
  city: string | null;
  state: string | null;
  professionalSummary: string | null;
  experiences: Experience[];
  educations: Education[];
  skills: string[];
}

export interface ApplicationRow {
  id: number;
  candidateId: number;
  jobId: number;
  resumeId: number | null;
  message: string | null;
  status: ApplicationStatus;
  appliedAt: string;
  statusUpdatedAt: string;
}

export interface FavoriteRow {
  candidateId: number;
  jobId: number;
  createdAt: string;
}

export interface DemoDb {
  seedVersion: number;
  createdAt: number;
  nextId: number;
  categories: Category[];
  companies: CompanyRow[];
  establishments: EstablishmentRow[];
  jobs: JobRow[];
  candidates: CandidateRow[];
  applications: ApplicationRow[];
  favorites: FavoriteRow[];
}

interface MonthsRange {
  startMonthsAgo: number;
  endMonthsAgo: number | null;
}

interface DemoSeed {
  categories: Category[];
  companies: Omit<CompanyRow, 'updatedAt'>[];
  establishments: EstablishmentRow[];
  jobs: (Omit<JobRow, 'publishedAt' | 'applicationDeadline' | 'updatedAt'> & {
    publishedDaysAgo: number | null;
    deadlineInDays: number;
  })[];
  candidates: (Omit<CandidateRow, 'experiences' | 'educations' | 'skills'> & {
    experiences: (Omit<Experience, 'startDate' | 'endDate'> & MonthsRange)[];
    educations: ({ institution: string; course: string; level: EducationLevel } & MonthsRange)[];
  })[];
  applications: (Omit<ApplicationRow, 'resumeId' | 'appliedAt' | 'statusUpdatedAt'> & {
    appliedDaysAgo: number;
    statusUpdatedDaysAgo: number;
  })[];
  favorites: { candidateId: number; jobId: number; createdDaysAgo: number }[];
}

export const DEMO_SEED = seedJson as unknown as DemoSeed;
const SEED_VERSION = hash(JSON.stringify(seedJson));

/** Hoje no fuso de Brasília (`yyyy-MM-dd`), como no backend (`BrazilTime`). */
export function brazilToday(now = Date.now()): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' }).format(now);
}

export function createDb(now = Date.now()): DemoDb {
  const today = brazilToday(now);
  const daysAgo = (days: number) => new Date(now - days * DAY_MS).toISOString();
  const nowIso = new Date(now).toISOString();
  const period = ({ startMonthsAgo, endMonthsAgo }: MonthsRange) => ({
    startDate: addMonths(today, -startMonthsAgo),
    endDate: endMonthsAgo === null ? null : addMonths(today, -endMonthsAgo),
  });

  return {
    seedVersion: SEED_VERSION,
    createdAt: now,
    nextId: 1000, // acima de todos os ids do seed
    categories: structuredClone(DEMO_SEED.categories),
    companies: DEMO_SEED.companies.map((c) => ({ ...c, updatedAt: nowIso })),
    establishments: structuredClone(DEMO_SEED.establishments),
    jobs: DEMO_SEED.jobs.map(({ publishedDaysAgo, deadlineInDays, ...job }) => ({
      ...job,
      publishedAt: publishedDaysAgo === null ? null : daysAgo(publishedDaysAgo),
      applicationDeadline: addDays(today, deadlineInDays),
      updatedAt: nowIso,
    })),
    candidates: DEMO_SEED.candidates.map((c) => ({
      ...c,
      experiences: c.experiences.map(({ companyName, position, description, ...range }) => ({
        companyName,
        position,
        description,
        ...period(range),
      })),
      educations: c.educations.map(({ institution, course, level, ...range }) => ({
        institution,
        course,
        level,
        ...period(range),
      })),
      skills: [],
    })),
    applications: DEMO_SEED.applications.map(({ appliedDaysAgo, statusUpdatedDaysAgo, ...a }) => ({
      ...a,
      resumeId: null,
      appliedAt: daysAgo(appliedDaysAgo),
      statusUpdatedAt: daysAgo(statusUpdatedDaysAgo),
    })),
    favorites: DEMO_SEED.favorites.map(({ createdDaysAgo, ...f }) => ({ ...f, createdAt: daysAgo(createdDaysAgo) })),
  };
}

/** Lê os dados salvos ou recria os de exemplo (primeira visita, dados antigos ou seed atualizado). */
export function loadDb(): DemoDb {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? 'null') as DemoDb | null;
    if (saved?.seedVersion === SEED_VERSION && Date.now() - saved.createdAt < MAX_AGE_DAYS * DAY_MS) {
      return saved;
    }
  } catch {
    // Conteúdo inválido: recria abaixo.
  }
  const db = createDb();
  saveDb(db);
  return db;
}

export function saveDb(db: DemoDb): void {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(db));
}

export function clearDb(): void {
  localStorage.removeItem(STORAGE_KEY);
}

function addDays(date: string, days: number): string {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

/** Soma meses mantendo o dia, limitado ao último dia do mês de destino (como `DateOnly.AddMonths`). */
function addMonths(date: string, months: number): string {
  const [year, month, day] = date.split('-').map(Number);
  const lastDay = new Date(Date.UTC(year, month + months, 0)).getUTCDate();
  return new Date(Date.UTC(year, month - 1 + months, Math.min(day, lastDay))).toISOString().slice(0, 10);
}

function hash(text: string): number {
  let value = 0;
  for (let i = 0; i < text.length; i++) {
    value = (Math.imul(value, 31) + text.charCodeAt(i)) | 0;
  }
  return value;
}
