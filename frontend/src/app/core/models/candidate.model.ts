export type EducationLevel =
  | 'ElementarySchool'
  | 'HighSchool'
  | 'Technical'
  | 'Undergraduate'
  | 'Postgraduate'
  | 'Masters'
  | 'Doctorate';

export interface Experience {
  companyName: string;
  position: string;
  /** `yyyy-MM-dd` */
  startDate: string;
  endDate: string | null;
  description: string | null;
}

export interface Education {
  institution: string;
  course: string;
  level: EducationLevel;
  startDate: string;
  endDate: string | null;
}

export interface ResumeInfo {
  id: number;
  fileName: string;
  sizeBytes: number;
  uploadedAt: string;
}

export interface CandidateProfile {
  id: number;
  fullName: string;
  email: string;
  phone: string | null;
  city: string | null;
  state: string | null;
  professionalSummary: string | null;
  experiences: Experience[];
  educations: Education[];
  skills: string[];
  resume: ResumeInfo | null;
}

export interface UpdateCandidateProfileRequest {
  fullName: string;
  phone: string | null;
  city: string | null;
  state: string | null;
  professionalSummary: string | null;
  experiences: Experience[];
  educations: Education[];
  skills: string[];
}
