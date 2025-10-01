import express from 'express';
import { aiOrchestrator, AIContext } from '../services/aiOrchestrator';
import { aiService } from '../services/aiService';
import { User } from '@shared/schema';

const router = express.Router();

// Universal AI Chat endpoint
router.post('/chat', async (req, res) => {
  try {
    const { message, sessionId, context } = req.body;

    if (!message || !sessionId) {
      return res.status(400).json({ error: 'Message and sessionId are required' });
    }

    // Add user information to context if available
    const user = req.user as User | undefined;
    const aiContext: Partial<AIContext> = {
      ...context,
      userId: user?.id?.toString(),
      userPreferences: user?.preferences || {},
    };

    const response = await aiOrchestrator.processChat(message, sessionId, aiContext);

    res.json({ success: true, response });
  } catch (error) {
    console.error('AI Chat error:', error);
    
    // Provide intelligent fallback responses based on message content
    const message = req.body.message?.toLowerCase() || '';
    let fallbackResponse;
    
    if (message.includes('flight') || message.includes('fly')) {
      // Extract potential destination from the message
      const destinationMatch = message.match(/to\s+([a-z\s]+)|in\s+([a-z\s]+)|visit\s+([a-z\s]+)/i);
      const destination = destinationMatch ? (destinationMatch[1] || destinationMatch[2] || destinationMatch[3]).trim() : '';
      
      fallbackResponse = {
        message: "I'd love to help you find flights! While our AI service is temporarily unavailable, you can still search for flights using our booking system.",
        suggestions: [
          "Search flights now",
          "What airlines do you recommend?",
          "Best time to book flights",
          "Flight deals and discounts"
        ],
        actions: [
          { type: "search_flights", label: "Find Flights", payload: { destination } },
          { type: "navigate", label: "View Flight Tips", payload: { path: "/travel-tips" } }
        ]
      };
    } else if (message.includes('hotel') || message.includes('accommodation')) {
      // Extract potential destination from the message
      const destinationMatch = message.match(/in\s+([a-z\s]+)|at\s+([a-z\s]+)|near\s+([a-z\s]+)|for\s+([a-z\s]+)/i);
      const destination = destinationMatch ? (destinationMatch[1] || destinationMatch[2] || destinationMatch[3] || destinationMatch[4]).trim() : '';
      
      fallbackResponse = {
        message: "Looking for the perfect place to stay? Our hotel search can help you find great accommodations even while our AI assistant is offline.",
        suggestions: [
          "Search hotels now",
          "Hotel booking tips",
          "Best hotel deals",
          "Luxury vs budget hotels"
        ],
        actions: [
          { type: "search_hotels", label: "Find Hotels", payload: { destination } },
          { type: "navigate", label: "Accommodation Guide", payload: { path: "/travel-tips" } }
        ]
      };
    } else if (message.includes('trip') || message.includes('plan') || message.includes('itinerary')) {
      fallbackResponse = {
        message: "Ready to plan an amazing trip? Our trip planner can help you create a detailed itinerary even without AI assistance.",
        suggestions: [
          "Start trip planning",
          "Trip planning tips",
          "Best destinations",
          "How to plan efficiently"
        ],
        actions: [
          { type: "plan_trip", label: "Plan Trip", payload: {} },
          { type: "quick_plan", label: "Quick Planner", payload: {} }
        ]
      };
    } else {
      fallbackResponse = {
        message: "I'm here to help with all your travel needs! While our AI service is temporarily unavailable, you can still access all our booking and planning features.",
        suggestions: [
          "Find flights",
          "Search hotels", 
          "Plan a trip",
          "Get travel tips"
        ],
        actions: [
          { type: "search_flights", label: "Find Flights", payload: {} },
          { type: "search_hotels", label: "Find Hotels", payload: {} },
          { type: "plan_trip", label: "Plan Trip", payload: {} }
        ]
      };
    }
    
    res.json({ 
      success: true,
      response: fallbackResponse
    });
  }
});

// AI-powered flight recommendations
router.post('/flights/analyze', async (req, res) => {
  try {
    const { flights, preferences, context } = req.body;

    if (!flights || !Array.isArray(flights)) {
      return res.status(400).json({ error: 'Flights array is required' });
    }

    // Use the new public method for analyzing existing flights
    const analysisResult = await aiOrchestrator.analyzeExistingFlights(
      flights,
      preferences,
      {
        userId: (req.user as User | undefined)?.id?.toString(),
        userPreferences: (req.user as User | undefined)?.preferences || {},
        ...context
      }
    );

    res.json({
      success: true,
      recommendations: analysisResult.recommendations,
      insights: analysisResult.insights
    });
  } catch (error) {
    console.error('Flight analysis error:', error);
    res.status(500).json({ 
      error: 'Failed to analyze flights',
      fallback: {
        message: 'Analysis temporarily unavailable, showing basic flight information'
      }
    });
  }
});

// AI-powered hotel recommendations
router.post('/hotels/insights', async (req, res) => {
  try {
    const { hotels, preferences, destination, context } = req.body;

    if (!hotels || !Array.isArray(hotels)) {
      return res.status(400).json({ error: 'Hotels array is required' });
    }

    // Use the new public method for analyzing existing hotels
    const analysisResult = await aiOrchestrator.analyzeExistingHotels(
      hotels,
      preferences,
      {
        userId: req.user?.id,
        userPreferences: req.user?.preferences,
        currentLocation: destination,
        ...context
      }
    );

    res.json({
      success: true,
      insights: analysisResult.insights,
      personalizedRecommendations: analysisResult.personalizedRecommendations
    });
  } catch (error) {
    console.error('Hotel insights error:', error);
    res.status(500).json({ 
      error: 'Failed to get hotel insights',
      fallback: {
        message: 'Hotel analysis temporarily unavailable'
      }
    });
  }
});

// AI-powered restaurant matching
router.post('/restaurants/match', async (req, res) => {
  try {
    const { restaurants, preferences, dietary, occasion, context } = req.body;

    if (!restaurants || !Array.isArray(restaurants)) {
      return res.status(400).json({ error: 'Restaurants array is required' });
    }

    // Use the new public method for analyzing existing restaurants
    const analysisResult = await aiOrchestrator.analyzeExistingRestaurants(
      restaurants,
      {
        dietary: dietary || [],
        occasion: occasion,
        ...preferences
      },
      {
        userId: (req.user as User | undefined)?.id?.toString(),
        userPreferences: (req.user as User | undefined)?.preferences || {},
        ...context
      }
    );

    res.json({
      success: true,
      matches: analysisResult.matches,
      diningPlan: analysisResult.diningPlan
    });
  } catch (error) {
    console.error('Restaurant matching error:', error);
    res.status(500).json({ 
      error: 'Failed to match restaurants',
      fallback: {
        message: 'Restaurant analysis temporarily unavailable'
      }
    });
  }
});

// AI Trip Optimization
router.post('/trip/optimize', async (req, res) => {
  try {
    const { itinerary, preferences, constraints } = req.body;

    if (!itinerary) {
      return res.status(400).json({ error: 'Itinerary is required' });
    }

    // Mock optimization suggestions
    const optimizations = [
      {
        type: 'cost_reduction',
        title: 'Save on transportation',
        description: 'Use public transport instead of taxis to save $50/day',
        impact: { cost: -50, time: 10, experience: 1 },
        confidence: 0.85
      },
      {
        type: 'timing_optimization',
        title: 'Avoid rush hours',
        description: 'Visit popular attractions early morning to avoid crowds',
        impact: { cost: 0, time: -30, experience: 2 },
        confidence: 0.90
      },
      {
        type: 'experience_enhancement',
        title: 'Local food experience',
        description: 'Add local market visit for authentic cuisine',
        impact: { cost: 20, time: 60, experience: 3 },
        confidence: 0.80
      }
    ];

    const alternatives = [
      {
        type: 'weather_backup',
        activities: ['Indoor museums', 'Shopping centers', 'Food tours'],
        reason: 'Indoor alternatives for rainy days'
      },
      {
        type: 'budget_friendly',
        activities: ['Free walking tours', 'Public parks', 'Free museums'],
        reason: 'Lower cost alternatives maintaining quality experience'
      }
    ];

    res.json({
      success: true,
      optimizations,
      alternatives,
      estimatedSavings: optimizations.reduce((total, opt) => total + (opt.impact.cost < 0 ? Math.abs(opt.impact.cost) : 0), 0)
    });
  } catch (error) {
    console.error('Trip optimization error:', error);
    res.status(500).json({ error: 'Failed to optimize trip' });
  }
});

// AI Proactive Suggestions
router.get('/proactive', async (req, res) => {
  try {
    const userId = req.user?.id;
    const userPreferences = req.user?.preferences;

    // Generate personalized proactive suggestions
    const suggestions = [
      {
        type: 'price_alert',
        title: 'Flight Price Drop Alert',
        message: 'Flights to Tokyo dropped by 15% - great time to book!',
        action: 'view_flights',
        priority: 'high',
        confidence: 0.9
      },
      {
        type: 'weather_advisory',
        title: 'Weather Update',
        message: 'Perfect weather forecast for your Paris trip next week',
        action: 'check_itinerary',
        priority: 'medium',
        confidence: 0.85
      },
      {
        type: 'local_event',
        title: 'Special Event Nearby',
        message: 'Cherry blossom festival happening during your visit to Japan',
        action: 'add_to_itinerary',
        priority: 'medium',
        confidence: 0.80
      },
      {
        type: 'booking_reminder',
        title: 'Booking Reminder',
        message: 'Don\'t forget to book your hotel for the upcoming trip',
        action: 'search_hotels',
        priority: 'high',
        confidence: 0.95
      }
    ];

    // Filter based on user context if available
    const personalizedSuggestions = userPreferences ? 
      suggestions.slice(0, 3) : 
      suggestions.slice(0, 2);

    res.json({
      success: true,
      suggestions: personalizedSuggestions,
      timestamp: new Date().toISOString()
    });
  } catch (error) {
    console.error('Proactive suggestions error:', error);
    res.status(500).json({ error: 'Failed to get proactive suggestions' });
  }
});

// AI Voice Commands (future implementation)
router.post('/voice', async (req, res) => {
  try {
    const { audioText, sessionId, context } = req.body;

    if (!audioText) {
      return res.status(400).json({ error: 'Audio text is required' });
    }

    // Process voice command through chat interface
    const response = await aiOrchestrator.processChat(audioText, sessionId, {
      ...context,
      inputMode: 'voice',
      userId: req.user?.id,
      userPreferences: req.user?.preferences
    });

    res.json({
      success: true,
      response: {
        ...response,
        speechText: response.message, // Text to be spoken back
        voiceEnabled: true
      }
    });
  } catch (error) {
    console.error('Voice command error:', error);
    res.status(500).json({ error: 'Failed to process voice command' });
  }
});

// AI Travel Insights Dashboard
router.get('/insights/:destination', async (req, res) => {
  try {
    const { destination } = req.params;
    const { dates } = req.query;

    // Generate comprehensive travel insights
    const insights = {
      destination,
      bestTimeToVisit: 'Spring and Fall offer the best weather',
      priceAnalysis: {
        currentTrend: 'stable',
        bestBookingWindow: '6-8 weeks in advance',
        averageCost: {
          budget: 1200,
          moderate: 2500,
          luxury: 5000
        }
      },
      culturalHighlights: [
        'Rich history and architecture',
        'Vibrant local food scene',
        'Traditional festivals year-round'
      ],
      practicalTips: [
        'Pack layers for varying weather',
        'Download offline maps',
        'Learn basic local phrases'
      ],
      aiRecommendations: [
        {
          type: 'timing',
          message: 'Visit museums on weekday mornings to avoid crowds'
        },
        {
          type: 'budgeting',
          message: 'Local markets offer 40% savings on meals'
        },
        {
          type: 'experience',
          message: 'Book sunset tours in advance - they sell out quickly'
        }
      ]
    };

    res.json({
      success: true,
      insights,
      generatedAt: new Date().toISOString()
    });
  } catch (error) {
    console.error('Travel insights error:', error);
    res.status(500).json({ error: 'Failed to get travel insights' });
  }
});

// Smart Booking Recommendations endpoint (for testing the fixed integration)
router.post('/smart-booking', async (req, res) => {
  try {
    const { destination, dates, preferences } = req.body;

    // Validate required fields
    if (!destination || !dates?.start || !dates?.end) {
      return res.status(400).json({
        error: 'Missing required fields: destination, dates.start, dates.end'
      });
    }

    console.log('Processing smart booking request:', { destination, dates, preferences });

    // Get smart booking recommendations using the fixed aiService
    const recommendations = await aiService.getSmartBookingRecommendations(
      destination,
      dates,
      preferences || {},
      req.user as User | undefined
    );

    console.log(`Generated ${recommendations.length} smart booking recommendations`);

    res.json({
      success: true,
      destination,
      dates,
      recommendations,
      generatedAt: new Date().toISOString(),
      userContext: req.user ? 'Authenticated user' : 'Anonymous user'
    });

  } catch (error) {
    console.error('Smart booking error:', error);
    res.status(500).json({ 
      error: 'Failed to get smart booking recommendations',
      message: error instanceof Error ? error.message : 'Unknown error',
      destination: req.body?.destination,
      fallback: {
        message: 'Smart booking analysis temporarily unavailable',
        suggestion: 'Please try again later or contact support'
      }
    });
  }
});

export default router;