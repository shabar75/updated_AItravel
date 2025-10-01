import { RestaurantData, RestaurantFilters, RestaurantSearchResponse } from '@shared/schema';

interface GooglePlacesPhoto {
  photo_reference: string;
  height: number;
  width: number;
  html_attributions: string[];
}

interface GooglePlacesGeometry {
  location: {
    lat: number;
    lng: number;
  };
}

interface GooglePlacesOpeningHours {
  open_now: boolean;
  periods?: Array<{
    open: { day: number; time: string };
    close?: { day: number; time: string };
  }>;
  weekday_text?: string[];
}

interface GooglePlacesResult {
  place_id: string;
  name: string;
  formatted_address: string;
  geometry: GooglePlacesGeometry;
  rating?: number;
  user_ratings_total?: number;
  price_level?: number;
  types: string[];
  opening_hours?: GooglePlacesOpeningHours;
  formatted_phone_number?: string;
  website?: string;
  photos?: GooglePlacesPhoto[];
  business_status?: string;
  serves_breakfast?: boolean;
  serves_lunch?: boolean;
  serves_dinner?: boolean;
  serves_brunch?: boolean;
  serves_vegetarian_food?: boolean;
  delivery?: boolean;
  takeout?: boolean;
  dine_in?: boolean;
  reservations?: boolean;
}

// Place Details API response structure
interface GooglePlaceDetailsResponse {
  result: GooglePlacesResult;
  status: string;
}

interface GooglePlacesSearchResponse {
  results: GooglePlacesResult[];
  next_page_token?: string;
  status: string;
}

class RestaurantService {
  private apiKey: string;
  private baseUrl = 'https://maps.googleapis.com/maps/api/place';

  constructor() {
    this.apiKey = process.env.GOOGLE_PLACES_API_KEY || '';
    if (!this.apiKey) {
      throw new Error('GOOGLE_PLACES_API_KEY environment variable is required');
    }
  }

  // Calculate distance between two coordinates (Haversine formula)
  private calculateDistance(lat1: number, lng1: number, lat2: number, lng2: number): number {
    const R = 6371e3; // Earth's radius in meters
    const φ1 = lat1 * Math.PI / 180;
    const φ2 = lat2 * Math.PI / 180;
    const Δφ = (lat2 - lat1) * Math.PI / 180;
    const Δλ = (lng2 - lng1) * Math.PI / 180;

    const a = Math.sin(Δφ/2) * Math.sin(Δφ/2) +
              Math.cos(φ1) * Math.cos(φ2) *
              Math.sin(Δλ/2) * Math.sin(Δλ/2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a));

    return R * c;
  }

  // Map Google Places types to cuisine categories
  private mapToCuisineTypes(types: string[]): string[] {
    const cuisineMap: { [key: string]: string } = {
      'restaurant': 'Restaurant',
      'food': 'Food',
      'meal_takeaway': 'Takeaway',
      'meal_delivery': 'Delivery',
      'bakery': 'Bakery',
      'bar': 'Bar',
      'cafe': 'Cafe',
      'night_club': 'Nightclub',
      'american_restaurant': 'American',
      'chinese_restaurant': 'Chinese',
      'italian_restaurant': 'Italian',
      'japanese_restaurant': 'Japanese',
      'korean_restaurant': 'Korean',
      'mexican_restaurant': 'Mexican',
      'indian_restaurant': 'Indian',
      'thai_restaurant': 'Thai',
      'french_restaurant': 'French',
      'greek_restaurant': 'Greek',
      'mediterranean_restaurant': 'Mediterranean',
      'spanish_restaurant': 'Spanish',
      'turkish_restaurant': 'Turkish',
      'vietnamese_restaurant': 'Vietnamese',
      'pizza_place': 'Pizza',
      'sandwich_shop': 'Sandwiches',
      'seafood_restaurant': 'Seafood',
      'steak_house': 'Steakhouse',
      'sushi_restaurant': 'Sushi',
      'vegetarian_restaurant': 'Vegetarian',
      'fast_food_restaurant': 'Fast Food'
    };

    const cuisines = types.map(type => cuisineMap[type]).filter(Boolean);
    return cuisines.length > 0 ? cuisines : ['Restaurant'];
  }

  // Enhanced cuisine matching with partial matches and aliases
  private matchesCuisineFilter(restaurantCuisines: string[], requestedCuisines: string[]): boolean {
    if (!requestedCuisines || requestedCuisines.length === 0) {
      return true;
    }
    
    // Since Google Places API often returns generic types like "Restaurant" and "Food",
    // we'll be more lenient with the filtering and rely primarily on the keyword search
    // in the Google API call itself. This is a fallback filter for cases where
    // we do have specific cuisine information.
    
    const normalizeText = (text: string) => text.toLowerCase().trim();
    const normalizedRequested = requestedCuisines.map(normalizeText);
    const normalizedRestaurant = restaurantCuisines.map(normalizeText);
    
    // If we have generic types only, allow the result through
    // This trusts the Google API keyword search to have found relevant results
    const hasOnlyGenericTypes = normalizedRestaurant.every(type => 
      ['restaurant', 'food', 'bar', 'establishment', 'point_of_interest'].includes(type)
    );
    
    if (hasOnlyGenericTypes) {
      console.log('Allowing restaurant with generic types, trusting Google keyword search');
      return true;
    }
    
    // Common cuisine aliases for better matching
    const cuisineAliases: { [key: string]: string[] } = {
      'chinese': ['asian', 'oriental'],
      'indian': ['curry', 'tandoori', 'subcontinental'],
      'italian': ['pizza', 'pasta'],
      'mexican': ['latin', 'tex-mex', 'hispanic'],
      'american': ['burger', 'bbq', 'grill'],
      'japanese': ['sushi', 'asian'],
      'thai': ['asian'],
      'vietnamese': ['asian'],
      'korean': ['asian'],
      'mediterranean': ['greek', 'turkish', 'middle eastern'],
      'fast food': ['quick service', 'takeaway']
    };
    
    // Check for exact matches
    for (const requested of normalizedRequested) {
      // Direct match
      if (normalizedRestaurant.some(cuisine => 
        cuisine.includes(requested) || requested.includes(cuisine)
      )) {
        return true;
      }
      
      // Check aliases
      const aliases = cuisineAliases[requested] || [];
      if (aliases.some(alias => 
        normalizedRestaurant.some(cuisine => cuisine.includes(alias))
      )) {
        return true;
      }
      
      // Reverse alias check
      for (const [mainCuisine, aliasList] of Object.entries(cuisineAliases)) {
        if (aliasList.includes(requested) && 
            normalizedRestaurant.some(cuisine => cuisine.includes(mainCuisine))) {
          return true;
        }
      }
    }
    
    return false;
  }

  // Check if service filters need Place Details API
  // Note: Most service filters are not reliably available in Google Places API Basic
  private needsPlaceDetails(filters: RestaurantFilters): boolean {
    // For now, we'll be more conservative and only fetch details when absolutely necessary
    // Most service information is not available in the basic Google Places API
    return false; // Disabled for now due to API limitations
  }

  // Convert Google Places result to our RestaurantData format
  private convertToRestaurantData(place: GooglePlacesResult, searchLocation?: { lat: number; lng: number }): RestaurantData {
    const cuisineTypes = this.mapToCuisineTypes(place.types);
    
    // Calculate distance if search location provided
    let distance: number | undefined;
    if (searchLocation) {
      distance = this.calculateDistance(
        searchLocation.lat,
        searchLocation.lng,
        place.geometry.location.lat,
        place.geometry.location.lng
      );
    }

    return {
      id: place.place_id,
      place_id: place.place_id,
      name: place.name,
      address: place.formatted_address,
      location: {
        lat: place.geometry.location.lat,
        lng: place.geometry.location.lng
      },
      rating: place.rating || 0,
      user_ratings_total: place.user_ratings_total || 0,
      price_level: place.price_level || 0,
      cuisine_types: cuisineTypes,
      opening_hours: place.opening_hours ? {
        open_now: place.opening_hours.open_now,
        periods: place.opening_hours.periods?.map(period => ({
          open: period.open,
          close: period.close || { day: 0, time: '0000' }
        })),
        weekday_text: place.opening_hours.weekday_text
      } : undefined,
      phone_number: place.formatted_phone_number,
      website: place.website,
      photos: place.photos?.map(photo => ({
        photo_reference: photo.photo_reference,
        height: photo.height,
        width: photo.width
      })),
      delivery: place.delivery,
      takeout: place.takeout,
      dine_in: place.dine_in,
      reservations: place.reservations,
      serves_breakfast: place.serves_breakfast,
      serves_lunch: place.serves_lunch,
      serves_dinner: place.serves_dinner,
      serves_brunch: place.serves_brunch,
      serves_vegetarian_food: place.serves_vegetarian_food,
      business_status: (place.business_status as RestaurantData['business_status']) || 'OPERATIONAL',
      distance
    };
  }

  // Get detailed place information from Google Places Details API
  async getPlaceDetails(placeId: string): Promise<GooglePlacesResult | null> {
    try {
      // Use basic fields that are definitely available in Google Places Details API
      // Note: Google Places API has limited service information in the basic plan
      const fields = [
        'place_id',
        'name',
        'formatted_address',
        'geometry',
        'rating',
        'user_ratings_total',
        'price_level',
        'types',
        'opening_hours',
        'formatted_phone_number',
        'website',
        'photos',
        'business_status'
      ].join(',');

      const url = `${this.baseUrl}/details/json?key=${this.apiKey}&place_id=${placeId}&fields=${fields}`;
      
      console.log('Fetching place details for:', placeId);
      
      const response = await fetch(url);
      const data: GooglePlaceDetailsResponse = await response.json();

      if (data.status === 'OK') {
        console.log(`Successfully fetched details for place: ${data.result.name}`);
        return data.result;
      } else {
        console.warn(`Place Details API returned status: ${data.status} for place_id: ${placeId}`);
        return null;
      }
    } catch (error) {
      console.error('Error fetching place details:', error);
      return null;
    }
  }

  // Search restaurants using Google Places Nearby Search
  async searchRestaurants(filters: RestaurantFilters): Promise<RestaurantSearchResponse> {
    try {
      let url = `${this.baseUrl}/nearbysearch/json?key=${this.apiKey}`;
      
      // Location is required for nearby search
      if (filters.coordinates) {
        url += `&location=${filters.coordinates.lat},${filters.coordinates.lng}`;
      } else if (filters.location) {
        // If only location string provided, geocode it first
        const geocodeResult = await this.geocodeLocation(filters.location);
        if (geocodeResult) {
          url += `&location=${geocodeResult.lat},${geocodeResult.lng}`;
          filters.coordinates = geocodeResult; // Set for distance calculation
        } else {
          throw new Error('Could not geocode the provided location');
        }
      } else {
        throw new Error('Location or coordinates are required');
      }

      // Add radius (default 5000m, max 50000m)
      const radius = Math.min(filters.radius || 5000, 50000);
      url += `&radius=${radius}`;

      // Add type (restaurant)
      url += `&type=restaurant`;

      // Add price level filter
      if (filters.price_levels && filters.price_levels.length > 0) {
        // Google API doesn't support multiple price levels, so we take the min and max
        const minPrice = Math.min(...filters.price_levels);
        const maxPrice = Math.max(...filters.price_levels);
        url += `&minprice=${minPrice}&maxprice=${maxPrice}`;
      }

      // Add open now filter
      if (filters.open_now) {
        url += `&opennow=true`;
      }

      // Add keyword for cuisine types
      if (filters.cuisine_types && filters.cuisine_types.length > 0) {
        const cuisineKeywords = filters.cuisine_types.join('|');
        url += `&keyword=${encodeURIComponent(cuisineKeywords)}`;
      }

      console.log('Searching restaurants with URL:', url.replace(this.apiKey, 'HIDDEN'));

      const response = await fetch(url);
      const data: GooglePlacesSearchResponse = await response.json();

      if (data.status !== 'OK' && data.status !== 'ZERO_RESULTS') {
        throw new Error(`Google Places API error: ${data.status}`);
      }

      // Check if we need detailed place information for service filtering
      const needsDetails = this.needsPlaceDetails(filters);
      let processedResults = data.results;
      
      // If service filters are specified, fetch detailed information for each place
      if (needsDetails && processedResults.length > 0) {
        console.log(`Service filters detected, fetching place details for ${processedResults.length} restaurants`);
        const detailedResults = [];
        
        // Limit the number of detail requests to avoid API quota issues
        const maxDetailRequests = Math.min(processedResults.length, 20);
        
        // Fetch details for each restaurant (with rate limiting and error handling)
        for (let i = 0; i < maxDetailRequests; i++) {
          const place = processedResults[i];
          try {
            const details = await this.getPlaceDetails(place.place_id);
            if (details) {
              // Merge the detailed information with the original result
              detailedResults.push({
                ...place,
                serves_breakfast: details.serves_breakfast,
                serves_lunch: details.serves_lunch,
                serves_dinner: details.serves_dinner,
                serves_brunch: details.serves_brunch,
                serves_vegetarian_food: details.serves_vegetarian_food,
                delivery: details.delivery,
                takeout: details.takeout,
                dine_in: details.dine_in,
                reservations: details.reservations
              });
            } else {
              // Keep original result if details fetch fails
              detailedResults.push(place);
            }
            
            // Rate limiting: delay between requests to respect API limits
            if (i < maxDetailRequests - 1) {
              await new Promise(resolve => setTimeout(resolve, 50));
            }
          } catch (error) {
            console.warn(`Failed to fetch details for place ${place.place_id}:`, error);
            detailedResults.push(place);
          }
        }
        
        // Add remaining results without details if any
        if (processedResults.length > maxDetailRequests) {
          detailedResults.push(...processedResults.slice(maxDetailRequests));
        }
        
        processedResults = detailedResults;
        console.log(`Successfully fetched details for ${detailedResults.length} restaurants`);
      }

      // Convert results to our format
      const restaurants = processedResults.map(place => 
        this.convertToRestaurantData(place, filters.coordinates)
      );

      // Apply enhanced filtering
      let filteredRestaurants = restaurants;

      // Filter by minimum rating
      if (filters.rating_min !== undefined) {
        filteredRestaurants = filteredRestaurants.filter(r => r.rating >= filters.rating_min!);
      }

      // Enhanced cuisine type filtering (mainly for specific cuisine type results)
      if (filters.cuisine_types && filters.cuisine_types.length > 0) {
        const beforeCuisineFilter = filteredRestaurants.length;
        filteredRestaurants = filteredRestaurants.filter(r => 
          this.matchesCuisineFilter(r.cuisine_types, filters.cuisine_types!)
        );
        console.log(`Cuisine filter (${filters.cuisine_types.join(', ')}): ${beforeCuisineFilter} -> ${filteredRestaurants.length} restaurants`);
        
        // If we filter out all results and we had results before, it might be too restrictive
        // In that case, log a warning and potentially relax the filter
        if (filteredRestaurants.length === 0 && beforeCuisineFilter > 0) {
          console.log('Warning: Cuisine filter removed all results. Google keyword search may have found relevant restaurants.');
          console.log('Sample restaurant types:', restaurants.slice(0, 3).map(r => ({ name: r.name, types: r.cuisine_types })));
        }
      }

      // Filter by specific service options (now with detailed data)
      if (filters.delivery !== undefined) {
        filteredRestaurants = filteredRestaurants.filter(r => r.delivery === filters.delivery);
      }
      if (filters.takeout !== undefined) {
        filteredRestaurants = filteredRestaurants.filter(r => r.takeout === filters.takeout);
      }
      if (filters.dine_in !== undefined) {
        filteredRestaurants = filteredRestaurants.filter(r => r.dine_in === filters.dine_in);
      }

      // Filter by meal times (now with detailed data)
      if (filters.serves_breakfast !== undefined) {
        filteredRestaurants = filteredRestaurants.filter(r => r.serves_breakfast === filters.serves_breakfast);
      }
      if (filters.serves_lunch !== undefined) {
        filteredRestaurants = filteredRestaurants.filter(r => r.serves_lunch === filters.serves_lunch);
      }
      if (filters.serves_dinner !== undefined) {
        filteredRestaurants = filteredRestaurants.filter(r => r.serves_dinner === filters.serves_dinner);
      }
      if (filters.serves_brunch !== undefined) {
        filteredRestaurants = filteredRestaurants.filter(r => r.serves_brunch === filters.serves_brunch);
      }
      if (filters.serves_vegetarian_food !== undefined) {
        filteredRestaurants = filteredRestaurants.filter(r => r.serves_vegetarian_food === filters.serves_vegetarian_food);
      }

      // Sort by distance if coordinates provided, otherwise by rating
      if (filters.coordinates) {
        filteredRestaurants.sort((a, b) => (a.distance || 0) - (b.distance || 0));
      } else {
        filteredRestaurants.sort((a, b) => (b.rating || 0) - (a.rating || 0));
      }

      console.log(`Filtered ${filteredRestaurants.length} restaurants from ${restaurants.length} initial results`);

      return {
        restaurants: filteredRestaurants,
        next_page_token: data.next_page_token,
        status: data.status as RestaurantSearchResponse['status'],
        total_results: filteredRestaurants.length
      };

    } catch (error) {
      console.error('Error searching restaurants:', error);
      throw error;
    }
  }

  // Search restaurants using Text Search for more flexible queries
  async searchRestaurantsByText(query: string, location?: string): Promise<RestaurantSearchResponse> {
    try {
      let url = `${this.baseUrl}/textsearch/json?key=${this.apiKey}`;
      url += `&query=${encodeURIComponent(query)}`;

      if (location) {
        url += `&location=${encodeURIComponent(location)}`;
      }

      console.log('Text searching restaurants with URL:', url.replace(this.apiKey, 'HIDDEN'));

      const response = await fetch(url);
      const data: GooglePlacesSearchResponse = await response.json();

      if (data.status !== 'OK' && data.status !== 'ZERO_RESULTS') {
        throw new Error(`Google Places API error: ${data.status}`);
      }

      const restaurants = data.results.map(place => this.convertToRestaurantData(place));

      return {
        restaurants,
        next_page_token: data.next_page_token,
        status: data.status as RestaurantSearchResponse['status'],
        total_results: restaurants.length
      };

    } catch (error) {
      console.error('Error text searching restaurants:', error);
      throw error;
    }
  }

  // Geocode a location string to coordinates
  private async geocodeLocation(location: string): Promise<{ lat: number; lng: number } | null> {
    try {
      const url = `${this.baseUrl}/../geocode/json?key=${this.apiKey}&address=${encodeURIComponent(location)}`;
      
      const response = await fetch(url);
      const data = await response.json();

      if (data.status === 'OK' && data.results.length > 0) {
        const result = data.results[0];
        return {
          lat: result.geometry.location.lat,
          lng: result.geometry.location.lng
        };
      }

      return null;
    } catch (error) {
      console.error('Error geocoding location:', error);
      return null;
    }
  }

  // Get photo URL from photo reference
  getPhotoUrl(photoReference: string, maxWidth: number = 400): string {
    return `${this.baseUrl}/photo?key=${this.apiKey}&photoreference=${photoReference}&maxwidth=${maxWidth}`;
  }
}

export const restaurantService = new RestaurantService();