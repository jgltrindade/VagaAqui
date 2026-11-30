import { JobViewerContext } from './application.model';

export type ContractType = 'Clt' | 'Pj' | 'Internship' | 'Apprentice' | 'Temporary' | 'SelfEmployed';
/** Nível da vaga: por experiência (júnior, pleno...) ou por cargo (auxiliar, analista...). */
export type ExperienceLevel =
  | 'NoExperience'
  | 'Internship'
  | 'Junior'
  | 'MidLevel'
  | 'Senior'
  | 'Specialist'
  | 'Auxiliary'
  | 'Assistant'
  | 'Technician'
  | 'Analyst'
  | 'Supervisor'
  | 'Coordinator'
  | 'Manager';
export type JobStatus = 'Draft' | 'Published' | 'Paused' | 'Closed';

export interface PagedResult<T> {
  items: T[];
  totalCount: number;
  page: number;
  pageSize: number;
  totalPages: number;
  hasNextPage: boolean;
}

export interface Category {
  id: number;
  name: string;
  slug: string;
  icon: string;
}

export interface JobCompanyInfo {
  id: number;
  tradeName: string;
  description: string | null;
  website: string | null;
  hasLogo: boolean;
}

export interface JobEstablishmentInfo {
  id: number;
  name: string;
  street: string;
  number: string;
  complement: string | null;
  neighborhood: string;
  city: string;
  state: string;
  zipCode: string;
  latitude: number;
  longitude: number;
}

export interface JobDetails {
  id: number;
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
  applicationDeadline: string;
  isExpired: boolean;
  updatedAt: string;
  category: Category;
  company: JobCompanyInfo;
  establishment: JobEstablishmentInfo;
  /** Situação do candidato autenticado (nulo para visitantes e empresas). */
  viewer: JobViewerContext | null;
}

export interface CompanyJobListItem {
  id: number;
  title: string;
  status: JobStatus;
  isExpired: boolean;
  applicationDeadline: string;
  publishedAt: string | null;
  updatedAt: string;
  categoryName: string;
  establishmentId: number;
  establishmentName: string;
  city: string;
  applicationsCount: number;
  pendingApplicationsCount: number;
}

export interface JobRequest {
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
  categoryId: number;
  establishmentId: number;
  /** Formato ISO `yyyy-MM-dd`. */
  applicationDeadline: string;
}
