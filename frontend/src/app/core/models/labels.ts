import { EducationLevel } from './candidate.model';
import { ContractType, ExperienceLevel, JobStatus } from './job.model';

/** Rótulos em português para os valores enviados pela API. */
export const CONTRACT_TYPE_LABELS: Record<ContractType, string> = {
  Clt: 'CLT',
  Pj: 'PJ',
  Internship: 'Estágio',
  Apprentice: 'Jovem aprendiz',
  Temporary: 'Temporário',
  SelfEmployed: 'Autônomo',
};

export const EXPERIENCE_LEVEL_LABELS: Record<ExperienceLevel, string> = {
  NoExperience: 'Sem experiência',
  Internship: 'Estágio',
  Junior: 'Júnior',
  MidLevel: 'Pleno',
  Senior: 'Sênior',
  Specialist: 'Especialista',
};

export const JOB_STATUS_LABELS: Record<JobStatus, string> = {
  Draft: 'Rascunho',
  Published: 'Publicada',
  Paused: 'Pausada',
  Closed: 'Encerrada',
};

export const EDUCATION_LEVEL_LABELS: Record<EducationLevel, string> = {
  ElementarySchool: 'Ensino fundamental',
  HighSchool: 'Ensino médio',
  Technical: 'Curso técnico',
  Undergraduate: 'Graduação',
  Postgraduate: 'Pós-graduação / MBA',
  Masters: 'Mestrado',
  Doctorate: 'Doutorado',
};

/** Pares valor/rótulo na ordem de declaração, para selects. */
export function options<T extends string>(labels: Record<T, string>): { value: T; label: string }[] {
  return (Object.keys(labels) as T[]).map((value) => ({ value, label: labels[value] }));
}

export const BRAZILIAN_STATES = [
  'AC', 'AL', 'AP', 'AM', 'BA', 'CE', 'DF', 'ES', 'GO', 'MA', 'MT', 'MS', 'MG', 'PA',
  'PB', 'PR', 'PE', 'PI', 'RJ', 'RN', 'RS', 'RO', 'RR', 'SC', 'SP', 'SE', 'TO',
] as const;
