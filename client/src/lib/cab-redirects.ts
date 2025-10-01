import { format } from 'date-fns';

// Cab redirect result type
export interface CabRedirect {
  platform: string;
  url: string;
  description: string;
  badge: string;
  badgeColor: string;
  pros: string[];
  isReliable?: boolean; // indicates if this URL format is known to work consistently
}

// Cab search parameters
export interface CabSearchParams {
  pickupLocation: string;
  dropoffLocation: string;
  date: Date;
  time: string;
  passengers?: number;
  rideType?: string;
}

// Generate cab/ride booking redirects with proper URL formatting
export const generateCabRedirects = (params: CabSearchParams): CabRedirect[] => {
  // URL-encode locations to handle spaces and special characters
  const encodedPickup = encodeURIComponent(params.pickupLocation);
  const encodedDropoff = encodeURIComponent(params.dropoffLocation);
  
  // Note: We use reliable search formats that work consistently across all regions
  // Complex deep-link parameters often fail, so we focus on getting users to the right platform

  return [
    {
      platform: 'Uber',
      url: `https://www.uber.com/`,
      description: 'Global ride-sharing leader with multiple vehicle options and upfront pricing. You will need to enter pickup and dropoff locations',
      badge: 'Most Popular',
      badgeColor: 'bg-black text-white',
      pros: ['Upfront pricing', 'Multiple vehicle types', 'Real-time tracking', 'In-app payment'],
      isReliable: true
    },
    {
      platform: 'Lyft',
      url: `https://www.lyft.com/`,
      description: 'Friendly ride-sharing with community focus and competitive pricing. You will need to enter pickup and dropoff locations',
      badge: 'Community Focused',
      badgeColor: 'bg-pink-100 text-pink-800',
      pros: ['Community-driven', 'Round up donations', 'Driver tipping', 'Shared rides available'],
      isReliable: true
    },
    {
      platform: 'Google Maps',
      url: `https://www.google.com/maps/dir/${encodedPickup}/${encodedDropoff}`,
      description: 'Get directions and compare all transportation options including rideshare, transit, and driving. Pre-fills: pickup and dropoff locations',
      badge: 'All Options',
      badgeColor: 'bg-blue-100 text-blue-800',
      pros: ['All transport modes', 'Real-time traffic', 'Public transit info', 'Walking directions'],
      isReliable: true
    },
    {
      platform: 'Waze',
      url: `https://www.waze.com/ul?q=${encodedDropoff}&navigate=yes`,
      description: 'Community-driven navigation with real-time road conditions and fastest routes. Pre-fills: destination location only',
      badge: 'Best Routes',
      badgeColor: 'bg-purple-100 text-purple-800',
      pros: ['Real-time traffic alerts', 'Community reports', 'Police alerts', 'Fastest routes'],
      isReliable: true
    },
    {
      platform: 'Local Taxi',
      url: `https://www.google.com/search?q=taxi+service+near+${encodedPickup}${params.passengers ? `+for+${params.passengers}+passengers` : ''}`,
      description: 'Find local taxi companies and traditional cab services in your area. Shows: taxi services near pickup location',
      badge: 'Local Service',
      badgeColor: 'bg-yellow-100 text-yellow-800',
      pros: ['Local companies', 'Cash payments accepted', 'Professional drivers', 'Airport specialists'],
      isReliable: true
    },
    {
      platform: 'Transit App',
      url: `https://transitapp.com/region`,
      description: 'Public transportation navigator with real-time schedules and trip planning. You will need to enter your specific route',
      badge: 'Public Transit',
      badgeColor: 'bg-green-100 text-green-800',
      pros: ['Real-time schedules', 'Multi-modal planning', 'Transit alerts', 'Eco-friendly options'],
      isReliable: true
    }
  ];
};

// Validate cab search parameters
export const validateCabSearch = (params: Partial<CabSearchParams>): string[] => {
  const errors: string[] = [];

  if (!params.pickupLocation?.trim()) {
    errors.push('Please enter a pickup location');
  }

  if (!params.dropoffLocation?.trim()) {
    errors.push('Please enter a destination');
  }

  if (!params.date) {
    errors.push('Please select a travel date');
  }

  if (!params.time) {
    errors.push('Please select a travel time');
  }

  if (params.date) {
    // Allow same-day rides
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const travelDay = new Date(params.date);
    travelDay.setHours(0, 0, 0, 0);

    if (travelDay < today) {
      errors.push('Travel date cannot be in the past');
    }
  }

  if (params.passengers && params.passengers < 1) {
    errors.push('Please select number of passengers');
  }

  if (params.passengers && params.passengers > 8) {
    errors.push('Maximum 8 passengers supported');
  }

  return errors;
};