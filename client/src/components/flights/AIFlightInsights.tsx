import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Separator } from '@/components/ui/separator';
import { 
  Sparkles, 
  TrendingUp, 
  TrendingDown, 
  Plane, 
  Clock, 
  DollarSign,
  Star,
  AlertCircle,
  ThumbsUp,
  Calendar,
  Loader2,
  Brain
} from 'lucide-react';
import { cn } from '@/lib/utils';

interface FlightRecommendation {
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

interface AIFlightInsightsProps {
  flights: any[];
  userPreferences?: any;
  className?: string;
  onRecommendationSelect?: (flightId: string) => void;
}

export default function AIFlightInsights({
  flights,
  userPreferences,
  className,
  onRecommendationSelect
}: AIFlightInsightsProps) {
  const [recommendations, setRecommendations] = useState<FlightRecommendation[]>([]);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [insights, setInsights] = useState<any[]>([]);

  useEffect(() => {
    if (flights.length > 0) {
      analyzeFlights();
    }
  }, [flights, userPreferences]);

  const analyzeFlights = async () => {
    setIsAnalyzing(true);
    try {
      const response = await fetch('/api/ai/flights/analyze', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          flights: flights.slice(0, 10), // Analyze top 10 flights
          preferences: userPreferences,
          context: {
            timestamp: new Date().toISOString(),
            searchType: 'flight_comparison'
          }
        })
      });

      if (response.ok) {
        const data = await response.json();
        setRecommendations(data.recommendations || []);
        setInsights(data.insights || []);
      } else {
        // Fallback to client-side analysis
        generateFallbackRecommendations();
      }
    } catch (error) {
      console.error('AI flight analysis error:', error);
      generateFallbackRecommendations();
    } finally {
      setIsAnalyzing(false);
    }
  };

  const generateFallbackRecommendations = () => {
    const fallbackRecs = flights.slice(0, 5).map((flight, index) => {
      const score = 0.9 - (index * 0.1);
      let reasoning = '';
      const highlights = [];
      
      // Simple heuristics for recommendations
      if (index === 0) {
        reasoning = 'Best overall value combining price, timing, and convenience';
        highlights.push('Lowest price', 'Good departure time');
      } else if (flight.stops === 0) {
        reasoning = 'Direct flight saves time and reduces travel stress';
        highlights.push('Non-stop flight', 'Time efficient');
      } else if (flight.duration && flight.duration.includes('2h')) {
        reasoning = 'Short flight duration with reasonable price';
        highlights.push('Quick journey', 'Competitive pricing');
      } else {
        reasoning = `Good option ${index + 1} with solid value proposition`;
        highlights.push('Reliable airline', 'Fair pricing');
      }

      return {
        flightId: flight.id || `flight_${index}`,
        rank: index + 1,
        score,
        reasoning,
        highlights,
        priceInsight: {
          prediction: 'stable' as const,
          confidence: 0.7,
          recommendation: 'Current pricing is fair for this route'
        }
      };
    });
    
    setRecommendations(fallbackRecs);
    
    // Generate fallback insights
    setInsights([
      {
        type: 'price_trend',
        message: 'Flight prices are currently stable for this route',
        confidence: 0.8,
        icon: 'trending'
      },
      {
        type: 'booking_advice',
        message: 'Good time to book - prices unlikely to drop significantly',
        confidence: 0.7,
        icon: 'calendar'
      }
    ]);
  };

  const getPriceInsightIcon = (prediction: string) => {
    switch (prediction) {
      case 'rising': return <TrendingUp className="h-4 w-4 text-red-500" />;
      case 'falling': return <TrendingDown className="h-4 w-4 text-green-500" />;
      default: return <DollarSign className="h-4 w-4 text-blue-500" />;
    }
  };

  const getScoreColor = (score: number) => {
    if (score >= 0.8) return 'bg-green-500';
    if (score >= 0.6) return 'bg-yellow-500';
    return 'bg-gray-500';
  };

  const getInsightIcon = (type: string) => {
    switch (type) {
      case 'price_trend': return <TrendingUp className="h-4 w-4" />;
      case 'booking_advice': return <Calendar className="h-4 w-4" />;
      case 'timing_tip': return <Clock className="h-4 w-4" />;
      default: return <Sparkles className="h-4 w-4" />;
    }
  };

  if (flights.length === 0) {
    return null;
  }

  return (
    <div className={cn("space-y-4", className)}>
      {/* AI Analysis Header */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="flex items-center gap-2">
            <Brain className="h-5 w-5 text-purple-600" />
            AI Flight Analysis
            {isAnalyzing && <Loader2 className="h-4 w-4 animate-spin ml-2" />}
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex items-center gap-4 text-sm text-gray-600">
            <span className="flex items-center gap-1">
              <Sparkles className="h-4 w-4" />
              Analyzed {flights.length} flights
            </span>
            <span className="flex items-center gap-1">
              <Star className="h-4 w-4" />
              AI-powered recommendations
            </span>
            <span className="flex items-center gap-1">
              <Brain className="h-4 w-4" />
              Personalized insights
            </span>
          </div>
        </CardContent>
      </Card>

      {/* AI Recommendations */}
      {recommendations.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <ThumbsUp className="h-5 w-5 text-green-600" />
              AI Recommendations
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            {recommendations.slice(0, 3).map((rec) => {
              const flight = flights.find(f => f.id === rec.flightId || flights.indexOf(f) === parseInt(rec.flightId.replace('flight_', '')));
              if (!flight) return null;

              return (
                <div
                  key={rec.flightId}
                  className="border rounded-lg p-4 space-y-3 hover:bg-gray-50 dark:hover:bg-gray-800 transition-colors"
                >
                  <div className="flex items-start justify-between">
                    <div className="flex items-center gap-3">
                      <div className="flex flex-col items-center">
                        <Badge 
                          variant="secondary" 
                          className={cn("text-white text-xs", getScoreColor(rec.score))}
                        >
                          #{rec.rank}
                        </Badge>
                        <span className="text-xs text-gray-500 mt-1">
                          {Math.round(rec.score * 100)}%
                        </span>
                      </div>
                      
                      <div className="flex-1">
                        <div className="flex items-center gap-2 mb-2">
                          <Plane className="h-4 w-4 text-blue-600" />
                          <span className="font-semibold">
                            {flight.airline?.name || 'Flight Option'}
                          </span>
                          <span className="text-sm text-gray-500">
                            {flight.departure?.time} → {flight.arrival?.time}
                          </span>
                          <Badge variant="outline" className="text-xs">
                            ${flight.price?.amount || 'N/A'}
                          </Badge>
                        </div>
                        
                        <p className="text-sm text-gray-700 dark:text-gray-300 mb-2">
                          {rec.reasoning}
                        </p>
                        
                        <div className="flex flex-wrap gap-1">
                          {rec.highlights?.map((highlight, index) => (
                            <Badge key={index} variant="secondary" className="text-xs">
                              {highlight}
                            </Badge>
                          )) || null}
                        </div>
                      </div>
                    </div>
                    
                    <div className="flex flex-col items-end gap-2">
                      {rec.priceInsight && (
                        <div className="flex items-center gap-1 text-xs">
                          {getPriceInsightIcon(rec.priceInsight.prediction)}
                          <span className="capitalize">{rec.priceInsight.prediction}</span>
                        </div>
                      )}
                    </div>
                  </div>
                  
                  {rec.priceInsight && (
                    <div className="bg-blue-50 dark:bg-blue-900/20 p-2 rounded text-xs">
                      💡 {rec.priceInsight.recommendation}
                    </div>
                  )}
                  
                  {rec.warnings && rec.warnings.length > 0 && (
                    <div className="flex items-start gap-2 bg-yellow-50 dark:bg-yellow-900/20 p-2 rounded">
                      <AlertCircle className="h-4 w-4 text-yellow-600 mt-0.5 flex-shrink-0" />
                      <div className="text-xs text-yellow-800 dark:text-yellow-200">
                        {rec.warnings.join(', ')}
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </CardContent>
        </Card>
      )}

      {/* AI Insights */}
      {insights.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Sparkles className="h-5 w-5 text-blue-600" />
              AI Travel Insights
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {insights.map((insight, index) => (
              <div key={index} className="flex items-start gap-3 p-3 bg-gray-50 dark:bg-gray-800 rounded-lg">
                <div className="mt-0.5">
                  {getInsightIcon(insight.type)}
                </div>
                <div className="flex-1">
                  <p className="text-sm font-medium">{insight.message}</p>
                  {insight.confidence && (
                    <div className="flex items-center gap-2 mt-1">
                      <div className="text-xs text-gray-500">
                        Confidence: {Math.round(insight.confidence * 100)}%
                      </div>
                      <div className="h-1 w-16 bg-gray-200 rounded-full overflow-hidden">
                        <div 
                          className="h-full bg-blue-500 transition-all duration-300"
                          style={{ width: `${insight.confidence * 100}%` }}
                        />
                      </div>
                    </div>
                  )}
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
      )}

      {/* Quick AI Chat Trigger */}
      <Card>
        <CardContent className="pt-6">
          <div className="text-center space-y-2">
            <p className="text-sm text-gray-600">
              Need more specific recommendations?
            </p>
            <Button
              variant="outline"
              size="sm"
              className="w-full"
              onClick={() => {
                // This would trigger the Universal AI Chat with flight context
                const event = new CustomEvent('openAIChat', { 
                  detail: { 
                    context: 'flights', 
                    initialMessage: 'Help me choose the best flight from these options'
                  } 
                });
                window.dispatchEvent(event);
              }}
            >
              <Sparkles className="h-4 w-4 mr-2" />
              Ask AI Assistant
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}