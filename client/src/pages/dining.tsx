import { useState, useEffect } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import { Checkbox } from '@/components/ui/checkbox';
import { Slider } from '@/components/ui/slider';
import { 
  Utensils, 
  MapPin, 
  Star, 
  Clock, 
  DollarSign, 
  Users, 
  Crosshair, 
  Filter,
  Loader2,
  RefreshCw,
  AlertCircle
} from 'lucide-react';
import { useUserLocation } from '@/services/locationService';
import { useToast } from '@/hooks/use-toast';
import { RestaurantData, RestaurantFilters, RestaurantSearchResponse } from '@shared/schema';
import { RestaurantCard } from '@/components/restaurant/restaurant-card';

// Import journey storage utilities
import { getDiningSearchData, hasJourneyPlan } from '@/lib/journey-storage';

// Import page navigation
import { PageNavigation } from '@/components/ui/page-navigation';

const CUISINE_TYPES = [
  'American', 'Chinese', 'Italian', 'Japanese', 'Korean', 'Mexican', 'Indian', 'Thai', 
  'French', 'Greek', 'Mediterranean', 'Spanish', 'Turkish', 'Vietnamese', 'Pizza', 
  'Sandwiches', 'Seafood', 'Steakhouse', 'Sushi', 'Vegetarian', 'Fast Food', 'Bakery', 'Cafe'
];

const PRICE_LEVELS = [
  { value: 1, label: '$', description: 'Budget-friendly' },
  { value: 2, label: '$$', description: 'Moderate' },
  { value: 3, label: '$$$', description: 'Expensive' },
  { value: 4, label: '$$$$', description: 'Very Expensive' }
];

export default function DiningPage() {
  const [location, setLocation] = useState('');
  const [selectedCuisines, setSelectedCuisines] = useState<string[]>([]);
  const [selectedPriceLevels, setSelectedPriceLevels] = useState<number[]>([]);
  const [minRating, setMinRating] = useState([0]);
  const [radius, setRadius] = useState([5000]);
  const [openNow, setOpenNow] = useState(false);
  const [delivery, setDelivery] = useState<boolean | undefined>();
  const [takeout, setTakeout] = useState<boolean | undefined>();
  const [dineIn, setDineIn] = useState<boolean | undefined>();
  const [vegetarian, setVegetarian] = useState(false);
  
  const [restaurants, setRestaurants] = useState<RestaurantData[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showFilters, setShowFilters] = useState(false);
  
  // Location detection
  const { 
    location: userCoords, 
    locationName, 
    error: locationError, 
    isLoading: isDetectingLocation, 
    detectLocation 
  } = useUserLocation();
  const { toast } = useToast();

  // Auto-populate location when detected
  useEffect(() => {
    if (locationName && !location) {
      setLocation(locationName);
    }
  }, [locationName, location]);

  // Load journey plan data on component mount
  useEffect(() => {
    if (hasJourneyPlan()) {
      const diningData = getDiningSearchData();
      if (diningData) {
        // Pre-fill form with journey plan data
        if (diningData.location) setLocation(diningData.location);
        if (diningData.preferences && diningData.preferences.length > 0) {
          setSelectedCuisines(diningData.preferences);
        }
        
        toast({
          title: "Journey Plan Loaded",
          description: "Your travel preferences have been automatically filled in.",
          variant: "default"
        });
      }
    }
  }, [toast]);

  const validateInputs = () => {
    if (!location.trim()) {
      toast({
        title: "Location required",
        description: "Please enter a location or use 'Detect My Location' to find nearby restaurants.",
        variant: "destructive"
      });
      return false;
    }
    return true;
  };

  const handleDetectLocation = async () => {
    try {
      await detectLocation();
      if (locationName) {
        setLocation(locationName);
        toast({
          title: "Location detected!",
          description: `Found your location: ${locationName}`
        });
      }
    } catch (err) {
      toast({
        title: "Location detection failed",
        description: locationError || "Could not detect your location. Please enter it manually.",
        variant: "destructive"
      });
    }
  };

  const buildFilters = (): RestaurantFilters => {
    const filters: RestaurantFilters = {
      location: location.trim(),
      radius: radius[0]
    };

    // Add coordinates if available
    if (userCoords && locationName === location) {
      filters.coordinates = {
        lat: userCoords.lat,
        lng: userCoords.lng
      };
    }

    if (selectedCuisines.length > 0) {
      filters.cuisine_types = selectedCuisines;
    }
    
    if (selectedPriceLevels.length > 0) {
      filters.price_levels = selectedPriceLevels;
    }
    
    if (minRating[0] > 0) {
      filters.rating_min = minRating[0];
    }
    
    if (openNow) {
      filters.open_now = true;
    }
    
    if (delivery !== undefined) {
      filters.delivery = delivery;
    }
    
    if (takeout !== undefined) {
      filters.takeout = takeout;
    }
    
    if (dineIn !== undefined) {
      filters.dine_in = dineIn;
    }
    
    if (vegetarian) {
      filters.serves_vegetarian_food = true;
    }

    return filters;
  };

  const searchRestaurants = async () => {
    if (!validateInputs()) return;

    setIsLoading(true);
    setError(null);
    
    try {
      const filters = buildFilters();
      console.log('Searching restaurants with filters:', filters);
      
      const queryParams = new URLSearchParams();
      
      if (filters.location) queryParams.set('location', filters.location);
      if (filters.coordinates) {
        queryParams.set('coordinates', `${filters.coordinates.lat},${filters.coordinates.lng}`);
      }
      if (filters.radius) queryParams.set('radius', filters.radius.toString());
      if (filters.cuisine_types) queryParams.set('cuisine_types', filters.cuisine_types.join(','));
      if (filters.price_levels) queryParams.set('price_levels', filters.price_levels.join(','));
      if (filters.rating_min) queryParams.set('rating_min', filters.rating_min.toString());
      if (filters.open_now) queryParams.set('open_now', 'true');
      if (filters.delivery !== undefined) queryParams.set('delivery', filters.delivery.toString());
      if (filters.takeout !== undefined) queryParams.set('takeout', filters.takeout.toString());
      if (filters.dine_in !== undefined) queryParams.set('dine_in', filters.dine_in.toString());
      if (filters.serves_vegetarian_food) queryParams.set('serves_vegetarian_food', 'true');
      
      const response = await fetch(`/api/restaurants/search?${queryParams.toString()}`);
      
      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.message || `HTTP ${response.status}`);
      }
      
      const data: RestaurantSearchResponse = await response.json();
      
      if (data.status !== 'OK' && data.status !== 'ZERO_RESULTS') {
        throw new Error(`Search failed: ${data.status}`);
      }
      
      setRestaurants(data.restaurants);
      
      if (data.restaurants.length === 0) {
        toast({
          title: "No restaurants found",
          description: "Try adjusting your search criteria or expanding the search radius.",
          variant: "default"
        });
      } else {
        toast({
          title: "Search complete!",
          description: `Found ${data.restaurants.length} restaurant${data.restaurants.length === 1 ? '' : 's'}`,
        });
      }
      
    } catch (err) {
      console.error('Restaurant search error:', err);
      const errorMessage = err instanceof Error ? err.message : 'Unknown error occurred';
      setError(errorMessage);
      toast({
        title: "Search failed",
        description: errorMessage,
        variant: "destructive"
      });
    } finally {
      setIsLoading(false);
    }
  };

  const clearFilters = () => {
    setSelectedCuisines([]);
    setSelectedPriceLevels([]);
    setMinRating([0]);
    setRadius([5000]);
    setOpenNow(false);
    setDelivery(undefined);
    setTakeout(undefined);
    setDineIn(undefined);
    setVegetarian(false);
  };

  const toggleCuisine = (cuisine: string) => {
    setSelectedCuisines(prev => 
      prev.includes(cuisine) 
        ? prev.filter(c => c !== cuisine)
        : [...prev, cuisine]
    );
  };

  const togglePriceLevel = (level: number) => {
    setSelectedPriceLevels(prev => 
      prev.includes(level) 
        ? prev.filter(p => p !== level)
        : [...prev, level]
    );
  };

  return (
    <div className="container mx-auto px-4 py-8 max-w-7xl">
      {/* Page Navigation */}
      <PageNavigation className="mb-6" />
      
      {/* Header */}
      <div className="text-center mb-8">
        <div className="flex items-center justify-center gap-3 mb-4">
          <Utensils className="h-8 w-8 text-primary" />
          <h1 className="text-4xl font-bold">Restaurant Discovery</h1>
        </div>
        <p className="text-lg text-muted-foreground max-w-2xl mx-auto">
          Find real-time restaurant information with live data including opening hours, 
          ratings, pricing, and available services in your area.
        </p>
      </div>

      {/* Search Form */}
      <Card className="mb-8">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <MapPin className="h-5 w-5" />
            Search Restaurants
          </CardTitle>
          <CardDescription>
            Find restaurants with real-time data including opening hours, ratings, and services
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          {/* Location Input */}
          <div className="space-y-2">
            <Label htmlFor="location">Location *</Label>
            <div className="flex gap-2">
              <Input
                id="location"
                placeholder="Enter city, neighborhood, or address"
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                className="flex-1"
              />
              <Button
                type="button"
                onClick={handleDetectLocation}
                disabled={isDetectingLocation}
                variant="outline"
                size="default"
                className="px-3"
              >
                {isDetectingLocation ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Crosshair className="h-4 w-4" />
                )}
                <span className="ml-2 hidden sm:inline">Detect</span>
              </Button>
            </div>
            {locationError && (
              <p className="text-sm text-red-600">{locationError}</p>
            )}
          </div>

          {/* Filter Toggle */}
          <div className="flex items-center justify-between">
            <Button
              type="button"
              onClick={() => setShowFilters(!showFilters)}
              variant="outline"
              size="sm"
            >
              <Filter className="h-4 w-4 mr-2" />
              {showFilters ? 'Hide' : 'Show'} Filters
              {(selectedCuisines.length > 0 || selectedPriceLevels.length > 0 || minRating[0] > 0 || openNow || delivery !== undefined || takeout !== undefined || dineIn !== undefined || vegetarian) && (
                <Badge variant="secondary" className="ml-2">
                  {[
                    selectedCuisines.length > 0 && selectedCuisines.length,
                    selectedPriceLevels.length > 0 && selectedPriceLevels.length,
                    minRating[0] > 0 && '★',
                    openNow && '⏰',
                    delivery !== undefined && '🚗',
                    takeout !== undefined && '📦',
                    dineIn !== undefined && '🍽️',
                    vegetarian && '🌱'
                  ].filter(Boolean).length}
                </Badge>
              )}
            </Button>
            
            {showFilters && (
              <Button
                type="button"
                onClick={clearFilters}
                variant="ghost"
                size="sm"
              >
                <RefreshCw className="h-4 w-4 mr-2" />
                Clear All
              </Button>
            )}
          </div>

          {/* Filters */}
          {showFilters && (
            <div className="space-y-6 border-t pt-6">
              {/* Cuisine Types */}
              <div className="space-y-3">
                <Label>Cuisine Types</Label>
                <div className="flex flex-wrap gap-2">
                  {CUISINE_TYPES.map((cuisine) => (
                    <Badge
                      key={cuisine}
                      variant={selectedCuisines.includes(cuisine) ? "default" : "outline"}
                      className="cursor-pointer hover:bg-primary/90"
                      onClick={() => toggleCuisine(cuisine)}
                    >
                      {cuisine}
                    </Badge>
                  ))}
                </div>
              </div>

              {/* Price Levels */}
              <div className="space-y-3">
                <Label>Price Range</Label>
                <div className="flex gap-2">
                  {PRICE_LEVELS.map((level) => (
                    <Badge
                      key={level.value}
                      variant={selectedPriceLevels.includes(level.value) ? "default" : "outline"}
                      className="cursor-pointer hover:bg-primary/90 flex flex-col items-center py-2"
                      onClick={() => togglePriceLevel(level.value)}
                    >
                      <span className="font-bold">{level.label}</span>
                      <span className="text-xs">{level.description}</span>
                    </Badge>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {/* Minimum Rating */}
                <div className="space-y-3">
                  <Label>Minimum Rating: {minRating[0]} stars</Label>
                  <Slider
                    value={minRating}
                    onValueChange={setMinRating}
                    max={5}
                    min={0}
                    step={0.5}
                    className="w-full"
                  />
                </div>

                {/* Search Radius */}
                <div className="space-y-3">
                  <Label>Search Radius: {(radius[0] / 1000).toFixed(1)}km</Label>
                  <Slider
                    value={radius}
                    onValueChange={setRadius}
                    max={50000}
                    min={500}
                    step={500}
                    className="w-full"
                  />
                </div>
              </div>

              {/* Service Options */}
              <div className="space-y-3">
                <Label>Service Options</Label>
                <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                  <div className="flex items-center space-x-2">
                    <Checkbox
                      id="open-now"
                      checked={openNow}
                      onCheckedChange={(checked) => setOpenNow(checked === true)}
                    />
                    <Label htmlFor="open-now" className="text-sm">Open Now</Label>
                  </div>
                  
                  <div className="flex items-center space-x-2">
                    <Checkbox
                      id="delivery"
                      checked={delivery === true}
                      onCheckedChange={(checked) => 
                        setDelivery(checked ? true : undefined)
                      }
                    />
                    <Label htmlFor="delivery" className="text-sm">Delivery</Label>
                  </div>
                  
                  <div className="flex items-center space-x-2">
                    <Checkbox
                      id="takeout"
                      checked={takeout === true}
                      onCheckedChange={(checked) => 
                        setTakeout(checked ? true : undefined)
                      }
                    />
                    <Label htmlFor="takeout" className="text-sm">Takeout</Label>
                  </div>
                  
                  <div className="flex items-center space-x-2">
                    <Checkbox
                      id="dine-in"
                      checked={dineIn === true}
                      onCheckedChange={(checked) => 
                        setDineIn(checked ? true : undefined)
                      }
                    />
                    <Label htmlFor="dine-in" className="text-sm">Dine-in</Label>
                  </div>
                  
                  <div className="flex items-center space-x-2">
                    <Checkbox
                      id="vegetarian"
                      checked={vegetarian}
                      onCheckedChange={(checked) => setVegetarian(checked === true)}
                    />
                    <Label htmlFor="vegetarian" className="text-sm">Vegetarian Options</Label>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Search Button */}
          <Button 
            onClick={searchRestaurants}
            disabled={isLoading}
            className="w-full md:w-auto"
            size="lg"
          >
            {isLoading ? (
              <div className="flex items-center gap-2">
                <Loader2 className="h-4 w-4 animate-spin" />
                Searching restaurants...
              </div>
            ) : (
              <div className="flex items-center gap-2">
                <Utensils className="h-4 w-4" />
                Search Restaurants
              </div>
            )}
          </Button>
        </CardContent>
      </Card>

      {/* Error Display */}
      {error && (
        <Card className="mb-8 border-red-200 bg-red-50">
          <CardContent className="pt-6">
            <div className="flex items-center gap-2 text-red-700">
              <AlertCircle className="h-5 w-5" />
              <span className="font-medium">Search Error:</span>
              <span>{error}</span>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Search Results */}
      {restaurants.length > 0 && (
        <div className="space-y-6">
          <div className="flex items-center justify-between">
            <h2 className="text-2xl font-bold">
              Found {restaurants.length} restaurant{restaurants.length === 1 ? '' : 's'}
              {location && ` in ${location}`}
            </h2>
            <Button
              onClick={searchRestaurants}
              variant="outline"
              size="sm"
              disabled={isLoading}
            >
              <RefreshCw className={`h-4 w-4 mr-2 ${isLoading ? 'animate-spin' : ''}`} />
              Refresh
            </Button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {restaurants.map((restaurant) => (
              <RestaurantCard
                key={restaurant.id}
                restaurant={restaurant}
              />
            ))}
          </div>
        </div>
      )}

      {/* Getting Started Guide */}
      {restaurants.length === 0 && !isLoading && (
        <Card className="bg-blue-50 border-blue-200">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-blue-800">
              <Utensils className="h-5 w-5" />
              Discover Real-Time Restaurant Data
            </CardTitle>
          </CardHeader>
          <CardContent className="text-blue-700">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="space-y-4">
                <h4 className="font-semibold">🍽️ Live Restaurant Information</h4>
                <ul className="space-y-2 text-sm">
                  <li>• Real-time opening hours and status</li>
                  <li>• Current ratings and review counts</li>
                  <li>• Accurate pricing information</li>
                  <li>• Available services (delivery, takeout, dine-in)</li>
                </ul>
              </div>
              <div className="space-y-4">
                <h4 className="font-semibold">🔍 Advanced Filtering</h4>
                <ul className="space-y-2 text-sm">
                  <li>• Filter by cuisine type and price range</li>
                  <li>• Set minimum rating requirements</li>
                  <li>• Find restaurants open right now</li>
                  <li>• Search by distance from your location</li>
                </ul>
              </div>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}