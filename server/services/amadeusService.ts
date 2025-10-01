import axios from 'axios';

interface AmadeusSearchParams {
  originLocationCode: string;
  destinationLocationCode: string;
  departureDate: string;
  adults: number;
  returnDate?: string;
  travelClass?: string;
}

interface AmadeusFlightOffer {
  id: string;
  source: string;
  instantTicketingRequired: boolean;
  nonHomogeneous: boolean;
  oneWay: boolean;
  lastTicketingDate: string;
  lastTicketingDateTime: string;
  numberOfBookableSeats: number;
  itineraries: Array<{
    duration: string;
    segments: Array<{
      departure: {
        iataCode: string;
        terminal?: string;
        at: string;
      };
      arrival: {
        iataCode: string;
        terminal?: string;
        at: string;
      };
      carrierCode: string;
      number: string;
      aircraft: {
        code: string;
      };
      duration: string;
    }>;
  }>;
  price: {
    currency: string;
    total: string;
    base: string;
    fees: Array<{
      amount: string;
      type: string;
    }>;
    grandTotal: string;
  };
  pricingOptions: {
    fareType: string[];
    includedCheckedBagsOnly: boolean;
  };
  validatingAirlineCodes: string[];
  travelerPricings: Array<{
    travelerId: string;
    fareOption: string;
    travelerType: string;
    price: {
      currency: string;
      total: string;
      base: string;
    };
    fareDetailsBySegment: Array<{
      segmentId: string;
      cabin: string;
      fareBasis: string;
      brandedFare?: string;
      class: string;
      includedCheckedBags: {
        quantity: number;
      };
    }>;
  }>;
}

interface AmadeusFlightSearchResponse {
  data: AmadeusFlightOffer[];
  meta: {
    count: number;
    links: {
      self: string;
    };
  };
}

interface AmadeusAccessTokenResponse {
  access_token: string;
  token_type: string;
  expires_in: number;
}

export class AmadeusService {
  private baseUrl = 'https://test.api.amadeus.com/v2';
  private authUrl = 'https://test.api.amadeus.com/v1/security/oauth2/token';
  private clientId: string;
  private clientSecret: string;
  private accessToken: string | null = null;
  private tokenExpiry: Date | null = null;

  constructor() {
    this.clientId = process.env.AMADEUS_API_KEY || '';
    this.clientSecret = process.env.AMADEUS_API_SECRET || '';
    
    if (!this.clientId || !this.clientSecret) {
      console.warn('Amadeus API credentials not configured');
    }
  }

  /**
   * Get or refresh access token
   */
  private async getAccessToken(): Promise<string> {
    // Check if we have a valid token
    if (this.accessToken && this.tokenExpiry && new Date() < this.tokenExpiry) {
      return this.accessToken;
    }

    try {
      const response = await axios.post<AmadeusAccessTokenResponse>(
        this.authUrl,
        new URLSearchParams({
          grant_type: 'client_credentials',
          client_id: this.clientId,
          client_secret: this.clientSecret
        }),
        {
          headers: {
            'Content-Type': 'application/x-www-form-urlencoded'
          }
        }
      );

      this.accessToken = response.data.access_token;
      this.tokenExpiry = new Date(Date.now() + (response.data.expires_in * 1000));
      
      return this.accessToken;
    } catch (error) {
      console.error('Failed to get Amadeus access token:', error);
      throw new Error('Authentication failed');
    }
  }

  /**
   * Search for flights using Amadeus API
   */
  async searchFlights(params: AmadeusSearchParams): Promise<any[]> {
    try {
      if (!this.clientId || !this.clientSecret) {
        throw new Error('Amadeus API credentials not configured');
      }

      const token = await this.getAccessToken();
      
      const searchParams = new URLSearchParams({
        originLocationCode: params.originLocationCode,
        destinationLocationCode: params.destinationLocationCode,
        departureDate: params.departureDate,
        adults: params.adults.toString(),
        currencyCode: 'USD',
        max: '10'
      });

      if (params.returnDate) {
        searchParams.append('returnDate', params.returnDate);
      }

      if (params.travelClass) {
        searchParams.append('travelClass', params.travelClass);
      }

      const response = await axios.get<AmadeusFlightSearchResponse>(
        `${this.baseUrl}/shopping/flight-offers?${searchParams}`,
        {
          headers: {
            Authorization: `Bearer ${token}`,
            'Content-Type': 'application/json'
          },
          timeout: 10000
        }
      );

      console.log(`Amadeus API returned ${response.data.data.length} flight offers`);
      return this.transformFlightData(response.data.data);

    } catch (error: any) {
      console.error('Amadeus flight search failed:', error.response?.data || error.message);
      
      // Return empty array instead of throwing to allow other APIs to continue
      if (error.response?.status === 401) {
        console.error('Amadeus authentication failed - check API credentials');
      } else if (error.response?.status === 429) {
        console.error('Amadeus rate limit exceeded');
      }
      
      return [];
    }
  }

  /**
   * Transform Amadeus flight data to our standard format
   */
  private transformFlightData(offers: AmadeusFlightOffer[]): any[] {
    return offers.map((offer, index) => {
      const segment = offer.itineraries[0].segments[0];
      const lastSegment = offer.itineraries[0].segments[offer.itineraries[0].segments.length - 1];
      
      return {
        id: `amadeus-${offer.id}`,
        airline: {
          name: this.getAirlineName(segment.carrierCode),
          code: segment.carrierCode,
          logo: this.getAirlineLogo(segment.carrierCode)
        },
        departure: {
          airport: this.getAirportName(segment.departure.iataCode),
          city: this.getAirportCity(segment.departure.iataCode),
          code: segment.departure.iataCode,
          terminal: segment.departure.terminal,
          time: segment.departure.at
        },
        arrival: {
          airport: this.getAirportName(lastSegment.arrival.iataCode),
          city: this.getAirportCity(lastSegment.arrival.iataCode),
          code: lastSegment.arrival.iataCode,
          terminal: lastSegment.arrival.terminal,
          time: lastSegment.arrival.at
        },
        duration: this.formatDuration(offer.itineraries[0].duration),
        stops: offer.itineraries[0].segments.length - 1,
        price: {
          amount: Math.round(parseFloat(offer.price.grandTotal)),
          currency: offer.price.currency
        },
        seatsAvailable: offer.numberOfBookableSeats,
        refundable: offer.pricingOptions.fareType.includes('REFUNDABLE'),
        cabinClass: offer.travelerPricings[0]?.fareDetailsBySegment[0]?.cabin.toLowerCase() || 'economy',
        aircraft: this.getAircraftName(segment.aircraft.code),
        bookingUrl: `#amadeus-${offer.id}`,
        source: 'Amadeus'
      };
    });
  }

  private getAirlineName(code: string): string {
    const airlines: { [key: string]: string } = {
      'AA': 'American Airlines',
      'DL': 'Delta Air Lines',
      'UA': 'United Airlines',
      'SW': 'Southwest Airlines',
      'BA': 'British Airways',
      'LH': 'Lufthansa',
      'AF': 'Air France',
      'KL': 'KLM',
      'EK': 'Emirates',
      'QR': 'Qatar Airways',
      'AI': 'Air India',
      '6E': 'IndiGo',
      'UK': 'Vistara',
      'SG': 'SpiceJet'
    };
    return airlines[code] || `${code} Airlines`;
  }

  private getAirlineLogo(code: string): string | undefined {
    const logos: { [key: string]: string } = {
      'AA': '/assets/airlines/american.png',
      'DL': '/assets/airlines/delta.png',
      'UA': '/assets/airlines/united.png',
      'SW': '/assets/airlines/southwest.png',
      'BA': '/assets/airlines/british-airways.png',
      'LH': '/assets/airlines/lufthansa.png',
      'AF': '/assets/airlines/air-france.png',
      'KL': '/assets/airlines/klm.png',
      'EK': '/assets/airlines/emirates.png',
      'QR': '/assets/airlines/qatar.png',
      'AI': '/assets/airlines/air-india.png',
      '6E': '/assets/airlines/indigo.png',
      'UK': '/assets/airlines/vistara.png',
      'SG': '/assets/airlines/spicejet.png'
    };
    return logos[code];
  }

  private getAirportName(code: string): string {
    const airports: { [key: string]: string } = {
      'JFK': 'John F. Kennedy International Airport',
      'LAX': 'Los Angeles International Airport',
      'LHR': 'London Heathrow Airport',
      'CDG': 'Charles de Gaulle Airport',
      'DXB': 'Dubai International Airport',
      'BOM': 'Chhatrapati Shivaji Maharaj International Airport',
      'DEL': 'Indira Gandhi International Airport',
      'BLR': 'Kempegowda International Airport',
      'MAA': 'Chennai International Airport'
    };
    return airports[code] || `${code} Airport`;
  }

  private getAirportCity(code: string): string {
    const cities: { [key: string]: string } = {
      'JFK': 'New York', 'LGA': 'New York', 'EWR': 'New York',
      'LAX': 'Los Angeles', 'BUR': 'Los Angeles', 'LGB': 'Los Angeles',
      'LHR': 'London', 'LGW': 'London', 'STN': 'London',
      'CDG': 'Paris', 'ORY': 'Paris',
      'DXB': 'Dubai', 'DWC': 'Dubai',
      'BOM': 'Mumbai',
      'DEL': 'Delhi',
      'BLR': 'Bangalore',
      'MAA': 'Chennai',
      'CCU': 'Kolkata',
      'HYD': 'Hyderabad'
    };
    return cities[code] || code;
  }

  private getAircraftName(code: string): string {
    const aircraft: { [key: string]: string } = {
      '320': 'Airbus A320',
      '321': 'Airbus A321',
      '330': 'Airbus A330',
      '737': 'Boeing 737',
      '777': 'Boeing 777',
      '787': 'Boeing 787 Dreamliner'
    };
    return aircraft[code] || 'Commercial Aircraft';
  }

  private formatDuration(duration: string): string {
    // Convert PT2H30M to 2h 30m
    const match = duration.match(/PT(\d+)H(\d+)M/);
    if (match) {
      return `${match[1]}h ${match[2]}m`;
    }
    // Fallback for PT2H format
    const hourMatch = duration.match(/PT(\d+)H/);
    if (hourMatch) {
      return `${hourMatch[1]}h 0m`;
    }
    return duration;
  }
}