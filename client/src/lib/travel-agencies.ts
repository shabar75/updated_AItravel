import { TravelAgency } from '@shared/travel-agency';

// Curated local travel agencies database
export const travelAgencies: TravelAgency[] = [
  {
    id: 'wanderlust-ny',
    name: 'Wanderlust Travel NYC',
    coverage: {
      cities: ['New York', 'Newark', 'Islip'],
      iata: ['JFK', 'LGA', 'EWR'],
      countries: ['USA'],
      geo: { lat: 40.7128, lng: -74.0060, radiusKm: 50 }
    },
    specialties: ['Business Travel', 'International Flights', 'Group Bookings', 'Visa Assistance'],
    certifications: ['ASTA', 'IATA', 'ARC'],
    languages: ['English', 'Spanish', 'French'],
    rating: 4.8,
    fees: 'No booking fees for flights over $500',
    hours: 'Mon-Fri 9AM-7PM EST, Sat 10AM-4PM',
    timezone: 'America/New_York',
    contact: {
      phone: '+1-212-555-0123',
      email: 'bookings@wanderlustnyc.com',
      website: 'https://wanderlustnyc.com',
      whatsapp: '+12125550123',
      address: '123 Broadway, New York, NY 10001'
    },
    notes: 'Specializes in corporate travel and complex international itineraries. LGBTQ+ friendly.',
    lastVerified: '2025-09-01'
  },
  {
    id: 'global-adventures-la',
    name: 'Global Adventures LA',
    coverage: {
      cities: ['Los Angeles', 'Burbank', 'Long Beach'],
      iata: ['LAX', 'BUR', 'LGB'],
      countries: ['USA'],
      geo: { lat: 34.0522, lng: -118.2437, radiusKm: 60 }
    },
    specialties: ['Leisure Travel', 'Family Vacations', 'Honeymoons', 'Adventure Tours'],
    certifications: ['ASTA', 'Virtuoso', 'Signature Travel'],
    languages: ['English', 'Spanish', 'Korean', 'Chinese'],
    rating: 4.6,
    fees: '$25 per ticket service fee',
    hours: 'Mon-Sat 8AM-8PM PST',
    timezone: 'America/Los_Angeles',
    contact: {
      phone: '+1-323-555-0456',
      email: 'info@globaladventuresla.com',
      website: 'https://globaladventuresla.com',
      whatsapp: '+13235550456',
      address: '456 Sunset Blvd, Los Angeles, CA 90028'
    },
    notes: 'Award-winning agency with expertise in Asia-Pacific destinations. Family-owned since 1985.',
    lastVerified: '2025-09-10'
  },
  {
    id: 'elite-travel-miami',
    name: 'Elite Travel Solutions Miami',
    coverage: {
      cities: ['Miami', 'Fort Lauderdale'],
      iata: ['MIA', 'FLL'],
      countries: ['USA'],
      geo: { lat: 25.7617, lng: -80.1918, radiusKm: 40 }
    },
    specialties: ['Luxury Travel', 'Business Class', 'Caribbean', 'South America', 'Cruise Packages'],
    certifications: ['ASTA', 'Virtuoso', 'Wave', 'CLIA'],
    languages: ['English', 'Spanish', 'Portuguese', 'Italian'],
    rating: 4.9,
    fees: 'Free for bookings over $1000, otherwise $50',
    hours: 'Mon-Fri 9AM-6PM EST, Sat by appointment',
    timezone: 'America/New_York',
    contact: {
      phone: '+1-305-555-0789',
      email: 'concierge@elitetravelmiami.com',
      website: 'https://elitetravelmiami.com',
      whatsapp: '+13055550789',
      address: '789 Biscayne Blvd, Miami, FL 33132'
    },
    notes: 'Luxury travel specialists with VIP airport services and exclusive partnerships.',
    lastVerified: '2025-09-05'
  },
  {
    id: 'chicago-flights-express',
    name: 'Chicago Flights Express',
    coverage: {
      cities: ['Chicago'],
      iata: ['ORD', 'MDW'],
      countries: ['USA'],
      geo: { lat: 41.8781, lng: -87.6298, radiusKm: 30 }
    },
    specialties: ['Last-Minute Bookings', 'Corporate Travel', 'Group Rates', 'Military Discounts'],
    certifications: ['ARC', 'ASTA'],
    languages: ['English', 'Polish', 'Spanish'],
    rating: 4.4,
    fees: '$35 service fee per ticket',
    hours: 'Mon-Sun 6AM-10PM CST',
    timezone: 'America/Chicago',
    contact: {
      phone: '+1-312-555-0987',
      email: 'flights@chicagoexpress.com',
      website: 'https://chicagoflightsexpress.com',
      whatsapp: '+13125550987',
      address: '321 Michigan Ave, Chicago, IL 60601'
    },
    notes: '24/7 emergency support available. Expertise in last-minute corporate travel.',
    lastVerified: '2025-08-28'
  },
  {
    id: 'international-gateway-sf',
    name: 'International Gateway San Francisco',
    coverage: {
      cities: ['San Francisco', 'Oakland', 'San Jose'],
      iata: ['SFO', 'OAK', 'SJC'],
      countries: ['USA'],
      geo: { lat: 37.7749, lng: -122.4194, radiusKm: 70 }
    },
    specialties: ['Tech Business Travel', 'Asia Routes', 'Student Travel', 'Visa Services'],
    certifications: ['IATA', 'ASTA', 'ISIC'],
    languages: ['English', 'Mandarin', 'Cantonese', 'Japanese', 'Hindi'],
    rating: 4.7,
    fees: 'No fees for tech companies, $40 for individuals',
    hours: 'Mon-Fri 7AM-9PM PST, Sat-Sun 9AM-5PM',
    timezone: 'America/Los_Angeles',
    contact: {
      phone: '+1-415-555-0147',
      email: 'bookings@intlgateway-sf.com',
      website: 'https://intlgateway-sf.com',
      whatsapp: '+14155550147',
      address: '147 Market St, San Francisco, CA 94103'
    },
    notes: 'Tech industry specialist with strong Asia-Pacific connections. Startup-friendly pricing.',
    lastVerified: '2025-09-08'
  },
  {
    id: 'lone-star-travel',
    name: 'Lone Star Travel Dallas',
    coverage: {
      cities: ['Dallas', 'Fort Worth'],
      iata: ['DFW', 'DAL'],
      countries: ['USA'],
      geo: { lat: 32.7767, lng: -96.7970, radiusKm: 50 }
    },
    specialties: ['Oil & Gas Corporate Travel', 'Mexico Routes', 'Ranch & Resort Packages'],
    certifications: ['ARC', 'ASTA', 'Texas Travel Industry'],
    languages: ['English', 'Spanish'],
    rating: 4.5,
    fees: '$25 per person service fee',
    hours: 'Mon-Fri 8AM-7PM CST, Sat 9AM-3PM',
    timezone: 'America/Chicago',
    contact: {
      phone: '+1-214-555-0258',
      email: 'y\'all@lonestartravel.com',
      website: 'https://lonestartravel.com',
      whatsapp: '+12145550258',
      address: '258 Main St, Dallas, TX 75201'
    },
    notes: 'Family business serving Texas for 30+ years. Expert in Mexico and Central America.',
    lastVerified: '2025-09-12'
  },
  {
    id: 'atlantic-travel-boston',
    name: 'Atlantic Travel Boston',
    coverage: {
      cities: ['Boston', 'Providence'],
      iata: ['BOS', 'PVD'],
      countries: ['USA'],
      geo: { lat: 42.3601, lng: -71.0589, radiusKm: 80 }
    },
    specialties: ['European Routes', 'Educational Travel', 'Medical Tourism', 'Senior Travel'],
    certifications: ['ASTA', 'SATH', 'Adventure Travel Trade'],
    languages: ['English', 'Italian', 'French', 'Portuguese'],
    rating: 4.8,
    fees: 'Free consultation, $30 booking fee',
    hours: 'Mon-Fri 9AM-6PM EST, Sat 10AM-2PM',
    timezone: 'America/New_York',
    contact: {
      phone: '+1-617-555-0369',
      email: 'info@atlantictravelboston.com',
      website: 'https://atlantictravelboston.com',
      whatsapp: '+16175550369',
      address: '369 Newbury St, Boston, MA 02115'
    },
    notes: 'Specializes in accessible travel and has certified travel counselors for special needs.',
    lastVerified: '2025-09-03'
  },
  {
    id: 'emerald-city-travel',
    name: 'Emerald City Travel Seattle',
    coverage: {
      cities: ['Seattle', 'Tacoma'],
      iata: ['SEA', 'BFI'],
      countries: ['USA'],
      geo: { lat: 47.6062, lng: -122.3321, radiusKm: 45 }
    },
    specialties: ['Adventure Travel', 'Eco-Tourism', 'Alaska Cruises', 'Pacific Northwest'],
    certifications: ['Adventure Travel Trade', 'ASTA', 'Green Travel'],
    languages: ['English', 'Japanese', 'German'],
    rating: 4.6,
    fees: 'No fee for cruises, $45 for flights',
    hours: 'Mon-Fri 8AM-6PM PST, Sat 9AM-4PM',
    timezone: 'America/Los_Angeles',
    contact: {
      phone: '+1-206-555-0741',
      email: 'adventure@emeraldcitytravel.com',
      website: 'https://emeraldcitytravel.com',
      whatsapp: '+12065550741',
      address: '741 Pine St, Seattle, WA 98101'
    },
    notes: 'Carbon-neutral certified agency focusing on sustainable travel options.',
    lastVerified: '2025-09-06'
  }
];