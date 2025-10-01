import { format } from 'date-fns';

// Hotel redirect result type
export interface HotelRedirect {
  platform: string;
  url: string;
  description: string;
  badge: string;
  badgeColor: string;
  pros: string[];
}

// Hotel search parameters
export interface HotelSearchParams {
  location: string;
  checkIn: Date;
  checkOut: Date;
  rooms: number;
  adults: number;
  children: number;
  stars?: number;
  priceRange?: string;
}

// Generate hotel booking redirects with proper URL formatting
export const generateHotelRedirects = (params: HotelSearchParams): HotelRedirect[] => {
  // Use proper date formatting (timezone-safe)
  const formatDateForURL = (date: Date) => format(date, 'yyyy-MM-dd');
  const checkInDate = formatDateForURL(params.checkIn);
  const checkOutDate = formatDateForURL(params.checkOut);
  
  // URL-encode location to handle spaces and special characters
  const encodedLocation = encodeURIComponent(params.location);
  
  // Extract year, month, day for platforms that need separate parameters
  const checkInYear = params.checkIn.getFullYear();
  const checkInMonth = params.checkIn.getMonth() + 1; // JS months are 0-indexed
  const checkInDay = params.checkIn.getDate();
  const checkOutYear = params.checkOut.getFullYear();
  const checkOutMonth = params.checkOut.getMonth() + 1;
  const checkOutDay = params.checkOut.getDate();

  // Build star rating filters for platforms that support it
  const getStarFilter = (platform: string) => {
    if (!params.stars) return '';
    switch (platform) {
      case 'booking': return `&nflt=class%3D${params.stars}`;
      case 'google': return `&minRating=${params.stars}`;
      case 'kayak': return `&stars=${params.stars}plus`;
      default: return '';
    }
  };

  return [
    {
      platform: 'Booking.com',
      url: `https://www.booking.com/searchresults.html?ss=${encodedLocation}&checkin_year=${checkInYear}&checkin_month=${checkInMonth}&checkin_monthday=${checkInDay}&checkout_year=${checkOutYear}&checkout_month=${checkOutMonth}&checkout_monthday=${checkOutDay}&group_adults=${params.adults}&group_children=${params.children}&no_rooms=${params.rooms}${getStarFilter('booking')}`,
      description: 'World\'s largest accommodation provider with free cancellation on most bookings',
      badge: 'Most Popular',
      badgeColor: 'bg-blue-100 text-blue-800',
      pros: ['Largest inventory worldwide', 'Free cancellation options', 'Verified reviews', 'Best price guarantee']
    },
    {
      platform: 'Expedia',
      url: `https://www.expedia.com/Hotel-Search?destination=${encodedLocation}&startDate=${checkInDate}&endDate=${checkOutDate}&rooms=${params.rooms}&adults=${params.adults}&children=${params.children}`,
      description: 'Great for package deals combining hotels with flights and car rentals',
      badge: 'Package Deals',
      badgeColor: 'bg-teal-100 text-teal-800',
      pros: ['Bundle discounts', 'One Key rewards program', 'Package deals', '24/7 customer support']
    },
    {
      platform: 'Hotels.com',
      url: `https://www.hotels.com/Hotel-Search?destination=${encodedLocation}&startDate=${checkInDate}&endDate=${checkOutDate}&rooms=${params.rooms}&adults=${params.adults}&children=${params.children}`,
      description: 'Earn a free night for every 10 nights booked with their rewards program',
      badge: 'Rewards',
      badgeColor: 'bg-purple-100 text-purple-800',
      pros: ['Free night rewards', 'Secret prices for members', 'Price match guarantee', 'Wide selection']
    },
    {
      platform: 'Agoda',
      url: `https://www.agoda.com/search?q=${encodedLocation}&checkin=${checkInDate}&checkout=${checkOutDate}&adults=${params.adults}&children=${params.children}&rooms=${params.rooms}`,
      description: 'Excellent for Asia-Pacific destinations with exclusive mobile app discounts',
      badge: 'Asia Expert',
      badgeColor: 'bg-orange-100 text-orange-800',
      pros: ['Asia specialization', 'Mobile app discounts', 'Local partnerships', 'Instant confirmation']
    },
    {
      platform: 'Priceline',
      url: `https://www.priceline.com/relax/hotels/listings/${encodedLocation}?checkIn=${checkInDate}&checkOut=${checkOutDate}&rooms=${params.rooms}&adults=${params.adults}`,
      description: 'Express Deals offer significant savings for flexible travelers',
      badge: 'Express Deals',
      badgeColor: 'bg-red-100 text-red-800',
      pros: ['Express Deal savings', 'Opaque booking discounts', 'VIP program benefits', 'Group booking options']
    },
    {
      platform: 'Kayak Hotels',
      url: `https://www.kayak.com/hotels/${encodedLocation}/${checkInDate}/${checkOutDate}/${params.adults}adults?rooms=${params.rooms}&sort=rank_a${getStarFilter('kayak')}`,
      description: 'Comprehensive search and comparison across multiple booking sites',
      badge: 'Price Comparison',
      badgeColor: 'bg-green-100 text-green-800',
      pros: ['Meta-search comparison', 'Interactive maps', 'Price alerts', 'Flexible search filters']
    },
    {
      platform: 'Google Hotels',
      url: `https://www.google.com/travel/hotels?q=${encodedLocation}&checkin=${checkInDate}&checkout=${checkOutDate}&adults=${params.adults}${getStarFilter('google')}`,
      description: 'Powerful search with neighborhood insights and map integration',
      badge: 'Map Search',
      badgeColor: 'bg-indigo-100 text-indigo-800',
      pros: ['Neighborhood insights', 'Google Maps integration', 'Real-time availability', 'Review aggregation']
    }
  ];
};

// Validate hotel search parameters
export const validateHotelSearch = (params: Partial<HotelSearchParams>): string[] => {
  const errors: string[] = [];

  if (!params.location?.trim()) {
    errors.push('Please enter a destination');
  }

  if (!params.checkIn) {
    errors.push('Please select a check-in date');
  }

  if (!params.checkOut) {
    errors.push('Please select a check-out date');
  }

  if (params.checkIn && params.checkOut) {
    // Allow same-day check-in
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const checkInDay = new Date(params.checkIn);
    checkInDay.setHours(0, 0, 0, 0);

    if (checkInDay < today) {
      errors.push('Check-in date cannot be in the past');
    }

    if (params.checkOut <= params.checkIn) {
      errors.push('Check-out date must be after check-in date');
    }
  }

  if (!params.rooms || params.rooms < 1 || params.rooms > 9) {
    errors.push('Please select 1-9 rooms');
  }

  if (!params.adults || params.adults < 1 || params.adults > 20) {
    errors.push('Please select 1-20 adults');
  }

  if (params.children && (params.children < 0 || params.children > 10)) {
    errors.push('Children count must be 0-10');
  }

  return errors;
};