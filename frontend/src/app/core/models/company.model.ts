export interface CompanyProfile {
  id: number;
  legalName: string;
  tradeName: string;
  email: string;
  cnpj: string | null;
  description: string | null;
  website: string | null;
  phone: string | null;
  hasLogo: boolean;
  updatedAt: string;
}

export interface UpdateCompanyProfileRequest {
  legalName: string;
  tradeName: string;
  cnpj: string | null;
  description: string | null;
  website: string | null;
  phone: string | null;
}

export interface Establishment {
  id: number;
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
  jobsCount: number;
  publishedJobsCount: number;
}

export interface EstablishmentRequest {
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

export interface CompanyDashboard {
  totalJobs: number;
  activeJobs: number;
  draftJobs: number;
  pausedJobs: number;
  closedOrExpiredJobs: number;
  establishments: number;
  totalApplications: number;
  pendingApplications: number;
}

export interface GeoPoint {
  latitude: number;
  longitude: number;
}

export interface GeocodingResult extends GeoPoint {
  displayName: string;
  street: string | null;
  number: string | null;
  neighborhood: string | null;
  city: string | null;
  state: string | null;
  zipCode: string | null;
}

export interface AddressQuery {
  street: string;
  number: string | null;
  neighborhood: string | null;
  city: string;
  state: string;
  zipCode: string | null;
}
