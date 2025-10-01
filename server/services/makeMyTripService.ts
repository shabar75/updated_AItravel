import axios from 'axios';
import * as cheerio from 'cheerio';

interface MakeMyTripSearchParams {
  from: string;
  to: string;
  date: string; // DD-MM-YYYY format
  passengers?: number;
  cabinClass?: string;
}

interface MakeMyTripFlightData {
  id: string;
  airline: {
    name: string;
    code: string;
    logo?: string;
  };
  departure: {
    airport: string;
    city: string;
    code: string;
    time: string;
  };
  arrival: {
    airport: string;
    city: string;
    code: string;
    time: string;
  };
  duration: string;
  stops: number;
  price: {
    amount: number;
    currency: string;
  };
  seatsAvailable: number;
  refundable: boolean;
  cabinClass: string;
  aircraft: string;
  bookingUrl: string;
}

class MakeMyTripService {
  private baseUrl = 'https://www.makemytrip.com';
  private flightSearchUrl = 'https://flights.makemytrip.com/makemytrip';

  constructor() {
    console.log('MakeMyTrip service initialized');
  }

  /**
   * Search for flights on MakeMyTrip using web scraping as fallback
   */
  async searchFlights(params: MakeMyTripSearchParams): Promise<MakeMyTripFlightData[]> {
    try {
      console.log('Searching MakeMyTrip flights with params:', params);
      
      // Format date from YYYY-MM-DD to DD-MM-YYYY
      const formattedDate = this.formatDateForMakeMyTrip(params.date);
      
      // Try modern MakeMyTrip search first
      const modernResults = await this.searchModernMakeMyTrip(params, formattedDate);
      if (modernResults.length > 0) {
        return modernResults;
      }

      // Fallback to legacy API if available
      const legacyResults = await this.searchLegacyMakeMyTrip(params, formattedDate);
      return legacyResults;

    } catch (error: any) {
      console.error('MakeMyTrip flight search error:', error.message);
      return [];
    }
  }

  /**
   * Search using modern MakeMyTrip website with responsible scraping
   */
  private async searchModernMakeMyTrip(params: MakeMyTripSearchParams, formattedDate: string): Promise<MakeMyTripFlightData[]> {
    try {
      const searchUrl = this.buildModernSearchUrl(params, formattedDate);
      console.log('Attempting modern MakeMyTrip search:', searchUrl);

      const response = await axios.get(searchUrl, {
        headers: {
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/91.0.4472.124 Safari/537.36',
          'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/webp,*/*;q=0.8',
          'Accept-Language': 'en-US,en;q=0.5',
          'Accept-Encoding': 'gzip, deflate, br',
          'DNT': '1',
          'Connection': 'keep-alive',
          'Upgrade-Insecure-Requests': '1',
        },
        timeout: 15000,
        maxRedirects: 5
      });

      if (response.status === 200) {
        return this.parseModernMakeMyTripResponse(response.data, params);
      }

      return [];
    } catch (error: any) {
      console.warn('Modern MakeMyTrip search failed:', error.message);
      return [];
    }
  }

  /**
   * Search using legacy MakeMyTrip API endpoints (as fallback)
   */
  private async searchLegacyMakeMyTrip(params: MakeMyTripSearchParams, formattedDate: string): Promise<MakeMyTripFlightData[]> {
    try {
      const legacyUrl = this.buildLegacySearchUrl(params, formattedDate);
      console.log('Attempting legacy MakeMyTrip search:', legacyUrl);

      const response = await axios.get(legacyUrl, {
        headers: {
          'User-Agent': 'MakeMyTripBot/1.0',
          'Accept': 'application/json,text/html,application/xhtml+xml',
        },
        timeout: 10000
      });

      if (response.status === 200 && response.data) {
        return this.parseLegacyMakeMyTripResponse(response.data, params);
      }

      return [];
    } catch (error: any) {
      console.warn('Legacy MakeMyTrip search failed:', error.message);
      return [];
    }
  }

  /**
   * Build modern search URL for MakeMyTrip
   */
  private buildModernSearchUrl(params: MakeMyTripSearchParams, formattedDate: string): string {
    const { from, to, passengers = 1, cabinClass = 'economy' } = params;
    
    // Modern MakeMyTrip search URL pattern
    const searchParams = new URLSearchParams({
      from: from,
      to: to,
      departure: formattedDate,
      travellers: passengers.toString(),
      class: cabinClass,
      tripType: 'oneway'
    });

    return `${this.baseUrl}/flight/search?${searchParams.toString()}`;
  }

  /**
   * Build legacy search URL based on the old API pattern
   */
  private buildLegacySearchUrl(params: MakeMyTripSearchParams, formattedDate: string): string {
    const { from, to, passengers = 1 } = params;
    const adult = passengers;
    const children = 0;
    const infant = 0;
    const cabinCode = 'E'; // Economy

    // Legacy format: /search/O/O/E/1/0/0/S/V0/BLR_HYD_12-12-2024
    return `${this.flightSearchUrl}/search/O/O/${cabinCode}/${adult}/${children}/${infant}/S/V0/${from}_${to}_${formattedDate}`;
  }

  /**
   * Parse modern MakeMyTrip HTML response
   */
  private parseModernMakeMyTripResponse(html: string, params: MakeMyTripSearchParams): MakeMyTripFlightData[] {
    try {
      const $ = cheerio.load(html);
      const flights: MakeMyTripFlightData[] = [];

      // Look for flight data in script tags or data attributes
      $('script').each((_, element) => {
        const scriptContent = $(element).html();
        if (scriptContent && (scriptContent.includes('flightList') || scriptContent.includes('searchResults'))) {
          try {
            // Try to extract JSON data from script tags
            const jsonMatch = scriptContent.match(/flightList["\s]*:[^}]+}]}/);
            if (jsonMatch) {
              const flightData = JSON.parse(jsonMatch[0]);
              flights.push(...this.transformModernFlightData(flightData, params));
            }
          } catch (parseError) {
            console.warn('Failed to parse flight data from script tag');
          }
        }
      });

      // Also try to parse from flight cards/elements
      $('.flight-card, .flight-item, [data-testid*="flight"]').each((_, element) => {
        try {
          const flightInfo = this.extractFlightFromElement($, element, params);
          if (flightInfo) {
            flights.push(flightInfo);
          }
        } catch (extractError) {
          console.warn('Failed to extract flight from element');
        }
      });

      console.log(`Extracted ${flights.length} flights from modern MakeMyTrip`);
      return flights.slice(0, 10); // Limit results
    } catch (error) {
      console.error('Error parsing modern MakeMyTrip response:', error);
      return [];
    }
  }

  /**
   * Parse legacy MakeMyTrip API response
   */
  private parseLegacyMakeMyTripResponse(data: any, params: MakeMyTripSearchParams): MakeMyTripFlightData[] {
    try {
      let flightsList = [];
      
      if (Array.isArray(data)) {
        flightsList = data;
      } else if (data.flights && Array.isArray(data.flights)) {
        flightsList = data.flights;
      } else if (typeof data === 'string') {
        // Try to extract JSON from string response
        const jsonMatch = data.match(/var flightsData = (.+);/);
        if (jsonMatch) {
          flightsList = JSON.parse(jsonMatch[1]);
        }
      }

      const flights: MakeMyTripFlightData[] = flightsList.map((flight: any, index: number): MakeMyTripFlightData | null => {
        return this.transformLegacyFlightData(flight, index, params);
      }).filter((flight: MakeMyTripFlightData | null): flight is MakeMyTripFlightData => flight !== null && flight.price.amount > 0); // Only flights with real pricing

      console.log(`Parsed ${flights.length} flights from legacy MakeMyTrip`);
      return flights.slice(0, 10);
    } catch (error) {
      console.error('Error parsing legacy MakeMyTrip response:', error);
      return [];
    }
  }

  /**
   * Transform modern flight data to our format
   */
  private transformModernFlightData(flightData: any, params: MakeMyTripSearchParams): MakeMyTripFlightData[] {
    try {
      if (!flightData || !Array.isArray(flightData)) {
        return [];
      }

      return flightData.map((flight: any, index: number) => {
        // Extract real flight data from MakeMyTrip response
        return {
          id: `mmt-modern-${flight.id || index}`,
          airline: {
            name: flight.airline || 'Unknown Airline',
            code: flight.airlineCode || 'XX',
            logo: this.getAirlineLogo(flight.airlineCode)
          },
          departure: {
            airport: `${this.getCityName(params.from)} Airport`,
            city: this.getCityName(params.from),
            code: params.from,
            time: flight.departureTime || new Date().toISOString()
          },
          arrival: {
            airport: `${this.getCityName(params.to)} Airport`,
            city: this.getCityName(params.to),
            code: params.to,
            time: flight.arrivalTime || new Date().toISOString()
          },
          duration: flight.duration || this.calculateDuration(flight.departureTime, flight.arrivalTime),
          stops: flight.stops || 0,
          price: flight.price ? {
            amount: typeof flight.price === 'number' ? flight.price : parseInt(flight.price.toString()),
            currency: flight.currency || 'INR'
          } : {
            amount: 0,
            currency: 'INR'
          },
          seatsAvailable: flight.seatsAvailable || undefined,
          refundable: flight.refundable || false,
          cabinClass: params.cabinClass || 'economy',
          aircraft: flight.aircraft || 'Commercial Aircraft',
          bookingUrl: flight.bookingUrl || `https://www.makemytrip.com`
        };
      }).filter(flight => flight.price.amount > 0); // Only include flights with real pricing
    } catch (error) {
      console.error('Error transforming modern flight data:', error);
      return [];
    }
  }

  /**
   * Transform legacy flight data to our format
   */
  private transformLegacyFlightData(flight: any, index: number, params: MakeMyTripSearchParams): MakeMyTripFlightData | null {
    try {
      const legs = flight.le || [];
      if (legs.length === 0) return null;

      const firstLeg = legs[0];
      const lastLeg = legs[legs.length - 1];

      return {
        id: `mmt-${flight.fi || index}`,
        airline: {
          name: firstLeg.an || 'Unknown Airline',
          code: firstLeg.ac || 'XX',
          logo: this.getAirlineLogo(firstLeg.ac)
        },
        departure: {
          airport: `${this.getCityName(params.from)} Airport`,
          city: this.getCityName(params.from),
          code: params.from,
          time: firstLeg.fdt || firstLeg.fd
        },
        arrival: {
          airport: `${this.getCityName(params.to)} Airport`,
          city: this.getCityName(params.to),
          code: params.to,
          time: lastLeg.fat || lastLeg.fa
        },
        duration: flight.td || this.calculateDuration(firstLeg.fdt, lastLeg.fat),
        stops: legs.length - 1,
        price: flight.raf || flight.af ? {
          amount: flight.raf || flight.af,
          currency: 'INR'
        } : { amount: 0, currency: 'INR' },
        seatsAvailable: 0, // No seat data available from legacy API
        refundable: false,
        cabinClass: params.cabinClass || 'economy',
        aircraft: 'Commercial Aircraft',
        bookingUrl: `https://www.makemytrip.com/flight/reviewDetails/?${this.buildBookingParams(flight, params)}`
      };
    } catch (error) {
      console.warn('Error transforming legacy flight data:', error);
      return null;
    }
  }

  /**
   * Extract flight info from DOM element
   */
  private extractFlightFromElement($: any, element: any, params: MakeMyTripSearchParams): MakeMyTripFlightData | null {
    try {
      const $el = $(element);
      
      const airline = $el.find('.airline-name, [data-testid*="airline"]').text().trim();
      const price = $el.find('.price, [data-testid*="price"]').text().replace(/[^\d]/g, '');
      const duration = $el.find('.duration, [data-testid*="duration"]').text().trim();
      const departTime = $el.find('.depart-time, [data-testid*="depart"]').text().trim();
      const arrivalTime = $el.find('.arrival-time, [data-testid*="arrival"]').text().trim();

      if (airline && price && duration) {
        return {
          id: `mmt-scraped-${Date.now()}`,
          airline: {
            name: airline,
            code: airline.substring(0, 2).toUpperCase(),
            logo: undefined
          },
          departure: {
            airport: `${this.getCityName(params.from)} Airport`,
            city: this.getCityName(params.from),
            code: params.from,
            time: departTime
          },
          arrival: {
            airport: `${this.getCityName(params.to)} Airport`,
            city: this.getCityName(params.to),
            code: params.to,
            time: arrivalTime
          },
          duration: duration,
          stops: 0,
          price: {
            amount: parseInt(price) || 0,
            currency: 'INR'
          },
          seatsAvailable: 0, // No seat data from DOM scraping
          refundable: false,
          cabinClass: params.cabinClass || 'economy',
          aircraft: 'Commercial Aircraft',
          bookingUrl: `https://www.makemytrip.com`
        };
      }

      return null;
    } catch (error) {
      return null;
    }
  }

  /**
   * Helper methods
   */
  private formatDateForMakeMyTrip(date: string): string {
    // Convert YYYY-MM-DD to DD-MM-YYYY
    const [year, month, day] = date.split('-');
    return `${day}-${month}-${year}`;
  }

  private getCityName(code: string): string {
    const cities: { [key: string]: string } = {
      'BOM': 'Mumbai', 'DEL': 'Delhi', 'BLR': 'Bangalore', 'MAA': 'Chennai',
      'CCU': 'Kolkata', 'HYD': 'Hyderabad', 'AMD': 'Ahmedabad', 'GOI': 'Goa',
      'COK': 'Kochi', 'TRV': 'Trivandrum', 'NYC': 'New York', 'LAX': 'Los Angeles',
      'LHR': 'London', 'DXB': 'Dubai', 'SIN': 'Singapore'
    };
    return cities[code] || code;
  }

  private getAirlineLogo(code: string): string | undefined {
    const logos: { [key: string]: string } = {
      'AI': '/assets/airlines/air-india.png',
      'UK': '/assets/airlines/vistara.png',
      'SG': '/assets/airlines/spicejet.png',
      '6E': '/assets/airlines/indigo.png',
      'G8': '/assets/airlines/go-air.png'
    };
    return logos[code];
  }

  private calculateDuration(departTime: string, arrivalTime: string): string {
    try {
      const dep = new Date(departTime);
      const arr = new Date(arrivalTime);
      const diffMs = arr.getTime() - dep.getTime();
      const diffHours = Math.floor(diffMs / (1000 * 60 * 60));
      const diffMinutes = Math.floor((diffMs % (1000 * 60 * 60)) / (1000 * 60));
      return `${diffHours}h ${diffMinutes}m`;
    } catch {
      return '2h 30m';
    }
  }

  private buildBookingParams(flight: any, params: MakeMyTripSearchParams): string {
    return new URLSearchParams({
      from: params.from,
      to: params.to,
      date: params.date,
      flightId: flight.fi || '',
      passengers: (params.passengers || 1).toString()
    }).toString();
  }
}

export default MakeMyTripService;