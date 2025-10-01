import { useState } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { 
  Users, 
  MapPin, 
  Phone, 
  MessageSquare,
  AlertCircle,
  ExternalLink,
  Sparkles
} from 'lucide-react';
import { TravelAgency } from '@shared/travel-agency';
import { TravelAgencyService } from '@/services/travelAgencyService';
import { AgencyCard } from './agency-card';
import { airports } from '@/lib/airport-data';

interface FlightSearchParams {
  from?: string;
  to?: string;
  departureDate?: Date;
  returnDate?: Date;
  passengers?: string;
  cabinClass?: string;
}

interface HotelSearchParams {
  location?: string;
  checkIn?: Date;
  checkOut?: Date;
  rooms?: number;
  adults?: number;
  children?: number;
  stars?: number;
}

interface AgencyListProps {
  searchParams: FlightSearchParams | HotelSearchParams;
  type: 'flight' | 'hotel';
  className?: string;
}

export function AgencyList({ searchParams, type, className = '' }: AgencyListProps) {
  const [showAll, setShowAll] = useState(false);

  // Get local agencies based on search parameters and type
  const agencies = type === 'flight' 
    ? TravelAgencyService.filterAgencies({
        originIata: (searchParams as FlightSearchParams).from,
        destinationIata: (searchParams as FlightSearchParams).to
      })
    : TravelAgencyService.filterAgenciesByLocation({
        location: (searchParams as HotelSearchParams).location
      });

  // Get location for display
  const getDisplayLocation = () => {
    if (type === 'flight') {
      const flightParams = searchParams as FlightSearchParams;
      const airport = airports.find(a => a.code === flightParams.from);
      return airport ? airport.city : flightParams.from;
    } else {
      const hotelParams = searchParams as HotelSearchParams;
      return hotelParams.location;
    }
  };

  const displayedAgencies = showAll ? agencies : agencies.slice(0, 3);
  const hasMore = agencies.length > 3;

  if (agencies.length === 0) {
    return (
      <Card className={`bg-amber-50 border-amber-200 ${className}`}>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-amber-800">
            <AlertCircle className="h-5 w-5" />
            No Local Travel Agencies Found
          </CardTitle>
          <CardDescription className="text-amber-700">
            We couldn't find travel agencies specifically serving {getDisplayLocation()}. 
            You can still use the online booking platforms above for your {type} search.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="text-sm text-amber-700">
            <p><strong>Alternative options:</strong></p>
            <ul className="list-disc list-inside mt-2 space-y-1">
              <li>Contact airlines directly for special requests</li>
              <li>Check with your local travel agents by phone</li>
              <li>Consider travel agencies in nearby major cities</li>
            </ul>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className={`space-y-4 ${className}`}>
      {/* Header */}
      <Card className="bg-gradient-to-r from-blue-50 to-indigo-50 border-blue-200">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-blue-900">
            <Users className="h-5 w-5" />
            Local Travel Experts near {getDisplayLocation()}
          </CardTitle>
          <CardDescription className="text-blue-700">
            {type === 'flight' 
              ? 'Get personalized service from certified travel agents who know your area. Perfect for complex itineraries, group bookings, or special assistance.'
              : 'Get expert help from local travel agents who can secure special rates, handle group bookings, arrange extended stays, and provide on-site support.'
            }
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-sm">
            <div className="flex items-center gap-2">
              <Phone className="h-4 w-4 text-blue-600" />
              <span>Direct phone support</span>
            </div>
            <div className="flex items-center gap-2">
              <MessageSquare className="h-4 w-4 text-blue-600" />
              <span>WhatsApp assistance</span>
            </div>
            <div className="flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-blue-600" />
              <span>Personalized service</span>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Agency Cards */}
      <div className="space-y-4">
        {displayedAgencies.map((agency, index) => (
          <div key={agency.id} className="relative">
            {index === 0 && agencies.length > 1 && (
              <Badge 
                variant="outline" 
                className="absolute -top-2 -right-2 z-10 bg-green-100 text-green-800 border-green-300"
              >
                Top Match
              </Badge>
            )}
            <AgencyCard 
              agency={agency} 
              searchParams={searchParams}
              type={type}
              onRequestQuote={(agency, searchParams) => {
                console.log('Quote requested from:', agency.name, 'for:', searchParams);
                // This could trigger a modal or redirect to a quote form
              }}
            />
          </div>
        ))}
      </div>

      {/* Show More/Less Button */}
      {hasMore && (
        <div className="text-center">
          <Button 
            onClick={() => setShowAll(!showAll)}
            variant="outline"
            className="bg-white hover:bg-gray-50"
          >
            {showAll ? 'Show Less' : `Show ${agencies.length - 3} More Agencies`}
          </Button>
        </div>
      )}

      {/* Why Choose Local Agents Footer */}
      <Card className="bg-gray-50 border-gray-200">
        <CardContent className="pt-6">
          <div className="text-center space-y-3">
            <h4 className="font-semibold text-gray-900">Why Choose Local Travel Agents?</h4>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm text-gray-600">
              <div className="space-y-2">
                <div className="flex items-center gap-2">
                  <div className="h-2 w-2 bg-blue-500 rounded-full"></div>
                  <span>Personal relationships with airlines for better deals</span>
                </div>
                <div className="flex items-center gap-2">
                  <div className="h-2 w-2 bg-blue-500 rounded-full"></div>
                  <span>Help with visa requirements and documentation</span>
                </div>
                <div className="flex items-center gap-2">
                  <div className="h-2 w-2 bg-blue-500 rounded-full"></div>
                  <span>24/7 support during your trip</span>
                </div>
              </div>
              <div className="space-y-2">
                <div className="flex items-center gap-2">
                  <div className="h-2 w-2 bg-blue-500 rounded-full"></div>
                  <span>Expertise in complex multi-city itineraries</span>
                </div>
                <div className="flex items-center gap-2">
                  <div className="h-2 w-2 bg-blue-500 rounded-full"></div>
                  <span>Group booking discounts and coordination</span>
                </div>
                <div className="flex items-center gap-2">
                  <div className="h-2 w-2 bg-blue-500 rounded-full"></div>
                  <span>Travel insurance and protection guidance</span>
                </div>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}