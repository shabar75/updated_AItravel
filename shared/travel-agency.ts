export interface TravelAgency {
  id: string;
  name: string;
  coverage: {
    countries?: string[];
    cities?: string[];
    iata?: string[];
    geo?: {
      lat: number;
      lng: number;
      radiusKm: number;
    };
  };
  specialties: string[];
  certifications?: string[];
  languages?: string[];
  rating?: number;
  fees?: string;
  hours?: string;
  timezone?: string;
  contact: {
    phone?: string;
    email?: string;
    website?: string;
    whatsapp?: string;
    address?: string;
  };
  notes?: string;
  lastVerified?: string;
}

export interface AgencyFilterOptions {
  originIata?: string;
  destinationIata?: string;
  language?: string;
  specialty?: string;
  country?: string;
  city?: string;
}