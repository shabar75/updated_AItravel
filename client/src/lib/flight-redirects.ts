import { format } from 'date-fns';

// Flight redirect result interface
export interface FlightRedirect {
  platform: string;
  url: string;
  description: string;
  badge: string;
  badgeColor: string;
  pros: string[];
  estimatedPrice?: number;
  currency?: string;
  priceNote?: string;
}

// Flight search parameters for redirect URLs
export interface FlightSearchParams {
  from: string;
  to: string;
  date: Date;
  returnDate?: Date;
  passengers: number;
  cabinClass: string;
  tripType: 'one-way' | 'round-trip';
}

// Generate flight booking redirects with proper URL formatting and price estimates
export const generateFlightRedirects = (params: FlightSearchParams, basePrice?: number): FlightRedirect[] => {
  // Use proper date formatting (timezone-safe)
  const formatDateForURL = (date: Date) => format(date, 'yyyy-MM-dd');
  const departureDate = formatDateForURL(params.date);
  const returnDateStr = params.returnDate ? formatDateForURL(params.returnDate) : '';
  
  // URL-encode airport codes and parameters
  const fromCode = encodeURIComponent(params.from);
  const toCode = encodeURIComponent(params.to);
  
  // Cabin class mapping for different platforms
  const getCabinClass = (platform: string) => {
    switch (platform) {
      case 'kayak':
        return params.cabinClass === 'economy' ? 'e' : params.cabinClass === 'business' ? 'b' : 'f';
      case 'expedia':
        return params.cabinClass === 'economy' ? 'coach' : params.cabinClass;
      default:
        return params.cabinClass;
    }
  };

  // Price estimation based on platform (if base price available)
  const getPlatformPrice = (platform: string, markup: number) => {
    if (!basePrice) return undefined;
    return Math.round(basePrice * markup);
  };

  // Trip type parameter for different platforms
  const getTripType = (platform: string) => {
    if (platform === 'kayak') return params.tripType === 'round-trip' ? 'roundTrip' : 'oneway';
    if (platform === 'momondo') return params.tripType === 'round-trip' ? 'RT' : 'OW';
    return params.tripType;
  };

  const redirects: FlightRedirect[] = [
    {
      platform: 'MakeMyTrip',
      url: `https://www.makemytrip.com/flight/search?tripType=${params.tripType === 'round-trip' ? 'R' : 'O'}&from=${fromCode}&to=${toCode}&departure=${departureDate}${returnDateStr ? `&return=${returnDateStr}` : ''}&paxType=A&intl=false&cabinClass=${params.cabinClass.toUpperCase()}&cc=IN&lang=eng`,
      description: 'India\'s leading travel platform with exclusive deals and instant booking',
      badge: 'Lowest Price',
      badgeColor: 'bg-green-100 text-green-800',
      pros: ['Best domestic prices', 'Instant confirmation', 'EMI options', '24/7 support'],
      estimatedPrice: getPlatformPrice('makemytrip', 0.95), // Usually cheapest
      currency: 'INR',
      priceNote: 'Includes taxes & fees'
    },
    {
      platform: 'Kayak',
      url: `https://www.kayak.com/flights/${fromCode}-${toCode}/${departureDate}${returnDateStr ? `/${returnDateStr}` : ''}?sort=price_a&fs=stops=0;cabin=${getCabinClass('kayak')}&passengers=${params.passengers}`,
      description: 'Compare hundreds of travel sites to find the best flight deals',
      badge: 'Best Comparison',
      badgeColor: 'bg-blue-100 text-blue-800',
      pros: ['Price comparison engine', 'Price predictions', 'Flexible dates', 'Price alerts'],
      estimatedPrice: getPlatformPrice('kayak', 0.98),
      currency: 'USD',
      priceNote: 'From multiple airlines'
    },
    {
      platform: 'Expedia',
      url: `https://www.expedia.com/Flights-Search?trip=${params.tripType === 'round-trip' ? 'roundtrip' : 'oneway'}&leg1=from%3A${fromCode}%2Cto%3A${toCode}%2Cdeparture%3A${departureDate}TANYT${returnDateStr ? `&leg2=from%3A${toCode}%2Cto%3A${fromCode}%2Cdeparture%3A${returnDateStr}TANYT` : ''}&passengers=children%3A0%2Cadults%3A${params.passengers}%2Cseniors%3A0%2Cinfantinlap%3AY&mode=search&options=cabinclass%3A${getCabinClass('expedia')}`,
      description: 'Package deals with hotels and cars, plus member rewards',
      badge: 'Package Deals',
      badgeColor: 'bg-purple-100 text-purple-800',
      pros: ['Bundle savings', 'Expedia rewards', 'Member prices', 'Free cancellation'],
      estimatedPrice: getPlatformPrice('expedia', 1.02),
      currency: 'USD',
      priceNote: 'Members save more'
    },
    {
      platform: 'Google Flights',
      url: `https://www.google.com/travel/flights?q=Flights%20from%20${fromCode}%20to%20${toCode}%20on%20${departureDate}${returnDateStr ? `%20returning%20${returnDateStr}` : ''}%20${params.passengers}%20passenger${params.passengers > 1 ? 's' : ''}%20${params.cabinClass}`,
      description: 'Google\'s flight search with powerful filters and tracking',
      badge: 'Smart Search',
      badgeColor: 'bg-red-100 text-red-800',
      pros: ['Advanced filters', 'Price tracking', 'Calendar view', 'Direct booking'],
      estimatedPrice: getPlatformPrice('google', 1.01),
      currency: 'USD',
      priceNote: 'Live pricing'
    },
    {
      platform: 'Skyscanner',
      url: `https://www.skyscanner.com/transport/flights/${fromCode}/${toCode}/${departureDate.replace(/-/g, '')}${returnDateStr ? `/${returnDateStr.replace(/-/g, '')}` : ''}/?adults=${params.passengers}&children=0&adultsv2=${params.passengers}&childrenv2=&infants=0&cabinclass=${params.cabinClass}&rtn=${params.tripType === 'round-trip' ? '1' : '0'}`,
      description: 'Compare millions of flights to find you the best deal',
      badge: 'Global Search',
      badgeColor: 'bg-orange-100 text-orange-800',
      pros: ['Worldwide coverage', 'Flexible search', 'Price alerts', 'Best time to book'],
      estimatedPrice: getPlatformPrice('skyscanner', 1.03),
      currency: 'USD',
      priceNote: 'All inclusive'
    },
    {
      platform: 'Momondo',
      url: `https://www.momondo.com/flight-search/${fromCode}-${toCode}/${departureDate}${returnDateStr ? `/${returnDateStr}` : ''}?sort=price_a&fs=stops=0&o=${params.passengers}&cabin=${params.cabinClass}&tripType=${getTripType('momondo')}`,
      description: 'Find cheap flights with colorful insights and price predictions',
      badge: 'Price Insights',
      badgeColor: 'bg-cyan-100 text-cyan-800',
      pros: ['Price predictions', 'Colorful insights', 'Hidden deals', 'Flexible dates'],
      estimatedPrice: getPlatformPrice('momondo', 1.04),
      currency: 'USD',
      priceNote: 'Predictions included'
    },
    {
      platform: 'Booking.com',
      url: `https://www.booking.com/flights/?type=${params.tripType === 'round-trip' ? 'ROUNDTRIP' : 'ONEWAY'}&from=${fromCode}&to=${toCode}&depart=${departureDate}${returnDateStr ? `&return=${returnDateStr}` : ''}&adults=${params.passengers}&children=0&class=${params.cabinClass.toUpperCase()}`,
      description: 'Book flights with the trusted accommodation leader',
      badge: 'Trusted Brand',
      badgeColor: 'bg-blue-100 text-blue-800',
      pros: ['Trusted platform', 'Easy rebooking', 'Customer service', 'Loyalty program'],
      estimatedPrice: getPlatformPrice('booking', 1.05),
      currency: 'USD',
      priceNote: 'Secure booking'
    },
    {
      platform: 'Priceline',
      url: `https://www.priceline.com/relax/at/flights/search/${fromCode}/${toCode}/${departureDate}${returnDateStr ? `/${returnDateStr}` : ''}?pax=${params.passengers}&sc=${params.cabinClass.toLowerCase()}&sd=${params.tripType === 'round-trip' ? 'RT' : 'OW'}`,
      description: 'Express Deals and Name Your Own Price for extra savings',
      badge: 'Express Deals',
      badgeColor: 'bg-yellow-100 text-yellow-800',
      pros: ['Express deals', 'Name your price', 'VIP program', 'Last minute deals'],
      estimatedPrice: getPlatformPrice('priceline', 0.97),
      currency: 'USD',
      priceNote: 'Express deals available'
    }
  ];

  // Sort by estimated price if available, otherwise by platform preference
  return redirects.sort((a, b) => {
    if (a.estimatedPrice && b.estimatedPrice) {
      return a.estimatedPrice - b.estimatedPrice;
    }
    // Default sorting by platform preference (MakeMyTrip, Priceline, Kayak, etc.)
    const platformOrder = ['MakeMyTrip', 'Priceline', 'Kayak', 'Google Flights', 'Expedia', 'Skyscanner', 'Momondo', 'Booking.com'];
    return platformOrder.indexOf(a.platform) - platformOrder.indexOf(b.platform);
  });
};

// Get the cheapest booking platform
export const getCheapestPlatform = (redirects: FlightRedirect[]): FlightRedirect => {
  return redirects.sort((a, b) => {
    if (a.estimatedPrice && b.estimatedPrice) {
      return a.estimatedPrice - b.estimatedPrice;
    }
    return 0;
  })[0];
};

// Generate quick redirect URL to the cheapest platform
export const getQuickRedirectUrl = (params: FlightSearchParams, basePrice?: number): string => {
  const redirects = generateFlightRedirects(params, basePrice);
  const cheapest = getCheapestPlatform(redirects);
  return cheapest.url;
};