export interface DiningRedirect {
  name: string;
  url: string;
  description: string;
  category: 'maps' | 'local' | 'social' | 'guides';
  isLocal: boolean;
}

interface DiningSearchParams {
  location: string;
  cuisine?: string;
  priceRange?: 'budget' | 'moderate' | 'upscale' | 'fine';
}

// Helper function to get price-related keywords for local search
function getPriceKeywords(priceRange?: string): string {
  switch (priceRange) {
    case 'budget':
      return ' cheap affordable budget friendly';
    case 'moderate':
      return ' moderate reasonably priced mid range';
    case 'upscale':
      return ' upscale nice quality';
    case 'fine':
      return ' fine dining expensive high end';
    default:
      return '';
  }
}

// Helper function to build local search query
function buildLocalSearchQuery(location: string, cuisine?: string, priceRange?: string): string {
  let query = `restaurants near ${location}`;
  if (cuisine && cuisine !== 'any') {
    query += ` ${cuisine} food`;
  }
  query += getPriceKeywords(priceRange);
  query += ' local neighborhood';
  return query.trim();
}

export function generateDiningRedirects(params: DiningSearchParams): DiningRedirect[] {
  const { location, cuisine, priceRange } = params;
  const encodedLocation = encodeURIComponent(location);
  const localSearchQuery = buildLocalSearchQuery(location, cuisine, priceRange);
  const encodedLocalQuery = encodeURIComponent(localSearchQuery);
  
  // Build cuisine-specific search when provided
  const cuisineQuery = cuisine && cuisine !== 'any' 
    ? encodeURIComponent(`${cuisine} restaurants ${location}`)
    : encodedLocalQuery;
  
  // Simple cuisine query for Yelp (defaults to "restaurants" when cuisine is "any")
  const yelpCuisineQuery = encodeURIComponent(cuisine && cuisine !== 'any' ? cuisine : 'restaurants');
  
  // Clean query for Foursquare
  const foursquareQuery = encodeURIComponent(cuisine && cuisine !== 'any' ? `${cuisine} restaurants` : 'restaurants');

  return [
    {
      name: 'Google Maps',
      url: `https://www.google.com/maps/search/${encodedLocalQuery}`,
      description: 'Find local restaurants with reviews, photos, hours, and directions. Shows nearby dining spots with real-time info.',
      category: 'maps',
      isLocal: true
    },
    {
      name: 'Yelp Local',
      url: `https://www.yelp.com/search?find_desc=${yelpCuisineQuery}&find_loc=${encodedLocation}&sortby=distance`,
      description: 'Discover local restaurants with community reviews and photos. Sorted by distance to find the closest spots.',
      category: 'local',
      isLocal: true
    },
    {
      name: 'Foursquare',
      url: `https://foursquare.com/explore?near=${encodedLocation}&query=${foursquareQuery}`,
      description: 'Explore local dining recommendations from the community. Great for finding hidden gems and local favorites.',
      category: 'social',
      isLocal: true
    },
    {
      name: 'TripAdvisor Local',
      url: `https://www.tripadvisor.com/Search?q=${encodeURIComponent(`${cuisine && cuisine !== 'any' ? cuisine : 'restaurants'} ${location}`)}&ssrc=e`,
      description: 'Browse local restaurants with traveler reviews and ratings. Perfect for finding authentic local cuisine.',
      category: 'guides',
      isLocal: true
    },
    {
      name: 'Zomato Local',
      url: `https://www.zomato.com/search?q=${encodeURIComponent(`${cuisine && cuisine !== 'any' ? cuisine : 'restaurants'} in ${location}`)}`,
      description: 'Discover local restaurants with menus, photos, and reviews. Excellent for exploring neighborhood dining.',
      category: 'local',
      isLocal: true
    },
    {
      name: 'Local Search',
      url: `https://www.google.com/search?q=${encodedLocalQuery}`,
      description: 'Find local restaurants and dining spots in your area. Includes business listings, reviews, and contact info.',
      category: 'local',
      isLocal: true
    }
  ];
}

export const DINING_CATEGORIES = [
  { value: 'maps', label: 'Maps & Directions', icon: '🗺️' },
  { value: 'local', label: 'Local Discovery', icon: '📍' },
  { value: 'social', label: 'Social Recommendations', icon: '👥' },
  { value: 'guides', label: 'Travel Guides', icon: '📖' }
] as const;

export const CUISINE_OPTIONS = [
  { value: 'any', label: 'Any Cuisine' },
  { value: 'american', label: 'American' },
  { value: 'italian', label: 'Italian' },
  { value: 'chinese', label: 'Chinese' },
  { value: 'mexican', label: 'Mexican' },
  { value: 'japanese', label: 'Japanese' },
  { value: 'indian', label: 'Indian' },
  { value: 'french', label: 'French' },
  { value: 'thai', label: 'Thai' },
  { value: 'mediterranean', label: 'Mediterranean' },
  { value: 'korean', label: 'Korean' },
  { value: 'vietnamese', label: 'Vietnamese' },
  { value: 'greek', label: 'Greek' },
  { value: 'spanish', label: 'Spanish' },
  { value: 'turkish', label: 'Turkish' },
  { value: 'local', label: 'Local Specialties' }
] as const;

export const PRICE_RANGE_OPTIONS = [
  { value: 'budget', label: 'Budget Friendly ($)', description: 'Affordable local spots' },
  { value: 'moderate', label: 'Moderate ($$)', description: 'Mid-range dining' },
  { value: 'upscale', label: 'Upscale ($$$)', description: 'Quality restaurants' },
  { value: 'fine', label: 'Fine Dining ($$$$)', description: 'High-end establishments' }
] as const;