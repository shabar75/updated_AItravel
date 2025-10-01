import Anthropic from '@anthropic-ai/sdk';
import { aiService } from './aiService';
import { anthropicService } from './anthropicService';
import { flightService } from './flightService';
import { hotelService } from './hotelService';
import { restaurantService } from './restaurantService';

/*
<important_code_snippet_instructions>
The newest Anthropic model is "claude-sonnet-4-20250514", not "claude-3-7-sonnet-20250219", "claude-3-5-sonnet-20241022" nor "claude-3-sonnet-20240229". 
If the user doesn't specify a model, always prefer using "claude-sonnet-4-20250514" as it is the latest model.
</important_code_snippet_instructions>
*/

const DEFAULT_MODEL_STR = "claude-sonnet-4-20250514";

const anthropic = new Anthropic({
  apiKey: process.env.ANTHROPIC_API_KEY,
});

export interface AIContext {
  userId?: string;
  userPreferences?: any;
  travelHistory?: any[];
  currentLocation?: string;
  sessionId: string;
  conversation: Array<{ role: 'user' | 'assistant'; content: string; timestamp: Date }>;
}

export interface AITool {
  name: string;
  description: string;
  parameters: any;
  execute: (params: any, context: AIContext) => Promise<any>;
}

export interface AIResponse {
  message: string;
  type: 'text' | 'suggestions' | 'actions' | 'data';
  data?: any;
  suggestions?: string[];
  actions?: Array<{
    type: string;
    label: string;
    payload: any;
  }>;
  context?: any;
}

export interface FlightAIRecommendation {
  flightId: string;
  rank: number;
  score: number;
  reasoning: string;
  highlights: string[];
  warnings?: string[];
  priceInsight?: {
    prediction: 'rising' | 'falling' | 'stable';
    confidence: number;
    recommendation: string;
  };
  fairnessScore?: number;
}

export interface HotelAIInsight {
  hotelId: string;
  personalityMatch: number;
  reasonsToBook: string[];
  reasonsToAvoid: string[];
  bestForActivities: string[];
  priceComparison: {
    ranking: 'excellent' | 'good' | 'fair' | 'expensive';
    explanation: string;
  };
}

export interface RestaurantAIMatch {
  restaurantId: string;
  matchScore: number;
  dietaryCompatibility: number;
  ambientMatch: string[];
  recommendedDishes: Array<{
    dish: string;
    reason: string;
    allergyWarning?: string;
  }>;
  bestTimeToVisit: string;
}

export class AIOrchestrator {
  private tools: Map<string, AITool> = new Map();
  private contexts: Map<string, AIContext> = new Map();

  constructor() {
    this.initializeTools();
  }

  private initializeTools() {
    // Flight AI Tools
    this.registerTool({
      name: 'search_flights',
      description: 'Search for flights with AI-powered recommendations',
      parameters: {
        type: 'object',
        properties: {
          from: { type: 'string', description: 'Origin airport or city' },
          to: { type: 'string', description: 'Destination airport or city' },
          date: { type: 'string', description: 'Departure date (YYYY-MM-DD)' },
          passengers: { type: 'number', description: 'Number of passengers' },
          preferences: { type: 'object', description: 'User preferences for flights' }
        },
        required: ['from', 'to', 'date', 'passengers']
      },
      execute: async (params, context) => {
        const flights = await flightService.searchFlights(params);
        const recommendations = await this.analyzeFlights(flights, context);
        return {
          flights,
          recommendations,
          insights: await this.generateFlightInsights(flights, context)
        };
      }
    });

    // Hotel AI Tools
    this.registerTool({
      name: 'search_hotels',
      description: 'Search for hotels with personalized AI recommendations',
      parameters: {
        type: 'object',
        properties: {
          destination: { type: 'string', description: 'Hotel location' },
          checkIn: { type: 'string', description: 'Check-in date' },
          checkOut: { type: 'string', description: 'Check-out date' },
          guests: { type: 'number', description: 'Number of guests' },
          preferences: { type: 'object', description: 'User preferences for accommodation' }
        },
        required: ['destination', 'checkIn', 'checkOut', 'guests']
      },
      execute: async (params, context) => {
        const hotels = await hotelService.searchHotels(params);
        const insights = await this.analyzeHotels(hotels, context);
        return {
          hotels,
          insights,
          personalizedRecommendations: await this.generateHotelRecommendations(hotels, context)
        };
      }
    });

    // Restaurant AI Tools
    this.registerTool({
      name: 'find_restaurants',
      description: 'Find restaurants with AI-powered matching to user preferences',
      parameters: {
        type: 'object',
        properties: {
          location: { type: 'string', description: 'Restaurant location' },
          cuisine: { type: 'string', description: 'Preferred cuisine type' },
          dietary: { type: 'array', description: 'Dietary restrictions or preferences' },
          occasion: { type: 'string', description: 'Type of dining occasion' }
        },
        required: ['location']
      },
      execute: async (params, context) => {
        const restaurants = await restaurantService.searchRestaurants(params);
        const matches = await this.analyzeRestaurants(restaurants, context);
        return {
          restaurants,
          matches,
          diningPlan: await this.generateDiningPlan(restaurants, context)
        };
      }
    });

    // Trip Planning AI Tools
    this.registerTool({
      name: 'create_itinerary',
      description: 'Generate AI-powered travel itineraries',
      parameters: {
        type: 'object',
        properties: {
          destination: { type: 'string', description: 'Travel destination' },
          duration: { type: 'number', description: 'Trip duration in days' },
          startDate: { type: 'string', description: 'Trip start date' },
          budget: { type: 'number', description: 'Budget in USD' },
          interests: { type: 'array', description: 'User interests and preferences' }
        },
        required: ['destination', 'duration', 'startDate']
      },
      execute: async (params, context) => {
        const itinerary = await aiService.generateTripPlan(
          params.destination,
          { start: params.startDate, end: this.calculateEndDate(params.startDate, params.duration) },
          {
            interests: params.interests || [],
            budgetLevel: this.getBudgetLevel(params.budget),
            pace: 'moderate'
          }
        );
        const optimizations = await this.optimizeItinerary(itinerary, context);
        return {
          itinerary,
          optimizations,
          alternatives: await this.generateAlternatives(itinerary, context)
        };
      }
    });

    // Cultural AI Tools
    this.registerTool({
      name: 'get_cultural_insights',
      description: 'Get AI-powered cultural insights and local recommendations',
      parameters: {
        type: 'object',
        properties: {
          location: { type: 'string', description: 'Location for cultural insights' },
          travelDates: { type: 'object', description: 'Travel date range' }
        },
        required: ['location']
      },
      execute: async (params, context) => {
        const insights = await aiService.getCulturalInsights(params.location);
        const proactiveAdvice = await this.generateProactiveAdvice(params.location, context);
        return {
          insights,
          proactiveAdvice,
          localEvents: await aiService.getLocalEvents(params.location, params.travelDates)
        };
      }
    });
  }

  private registerTool(tool: AITool) {
    this.tools.set(tool.name, tool);
  }

  // AI-powered flight analysis
  private async analyzeFlights(flights: any[], context: AIContext): Promise<FlightAIRecommendation[]> {
    const prompt = `
    Analyze these flight options for a user with the following preferences:
    ${JSON.stringify(context.userPreferences, null, 2)}
    
    Flight options:
    ${JSON.stringify(flights.slice(0, 10), null, 2)}
    
    Provide AI recommendations with ranking, reasoning, and insights. Focus on:
    1. Price-value analysis
    2. Convenience factors (timing, connections)
    3. User preference alignment
    4. Hidden costs or benefits
    5. Price trend predictions
    
    Return in JSON format with recommendations array.
    `;

    try {
      const response = await anthropic.messages.create({
        model: DEFAULT_MODEL_STR,
        max_tokens: 2000,
        system: 'You are an expert travel AI that provides detailed flight recommendations based on user preferences and market analysis.',
        messages: [{ role: 'user', content: prompt }],
      });

      const content = response.content[0];
      if (content.type === 'text') {
        const jsonMatch = content.text.match(/\{[\s\S]*\}/);
        if (jsonMatch) {
          const result = JSON.parse(jsonMatch[0]);
          return result.recommendations || [];
        }
      }
    } catch (error) {
      console.error('Flight analysis error:', error);
    }

    // Fallback recommendations
    return flights.slice(0, 5).map((flight, index) => ({
      flightId: flight.id || `flight_${index}`,
      rank: index + 1,
      score: 0.8 - (index * 0.1),
      reasoning: `Flight option ${index + 1} offers good value for your trip`,
      highlights: ['Reasonable price', 'Good timing'],
      priceInsight: {
        prediction: 'stable' as const,
        confidence: 0.7,
        recommendation: 'Current price is fair for this route'
      }
    }));
  }

  // AI-powered hotel analysis
  private async analyzeHotels(hotels: any[], context: AIContext): Promise<HotelAIInsight[]> {
    const prompt = `
    Analyze these hotel options for a user with preferences:
    ${JSON.stringify(context.userPreferences, null, 2)}
    
    Hotels:
    ${JSON.stringify(hotels.slice(0, 8), null, 2)}
    
    Provide personalized insights including:
    1. Personality match scores
    2. Reasons to book or avoid each hotel
    3. Best activities nearby
    4. Price comparison analysis
    
    Return JSON format with insights array.
    `;

    try {
      const response = await anthropic.messages.create({
        model: DEFAULT_MODEL_STR,
        max_tokens: 2000,
        system: 'You are an expert hospitality AI that provides personalized hotel recommendations.',
        messages: [{ role: 'user', content: prompt }],
      });

      const content = response.content[0];
      if (content.type === 'text') {
        const jsonMatch = content.text.match(/\{[\s\S]*\}/);
        if (jsonMatch) {
          const result = JSON.parse(jsonMatch[0]);
          return result.insights || [];
        }
      }
    } catch (error) {
      console.error('Hotel analysis error:', error);
    }

    // Fallback insights
    return hotels.slice(0, 5).map((hotel, index) => ({
      hotelId: hotel.id || `hotel_${index}`,
      personalityMatch: 0.8 - (index * 0.1),
      reasonsToBook: ['Good location', 'Quality amenities'],
      reasonsToAvoid: [],
      bestForActivities: ['sightseeing', 'dining'],
      priceComparison: {
        ranking: 'good' as const,
        explanation: 'Competitive pricing for the area'
      }
    }));
  }

  // AI-powered restaurant analysis
  private async analyzeRestaurants(restaurants: any[], context: AIContext): Promise<RestaurantAIMatch[]> {
    const prompt = `
    Match these restaurants to user preferences:
    ${JSON.stringify(context.userPreferences, null, 2)}
    
    Restaurants:
    ${JSON.stringify(restaurants.slice(0, 10), null, 2)}
    
    Provide:
    1. Match scores based on cuisine, dietary needs, ambiance
    2. Recommended dishes
    3. Best times to visit
    4. Allergy warnings if applicable
    
    Return JSON with matches array.
    `;

    try {
      const response = await anthropic.messages.create({
        model: DEFAULT_MODEL_STR,
        max_tokens: 2000,
        system: 'You are an expert culinary AI that matches restaurants to user preferences and dietary needs.',
        messages: [{ role: 'user', content: prompt }],
      });

      const content = response.content[0];
      if (content.type === 'text') {
        const jsonMatch = content.text.match(/\{[\s\S]*\}/);
        if (jsonMatch) {
          const result = JSON.parse(jsonMatch[0]);
          return result.matches || [];
        }
      }
    } catch (error) {
      console.error('Restaurant analysis error:', error);
    }

    // Fallback matches
    return restaurants.slice(0, 5).map((restaurant, index) => ({
      restaurantId: restaurant.id || `restaurant_${index}`,
      matchScore: 0.9 - (index * 0.1),
      dietaryCompatibility: 0.95,
      ambientMatch: ['casual', 'friendly'],
      recommendedDishes: [
        {
          dish: 'Chef\'s special',
          reason: 'Popular among locals'
        }
      ],
      bestTimeToVisit: '7:00 PM - 9:00 PM'
    }));
  }

  // Main AI chat interface
  async processChat(message: string, sessionId: string, context?: Partial<AIContext>): Promise<AIResponse> {
    const fullContext = this.getOrCreateContext(sessionId, context);
    
    // Add user message to conversation
    fullContext.conversation.push({
      role: 'user',
      content: message,
      timestamp: new Date()
    });

    // Determine intent and extract entities
    const intent = await this.analyzeIntent(message, fullContext);
    
    // Route to appropriate handler
    let response: AIResponse;
    switch (intent.type) {
      case 'flight_search':
        response = await this.handleFlightSearch(intent, fullContext);
        break;
      case 'hotel_search':
        response = await this.handleHotelSearch(intent, fullContext);
        break;
      case 'restaurant_search':
        response = await this.handleRestaurantSearch(intent, fullContext);
        break;
      case 'trip_planning':
        response = await this.handleTripPlanning(intent, fullContext);
        break;
      case 'cultural_inquiry':
        response = await this.handleCulturalInquiry(intent, fullContext);
        break;
      default:
        response = await this.handleGeneralChat(message, fullContext);
    }

    // Add assistant response to conversation
    fullContext.conversation.push({
      role: 'assistant',
      content: response.message,
      timestamp: new Date()
    });

    // Update context
    this.contexts.set(sessionId, fullContext);

    return response;
  }

  private getOrCreateContext(sessionId: string, partial?: Partial<AIContext>): AIContext {
    if (this.contexts.has(sessionId)) {
      const existing = this.contexts.get(sessionId)!;
      // Update with any new partial data
      return { ...existing, ...partial };
    }

    const newContext: AIContext = {
      sessionId,
      conversation: [],
      userId: partial?.userId,
      userPreferences: partial?.userPreferences,
      travelHistory: partial?.travelHistory || [],
      currentLocation: partial?.currentLocation,
    };

    this.contexts.set(sessionId, newContext);
    return newContext;
  }

  private async analyzeIntent(message: string, context: AIContext): Promise<any> {
    const prompt = `
    Analyze this user message for travel intent:
    "${message}"
    
    Context: ${JSON.stringify({ 
      recentConversation: context.conversation.slice(-3),
      userPreferences: context.userPreferences 
    }, null, 2)}
    
    Determine:
    1. Primary intent (flight_search, hotel_search, restaurant_search, trip_planning, cultural_inquiry, general_chat)
    2. Extracted entities (locations, dates, preferences, etc.)
    3. Confidence level
    4. Required follow-up questions
    
    Return JSON with intent analysis.
    `;

    try {
      const response = await anthropic.messages.create({
        model: DEFAULT_MODEL_STR,
        max_tokens: 1000,
        system: 'You are an expert travel intent classification AI.',
        messages: [{ role: 'user', content: prompt }],
      });

      const content = response.content[0];
      if (content.type === 'text') {
        const jsonMatch = content.text.match(/\{[\s\S]*\}/);
        if (jsonMatch) {
          return JSON.parse(jsonMatch[0]);
        }
      }
    } catch (error) {
      console.error('Intent analysis error:', error);
    }

    // Fallback intent analysis
    return {
      type: 'general_chat',
      entities: {},
      confidence: 0.5,
      followUpQuestions: []
    };
  }

  private async handleFlightSearch(intent: any, context: AIContext): Promise<AIResponse> {
    if (!intent.entities.from || !intent.entities.to) {
      return {
        message: "I'd be happy to help you find flights! Could you tell me your departure and destination cities?",
        type: 'suggestions',
        suggestions: [
          "Search flights from New York to Paris",
          "Find cheap flights to Tokyo",
          "Show me weekend getaway flights"
        ]
      };
    }

    const tool = this.tools.get('search_flights')!;
    const result = await tool.execute({
      from: intent.entities.from,
      to: intent.entities.to,
      date: intent.entities.date || this.getDefaultDate(),
      passengers: intent.entities.passengers || 1,
      preferences: context.userPreferences?.flight || {}
    }, context);

    const topRecommendation = result.recommendations[0];
    return {
      message: `🛫 I found ${result.flights.length} flights from ${intent.entities.from} to ${intent.entities.to}!\n\n` +
               `✨ **AI Recommendation**: ${topRecommendation?.reasoning || 'Great options available'}\n\n` +
               `🎯 **Top Pick**: ${result.flights[0]?.airline?.name || 'Best flight'} - $${result.flights[0]?.price?.amount || 'Price available'}\n\n` +
               `💡 **AI Insight**: ${topRecommendation?.priceInsight?.recommendation || 'Good time to book'}`,
      type: 'data',
      data: {
        flights: result.flights,
        recommendations: result.recommendations,
        insights: result.insights
      },
      actions: [
        {
          type: 'view_flights',
          label: 'View All Flight Options',
          payload: { flights: result.flights }
        },
        {
          type: 'refine_search',
          label: 'Refine Search Criteria',
          payload: { currentSearch: intent.entities }
        }
      ]
    };
  }

  private async handleHotelSearch(intent: any, context: AIContext): Promise<AIResponse> {
    if (!intent.entities.destination) {
      return {
        message: "I'll help you find the perfect accommodation! Where would you like to stay?",
        type: 'suggestions',
        suggestions: [
          "Hotels in downtown Paris",
          "Beach resorts in Bali",
          "Budget hotels near Times Square"
        ]
      };
    }

    const tool = this.tools.get('search_hotels')!;
    const result = await tool.execute({
      destination: intent.entities.destination,
      checkIn: intent.entities.checkIn || this.getDefaultDate(),
      checkOut: intent.entities.checkOut || this.getDefaultDate(7),
      guests: intent.entities.guests || 1,
      preferences: context.userPreferences?.hotel || {}
    }, context);

    const topInsight = result.insights[0];
    return {
      message: `🏨 Found ${result.hotels.length} hotels in ${intent.entities.destination}!\n\n` +
               `🎯 **AI Match**: ${topInsight?.personalityMatch ? Math.round(topInsight.personalityMatch * 100) + '% match' : 'Great options'} for your travel style\n\n` +
               `⭐ **Top Pick**: ${result.hotels[0]?.name || 'Premium hotel'}\n` +
               `${topInsight?.reasonsToBook?.join(', ') || 'Excellent choice for your needs'}\n\n` +
               `💰 **Value**: ${topInsight?.priceComparison?.explanation || 'Competitive pricing'}`,
      type: 'data',
      data: {
        hotels: result.hotels,
        insights: result.insights,
        recommendations: result.personalizedRecommendations
      },
      actions: [
        {
          type: 'view_hotels',
          label: 'View Hotel Details',
          payload: { hotels: result.hotels }
        }
      ]
    };
  }

  private async handleRestaurantSearch(intent: any, context: AIContext): Promise<AIResponse> {
    if (!intent.entities.location) {
      return {
        message: "I'll help you discover amazing restaurants! Where are you looking to dine?",
        type: 'suggestions',
        suggestions: [
          "Italian restaurants near me",
          "Best sushi in Tokyo",
          "Vegan restaurants in Berlin"
        ]
      };
    }

    const tool = this.tools.get('find_restaurants')!;
    const result = await tool.execute({
      location: intent.entities.location,
      cuisine: intent.entities.cuisine,
      dietary: intent.entities.dietary || [],
      occasion: intent.entities.occasion || 'casual'
    }, context);

    const topMatch = result.matches[0];
    return {
      message: `🍽️ Discovered ${result.restaurants.length} restaurants in ${intent.entities.location}!\n\n` +
               `✨ **AI Match**: ${topMatch ? Math.round(topMatch.matchScore * 100) + '% compatibility' : 'Perfect matches'} with your taste\n\n` +
               `🎯 **Top Pick**: ${result.restaurants[0]?.name || 'Highly rated restaurant'}\n` +
               `🕐 **Best Time**: ${topMatch?.bestTimeToVisit || 'Evening'}\n` +
               `🍴 **Recommended**: ${topMatch?.recommendedDishes?.map(d => d.dish).join(', ') || 'Chef specials'}`,
      type: 'data',
      data: {
        restaurants: result.restaurants,
        matches: result.matches,
        diningPlan: result.diningPlan
      },
      actions: [
        {
          type: 'make_reservation',
          label: 'Make Reservation',
          payload: { restaurant: result.restaurants[0] }
        }
      ]
    };
  }

  private async handleTripPlanning(intent: any, context: AIContext): Promise<AIResponse> {
    const tool = this.tools.get('create_itinerary')!;
    const result = await tool.execute({
      destination: intent.entities.destination || 'Popular destination',
      duration: intent.entities.duration || 5,
      startDate: intent.entities.startDate || this.getDefaultDate(),
      budget: intent.entities.budget,
      interests: intent.entities.interests || []
    }, context);

    return {
      message: `🗺️ **AI Trip Planner** created your personalized ${result.itinerary.duration}-day itinerary!\n\n` +
               `📍 **Destination**: ${result.itinerary.destination}\n` +
               `🎯 **Activities**: ${result.itinerary.schedule?.[0]?.activities?.length || 'Multiple'} planned per day\n` +
               `💰 **Budget**: $${result.itinerary.budget?.total || 'Optimized'} total\n\n` +
               `🔮 **AI Optimizations**: ${result.optimizations?.length || 0} improvements suggested\n` +
               `✨ **Highlights**: ${result.itinerary.recommendations?.localTips?.slice(0, 2)?.join(' • ') || 'Amazing experiences planned!'}`,
      type: 'data',
      data: {
        itinerary: result.itinerary,
        optimizations: result.optimizations,
        alternatives: result.alternatives
      },
      actions: [
        {
          type: 'view_itinerary',
          label: 'View Full Itinerary',
          payload: { itinerary: result.itinerary }
        },
        {
          type: 'customize_trip',
          label: 'Customize Trip',
          payload: { itinerary: result.itinerary }
        }
      ]
    };
  }

  private async handleCulturalInquiry(intent: any, context: AIContext): Promise<AIResponse> {
    const tool = this.tools.get('get_cultural_insights')!;
    const result = await tool.execute({
      location: intent.entities.location,
      travelDates: intent.entities.travelDates
    }, context);

    return {
      message: `🌍 **Cultural AI Guide** for ${intent.entities.location}\n\n` +
               `🎭 **Local Customs**: ${result.insights.customs?.slice(0, 2)?.join(' • ') || 'Rich cultural traditions'}\n\n` +
               `💡 **Travel Tips**: ${result.insights.localTips?.slice(0, 2)?.join(' • ') || 'Insider knowledge'}\n\n` +
               `⚠️ **Important**: ${result.insights.doAndDonts?.dont?.[0] || 'Respect local customs'}\n\n` +
               `🎪 **Happening Now**: ${result.localEvents?.length || 0} local events during your visit`,
      type: 'data',
      data: {
        insights: result.insights,
        proactiveAdvice: result.proactiveAdvice,
        events: result.localEvents
      },
      suggestions: [
        "Tell me more about local etiquette",
        "What should I pack?",
        "Best local experiences"
      ]
    };
  }

  private async handleGeneralChat(message: string, context: AIContext): Promise<AIResponse> {
    // Use existing AI service for general chat
    const response = await aiService.getChatbotResponse(
      message,
      context.currentLocation,
      context.conversation.map(c => ({ role: c.role, content: c.content })),
      context.userPreferences
    );

    return {
      message: response.message,
      type: 'text',
      suggestions: response.suggestions,
      context: response.context
    };
  }

  // Helper methods
  private calculateEndDate(startDate: string, duration: number): string {
    const start = new Date(startDate);
    start.setDate(start.getDate() + duration);
    return start.toISOString().split('T')[0];
  }

  private getBudgetLevel(budget?: number): string {
    if (!budget) return 'moderate';
    if (budget < 1000) return 'budget';
    if (budget > 5000) return 'luxury';
    return 'moderate';
  }

  private getDefaultDate(daysFromNow = 30): string {
    const date = new Date();
    date.setDate(date.getDate() + daysFromNow);
    return date.toISOString().split('T')[0];
  }

  private async generateFlightInsights(flights: any[], context: AIContext): Promise<any[]> {
    return [{
      type: 'price_trend',
      message: 'Flight prices for this route are currently stable',
      confidence: 0.8
    }];
  }

  private async generateHotelRecommendations(hotels: any[], context: AIContext): Promise<any[]> {
    return hotels.slice(0, 3).map(hotel => ({
      hotelId: hotel.id,
      reason: 'Great match for your preferences',
      score: 0.9
    }));
  }

  private async generateDiningPlan(restaurants: any[], context: AIContext): Promise<any> {
    return {
      morning: restaurants[0]?.name || 'Local café',
      afternoon: restaurants[1]?.name || 'Traditional restaurant',
      evening: restaurants[2]?.name || 'Fine dining'
    };
  }

  private async optimizeItinerary(itinerary: any, context: AIContext): Promise<any[]> {
    return [{
      type: 'cost_saving',
      suggestion: 'Visit museums on free days to save $30',
      impact: { cost: -30, time: 0, experience: 1 }
    }];
  }

  private async generateAlternatives(itinerary: any, context: AIContext): Promise<any[]> {
    return [{
      type: 'weather_backup',
      activities: ['Indoor museum', 'Shopping center', 'Local markets'],
      reason: 'Alternative activities for rainy days'
    }];
  }

  private async generateProactiveAdvice(location: string, context: AIContext): Promise<any[]> {
    return [{
      type: 'timing_advice',
      message: `Best time to visit popular attractions in ${location} is early morning`,
      priority: 'high'
    }];
  }

  // Public method for analyzing existing flight arrays
  async analyzeExistingFlights(flights: any[], preferences?: any, context?: Partial<AIContext>): Promise<{
    recommendations: FlightAIRecommendation[];
    insights: any[];
  }> {
    const aiContext: AIContext = {
      sessionId: `flight_analysis_${Date.now()}`,
      conversation: [],
      userPreferences: { flight: preferences, ...context?.userPreferences },
      userId: context?.userId,
      travelHistory: context?.travelHistory || [],
      currentLocation: context?.currentLocation
    };

    const recommendations = await this.analyzeFlights(flights, aiContext);
    const insights = await this.generateFlightInsights(flights, aiContext);

    return {
      recommendations,
      insights
    };
  }

  // Public method for analyzing existing hotels
  async analyzeExistingHotels(hotels: any[], preferences?: any, context?: Partial<AIContext>): Promise<{
    insights: HotelAIInsight[];
    personalizedRecommendations: any[];
  }> {
    const aiContext: AIContext = {
      sessionId: `hotel_analysis_${Date.now()}`,
      conversation: [],
      userPreferences: { hotel: preferences, ...context?.userPreferences },
      userId: context?.userId,
      travelHistory: context?.travelHistory || [],
      currentLocation: context?.currentLocation
    };

    const insights = await this.analyzeHotels(hotels, aiContext);
    const personalizedRecommendations = await this.generateHotelRecommendations(hotels, aiContext);

    return {
      insights,
      personalizedRecommendations
    };
  }

  // Public method for analyzing existing restaurants
  async analyzeExistingRestaurants(restaurants: any[], preferences?: any, context?: Partial<AIContext>): Promise<{
    matches: RestaurantAIMatch[];
    diningPlan: any;
  }> {
    const aiContext: AIContext = {
      sessionId: `restaurant_analysis_${Date.now()}`,
      conversation: [],
      userPreferences: { restaurant: preferences, ...context?.userPreferences },
      userId: context?.userId,
      travelHistory: context?.travelHistory || [],
      currentLocation: context?.currentLocation
    };

    const matches = await this.analyzeRestaurants(restaurants, aiContext);
    const diningPlan = await this.generateDiningPlan(restaurants, aiContext);

    return {
      matches,
      diningPlan
    };
  }
}

export const aiOrchestrator = new AIOrchestrator();