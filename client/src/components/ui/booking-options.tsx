import React from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Separator } from '@/components/ui/separator';
import { 
  Plane, 
  Building, 
  UtensilsCrossed, 
  Car, 
  ExternalLink, 
  MapPin, 
  Calendar,
  Users,
  Clock,
  Star,
  Zap
} from 'lucide-react';
import { TripPlan } from '@/shared/schema';

interface BookingOptionsProps {
  tripPlan: TripPlan;
  className?: string;
}

interface BookingPlatform {
  name: string;
  url: string;
  description: string;
  badge?: string;
  badgeColor?: string;
}

export function BookingOptions({ tripPlan, className }: BookingOptionsProps) {
  // Extract booking information from trip plan
  const destination = tripPlan.destination;
  const startDate = new Date(tripPlan.startDate);
  const endDate = new Date(tripPlan.endDate);
  const days = tripPlan.days || [];
  
  // Calculate number of passengers (default to 2 for couple/family travel)
  const passengers = 2;
  const nights = Math.ceil((endDate.getTime() - startDate.getTime()) / (1000 * 60 * 60 * 24));

  // Format dates for URLs
  const formatDateForURL = (date: Date) => {
    return date.toISOString().split('T')[0];
  };

  // Extract city/country from destination
  const extractLocationDetails = (destination: string) => {
    const parts = destination.split(',').map(part => part.trim());
    if (parts.length >= 2) {
      return { city: parts[0], country: parts[1] };
    }
    return { city: destination, country: '' };
  };

  const { city, country } = extractLocationDetails(destination);

  // Flight booking platforms
  const flightPlatforms: BookingPlatform[] = [
    {
      name: 'Skyscanner',
      url: `https://www.skyscanner.com/transport/flights/anyw/${encodeURIComponent(city.toLowerCase())}/${formatDateForURL(startDate)}/${formatDateForURL(endDate)}/?adults=${passengers}&children=0&adultsv2=${passengers}&childrenv2=&infants=0&cabinclass=economy&rtn=1&preferdirects=false&outboundaltsenabled=false&inboundaltsenabled=false&ref=home`,
      description: 'Comprehensive search across airlines - Best overall rates',
      badge: 'Best Overall',
      badgeColor: 'bg-blue-100 text-blue-800'
    },
    {
      name: 'Google Flights',
      url: `https://www.google.com/travel/flights/search?tfs=CBwQAhojEgoyMDI1LTA5LTE1agcIARIDTllDcgcIARIDTE9OGgoyMDI1LTA5LTIwQAFIAXABggELCP___________wGYAQI&hl=en&curr=USD&tfu=EgIIARAAGAA`,
      description: 'Excellent price tracking and trend analysis',
      badge: 'Price Tracking',
      badgeColor: 'bg-green-100 text-green-800'
    },
    {
      name: 'Kayak',
      url: `https://www.kayak.com/flights/NYC-${encodeURIComponent(city)}/${formatDateForURL(startDate)}/${formatDateForURL(endDate)}/${passengers}adults?sort=bestflight_a`,
      description: 'Mix-and-match fares from different airlines',
      badge: 'Flexible',
      badgeColor: 'bg-orange-100 text-orange-800'
    },
    {
      name: 'Momondo',
      url: `https://www.momondo.com/flight-search/NYC-${encodeURIComponent(city)}/${formatDateForURL(startDate)}/${formatDateForURL(endDate)}/${passengers}adults?sort=bestflight_a`,
      description: 'Visual price trends for international flights',
      badge: 'International',
      badgeColor: 'bg-purple-100 text-purple-800'
    }
  ];

  // Hotel booking platforms
  const hotelPlatforms: BookingPlatform[] = [
    {
      name: 'Booking.com',
      url: `https://www.booking.com/searchresults.html?ss=${encodeURIComponent(destination)}&checkin=${formatDateForURL(startDate)}&checkout=${formatDateForURL(endDate)}&group_adults=${passengers}&no_rooms=1&group_children=0`,
      description: 'Widest variety and best filters worldwide',
      badge: 'Most Options',
      badgeColor: 'bg-blue-100 text-blue-800'
    },
    {
      name: 'Agoda',
      url: `https://www.agoda.com/search?city=${encodeURIComponent(destination)}&checkIn=${formatDateForURL(startDate)}&checkOut=${formatDateForURL(endDate)}&rooms=1&adults=${passengers}&children=0`,
      description: 'Best rates globally, excellent for Asia',
      badge: 'Best Rates',
      badgeColor: 'bg-green-100 text-green-800'
    },
    {
      name: 'Hotels.com',
      url: `https://www.hotels.com/search.do?q-destination=${encodeURIComponent(destination)}&q-check-in=${formatDateForURL(startDate)}&q-check-out=${formatDateForURL(endDate)}&q-rooms=1&q-room-0-adults=${passengers}&q-room-0-children=0`,
      description: 'Earn free nights with loyalty program',
      badge: 'Rewards',
      badgeColor: 'bg-purple-100 text-purple-800'
    },
    {
      name: 'Expedia',
      url: `https://www.expedia.com/Hotel-Search?destination=${encodeURIComponent(destination)}&startDate=${formatDateForURL(startDate)}&endDate=${formatDateForURL(endDate)}&rooms=1&adults=${passengers}`,
      description: 'Great package deals combining flight + hotel',
      badge: 'Packages',
      badgeColor: 'bg-orange-100 text-orange-800'
    }
  ];

  // Restaurant booking platforms
  const restaurantPlatforms: BookingPlatform[] = [
    {
      name: 'OpenTable',
      url: `https://www.opentable.com/s/?covers=${passengers}&dateTime=${formatDateForURL(startDate)}%2019%3A00&metroId=&regionIds=&term=${encodeURIComponent(city)}`,
      description: 'Largest restaurant network worldwide',
      badge: 'Most Restaurants',
      badgeColor: 'bg-red-100 text-red-800'
    },
    {
      name: 'Resy',
      url: `https://resy.com/cities/${encodeURIComponent(city.toLowerCase().replace(/\s+/g, '-'))}`,
      description: 'Premium dining experiences and upscale venues',
      badge: 'Upscale',
      badgeColor: 'bg-purple-100 text-purple-800'
    },
    {
      name: 'Yelp Reservations',
      url: `https://www.yelp.com/reservations/search?find_desc=restaurants&find_loc=${encodeURIComponent(destination)}&party_size=${passengers}&date=${formatDateForURL(startDate)}`,
      description: 'Integrated with reviews and local insights',
      badge: 'Reviews',
      badgeColor: 'bg-yellow-100 text-yellow-800'
    },
    {
      name: 'Tock',
      url: `https://www.exploretock.com/search?date=${formatDateForURL(startDate)}&size=${passengers}&time=19%3A00&term=${encodeURIComponent(city)}`,
      description: 'Unique dining experiences and special events',
      badge: 'Experiences',
      badgeColor: 'bg-green-100 text-green-800'
    }
  ];

  // Transportation platforms
  const transportPlatforms: BookingPlatform[] = [
    {
      name: 'Uber',
      url: `https://m.uber.com/looking?marketing_vistor_id=`,
      description: 'Global rideshare leader - 70% market share',
      badge: 'Most Popular',
      badgeColor: 'bg-black text-white'
    },
    {
      name: 'Lyft',
      url: `https://www.lyft.com/rider`,
      description: 'North America focus with loyalty benefits',
      badge: 'Rewards',
      badgeColor: 'bg-pink-100 text-pink-800'
    },
    {
      name: 'Curb',
      url: `https://www.gocurb.com/`,
      description: 'Licensed taxis with no surge pricing',
      badge: 'No Surge',
      badgeColor: 'bg-green-100 text-green-800'
    },
    {
      name: 'Wingz',
      url: `https://www.wingz.me/book/`,
      description: 'Scheduled airport rides and flat-rate pricing',
      badge: 'Airport',
      badgeColor: 'bg-blue-100 text-blue-800'
    }
  ];

  // Handle booking platform click
  const handleBookingClick = (platform: BookingPlatform, category: string) => {
    // Track booking click analytics
    console.log(`Booking click: ${category} - ${platform.name}`);
    
    // Open in new tab
    window.open(platform.url, '_blank', 'noopener,noreferrer');
  };

  // Generate summary for trip
  const generateTripSummary = () => {
    const totalActivities = days.reduce((total: number, day: any) => total + (day.activities?.length || 0), 0);
    const restaurantCount = days.reduce((total: number, day: any) => 
      total + (day.activities?.filter((activity: any) => 
        activity.type?.toLowerCase().includes('food') || 
        activity.type?.toLowerCase().includes('restaurant')
      ).length || 0), 0
    );

    return {
      nights,
      totalActivities,
      restaurantCount,
      passengers
    };
  };

  const tripSummary = generateTripSummary();

  return (
    <div className={`space-y-6 ${className}`}>
      {/* Header */}
      <div className="text-center space-y-2">
        <h2 className="text-2xl font-bold flex items-center justify-center gap-2">
          <Zap className="h-6 w-6 text-primary" />
          Book Your {destination} Trip
        </h2>
        <p className="text-muted-foreground">
          Smart booking recommendations based on your AI-generated itinerary
        </p>
        
        {/* Trip Summary */}
        <div className="flex items-center justify-center gap-4 text-sm text-muted-foreground mt-3">
          <div className="flex items-center gap-1">
            <Calendar className="h-4 w-4" />
            <span>{nights} nights</span>
          </div>
          <div className="flex items-center gap-1">
            <Users className="h-4 w-4" />
            <span>{passengers} travelers</span>
          </div>
          <div className="flex items-center gap-1">
            <MapPin className="h-4 w-4" />
            <span>{tripSummary.totalActivities} activities</span>
          </div>
        </div>
      </div>

      <Separator />

      {/* Booking Categories */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        
        {/* Flights */}
        <Card className="border-l-4 border-l-blue-500">
          <CardHeader className="pb-3">
            <CardTitle className="flex items-center gap-2 text-lg">
              <Plane className="h-5 w-5 text-blue-500" />
              Flight Booking
            </CardTitle>
            <CardDescription>
              Find the best flight deals to {destination}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {flightPlatforms.map((platform) => (
              <div 
                key={platform.name}
                className="flex items-center justify-between p-3 rounded-lg border hover:bg-muted/50 transition-colors cursor-pointer"
                onClick={() => handleBookingClick(platform, 'flights')}
              >
                <div className="flex-1">
                  <div className="flex items-center gap-2 mb-1">
                    <span className="font-medium">{platform.name}</span>
                    {platform.badge && (
                      <Badge className={`text-xs ${platform.badgeColor}`}>
                        {platform.badge}
                      </Badge>
                    )}
                  </div>
                  <p className="text-sm text-muted-foreground">{platform.description}</p>
                </div>
                <ExternalLink className="h-4 w-4 text-muted-foreground ml-2" />
              </div>
            ))}
          </CardContent>
        </Card>

        {/* Hotels */}
        <Card className="border-l-4 border-l-green-500">
          <CardHeader className="pb-3">
            <CardTitle className="flex items-center gap-2 text-lg">
              <Building className="h-5 w-5 text-green-500" />
              Hotel Booking
            </CardTitle>
            <CardDescription>
              Book accommodations for {nights} nights in {destination}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {hotelPlatforms.map((platform) => (
              <div 
                key={platform.name}
                className="flex items-center justify-between p-3 rounded-lg border hover:bg-muted/50 transition-colors cursor-pointer"
                onClick={() => handleBookingClick(platform, 'hotels')}
              >
                <div className="flex-1">
                  <div className="flex items-center gap-2 mb-1">
                    <span className="font-medium">{platform.name}</span>
                    {platform.badge && (
                      <Badge className={`text-xs ${platform.badgeColor}`}>
                        {platform.badge}
                      </Badge>
                    )}
                  </div>
                  <p className="text-sm text-muted-foreground">{platform.description}</p>
                </div>
                <ExternalLink className="h-4 w-4 text-muted-foreground ml-2" />
              </div>
            ))}
          </CardContent>
        </Card>

        {/* Restaurants */}
        <Card className="border-l-4 border-l-orange-500">
          <CardHeader className="pb-3">
            <CardTitle className="flex items-center gap-2 text-lg">
              <UtensilsCrossed className="h-5 w-5 text-orange-500" />
              Restaurant Reservations
            </CardTitle>
            <CardDescription>
              Reserve tables for {tripSummary.restaurantCount}+ dining experiences
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {restaurantPlatforms.map((platform) => (
              <div 
                key={platform.name}
                className="flex items-center justify-between p-3 rounded-lg border hover:bg-muted/50 transition-colors cursor-pointer"
                onClick={() => handleBookingClick(platform, 'restaurants')}
              >
                <div className="flex-1">
                  <div className="flex items-center gap-2 mb-1">
                    <span className="font-medium">{platform.name}</span>
                    {platform.badge && (
                      <Badge className={`text-xs ${platform.badgeColor}`}>
                        {platform.badge}
                      </Badge>
                    )}
                  </div>
                  <p className="text-sm text-muted-foreground">{platform.description}</p>
                </div>
                <ExternalLink className="h-4 w-4 text-muted-foreground ml-2" />
              </div>
            ))}
          </CardContent>
        </Card>

        {/* Transportation */}
        <Card className="border-l-4 border-l-purple-500">
          <CardHeader className="pb-3">
            <CardTitle className="flex items-center gap-2 text-lg">
              <Car className="h-5 w-5 text-purple-500" />
              Local Transportation
            </CardTitle>
            <CardDescription>
              Get around {city} with trusted ride services
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {transportPlatforms.map((platform) => (
              <div 
                key={platform.name}
                className="flex items-center justify-between p-3 rounded-lg border hover:bg-muted/50 transition-colors cursor-pointer"
                onClick={() => handleBookingClick(platform, 'transportation')}
              >
                <div className="flex-1">
                  <div className="flex items-center gap-2 mb-1">
                    <span className="font-medium">{platform.name}</span>
                    {platform.badge && (
                      <Badge className={`text-xs ${platform.badgeColor}`}>
                        {platform.badge}
                      </Badge>
                    )}
                  </div>
                  <p className="text-sm text-muted-foreground">{platform.description}</p>
                </div>
                <ExternalLink className="h-4 w-4 text-muted-foreground ml-2" />
              </div>
            ))}
          </CardContent>
        </Card>
      </div>

      {/* Footer Note */}
      <div className="text-center">
        <div className="flex items-center justify-center gap-2 text-sm text-muted-foreground p-4 bg-muted/30 rounded-lg">
          <Star className="h-4 w-4 text-yellow-500" />
          <span>
            These platforms are recommended based on current market analysis and offer the best combination of price, selection, and reliability for your {destination} trip.
          </span>
        </div>
      </div>
    </div>
  );
}