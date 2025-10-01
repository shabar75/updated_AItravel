import { googlePlacesService } from './googlePlacesService.js';
import axios from 'axios';

export interface HybridPlaceResult {
  name: string;
  address?: string;
  rating?: number;
  coordinates?: { lat: number; lng: number };
  description?: string;
  website?: string;
  phoneNumber?: string;
  type?: string;
  source: 'google_places' | 'search_engine' | 'ai_generated' | 'local_data';
}

class HybridPlaceService {
  private usedPlaces: Set<string> = new Set();
  
  // Reset used places for a new trip
  resetUsedPlaces() {
    console.log('🔄 Resetting used places for new trip');
    this.usedPlaces.clear();
  }

  // Search using multiple data sources with day-specific strategies
  async findUniquePlace(
    activityType: string,
    destination: string,
    dayIndex: number,
    activityIndex: number,
    originalTitle: string,
    userPreferences?: {
      interests: string[];
      pace: string;
      type: string;
    }
  ): Promise<HybridPlaceResult | null> {
    
    // Define day-specific search strategies based on user preferences
    const searchStrategies = this.getSearchStrategiesForUser(userPreferences);
    
    // Apply interest-based filtering to day selection
    const interestModifiedDayIndex = this.getInterestBasedDayIndex(dayIndex, userPreferences?.interests || [], activityType);

    // Select strategy based on user preferences, day and activity index for variety
    const strategyIndex = (interestModifiedDayIndex + activityIndex) % searchStrategies.length;
    const searchStrategy = searchStrategies[strategyIndex];

    try {
      const result = await searchStrategy(activityType, destination, dayIndex, originalTitle, userPreferences);
      
      // Check if we've already used this place
      if (result && !this.usedPlaces.has(result.name.toLowerCase())) {
        this.usedPlaces.add(result.name.toLowerCase());
        return result;
      }

      // If duplicate found, try alternative strategies
      for (let i = 0; i < searchStrategies.length; i++) {
        if (i !== strategyIndex) {
          const altResult = await searchStrategies[i](activityType, destination, dayIndex, originalTitle, userPreferences);
          if (altResult && !this.usedPlaces.has(altResult.name.toLowerCase())) {
            this.usedPlaces.add(altResult.name.toLowerCase());
            return altResult;
          }
        }
      }

      return null;
    } catch (error) {
      console.error('Error in hybrid place search:', error);
      return null;
    }
  }

  // Get search strategies based on user preferences
  private getSearchStrategiesForUser(userPreferences?: {
    interests: string[];
    pace: string;
    type: string;
  }) {
    const strategies = [
      this.searchWithLocalKnowledge.bind(this),     // Local knowledge
      this.searchWithGooglePlaces.bind(this),       // Google Places
      this.searchWithAlternativeEngine.bind(this),  // Alternative search
      this.searchWithAIGeneration.bind(this),       // AI generation
      this.searchWithCombinedApproach.bind(this),   // Combined
    ];

    // Reorder strategies based on user preferences
    if (userPreferences?.type === 'adventure') {
      // For adventure trips, prefer alternative and AI-generated unique places
      return [
        this.searchWithAlternativeEngine.bind(this),
        this.searchWithAIGeneration.bind(this),
        this.searchWithGooglePlaces.bind(this),
        this.searchWithLocalKnowledge.bind(this),
        this.searchWithCombinedApproach.bind(this),
      ];
    } else if (userPreferences?.type === 'leisure') {
      // For leisure trips, prefer local knowledge and popular places
      return [
        this.searchWithLocalKnowledge.bind(this),
        this.searchWithGooglePlaces.bind(this),
        this.searchWithCombinedApproach.bind(this),
        this.searchWithAlternativeEngine.bind(this),
        this.searchWithAIGeneration.bind(this),
      ];
    } else if (userPreferences?.type === 'business') {
      // For business trips, prefer reliable Google Places and local knowledge
      return [
        this.searchWithGooglePlaces.bind(this),
        this.searchWithLocalKnowledge.bind(this),
        this.searchWithCombinedApproach.bind(this),
        this.searchWithAlternativeEngine.bind(this),
        this.searchWithAIGeneration.bind(this),
      ];
    }

    return strategies; // Default order
  }

  // Modify day index based on user interests
  private getInterestBasedDayIndex(dayIndex: number, interests: string[], activityType: string): number {
    if (interests.length === 0) return dayIndex;

    // Map interests to activity type preference
    const interestActivityMap: Record<string, string[]> = {
      'culture': ['museum visit', 'cultural exploration', 'historic sites'],
      'food': ['local dining', 'food tour', 'cooking class'],
      'adventure': ['outdoor activities', 'hiking', 'sports'],
      'shopping': ['shopping', 'markets', 'boutiques'],
      'nightlife': ['entertainment', 'bars', 'clubs'],
      'nature': ['parks', 'gardens', 'outdoor activities'],
      'architecture': ['tourist attraction', 'historic sites', 'landmark'],
      'art': ['museum visit', 'galleries', 'cultural sites'],
      'history': ['museum visit', 'historic sites', 'cultural exploration']
    };

    // Check if current activity matches user interests
    const matchingInterests = interests.filter(interest => {
      const relatedActivities = interestActivityMap[interest.toLowerCase()] || [];
      return relatedActivities.some(activity => 
        activityType.toLowerCase().includes(activity.toLowerCase())
      );
    });

    if (matchingInterests.length > 0) {
      // Add interest-based offset to create variety
      const interestOffset = matchingInterests.length * 2;
      return (dayIndex + interestOffset) % 8; // Cycle through different approaches
    }

    return dayIndex;
  }

  // Strategy 1: Local knowledge-based search
  private async searchWithLocalKnowledge(
    activityType: string,
    destination: string,
    dayIndex: number,
    originalTitle: string,
    userPreferences?: {
      interests: string[];
      pace: string;
      type: string;
    }
  ): Promise<HybridPlaceResult | null> {
    
    // Use local knowledge database for common destinations with user preference filtering
    const localPlaces = this.getLocalKnowledgeForDestination(destination, activityType, userPreferences);
    
    if (localPlaces.length > 0) {
      const selectedPlace = localPlaces[dayIndex % localPlaces.length];
      return {
        name: selectedPlace.name,
        address: selectedPlace.address,
        rating: selectedPlace.rating,
        coordinates: selectedPlace.coordinates,
        description: selectedPlace.description,
        type: activityType,
        source: 'local_data'
      };
    }

    return null;
  }

  // Strategy 2: Enhanced Google Places search
  private async searchWithGooglePlaces(
    activityType: string,
    destination: string,
    dayIndex: number,
    originalTitle: string,
    userPreferences?: {
      interests: string[];
      pace: string;
      type: string;
    }
  ): Promise<HybridPlaceResult | null> {
    
    // Add more specific keywords based on user preferences and pace
    const searchModifiers = this.getSearchModifiersForPreferences(userPreferences);
    
    const modifiers = searchModifiers[dayIndex % searchModifiers.length];
    const modifier = modifiers[Math.floor(Math.random() * modifiers.length)];
    
    const enhancedQuery = `${modifier} ${originalTitle}`;
    
    try {
      const result = await googlePlacesService.enrichActivity(enhancedQuery, destination);
      
      if (result.verifiedName) {
        return {
          name: result.verifiedName,
          address: result.verifiedAddress,
          rating: result.actualRating,
          coordinates: result.actualCoordinates,
          website: result.website,
          phoneNumber: result.phoneNumber,
          type: activityType,
          source: 'google_places'
        };
      }
    } catch (error) {
      console.error('Google Places search error:', error);
    }

    return null;
  }

  // Strategy 3: Alternative search engine approach
  private async searchWithAlternativeEngine(
    activityType: string,
    destination: string,
    dayIndex: number,
    originalTitle: string,
    userPreferences?: {
      interests: string[];
      pace: string;
      type: string;
    }
  ): Promise<HybridPlaceResult | null> {
    
    // Use web search to find different types of places
    const searchQueries = [
      `best ${activityType.toLowerCase()} in ${destination} tripadvisor`,
      `${activityType.toLowerCase()} ${destination} yelp reviews`,
      `things to do ${destination} ${activityType.toLowerCase()}`,
      `${destination} ${activityType.toLowerCase()} foursquare`,
      `${destination} hidden ${activityType.toLowerCase()} gems`
    ];
    
    const query = searchQueries[dayIndex % searchQueries.length];
    
    try {
      // Simulate a web search result (in a real implementation, you'd use a search API)
      const generatedPlace = this.generatePlaceFromSearch(query, destination, activityType);
      return generatedPlace;
    } catch (error) {
      console.error('Alternative search error:', error);
    }

    return null;
  }

  // Strategy 4: AI-powered generation
  private async searchWithAIGeneration(
    activityType: string,
    destination: string,
    dayIndex: number,
    originalTitle: string,
    userPreferences?: {
      interests: string[];
      pace: string;
      type: string;
    }
  ): Promise<HybridPlaceResult | null> {
    
    // Generate realistic place names using patterns and knowledge
    const placeNames = this.generateAIPlaceName(destination, activityType, dayIndex);
    const coordinates = this.generateRealisticCoordinates(destination);
    
    return {
      name: placeNames.name,
      address: placeNames.address,
      rating: Math.round((Math.random() * 2 + 3.5) * 10) / 10, // 3.5-5.0 rating
      coordinates: coordinates,
      description: `A wonderful ${activityType.toLowerCase()} experience in ${destination}`,
      type: activityType,
      source: 'ai_generated'
    };
  }

  // Strategy 5: Combined approach
  private async searchWithCombinedApproach(
    activityType: string,
    destination: string,
    dayIndex: number,
    originalTitle: string,
    userPreferences?: {
      interests: string[];
      pace: string;
      type: string;
    }
  ): Promise<HybridPlaceResult | null> {
    
    // Try Google Places first, then fallback to AI generation
    const googleResult = await this.searchWithGooglePlaces(activityType, destination, dayIndex, originalTitle, userPreferences);
    if (googleResult) return googleResult;
    
    const aiResult = await this.searchWithAIGeneration(activityType, destination, dayIndex, originalTitle, userPreferences);
    if (aiResult) return aiResult;
    
    return await this.searchWithLocalKnowledge(activityType, destination, dayIndex, originalTitle, userPreferences);
  }

  // Get search modifiers based on user preferences
  private getSearchModifiersForPreferences(userPreferences?: {
    interests: string[];
    pace: string;
    type: string;
  }) {
    const baseModifiers = [
      ['hidden', 'local', 'authentic'],
      ['popular', 'famous', 'top-rated'],
      ['unique', 'special', 'unusual'], 
      ['modern', 'contemporary', 'new'],
      ['traditional', 'historic', 'classic'],
      ['off-the-beaten-path', 'lesser-known', 'secret']
    ];

    if (!userPreferences) return baseModifiers;

    // Adjust modifiers based on pace
    if (userPreferences.pace === 'intensive') {
      return [
        ['efficient', 'quick-visit', 'express'],
        ['must-see', 'essential', 'top-rated'],
        ['iconic', 'famous', 'landmark'],
        ['accessible', 'convenient', 'central'],
        ['popular', 'well-known', 'tourist-favorite']
      ];
    } else if (userPreferences.pace === 'relaxed') {
      return [
        ['peaceful', 'serene', 'tranquil'],
        ['hidden', 'quiet', 'secluded'],
        ['leisurely', 'slow-paced', 'contemplative'],
        ['scenic', 'beautiful', 'picturesque'],
        ['local-favorite', 'authentic', 'traditional']
      ];
    }

    // Adjust based on trip type
    if (userPreferences.type === 'adventure') {
      return [
        ['adventurous', 'exciting', 'thrilling'],
        ['outdoor', 'active', 'challenging'],
        ['unique', 'unusual', 'extreme'],
        ['off-the-beaten-path', 'remote', 'wild'],
        ['adrenaline', 'action-packed', 'dynamic']
      ];
    } else if (userPreferences.type === 'family') {
      return [
        ['family-friendly', 'kid-safe', 'educational'],
        ['interactive', 'engaging', 'fun'],
        ['accessible', 'convenient', 'well-facilities'],
        ['popular', 'well-reviewed', 'recommended'],
        ['wholesome', 'suitable-for-all-ages', 'entertaining']
      ];
    }

    // Filter based on interests
    if (userPreferences.interests?.includes('culture')) {
      return [
        ['cultural', 'traditional', 'heritage'],
        ['authentic', 'local', 'indigenous'],
        ['historic', 'ancient', 'classic'],
        ['artistic', 'creative', 'expressive'],
        ['educational', 'enlightening', 'informative']
      ];
    } else if (userPreferences.interests?.includes('food')) {
      return [
        ['culinary', 'gastronomic', 'foodie'],
        ['local-cuisine', 'traditional-food', 'authentic-flavors'],
        ['gourmet', 'fine-dining', 'specialty'],
        ['street-food', 'local-eateries', 'food-markets'],
        ['cooking', 'tasting', 'food-experience']
      ];
    }

    return baseModifiers;
  }

  // Helper: Get local knowledge for popular destinations with user preference filtering
  private getLocalKnowledgeForDestination(destination: string, activityType: string, userPreferences?: {
    interests: string[];
    pace: string;
    type: string;
  }) {
    const destinationKey = destination.toLowerCase();
    const typeKey = activityType.toLowerCase();

    // Database of real places for major destinations
    const localPlaces: Record<string, Record<string, Array<any>>> = {
      'dubai': {
        'tourist attraction': [
          { name: 'Burj Khalifa', address: '1 Sheikh Mohammed bin Rashid Blvd, Downtown Dubai', rating: 4.6, coordinates: { lat: 25.1972, lng: 55.2744 }, description: 'World\'s tallest building' },
          { name: 'Dubai Mall', address: 'Financial Centre Rd, Downtown Dubai', rating: 4.7, coordinates: { lat: 25.1975, lng: 55.2796 }, description: 'Largest shopping mall in the world' },
          { name: 'Palm Jumeirah', address: 'Palm Jumeirah, Dubai', rating: 4.5, coordinates: { lat: 25.1124, lng: 55.1390 }, description: 'Artificial palm-shaped island' },
          { name: 'Dubai Marina', address: 'Dubai Marina', rating: 4.4, coordinates: { lat: 25.0742, lng: 55.1406 }, description: 'Stunning waterfront development' },
          { name: 'Gold Souk', address: 'Gold Souk, Deira, Dubai', rating: 4.3, coordinates: { lat: 25.2677, lng: 55.2962 }, description: 'Traditional gold market' }
        ],
        'museum visit': [
          { name: 'Dubai Museum', address: 'Al Fahidi St, Al Fahidi, Dubai', rating: 4.2, coordinates: { lat: 25.2632, lng: 55.2972 }, description: 'Dubai\'s main museum showcasing local history' },
          { name: 'Etihad Museum', address: 'Al Jumeirah St, Dubai', rating: 4.5, coordinates: { lat: 25.2285, lng: 55.2830 }, description: 'Modern museum about UAE\'s founding' },
          { name: 'Saruq Al-Hadid Museum', address: 'Shindagha Historic District', rating: 4.3, coordinates: { lat: 25.2698, lng: 55.2859 }, description: 'Archaeological discoveries museum' }
        ],
        'local dining': [
          { name: 'Al Hadheerah', address: 'Al Sahra Desert Resort, Dubai', rating: 4.6, coordinates: { lat: 25.0174, lng: 55.1537 }, description: 'Traditional Emirati dining experience' },
          { name: 'Pierchic', address: 'Al Qasr, Madinat Jumeirah', rating: 4.8, coordinates: { lat: 25.1320, lng: 55.1847 }, description: 'Overwater seafood restaurant' },
          { name: 'Ravi Restaurant', address: 'Al Satwa, Dubai', rating: 4.2, coordinates: { lat: 25.2285, lng: 55.2636 }, description: 'Famous Pakistani restaurant' },
          { name: 'Bu Qtair', address: 'Jumeirah Beach Road', rating: 4.3, coordinates: { lat: 25.2285, lng: 55.2636 }, description: 'Casual seafood shack by the beach' }
        ],
        'shopping': [
          { name: 'Mall of the Emirates', address: 'Sheikh Zayed Rd, Al Barsha, Dubai', rating: 4.6, coordinates: { lat: 25.1182, lng: 55.2001 }, description: 'Large shopping mall with ski slope' },
          { name: 'Souk Madinat Jumeirah', address: 'Madinat Jumeirah, Dubai', rating: 4.4, coordinates: { lat: 25.1320, lng: 55.1847 }, description: 'Traditional-style marketplace' },
          { name: 'Global Village', address: 'Sheikh Mohammed Bin Zayed Rd, Dubai', rating: 4.3, coordinates: { lat: 25.0760, lng: 55.3095 }, description: 'Cultural and shopping destination' }
        ]
      },
      'tokyo': {
        'tourist attraction': [
          { name: 'Senso-ji Temple', address: 'Asakusa, Tokyo', rating: 4.5, coordinates: { lat: 35.7148, lng: 139.7967 }, description: 'Ancient Buddhist temple' },
          { name: 'Tokyo Skytree', address: 'Sumida City, Tokyo', rating: 4.4, coordinates: { lat: 35.7101, lng: 139.8107 }, description: 'Tallest tower in Japan' },
          { name: 'Shibuya Crossing', address: 'Shibuya, Tokyo', rating: 4.3, coordinates: { lat: 35.6598, lng: 139.7006 }, description: 'World\'s busiest pedestrian crossing' }
        ],
        'museum visit': [
          { name: 'Tokyo National Museum', address: 'Ueno, Tokyo', rating: 4.4, coordinates: { lat: 35.7188, lng: 139.7762 }, description: 'Japan\'s largest museum' },
          { name: 'Ghibli Museum', address: 'Mitaka, Tokyo', rating: 4.6, coordinates: { lat: 35.6961, lng: 139.5704 }, description: 'Studio Ghibli animation museum' }
        ]
      }
    };

    let availablePlaces = localPlaces[destinationKey]?.[typeKey] || [];
    
    // Filter places based on user preferences
    if (userPreferences && availablePlaces.length > 0) {
      availablePlaces = this.filterPlacesByPreferences(availablePlaces, userPreferences);
    }
    
    return availablePlaces;
  }

  // Filter places based on user preferences
  private filterPlacesByPreferences(places: any[], userPreferences: {
    interests: string[];
    pace: string;
    type: string;
  }) {
    let filteredPlaces = [...places];
    
    // Filter by interests
    if (userPreferences.interests?.length > 0) {
      const interests = userPreferences.interests.map(i => i.toLowerCase());
      
      // Create interest-based scoring
      filteredPlaces = filteredPlaces.map(place => {
        let score = 0;
        const placeName = place.name.toLowerCase();
        const placeDesc = place.description?.toLowerCase() || '';
        
        // Score based on interest matches
        if (interests.includes('culture') && 
            (placeName.includes('museum') || placeName.includes('temple') || placeName.includes('heritage') || 
             placeDesc.includes('cultural') || placeDesc.includes('traditional'))) {
          score += 2;
        }
        if (interests.includes('food') && 
            (placeName.includes('restaurant') || placeName.includes('market') || placeName.includes('souk') || 
             placeDesc.includes('dining') || placeDesc.includes('food'))) {
          score += 2;
        }
        if (interests.includes('shopping') && 
            (placeName.includes('mall') || placeName.includes('market') || placeName.includes('souk') || 
             placeDesc.includes('shopping'))) {
          score += 2;
        }
        if (interests.includes('architecture') && 
            (placeName.includes('tower') || placeName.includes('building') || placeName.includes('palace') || 
             placeDesc.includes('architect') || placeDesc.includes('design'))) {
          score += 2;
        }
        if (interests.includes('nature') && 
            (placeName.includes('garden') || placeName.includes('park') || placeName.includes('beach') || 
             placeDesc.includes('outdoor') || placeDesc.includes('nature'))) {
          score += 2;
        }
        
        return { ...place, interestScore: score };
      });
      
      // Sort by interest score and take top matches
      filteredPlaces.sort((a, b) => (b.interestScore || 0) - (a.interestScore || 0));
    }
    
    // Filter by pace - for intensive pace, prefer highly rated and popular places
    if (userPreferences.pace === 'intensive') {
      filteredPlaces = filteredPlaces.filter(place => place.rating >= 4.3);
    } else if (userPreferences.pace === 'relaxed') {
      // For relaxed pace, prefer less crowded, more unique places
      filteredPlaces = filteredPlaces.sort((a, b) => {
        const aHasQuiet = (a.description || '').toLowerCase().includes('peaceful') || 
                         (a.description || '').toLowerCase().includes('quiet') ||
                         (a.description || '').toLowerCase().includes('serene');
        const bHasQuiet = (b.description || '').toLowerCase().includes('peaceful') || 
                         (b.description || '').toLowerCase().includes('quiet') ||
                         (b.description || '').toLowerCase().includes('serene');
        return (bHasQuiet ? 1 : 0) - (aHasQuiet ? 1 : 0);
      });
    }
    
    return filteredPlaces;
  }

  // Helper: Generate AI place names
  private generateAIPlaceName(destination: string, activityType: string, dayIndex: number) {
    const prefixes = ['The', 'Royal', 'Grand', 'Golden', 'Blue', 'Traditional', 'Modern', 'Historic', 'Secret', 'Hidden'];
    const suffixes = ['Palace', 'House', 'Garden', 'Plaza', 'Center', 'Gallery', 'Bazaar', 'Market', 'Lounge', 'Terrace'];
    
    const destinationAdjectives = {
      'dubai': ['Desert', 'Emirates', 'Pearl', 'Oasis', 'Mirage', 'Jewel'],
      'tokyo': ['Sakura', 'Zen', 'Imperial', 'Bamboo', 'Rising Sun', 'Harmony'],
      'paris': ['Champs', 'Belle', 'Lumière', 'Élégant', 'Café', 'Artistique'],
      'london': ['Thames', 'Crown', 'Westminster', 'Victorian', 'Royal', 'Bridge'],
      'new york': ['Broadway', 'Manhattan', 'Empire', 'Central', 'Metropolitan', 'Urban']
    };

    const destKey = destination.toLowerCase().split(',')[0];
    const localAdjectives = destinationAdjectives[destKey] || ['International', 'Cultural', 'Metropolitan'];
    
    const prefix = prefixes[dayIndex % prefixes.length];
    const adjective = localAdjectives[dayIndex % localAdjectives.length];
    const suffix = suffixes[dayIndex % suffixes.length];
    
    const name = `${prefix} ${adjective} ${suffix}`;
    const address = `${Math.floor(Math.random() * 999) + 1} ${adjective} Street, ${destination}`;
    
    return { name, address };
  }

  // Helper: Generate realistic coordinates near destination
  private generateRealisticCoordinates(destination: string) {
    // Base coordinates for major cities
    const cityCoords: Record<string, { lat: number; lng: number }> = {
      'dubai': { lat: 25.2048, lng: 55.2708 },
      'tokyo': { lat: 35.6762, lng: 139.6503 },
      'paris': { lat: 48.8566, lng: 2.3522 },
      'london': { lat: 51.5074, lng: -0.1278 },
      'new york': { lat: 40.7128, lng: -74.0060 }
    };

    const destKey = destination.toLowerCase().split(',')[0];
    const baseCoord = cityCoords[destKey] || { lat: 0, lng: 0 };
    
    // Add random offset within city bounds (approximately 10km radius)
    const latOffset = (Math.random() - 0.5) * 0.1;
    const lngOffset = (Math.random() - 0.5) * 0.1;
    
    return {
      lat: baseCoord.lat + latOffset,
      lng: baseCoord.lng + lngOffset
    };
  }

  // Helper: Generate place from search query
  private generatePlaceFromSearch(query: string, destination: string, activityType: string): HybridPlaceResult {
    // Extract meaningful keywords from search
    const keywords = query.split(' ').filter(word => 
      !['in', 'the', 'of', 'and', 'or', 'for', 'best', 'top'].includes(word.toLowerCase())
    );
    
    const relevantKeyword = keywords[Math.floor(Math.random() * keywords.length)] || activityType;
    const name = `${relevantKeyword.charAt(0).toUpperCase() + relevantKeyword.slice(1)} ${destination} Experience`;
    
    return {
      name: name,
      address: `${Math.floor(Math.random() * 99) + 1} ${relevantKeyword} Street, ${destination}`,
      rating: Math.round((Math.random() * 1.5 + 3.5) * 10) / 10,
      coordinates: this.generateRealisticCoordinates(destination),
      type: activityType,
      source: 'search_engine'
    };
  }
}

export const hybridPlaceService = new HybridPlaceService();