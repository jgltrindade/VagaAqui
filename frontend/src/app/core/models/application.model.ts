import { Education, Experience } from './candidate.model';
import { JobStatus } from './job.model';
import { JobSummary } from './search.model';

export type ApplicationStatus = 'Submitted' | 'UnderReview' | 'InSelection' | 'Approved' | 'Rejected' | 'Cancelled';

/** Candidatura vista pelo candidato. */
export interface MyApplication {
  id: number;
  status: ApplicationStatus;
  appliedAt: string;
  statusUpdatedAt: string;
  message: string | null;
  hasResume: boolean;
  jobId: number;
  jobTitle: string;
  jobStatus: JobStatus;
  jobIsExpired: boolean;
  companyName: string;
  neighborhood: string;
  city: string;
  state: string;
}

/** Candidato na lista de uma vaga (visão da empresa). */
export interface JobApplicant {
  id: number;
  status: ApplicationStatus;
  appliedAt: string;
  statusUpdatedAt: string;
  hasResume: boolean;
  candidateName: string;
  city: string | null;
  state: string | null;
  professionalSummary: string | null;
  skills: string[];
}

export interface JobApplicants {
  jobId: number;
  jobTitle: string;
  jobStatus: JobStatus;
  applications: JobApplicant[];
}

export interface ApplicantProfile {
  fullName: string;
  email: string;
  phone: string | null;
  city: string | null;
  state: string | null;
  professionalSummary: string | null;
  experiences: Experience[];
  educations: Education[];
  skills: string[];
}

export interface ApplicationDetails {
  id: number;
  status: ApplicationStatus;
  appliedAt: string;
  statusUpdatedAt: string;
  message: string | null;
  hasResume: boolean;
  resumeFileName: string | null;
  jobId: number;
  jobTitle: string;
  allowedNextStatuses: ApplicationStatus[];
  candidate: ApplicantProfile;
}

export interface FavoriteJob {
  savedAt: string;
  isAvailable: boolean;
  job: JobSummary;
}

/** Situação do candidato autenticado em relação a uma vaga (detalhes da vaga). */
export interface JobViewerContext {
  isFavorite: boolean;
  applicationId: number | null;
  applicationStatus: ApplicationStatus | null;
}

/** Processo em andamento (ainda pode mudar). */
export function isOpenApplication(status: ApplicationStatus): boolean {
  return status === 'Submitted' || status === 'UnderReview' || status === 'InSelection';
}
