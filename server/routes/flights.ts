import express from 'express';
import { FlightService } from '../services/flightService.js';
import { IrctcAirService } from '../services/irctcAirService.js';
import { AmadeusService } from '../services/amadeusService.js';
import MakeMyTripService from '../services/makeMyTripService.js';

const router = express.Router();
const flightService = new FlightService();
const irctcAirService = new IrctcAirService();
const amadeusService = new AmadeusService();
const makeMyTripService = new MakeMyTripService();

interface FlightSearchRequest {
  from: string;
  to: string;
  date: string; // YYYY-MM-DD format
  return_date?: string;
  passengers: number;
  cabin_class: string;
  trip_type: string;
}

// Search flights endpoint
router.post('/search', async (req, res) => {
  try {
    console.log('Flight search request received');
    
    const {
      from,
      to,
      date,
      return_date,
      passengers,
      cabin_class,
      trip_type
    }: FlightSearchRequest = req.body;

    // Validate required fields
    if (!from || !to || !date) {
      return res.status(400).json({
        error: 'Missing required fields: from, to, date'
      });
    }

    // Initialize results array
    let allFlights: any[] = [];

    try {
      // Search using Aviation Stack API
      console.log('Searching Aviation Stack API...');
      const aviationFlights = await flightService.searchFlights({
        dep_iata: from,
        arr_iata: to,
        flight_date: date
      });

      // Transform Aviation Stack data to our format (only flights with real pricing)
      const transformedAviationFlights = aviationFlights
        .filter(flight => flight.price && flight.price > 0) // Only include flights with real pricing
        .map((flight, index) => ({
        id: `aviation-${flight.flight.iata}-${index}`,
        source: 'Aviation Stack',
        priority: 3, // Lower priority for display order
        airline: {
          name: flight.airline.name,
          code: flight.airline.iata,
          logo: getAirlineLogo(flight.airline.iata)
        },
        departure: {
          airport: flight.departure.airport,
          city: getAirportCity(from),
          code: flight.departure.iata,
          terminal: flight.departure.terminal || undefined,
          time: flight.departure.scheduled || flight.departure.estimated
        },
        arrival: {
          airport: flight.arrival.airport,
          city: getAirportCity(to),
          code: flight.arrival.iata,
          terminal: flight.arrival.terminal || undefined,
          time: flight.arrival.scheduled || flight.arrival.estimated
        },
        duration: calculateDuration(
          flight.departure.scheduled || flight.departure.estimated,
          flight.arrival.scheduled || flight.arrival.estimated
        ),
        stops: 0, // Aviation Stack typically shows direct flights
        price: flight.price ? {
          amount: flight.price,
          currency: 'USD'
        } : null, // Only show real prices
        seatsAvailable: undefined, // No seat data available from Aviation Stack
        refundable: false, // Default to false when unknown
        cabinClass: cabin_class,
        aircraft: 'Commercial Aircraft',
        bookingUrl: flight.bookingUrl || `#book-${flight.flight.iata}`
      }));

      allFlights = [...allFlights, ...transformedAviationFlights];
      console.log(`Found ${transformedAviationFlights.length} flights from Aviation Stack`);

    } catch (aviationError) {
      console.warn('Aviation Stack API failed:', aviationError);
    }

    try {
      // Search using IRCTC Air API (for Indian routes)
      console.log('Searching IRCTC Air API...');
      const irctcFlights = await irctcAirService.searchFlights({
        source: from,
        destination: to,
        date: date,
        travellers: passengers,
        travelClass: mapCabinClass(cabin_class)
      });

      // Transform IRCTC data (already in compatible format)
      const transformedIrctcFlights = irctcFlights.map((flight, index) => ({
        id: `irctc-${flight.flightNumber}-${index}`,
        source: 'IRCTC Air',
        priority: 2, // Medium priority for display order
        airline: {
          name: flight.airline.name,
          code: flight.airline.code,
          logo: flight.airline.logo || getAirlineLogo(flight.airline.code)
        },
        departure: {
          airport: flight.departure.airport,
          city: flight.departure.city,
          code: flight.departure.code,
          terminal: flight.departure.terminal || undefined,
          time: flight.departure.time
        },
        arrival: {
          airport: flight.arrival.airport,
          city: flight.arrival.city,
          code: flight.arrival.code,
          terminal: flight.arrival.terminal || undefined,
          time: flight.arrival.time
        },
        duration: flight.duration,
        stops: flight.stops,
        price: flight.price,
        seatsAvailable: flight.seatsAvailable,
        refundable: flight.refundable,
        cabinClass: flight.cabinClass,
        aircraft: flight.aircraft,
        bookingUrl: flight.bookingUrl || `#book-${flight.flightNumber}`
      }));

      allFlights = [...allFlights, ...transformedIrctcFlights];
      console.log(`Found ${transformedIrctcFlights.length} flights from IRCTC Air`);

    } catch (irctcError) {
      console.warn('IRCTC Air API failed:', irctcError);
    }

    try {
      // Search using Amadeus API
      console.log('Searching Amadeus API...');
      const amadeusFlights = await amadeusService.searchFlights({
        originLocationCode: from,
        destinationLocationCode: to,
        departureDate: date,
        returnDate: return_date,
        adults: passengers,
        travelClass: mapAmadeusCabinClass(cabin_class)
      });

      // Transform Amadeus data with source indicator
      const transformedAmadeusFlights = amadeusFlights.map(flight => ({
        ...flight,
        source: 'Amadeus',
        priority: 4 // Lower priority for display order
      }));

      allFlights = [...allFlights, ...transformedAmadeusFlights];
      console.log(`Found ${amadeusFlights.length} flights from Amadeus API`);

    } catch (amadeusError) {
      console.warn('Amadeus API failed:', amadeusError);
    }

    // Prioritize MakeMyTrip as primary source for real JSON data
    try {
      console.log('Searching MakeMyTrip for real JSON flight data...');
      const makeMyTripFlights = await makeMyTripService.searchFlights({
        from,
        to,
        date,
        passengers,
        cabinClass: cabin_class
      });

      // Transform MakeMyTrip data with source indicator
      const transformedMakeMyTripFlights = makeMyTripFlights.map(flight => ({
        ...flight,
        id: `makemytrip-${flight.id}`,
        source: 'MakeMyTrip',
        priority: 1 // Highest priority for primary display
      }));

      allFlights = [...transformedMakeMyTripFlights, ...allFlights];
      console.log(`Found ${makeMyTripFlights.length} flights from MakeMyTrip (primary source)`);

    } catch (makeMyTripError) {
      console.warn('MakeMyTrip search failed:', makeMyTripError);
    }

    // If still no flights found from any real APIs, return empty results with message
    if (allFlights.length === 0) {
      console.log('No flights found from any real-time sources');
      return res.json({
        flights: [],
        total: 0,
        searchParams: req.body,
        message: 'No flights found for the selected route and date. Please try different dates or check airport codes.'
      });
    }

    // Filter out flights without valid prices first
    const validPricedFlights = allFlights.filter(flight => 
      flight.price && 
      flight.price.amount && 
      flight.price.amount > 0 &&
      typeof flight.price.amount === 'number'
    );

    if (validPricedFlights.length === 0) {
      console.log('No flights with valid pricing found');
      return res.json({
        flights: [],
        total: 0,
        searchParams: req.body,
        cheapestFlightId: null,
        providerSummary: {
          total: 0,
          byProvider: {},
          cheapestProvider: null
        },
        message: 'No flights with valid pricing found for the selected route and date.'
      });
    }

    // Price normalization and cheapest flight detection
    const normalizedFlights = validPricedFlights.map(flight => {
      // Add provider metadata
      const provider = flight.source;
      const rawPrice = flight.price.amount;
      const currency = flight.price.currency || 'USD';
      
      // Normalize price to USD (simplified - in production would use FX rates)
      let normalizedPrice = rawPrice;
      if (currency === 'INR') {
        normalizedPrice = rawPrice / 83; // Simple INR to USD conversion
      } else if (currency === 'EUR') {
        normalizedPrice = rawPrice * 1.1; // Simple EUR to USD conversion
      } else if (currency === 'GBP') {
        normalizedPrice = rawPrice * 1.25; // Simple GBP to USD conversion
      }
      
      return {
        ...flight,
        provider,
        rawPrice,
        currency,
        normalizedPrice,
        // Store original for display but use normalized for comparison
        originalPrice: flight.price
      };
    });

    // Find cheapest flight overall (regardless of provider)
    let cheapestFlight: any = null;
    let cheapestPrice = Infinity;
    
    normalizedFlights.forEach(flight => {
      if (flight.normalizedPrice > 0 && flight.normalizedPrice < cheapestPrice) {
        cheapestPrice = flight.normalizedPrice;
        cheapestFlight = flight;
      }
    });

    // Sort to put cheapest flight first, then by original priority and price
    const sortedFlights = normalizedFlights.sort((a, b) => {
      // If this is the cheapest flight, put it first
      if (a.id === cheapestFlight?.id) return -1;
      if (b.id === cheapestFlight?.id) return 1;
      
      // Then sort by priority and price as before
      if (a.priority !== b.priority) {
        return (a.priority || 5) - (b.priority || 5);
      }
      return a.normalizedPrice - b.normalizedPrice;
    });

    // Limit results
    const limitedFlights = sortedFlights.slice(0, 10);

    // Create provider summary (only include providers with valid prices)
    const providerSummary = {
      total: normalizedFlights.length,
      byProvider: normalizedFlights.reduce((acc: any, flight: any) => {
        const provider = flight.provider;
        if (!acc[provider]) {
          acc[provider] = { count: 0, minPrice: flight.normalizedPrice };
        }
        acc[provider].count++;
        if (flight.normalizedPrice < acc[provider].minPrice) {
          acc[provider].minPrice = flight.normalizedPrice;
        }
        return acc;
      }, {} as any),
      cheapestProvider: cheapestFlight?.provider,
      cheapestPrice: cheapestPrice !== Infinity ? cheapestPrice : null
    };

    console.log(`Returning ${limitedFlights.length} flights total with valid pricing`);
    if (cheapestFlight) {
      console.log(`Cheapest flight found: ${cheapestFlight.provider} - $${cheapestPrice.toFixed(2)} (${cheapestFlight.currency}: ${cheapestFlight.rawPrice})`);
    }
    
    res.json({
      flights: limitedFlights.map((flight: any) => ({
        ...flight,
        price: flight.originalPrice // Restore original price for display
      })),
      total: limitedFlights.length,
      searchParams: req.body,
      cheapestFlightId: cheapestFlight?.id,
      providerSummary
    });

  } catch (error) {
    console.error('Flight search error:', error);
    res.status(500).json({
      error: 'Failed to search flights',
      message: error instanceof Error ? error.message : 'Unknown error'
    });
  }
});

// Helper functions
function getAirlineLogo(airlineCode: string): string | undefined {
  const logos: { [key: string]: string } = {
    'AI': '/assets/airlines/air-india.png',
    'UK': '/assets/airlines/vistara.png', 
    'SG': '/assets/airlines/spicejet.png',
    '6E': '/assets/airlines/indigo.png',
    'G8': '/assets/airlines/go-air.png'
  };
  return logos[airlineCode];
}

function getAirportCity(airportCode: string): string {
  const cities: { [key: string]: string } = {
    'BOM': 'Mumbai',
    'DEL': 'Delhi', 
    'BLR': 'Bangalore',
    'MAA': 'Chennai',
    'CCU': 'Kolkata',
    'HYD': 'Hyderabad',
    'AMD': 'Ahmedabad',
    'GOI': 'Goa',
    'COK': 'Kochi',
    'TRV': 'Trivandrum',
    'NYC': 'New York',
    'LAX': 'Los Angeles',
    'LHR': 'London',
    'DXB': 'Dubai',
    'SIN': 'Singapore'
  };
  return cities[airportCode] || airportCode;
}

function calculateDuration(departureTime: string, arrivalTime: string): string {
  try {
    const dep = new Date(departureTime);
    const arr = new Date(arrivalTime);
    const diffMs = arr.getTime() - dep.getTime();
    const diffHours = Math.floor(diffMs / (1000 * 60 * 60));
    const diffMinutes = Math.floor((diffMs % (1000 * 60 * 60)) / (1000 * 60));
    return `${diffHours}h ${diffMinutes}m`;
  } catch {
    return '2h 30m'; // Default duration
  }
}

function mapCabinClass(cabinClass: string): string {
  const classMap: { [key: string]: string } = {
    'economy': 'E',
    'premium_economy': 'P',
    'business': 'B',
    'first': 'F'
  };
  return classMap[cabinClass] || 'E';
}

function mapAmadeusCabinClass(cabinClass: string): string {
  const classMap: { [key: string]: string } = {
    'economy': 'ECONOMY',
    'premium_economy': 'PREMIUM_ECONOMY',
    'business': 'BUSINESS',
    'first': 'FIRST'
  };
  return classMap[cabinClass] || 'ECONOMY';
}

// All mock data generators removed - only real API data is used now

export default router;