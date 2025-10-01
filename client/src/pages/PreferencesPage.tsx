import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Switch } from '@/components/ui/switch';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useToast } from '@/hooks/use-toast';
import { Loader2, Sparkles, User, Heart, MapPin, Utensils, Car, Star } from 'lucide-react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { apiRequest } from '@/lib/queryClient';
import { z } from 'zod';
import axios from 'axios';

// AI Recommendation types
interface AIRecommendation {
  category: string;
  suggestions: string[];
  reasoning: string;
  confidence: number;
}

interface AIPreferenceAnalysis {
  personalityInsights: string[];
  culturalConsiderations: string[];
  travelRecommendations: AIRecommendation[];
  dietaryRecommendations: AIRecommendation[];
  transportRecommendations: AIRecommendation[];
  overallProfile: string;
}

// Form data structure
interface UserPreferences {
  gender?: 'male' | 'female' | 'non-binary' | 'prefer-not-to-say';
  healthStatus?: {
    mobilityAssistance?: boolean;
    medicalConditions?: string[];
    medicationRequirements?: boolean;
    dietaryRestrictions?: string[];
    activityLimitations?: string[];
    emergencyContact?: {
      name?: string;
      relationship?: string;
      phone?: string;
    };
  };
  religion?: string;
  dietaryRestrictions?: 'vegetarian' | 'non-vegetarian' | 'vegan' | 'jain';
  halalPreference?: boolean;
  localTransportPreference?: 'cab' | 'public_transport' | 'walking' | 'bike' | 'any';
  languagePreferences?: string[];
  culturalSensitivity?: string;
  prayerTimeRequirements?: boolean;
  specialOccasions?: string[];
  cuisinePreferences?: string[];
  interests?: string[];
  budget?: number;
  preferredClass?: string;
}

const AIUserPreferences: React.FC = () => {
  const [preferences, setPreferences] = useState<UserPreferences>({});
  const [aiAnalysis, setAiAnalysis] = useState<AIPreferenceAnalysis | null>(null);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [currentLanguage, setCurrentLanguage] = useState('');
  const [currentInterest, setCurrentInterest] = useState('');
  const [currentCuisine, setCurrentCuisine] = useState('');
  const [currentOccasion, setCurrentOccasion] = useState('');
  const [currentMedicalCondition, setCurrentMedicalCondition] = useState('');
  const [currentActivityLimitation, setCurrentActivityLimitation] = useState('');
  const [currentHealthDietaryRestriction, setCurrentHealthDietaryRestriction] = useState('');
  
  const { toast } = useToast();
  const queryClient = useQueryClient();

  // Fetch current user preferences
  const { data: userPreferences, isLoading: isPreferencesLoading } = useQuery({
    queryKey: ['/api/user/preferences'],
    queryFn: async () => {
      try {
        const response = await axios.get('/api/user/preferences');
        return response.data.preferences || {};
      } catch (error: any) {
        if (error.response?.status === 404) {
          return {}; // No preferences set yet
        }
        throw error;
      }
    }
  });

  // Load existing preferences when data is available
  useEffect(() => {
    if (userPreferences) {
      setPreferences(userPreferences);
    }
  }, [userPreferences]);

  // Save preferences mutation
  const savePreferencesMutation = useMutation({
    mutationFn: async (updatedPreferences: UserPreferences) => {
      const response = await fetch('/api/user/preferences', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        credentials: 'include',
        body: JSON.stringify({ preferences: updatedPreferences }),
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(errorData.message || `HTTP ${response.status}: ${response.statusText}`);
      }

      return response.json();
    },
    onSuccess: () => {
      toast({
        title: "Preferences Saved",
        description: "Your preferences have been updated successfully.",
      });
      queryClient.invalidateQueries({ queryKey: ['/api/user/preferences'] });
    },
    onError: (error: Error) => {
      console.error('Preferences save error:', error);
      toast({
        title: "Save Failed",
        description: error.message || "Failed to save preferences. Please try again.",
        variant: "destructive",
      });
    },
  });

  // AI Analysis mutation
  const analyzePreferencesMutation = useMutation({
    mutationFn: async (): Promise<AIPreferenceAnalysis> => {
      const response = await fetch('/api/ai/analyze-preferences', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        credentials: 'include',
        body: JSON.stringify({
          currentPreferences: preferences,
          userProfile: {
            username: 'User',
            displayName: 'User',
          }
        }),
      });
      
      if (!response.ok) {
        throw new Error(`HTTP ${response.status}: ${response.statusText}`);
      }
      
      return await response.json();
    },
    onSuccess: (analysis) => {
      setAiAnalysis(analysis);
      toast({
        title: "AI Analysis Complete",
        description: "Your personalized recommendations are ready!",
      });
    },
    onError: () => {
      toast({
        title: "Analysis Failed",
        description: "Unable to generate AI recommendations. Please try again.",
        variant: "destructive",
      });
    },
  });

  const handleSavePreferences = () => {
    savePreferencesMutation.mutate(preferences);
  };

  const handleAIAnalysis = () => {
    setIsAnalyzing(true);
    analyzePreferencesMutation.mutate();
    setTimeout(() => setIsAnalyzing(false), 3000); // Reset after 3 seconds
  };

  const addToArray = (field: keyof UserPreferences | string, value: string) => {
    if (!value.trim()) return;
    
    if (field.startsWith('healthStatus.')) {
      const healthField = field.split('.')[1];
      setPreferences(prev => ({
        ...prev,
        healthStatus: {
          ...prev.healthStatus,
          [healthField]: [...(prev.healthStatus?.[healthField as keyof typeof prev.healthStatus] as string[] || []), value.trim()]
        }
      }));
    } else {
      setPreferences(prev => ({
        ...prev,
        [field as keyof UserPreferences]: [...((prev[field as keyof UserPreferences] as string[]) || []), value.trim()]
      }));
    }

    // Clear the input
    switch (field) {
      case 'languagePreferences': setCurrentLanguage(''); break;
      case 'interests': setCurrentInterest(''); break;
      case 'cuisinePreferences': setCurrentCuisine(''); break;
      case 'specialOccasions': setCurrentOccasion(''); break;
      case 'healthStatus.medicalConditions': setCurrentMedicalCondition(''); break;
      case 'healthStatus.activityLimitations': setCurrentActivityLimitation(''); break;
      case 'healthStatus.dietaryRestrictions': setCurrentHealthDietaryRestriction(''); break;
    }
  };

  const removeFromArray = (field: keyof UserPreferences | string, value: string) => {
    if (field.startsWith('healthStatus.')) {
      const healthField = field.split('.')[1];
      setPreferences(prev => ({
        ...prev,
        healthStatus: {
          ...prev.healthStatus,
          [healthField]: (prev.healthStatus?.[healthField as keyof typeof prev.healthStatus] as string[] || []).filter(item => item !== value)
        }
      }));
    } else {
      setPreferences(prev => ({
        ...prev,
        [field as keyof UserPreferences]: ((prev[field as keyof UserPreferences] as string[]) || []).filter(item => item !== value)
      }));
    }
  };

  const applyAISuggestion = (field: keyof UserPreferences, suggestion: string) => {
    if (Array.isArray(preferences[field])) {
      addToArray(field, suggestion);
    } else {
      setPreferences(prev => ({
        ...prev,
        [field]: suggestion
      }));
    }
    
    toast({
      title: "Suggestion Applied",
      description: `Added "${suggestion}" to your preferences.`,
    });
  };

  if (isPreferencesLoading) {
    return (
      <div className="flex items-center justify-center p-8">
        <Loader2 className="h-8 w-8 animate-spin" />
        <span className="ml-2">Loading your profile...</span>
      </div>
    );
  }

  return (
    <div className="max-w-6xl mx-auto p-6 space-y-6">
      <div className="text-center space-y-2">
        <h1 className="text-3xl font-bold flex items-center justify-center gap-2">
          <Sparkles className="h-8 w-8 text-purple-500" />
          AI-Powered User Preferences
        </h1>
        <p className="text-muted-foreground">
          Let our AI analyze your profile and suggest personalized travel preferences
        </p>
      </div>

      <Tabs defaultValue="preferences" className="w-full">
        <TabsList className="grid w-full grid-cols-2">
          <TabsTrigger value="preferences">Personal Preferences</TabsTrigger>
          <TabsTrigger value="ai-analysis">AI Recommendations</TabsTrigger>
        </TabsList>

        <TabsContent value="preferences" className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Religious & Cultural Preferences */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Heart className="h-5 w-5" />
                  Religious & Cultural
                </CardTitle>
                <CardDescription>
                  Help us understand your cultural and religious preferences
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div>
                  <Label htmlFor="religion">Religion</Label>
                  <Input
                    id="religion"
                    value={preferences.religion || ''}
                    onChange={(e) => setPreferences(prev => ({
                      ...prev,
                      religion: e.target.value
                    }))}
                    placeholder="e.g., Hindu, Muslim, Christian, Buddhist..."
                  />
                </div>

                <div>
                  <Label htmlFor="cultural-sensitivity">Cultural Sensitivity Notes</Label>
                  <Textarea
                    id="cultural-sensitivity"
                    value={preferences.culturalSensitivity || ''}
                    onChange={(e) => setPreferences(prev => ({
                      ...prev,
                      culturalSensitivity: e.target.value
                    }))}
                    placeholder="Any specific cultural considerations for your travels..."
                    rows={3}
                  />
                </div>

                <div className="flex items-center space-x-2">
                  <Switch
                    id="prayer-times"
                    checked={preferences.prayerTimeRequirements || false}
                    onCheckedChange={(checked) => setPreferences(prev => ({
                      ...prev,
                      prayerTimeRequirements: checked
                    }))}
                  />
                  <Label htmlFor="prayer-times">Prayer time considerations needed</Label>
                </div>

                <div>
                  <Label>Special Occasions/Festivals</Label>
                  <div className="flex gap-2 mt-2">
                    <Input
                      value={currentOccasion}
                      onChange={(e) => setCurrentOccasion(e.target.value)}
                      placeholder="Add special occasion..."
                      onKeyPress={(e) => e.key === 'Enter' && addToArray('specialOccasions', currentOccasion)}
                    />
                    <Button 
                      onClick={() => addToArray('specialOccasions', currentOccasion)}
                      variant="outline"
                      size="sm"
                    >
                      Add
                    </Button>
                  </div>
                  <div className="flex flex-wrap gap-2 mt-2">
                    {(preferences.specialOccasions || []).map((occasion, index) => (
                      <Badge key={index} variant="secondary" className="cursor-pointer">
                        {occasion}
                        <button
                          onClick={() => removeFromArray('specialOccasions', occasion)}
                          className="ml-2 text-xs"
                        >
                          ×
                        </button>
                      </Badge>
                    ))}
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Dietary Preferences */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Utensils className="h-5 w-5" />
                  Dietary Preferences
                </CardTitle>
                <CardDescription>
                  Your food preferences and dietary restrictions
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div>
                  <Label htmlFor="dietary-restrictions">Dietary Type</Label>
                  <Select
                    value={preferences.dietaryRestrictions || ''}
                    onValueChange={(value) => setPreferences(prev => ({
                      ...prev,
                      dietaryRestrictions: value as any
                    }))}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Select dietary preference" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="vegetarian">Vegetarian</SelectItem>
                      <SelectItem value="non-vegetarian">Non-Vegetarian</SelectItem>
                      <SelectItem value="vegan">Vegan</SelectItem>
                      <SelectItem value="jain">Jain</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div className="flex items-center space-x-2">
                  <Switch
                    id="halal-preference"
                    checked={preferences.halalPreference || false}
                    onCheckedChange={(checked) => setPreferences(prev => ({
                      ...prev,
                      halalPreference: checked
                    }))}
                  />
                  <Label htmlFor="halal-preference">Halal food required</Label>
                </div>

                <div>
                  <Label>Cuisine Preferences</Label>
                  <div className="flex gap-2 mt-2">
                    <Input
                      value={currentCuisine}
                      onChange={(e) => setCurrentCuisine(e.target.value)}
                      placeholder="Add cuisine type..."
                      onKeyPress={(e) => e.key === 'Enter' && addToArray('cuisinePreferences', currentCuisine)}
                    />
                    <Button 
                      onClick={() => addToArray('cuisinePreferences', currentCuisine)}
                      variant="outline"
                      size="sm"
                    >
                      Add
                    </Button>
                  </div>
                  <div className="flex flex-wrap gap-2 mt-2">
                    {(preferences.cuisinePreferences || []).map((cuisine, index) => (
                      <Badge key={index} variant="secondary" className="cursor-pointer">
                        {cuisine}
                        <button
                          onClick={() => removeFromArray('cuisinePreferences', cuisine)}
                          className="ml-2 text-xs"
                        >
                          ×
                        </button>
                      </Badge>
                    ))}
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Transportation Preferences */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Car className="h-5 w-5" />
                  Transportation Preferences
                </CardTitle>
                <CardDescription>
                  How you prefer to travel locally
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div>
                  <Label htmlFor="local-transport">Local Transportation Preference</Label>
                  <Select
                    value={preferences.localTransportPreference || ''}
                    onValueChange={(value) => setPreferences(prev => ({
                      ...prev,
                      localTransportPreference: value as any
                    }))}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Select transport preference" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="cab">Cab/Taxi (Preferred)</SelectItem>
                      <SelectItem value="public_transport">Public Transport</SelectItem>
                      <SelectItem value="walking">Walking</SelectItem>
                      <SelectItem value="bike">Bike/Cycling</SelectItem>
                      <SelectItem value="any">Any (Flexible)</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div>
                  <Label htmlFor="budget">Travel Budget (per day)</Label>
                  <Input
                    id="budget"
                    type="number"
                    value={preferences.budget || ''}
                    onChange={(e) => setPreferences(prev => ({
                      ...prev,
                      budget: parseInt(e.target.value) || 0
                    }))}
                    placeholder="Enter daily budget in your currency"
                  />
                </div>

                <div>
                  <Label htmlFor="preferred-class">Preferred Travel Class</Label>
                  <Select
                    value={preferences.preferredClass || ''}
                    onValueChange={(value) => setPreferences(prev => ({
                      ...prev,
                      preferredClass: value
                    }))}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Select travel class" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="economy">Economy</SelectItem>
                      <SelectItem value="premium-economy">Premium Economy</SelectItem>
                      <SelectItem value="business">Business</SelectItem>
                      <SelectItem value="first">First Class</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </CardContent>
            </Card>

            {/* Languages & Interests */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <User className="h-5 w-5" />
                  Languages & Interests
                </CardTitle>
                <CardDescription>
                  Languages you speak and your interests
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div>
                  <Label>Languages You Speak</Label>
                  <div className="flex gap-2 mt-2">
                    <Input
                      value={currentLanguage}
                      onChange={(e) => setCurrentLanguage(e.target.value)}
                      placeholder="Add language..."
                      onKeyPress={(e) => e.key === 'Enter' && addToArray('languagePreferences', currentLanguage)}
                    />
                    <Button 
                      onClick={() => addToArray('languagePreferences', currentLanguage)}
                      variant="outline"
                      size="sm"
                    >
                      Add
                    </Button>
                  </div>
                  <div className="flex flex-wrap gap-2 mt-2">
                    {(preferences.languagePreferences || []).map((language, index) => (
                      <Badge key={index} variant="secondary" className="cursor-pointer">
                        {language}
                        <button
                          onClick={() => removeFromArray('languagePreferences', language)}
                          className="ml-2 text-xs"
                        >
                          ×
                        </button>
                      </Badge>
                    ))}
                  </div>
                </div>

                <div>
                  <Label>Travel Interests</Label>
                  <div className="flex gap-2 mt-2">
                    <Input
                      value={currentInterest}
                      onChange={(e) => setCurrentInterest(e.target.value)}
                      placeholder="Add interest..."
                      onKeyPress={(e) => e.key === 'Enter' && addToArray('interests', currentInterest)}
                    />
                    <Button 
                      onClick={() => addToArray('interests', currentInterest)}
                      variant="outline"
                      size="sm"
                    >
                      Add
                    </Button>
                  </div>
                  <div className="flex flex-wrap gap-2 mt-2">
                    {(preferences.interests || []).map((interest, index) => (
                      <Badge key={index} variant="secondary" className="cursor-pointer">
                        {interest}
                        <button
                          onClick={() => removeFromArray('interests', interest)}
                          className="ml-2 text-xs"
                        >
                          ×
                        </button>
                      </Badge>
                    ))}
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>

          <div className="flex gap-4 justify-center">
            <Button 
              onClick={handleSavePreferences}
              disabled={savePreferencesMutation.isPending}
              className="min-w-32"
            >
              {savePreferencesMutation.isPending ? (
                <Loader2 className="h-4 w-4 animate-spin mr-2" />
              ) : null}
              Save Preferences
            </Button>
            <Button 
              onClick={handleAIAnalysis}
              disabled={isAnalyzing || analyzePreferencesMutation.isPending}
              variant="outline"
              className="min-w-32"
            >
              {(isAnalyzing || analyzePreferencesMutation.isPending) ? (
                <Loader2 className="h-4 w-4 animate-spin mr-2" />
              ) : (
                <Sparkles className="h-4 w-4 mr-2" />
              )}
              Get AI Suggestions
            </Button>
          </div>
        </TabsContent>

        <TabsContent value="ai-analysis" className="space-y-6">
          {!aiAnalysis ? (
            <Card>
              <CardContent className="flex flex-col items-center justify-center py-12">
                <Sparkles className="h-12 w-12 text-muted-foreground mb-4" />
                <h3 className="text-lg font-semibold mb-2">AI Analysis Not Available</h3>
                <p className="text-muted-foreground text-center mb-4">
                  Click "Get AI Suggestions" on the Preferences tab to analyze your profile and get personalized recommendations.
                </p>
                <Button onClick={handleAIAnalysis} disabled={isAnalyzing || analyzePreferencesMutation.isPending}>
                  {(isAnalyzing || analyzePreferencesMutation.isPending) ? (
                    <Loader2 className="h-4 w-4 animate-spin mr-2" />
                  ) : (
                    <Sparkles className="h-4 w-4 mr-2" />
                  )}
                  Generate AI Analysis
                </Button>
              </CardContent>
            </Card>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {/* Overall Profile */}
              <Card className="lg:col-span-2">
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <Star className="h-5 w-5 text-yellow-500" />
                    Your Travel Profile
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <p className="text-sm leading-relaxed">{aiAnalysis.overallProfile}</p>
                </CardContent>
              </Card>

              {/* Recommendations */}
              {aiAnalysis.travelRecommendations.map((rec, index) => (
                <Card key={index}>
                  <CardHeader>
                    <CardTitle className="text-lg">{rec.category}</CardTitle>
                    <CardDescription>
                      {rec.reasoning} (Confidence: {Math.round(rec.confidence * 100)}%)
                    </CardDescription>
                  </CardHeader>
                  <CardContent>
                    <div className="space-y-2">
                      {rec.suggestions.map((suggestion, idx) => (
                        <div key={idx} className="flex items-center justify-between p-2 bg-muted rounded-lg">
                          <span className="text-sm">{suggestion}</span>
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => applyAISuggestion('interests', suggestion)}
                          >
                            Apply
                          </Button>
                        </div>
                      ))}
                    </div>
                  </CardContent>
                </Card>
              ))}

              {/* Cultural Insights */}
              <Card>
                <CardHeader>
                  <CardTitle>Cultural Considerations</CardTitle>
                </CardHeader>
                <CardContent>
                  <ul className="space-y-2">
                    {aiAnalysis.culturalConsiderations.map((insight, index) => (
                      <li key={index} className="text-sm leading-relaxed border-l-2 border-purple-200 pl-3">
                        {insight}
                      </li>
                    ))}
                  </ul>
                </CardContent>
              </Card>

              {/* Personality Insights */}
              <Card>
                <CardHeader>
                  <CardTitle>Personality Insights</CardTitle>
                </CardHeader>
                <CardContent>
                  <ul className="space-y-2">
                    {aiAnalysis.personalityInsights.map((insight, index) => (
                      <li key={index} className="text-sm leading-relaxed border-l-2 border-blue-200 pl-3">
                        {insight}
                      </li>
                    ))}
                  </ul>
                </CardContent>
              </Card>
            </div>
          )}
        </TabsContent>
      </Tabs>
    </div>
  );
};

export default AIUserPreferences