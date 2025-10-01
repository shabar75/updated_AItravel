import { TravelAgency, AgencyFilterOptions } from '@shared/travel-agency';
import { travelAgencies } from '@/lib/travel-agencies';
import { airports } from '@/lib/airport-data';

export class TravelAgencyService {
  /**
   * Filter travel agencies based on search criteria
   */
  static filterAgencies(options: AgencyFilterOptions): TravelAgency[] {
    let filteredAgencies = [...travelAgencies];

    // Filter by origin IATA code
    if (options.originIata) {
      const originAirport = airports.find(a => a.code === options.originIata);
      const originCity = originAirport?.city;
      const originCountry = originAirport?.country;

      filteredAgencies = filteredAgencies.filter(agency => {
        // Check IATA code coverage
        if (agency.coverage.iata?.includes(options.originIata!)) {
          return true;
        }
        
        // Check city coverage
        if (originCity && agency.coverage.cities?.includes(originCity)) {
          return true;
        }
        
        // Check country coverage
        if (originCountry && agency.coverage.countries?.includes(originCountry)) {
          return true;
        }
        
        // Check geographic coverage (within radius)
        if (agency.coverage.geo && originAirport) {
          const distance = this.calculateDistance(
            agency.coverage.geo.lat,
            agency.coverage.geo.lng,
            originAirport.latitude || 0,
            originAirport.longitude || 0
          );
          return distance <= agency.coverage.geo.radiusKm;
        }
        
        return false;
      });
    }

    // Filter by destination IATA code (optional secondary filter)
    if (options.destinationIata && filteredAgencies.length > 0) {
      const destAirport = airports.find(a => a.code === options.destinationIata);
      const destCity = destAirport?.city;
      const destCountry = destAirport?.country;

      // Boost agencies that also cover destination (don't exclude, just prioritize)
      filteredAgencies = filteredAgencies.sort((a, b) => {
        const aCoversDestination = this.agencyCoversLocation(a, options.destinationIata!, destCity, destCountry);
        const bCoversDestination = this.agencyCoversLocation(b, options.destinationIata!, destCity, destCountry);
        
        if (aCoversDestination && !bCoversDestination) return -1;
        if (!aCoversDestination && bCoversDestination) return 1;
        return 0;
      });
    }

    // Filter by specialty
    if (options.specialty) {
      filteredAgencies = filteredAgencies.filter(agency =>
        agency.specialties.some(specialty => 
          specialty.toLowerCase().includes(options.specialty!.toLowerCase())
        )
      );
    }

    // Filter by language
    if (options.language) {
      filteredAgencies = filteredAgencies.filter(agency =>
        agency.languages?.includes(options.language!)
      );
    }

    // Sort by rating (highest first) and verification status
    filteredAgencies.sort((a, b) => {
      // Prioritize recently verified agencies
      if (a.lastVerified && !b.lastVerified) return -1;
      if (!a.lastVerified && b.lastVerified) return 1;
      
      // Then by rating
      const ratingA = a.rating || 0;
      const ratingB = b.rating || 0;
      if (ratingA !== ratingB) return ratingB - ratingA;
      
      // Finally by name alphabetically
      return a.name.localeCompare(b.name);
    });

    return filteredAgencies;
  }

  /**
   * Filter agencies by location (for hotel searches)
   */
  static filterAgenciesByLocation(filters: { location?: string }): TravelAgency[] {
    if (!filters.location) return [];

    const locationLower = filters.location.toLowerCase();
    
    return travelAgencies
      .filter(agency => {
        // Match by cities in coverage
        const citiesMatch = agency.coverage.cities?.some(city => 
          city.toLowerCase().includes(locationLower)
        );
        
        // Match by countries in coverage
        const countriesMatch = agency.coverage.countries?.some(country =>
          country.toLowerCase().includes(locationLower)
        );
        
        // Match by agency physical location from address
        const agencyLocationMatch = 
          agency.contact.address?.toLowerCase().includes(locationLower);

        return citiesMatch || countriesMatch || agencyLocationMatch;
      })
      .sort((a, b) => {
        // Prioritize agencies with higher ratings
        if (a.rating && b.rating) {
          return b.rating - a.rating;
        }
        return 0;
      })
      .slice(0, 20); // Limit results
  }

  /**
   * Get agencies near a specific location (origin airport)
   */
  static getLocalAgencies(originIata: string): TravelAgency[] {
    return this.filterAgencies({ originIata });
  }

  /**
   * Get agencies with specific specialty
   */
  static getSpecialtyAgencies(specialty: string): TravelAgency[] {
    return this.filterAgencies({ specialty });
  }

  /**
   * Check if agency covers a specific location
   */
  private static agencyCoversLocation(agency: TravelAgency, iata?: string, city?: string, country?: string): boolean {
    if (iata && agency.coverage.iata?.includes(iata)) return true;
    if (city && agency.coverage.cities?.includes(city)) return true;
    if (country && agency.coverage.countries?.includes(country)) return true;
    return false;
  }

  /**
   * Calculate distance between two points using Haversine formula
   */
  private static calculateDistance(lat1: number, lng1: number, lat2: number, lng2: number): number {
    const R = 6371; // Earth's radius in kilometers
    const dLat = this.deg2rad(lat2 - lat1);
    const dLng = this.deg2rad(lng2 - lng1);
    const a = 
      Math.sin(dLat/2) * Math.sin(dLat/2) +
      Math.cos(this.deg2rad(lat1)) * Math.cos(this.deg2rad(lat2)) * 
      Math.sin(dLng/2) * Math.sin(dLng/2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a));
    return R * c;
  }

  private static deg2rad(deg: number): number {
    return deg * (Math.PI/180);
  }

  /**
   * Format phone number for tel: links
   */
  static formatPhoneLink(phone: string): string {
    return phone.replace(/[^\d+]/g, '');
  }

  /**
   * Generate WhatsApp message URL
   */
  static generateWhatsAppUrl(phone: string, message?: string): string {
    const cleanPhone = this.formatPhoneLink(phone);
    const encodedMessage = message ? encodeURIComponent(message) : '';
    return `https://wa.me/${cleanPhone}${encodedMessage ? `?text=${encodedMessage}` : ''}`;
  }

  /**
   * Generate email with prefilled subject and body
   */
  static generateEmailUrl(email: string, subject?: string, body?: string): string {
    const params = new URLSearchParams();
    if (subject) params.set('subject', subject);
    if (body) params.set('body', body);
    
    const paramString = params.toString();
    return `mailto:${email}${paramString ? `?${paramString}` : ''}`;
  }
}