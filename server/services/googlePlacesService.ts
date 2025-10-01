import axios from 'axios';

interface PlaceSearchResult {
  place_id: string;
  name: string;
  formatted_address?: string;
  geometry?: {
    location: {
      lat: number;
      lng: number;
    };
  };
  rating?: number;
  user_ratings_total?: number;
  opening_hours?: {
    open_now: boolean;
    weekday_text: string[];
  };
  photos?: Array<{
    photo_reference: string;
    height: number;
    width: number;
  }>;
  price_level?: number;
  types: string[];
}

interface PlaceDetailsResult {
  place_id: string;
  name: string;
  formatted_address: string;
  geometry: {
    location: {
      lat: number;
      lng: number;
    };
  };
  rating?: number;
  user_ratings_total?: number;
  reviews?: Array<{
    author_name: string;
    rating: number;
    text: string;
    time: number;
  }>;
  opening_hours?: {
    open_now: boolean;
    periods: Array<{
      open: { day: number; time: string };
      close?: { day: number; time: string };
    }>;
    weekday_text: string[];
  };
  website?: string;
  international_phone_number?: string;
  photos?: Array<{
    photo_reference: string;
    height: number;
    width: number;
  }>;
  price_level?: number;
  types: string[];
}

interface EnrichedLocationData {
  placeId?: string;
  verifiedName?: string;
  actualRating?: number;
  reviewCount?: number;
  priceLevel?: number;
  isOpen?: boolean;
  openingHours?: string[];
  website?: string;
  phoneNumber?: string;
  verifiedAddress?: string;
  actualCoordinates?: {
    lat: number;
    lng: number;
  };
  photos?: string[];
  googleTypes?: string[];
}

class GooglePlacesService {
  private apiKey: string;
  private baseUrl = 'https://maps.googleapis.com/maps/api/place';
  private cache = new Map<string, { data: any; timestamp: number }>();
  private cacheTimeout = 24 * 60 * 60 * 1000; // 24 hours

  constructor() {
    this.apiKey = process.env.GOOGLE_PLACES_API_KEY || '';
    if (!this.apiKey) {
      console.warn('Google Places API key not found. Places enrichment will be disabled.');
    }
  }

  private getCacheKey(query: string, lat?: number, lng?: number): string {
    return `${query}_${lat || 'no-lat'}_${lng || 'no-lng'}`;
  }

  private isValidCache(timestamp: number): boolean {
    return Date.now() - timestamp < this.cacheTimeout;
  }

  /**
   * Search for places using text query
   */
  async searchPlaces(query: string, lat?: number, lng?: number): Promise<PlaceSearchResult[]> {
    if (!this.apiKey) {
      console.warn('Google Places API key not available, skipping places search');
      return [];
    }

    const cacheKey = this.getCacheKey(query, lat, lng);
    const cached = this.cache.get(cacheKey);
    if (cached && this.isValidCache(cached.timestamp)) {
      return cached.data;
    }

    try {
      const params: any = {
        input: query,
        inputtype: 'textquery',
        key: this.apiKey,
        fields: 'place_id,name,formatted_address,geometry,rating,user_ratings_total,opening_hours,price_level,types'
      };

      // Add location bias if coordinates provided
      if (lat && lng) {
        params.locationbias = `circle:2000@${lat},${lng}`;
      }

      const response = await axios.get(`${this.baseUrl}/findplacefromtext/json`, {
        params,
        timeout: 5000
      });

      if (response.data.status === 'OK') {
        const results = response.data.candidates || [];
        this.cache.set(cacheKey, { data: results, timestamp: Date.now() });
        return results;
      } else {
        console.warn(`Google Places search failed: ${response.data.status} - ${response.data.error_message}`);
        return [];
      }
    } catch (error) {
      console.error('Error searching Google Places:', error);
      return [];
    }
  }

  /**
   * Get detailed information about a specific place
   */
  async getPlaceDetails(placeId: string): Promise<PlaceDetailsResult | null> {
    if (!this.apiKey) {
      console.warn('Google Places API key not available, skipping place details');
      return null;
    }

    const cached = this.cache.get(`details_${placeId}`);
    if (cached && this.isValidCache(cached.timestamp)) {
      return cached.data;
    }

    try {
      const response = await axios.get(`${this.baseUrl}/details/json`, {
        params: {
          place_id: placeId,
          key: this.apiKey,
          fields: 'place_id,name,formatted_address,geometry,rating,user_ratings_total,reviews,opening_hours,website,international_phone_number,photos,price_level,types'
        },
        timeout: 5000
      });

      if (response.data.status === 'OK') {
        const result = response.data.result;
        this.cache.set(`details_${placeId}`, { data: result, timestamp: Date.now() });
        return result;
      } else {
        console.warn(`Google Places details failed: ${response.data.status} - ${response.data.error_message}`);
        return null;
      }
    } catch (error) {
      console.error('Error getting place details:', error);
      return null;
    }
  }

  /**
   * Enrich activity data with Google Places information
   */
  async enrichActivity(
    attractionName: string,
    location?: string,
    existingLat?: number,
    existingLng?: number
  ): Promise<EnrichedLocationData> {
    if (!this.apiKey || !attractionName) {
      return {};
    }

    try {
      // Construct search query
      let searchQuery = attractionName;
      if (location) {
        searchQuery += ` ${location}`;
      }

      // Search for the place
      const searchResults = await this.searchPlaces(searchQuery, existingLat, existingLng);
      
      if (searchResults.length === 0) {
        console.log(`No Google Places results found for: ${searchQuery}`);
        return {};
      }

      const place = searchResults[0]; // Take the best match
      
      // Get detailed information
      let enrichedData: EnrichedLocationData = {
        placeId: place.place_id,
        verifiedName: place.name
      };

      // Add basic information from search results
      if (place.rating) {
        enrichedData.actualRating = place.rating;
      }
      if (place.user_ratings_total) {
        enrichedData.reviewCount = place.user_ratings_total;
      }
      if (place.price_level !== undefined) {
        enrichedData.priceLevel = place.price_level;
      }
      if (place.formatted_address) {
        enrichedData.verifiedAddress = place.formatted_address;
      }
      if (place.geometry?.location) {
        enrichedData.actualCoordinates = {
          lat: place.geometry.location.lat,
          lng: place.geometry.location.lng
        };
      }
      if (place.opening_hours?.open_now !== undefined) {
        enrichedData.isOpen = place.opening_hours.open_now;
      }
      if (place.types) {
        enrichedData.googleTypes = place.types;
      }

      // Get more detailed information if we have a place ID
      if (place.place_id) {
        const details = await this.getPlaceDetails(place.place_id);
        if (details) {
          if (details.opening_hours?.weekday_text) {
            enrichedData.openingHours = details.opening_hours.weekday_text;
          }
          if (details.website) {
            enrichedData.website = details.website;
          }
          if (details.international_phone_number) {
            enrichedData.phoneNumber = details.international_phone_number;
          }
          // Note: Photos are available but not included to prevent API key exposure
          // Client should use server-side proxy endpoint for photo access if needed
        }
      }

      return enrichedData;

    } catch (error) {
      console.error('Error enriching activity with Google Places:', error);
      return {};
    }
  }

  /**
   * Batch enrich multiple activities
   */
  async enrichActivities(activities: Array<{
    attractionName?: string;
    location?: string;
    locationDetails?: { lat?: number; lng?: number };
  }>): Promise<Array<EnrichedLocationData>> {
    if (!this.apiKey) {
      return activities.map(() => ({}));
    }

    const enrichmentPromises = activities.map(activity => {
      if (!activity.attractionName) {
        return Promise.resolve({});
      }

      return this.enrichActivity(
        activity.attractionName,
        activity.location,
        activity.locationDetails?.lat,
        activity.locationDetails?.lng
      ).catch(error => {
        console.error(`Error enriching ${activity.attractionName}:`, error);
        return {};
      });
    });

    // Process with rate limiting (max 10 concurrent requests)
    const results: EnrichedLocationData[] = [];
    const batchSize = 10;
    
    for (let i = 0; i < enrichmentPromises.length; i += batchSize) {
      const batch = enrichmentPromises.slice(i, i + batchSize);
      const batchResults = await Promise.all(batch);
      results.push(...batchResults);
      
      // Small delay between batches to be respectful to the API
      if (i + batchSize < enrichmentPromises.length) {
        await new Promise(resolve => setTimeout(resolve, 100));
      }
    }

    return results;
  }

  /**
   * Clear cache (useful for testing)
   */
  clearCache(): void {
    this.cache.clear();
  }
}

export const googlePlacesService = new GooglePlacesService();
export type { EnrichedLocationData, PlaceDetailsResult };