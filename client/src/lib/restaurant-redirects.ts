import { format } from 'date-fns';

// Restaurant redirect result type
export interface RestaurantRedirect {
  platform: string;
  url: string;
  description: string;
  badge: string;
  badgeColor: string;
  pros: string[];
}

// Restaurant search parameters
export interface RestaurantSearchParams {
  location: string;
  date: Date;
  time: string;
  partySize: number;
  cuisine?: string;
  priceRange?: string;
}

// Generate restaurant booking redirects with proper URL formatting
export const generateRestaurantRedirects = (params: RestaurantSearchParams): RestaurantRedirect[] => {
  // Use proper date formatting (timezone-safe)
  const formatDateForURL = (date: Date) => format(date, 'yyyy-MM-dd');
  const reservationDate = formatDateForURL(params.date);
  
  // URL-encode location to handle spaces and special characters
  const encodedLocation = encodeURIComponent(params.location);
  
  // Build cuisine query parameter for platforms that support it
  const cuisineQuery = params.cuisine ? `+${encodeURIComponent(params.cuisine)}` : '';
  const cuisineParam = params.cuisine ? `&cuisine=${encodeURIComponent(params.cuisine)}` : '';
  
  // Build price range parameters for different platforms
  const priceQuery = params.priceRange ? ` ${getPriceQueryString(params.priceRange)}` : '';
  const yelpPriceQuery = params.priceRange ? getPriceQueryString(params.priceRange) : '';

  return [
    {
      platform: 'OpenTable',
      url: `https://www.opentable.com/s/?covers=${params.partySize}&dateTime=${reservationDate}T${params.time}&metroId=&regionIds=&restaurantId=&term=${encodedLocation}`,
      description: 'Leading restaurant reservation platform with real-time availability. Pre-fills: location, date, time, party size',
      badge: 'Most Popular',
      badgeColor: 'bg-blue-100 text-blue-800',
      pros: ['Real-time availability', 'Instant confirmation', 'Dining rewards points', 'No booking fees']
    },
    {
      platform: 'Yelp',
      url: `https://www.yelp.com/search?find_desc=restaurants${cuisineQuery}${yelpPriceQuery}&find_loc=${encodedLocation}${cuisineParam}`,
      description: 'Discover restaurants with authentic reviews and photos. Pre-fills: location, cuisine type, price range',
      badge: 'Best Reviews',
      badgeColor: 'bg-red-100 text-red-800',
      pros: ['Authentic reviews', 'Photo galleries', 'User-generated content', 'Local recommendations']
    },
    {
      platform: 'Google Maps',
      url: `https://www.google.com/maps/search/restaurants${cuisineQuery}${priceQuery}+near+${encodedLocation}`,
      description: 'Find restaurants with maps, directions, and business hours. Pre-fills: location, cuisine, price preferences',
      badge: 'Navigation',
      badgeColor: 'bg-green-100 text-green-800',
      pros: ['Turn-by-turn directions', 'Business hours', 'Phone numbers', 'Street view']
    },
    {
      platform: 'Zomato',
      url: `https://www.zomato.com/search?q=${encodedLocation}+restaurants${cuisineQuery}${priceQuery}`,
      description: 'Global restaurant discovery with menu photos and delivery options. Pre-fills: location, cuisine, price range',
      badge: 'Global Reach',
      badgeColor: 'bg-orange-100 text-orange-800',
      pros: ['Menu photos', 'Delivery integration', 'Global coverage', 'Food blogger reviews']
    },
    {
      platform: 'TripAdvisor',
      url: `https://www.tripadvisor.com/RestaurantSearch?Action=PAGE&geo=1&q=${encodedLocation}${params.cuisine ? `+${encodeURIComponent(params.cuisine)}` : ''}`,
      description: 'Travel-focused restaurant recommendations with tourist insights. Pre-fills: location and cuisine type',
      badge: 'Traveler Picks',
      badgeColor: 'bg-purple-100 text-purple-800',
      pros: ['Traveler reviews', 'Tourist-friendly spots', 'Multi-language support', 'Attraction proximity']
    },
    {
      platform: 'Resy',
      url: `https://resy.com/find?query=${encodedLocation}&date=${reservationDate}&time=${params.time}&seats=${params.partySize}${params.cuisine ? `&tags=${encodeURIComponent(params.cuisine)}` : ''}`,
      description: 'Premium restaurant reservations for exclusive and high-end dining. Pre-fills: location, date, time, party size, cuisine',
      badge: 'Premium',
      badgeColor: 'bg-indigo-100 text-indigo-800',
      pros: ['Exclusive restaurants', 'Premium dining experiences', 'VIP access', 'Curated selections']
    }
  ];
};

// Helper function to convert price range to search query terms
const getPriceQueryString = (priceRange: string): string => {
  const priceMap: Record<string, string> = {
    '1': '+cheap +inexpensive',
    '2': '+moderate +affordable',
    '3': '+expensive +upscale',
    '4': '+luxury +fine+dining'
  };
  return priceMap[priceRange] || '';
};

// Validate restaurant search parameters
export const validateRestaurantSearch = (params: Partial<RestaurantSearchParams>): string[] => {
  const errors: string[] = [];

  if (!params.location?.trim()) {
    errors.push('Please enter a location');
  }

  if (!params.date) {
    errors.push('Please select a reservation date');
  }

  if (!params.time) {
    errors.push('Please select a reservation time');
  }

  if (params.date) {
    // Allow same-day reservations
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const reservationDay = new Date(params.date);
    reservationDay.setHours(0, 0, 0, 0);

    if (reservationDay < today) {
      errors.push('Reservation date cannot be in the past');
    }
  }

  if (!params.partySize || params.partySize < 1) {
    errors.push('Please select number of guests');
  }

  if (params.partySize && params.partySize > 20) {
    errors.push('Party size cannot exceed 20 guests');
  }

  return errors;
};