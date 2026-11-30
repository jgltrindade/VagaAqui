import { ApplicationStatus } from './application.model';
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
  Auxiliary: 'Auxiliar',
  Assistant: 'Assistente',
  Technician: 'Técnico',
  Analyst: 'Analista',
  Supervisor: 'Supervisor',
  Coordinator: 'Coordenador',
  Manager: 'Gerente',
};

/**
 * Níveis agrupados para os seletores: a maioria das profissões usa o cargo (auxiliar, analista...);
 * júnior/pleno/sênior é mais comum em áreas como tecnologia.
 */
export const EXPERIENCE_LEVEL_GROUPS: { label: string; options: { value: ExperienceLevel; label: string }[] }[] = [
  { label: 'Por cargo', levels: ['Auxiliary', 'Assistant', 'Technician', 'Analyst', 'Supervisor', 'Coordinator', 'Manager'] },
  { label: 'Por experiência', levels: ['NoExperience', 'Internship', 'Junior', 'MidLevel', 'Senior', 'Specialist'] },
].map((g) => ({
  label: g.label,
  options: (g.levels as ExperienceLevel[]).map((value) => ({ value, label: EXPERIENCE_LEVEL_LABELS[value] })),
}));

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

/** Status da candidatura como o candidato e a empresa leem. "Rejected" usa uma linguagem mais cuidadosa. */
export const APPLICATION_STATUS_LABELS: Record<ApplicationStatus, string> = {
  Submitted: 'Enviada',
  UnderReview: 'Em análise',
  InSelection: 'Em processo seletivo',
  Approved: 'Aprovada',
  Rejected: 'Não selecionada',
  Cancelled: 'Cancelada',
};

/** Rótulos das ações da empresa para avançar o processo. */
export const APPLICATION_ACTION_LABELS: Partial<Record<ApplicationStatus, string>> = {
  UnderReview: 'Marcar como em análise',
  InSelection: 'Chamar para o processo seletivo',
  Approved: 'Aprovar candidato',
  Rejected: 'Não seguir com o candidato',
};
