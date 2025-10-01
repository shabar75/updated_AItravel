import { useState } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { 
  Phone, 
  Mail, 
  ExternalLink, 
  MessageSquare,
  MapPin, 
  Star, 
  Clock,
  Shield,
  Languages,
  DollarSign,
  Calendar,
  MessageCircle
} from 'lucide-react';
import { TravelAgency } from '@shared/travel-agency';
import { TravelAgencyService } from '@/services/travelAgencyService';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";

interface AgencyCardProps {
  agency: TravelAgency;
  searchParams?: any;
  type: 'flight' | 'hotel';
  onRequestQuote?: (agency: TravelAgency, searchParams: any) => void;
}

export function AgencyCard({ agency, searchParams, type, onRequestQuote }: AgencyCardProps) {
  const [showDetails, setShowDetails] = useState(false);

  const handleCall = () => {
    if (agency.contact.phone) {
      window.open(`tel:${TravelAgencyService.formatPhoneLink(agency.contact.phone)}`, '_self');
    }
  };

  const handleEmail = () => {
    if (agency.contact.email) {
      let subject, body;
      
      if (type === 'flight' && searchParams) {
        subject = `Flight Inquiry: ${searchParams.from} to ${searchParams.to}`;
        body = `Hello,\n\nI'm interested in booking a flight:\n\nFrom: ${searchParams.from}\nTo: ${searchParams.to}\nDeparture: ${searchParams.date}\n${searchParams.return_date ? `Return: ${searchParams.return_date}\n` : ''}Passengers: ${searchParams.passengers}\nClass: ${searchParams.cabin_class}\n\nPlease provide a quote and availability.\n\nBest regards`;
      } else if (type === 'hotel' && searchParams) {
        subject = `Hotel Inquiry: ${searchParams.location}`;
        body = `Hello,\n\nI'm interested in booking accommodation:\n\nLocation: ${searchParams.location}\nCheck-in: ${searchParams.checkIn ? searchParams.checkIn.toDateString() : 'TBD'}\nCheck-out: ${searchParams.checkOut ? searchParams.checkOut.toDateString() : 'TBD'}\nRooms: ${searchParams.rooms}\nGuests: ${searchParams.adults} adults${searchParams.children ? `, ${searchParams.children} children` : ''}\n${searchParams.stars ? `Preferred rating: ${searchParams.stars}+ stars\n` : ''}\nPlease provide rates and availability.\n\nBest regards`;
      } else {
        subject = 'Travel Inquiry';
        body = 'Hello,\n\nI\'m interested in your travel services. Please contact me to discuss my travel needs.\n\nBest regards';
      }
      
      window.open(TravelAgencyService.generateEmailUrl(agency.contact.email, subject, body), '_blank');
    }
  };

  const handleWhatsApp = () => {
    if (agency.contact.whatsapp) {
      let message;
      
      if (type === 'flight' && searchParams) {
        message = `Hi! I'm interested in booking a flight from ${searchParams.from} to ${searchParams.to} on ${searchParams.date}. Can you help?`;
      } else if (type === 'hotel' && searchParams) {
        message = `Hi! I'm looking for hotel accommodation in ${searchParams.location} for ${searchParams.rooms} room(s), ${searchParams.adults} adults${searchParams.children ? `, ${searchParams.children} children` : ''}. Can you help?`;
      } else {
        message = 'Hi! I\'m interested in your travel services. Can you help me plan my trip?';
      }
      
      window.open(TravelAgencyService.generateWhatsAppUrl(agency.contact.whatsapp, message), '_blank');
    }
  };

  const handleWebsite = () => {
    if (agency.contact.website) {
      window.open(agency.contact.website, '_blank', 'noopener,noreferrer');
    }
  };

  const handleRequestQuote = () => {
    if (onRequestQuote && searchParams) {
      onRequestQuote(agency, searchParams);
    }
  };

  const getSpecialtyIcon = (specialty: string) => {
    const lower = specialty.toLowerCase();
    if (lower.includes('business')) return '💼';
    if (lower.includes('luxury')) return '✨';
    if (lower.includes('family')) return '👨‍👩‍👧‍👦';
    if (lower.includes('adventure')) return '🏔️';
    if (lower.includes('honeymoon')) return '💕';
    if (lower.includes('group')) return '👥';
    if (lower.includes('visa')) return '📄';
    if (lower.includes('cruise')) return '🚢';
    if (lower.includes('eco')) return '🌿';
    if (lower.includes('medical')) return '🏥';
    if (lower.includes('student')) return '🎓';
    if (lower.includes('senior')) return '👴';
    return '✈️';
  };

  return (
    <Card className="hover:shadow-lg transition-all duration-200 border-2 hover:border-blue-200">
      <CardHeader className="pb-3">
        <div className="flex items-start justify-between">
          <div className="flex-1 min-w-0">
            <CardTitle className="text-lg text-blue-900 flex items-center gap-2">
              {agency.name}
              {agency.certifications?.length && (
                <Shield className="h-4 w-4 text-green-600" />
              )}
            </CardTitle>
            <div className="flex items-center gap-2 mt-1">
              {agency.rating && (
                <div className="flex items-center gap-1">
                  <Star className="h-4 w-4 fill-yellow-400 text-yellow-400" />
                  <span className="text-sm font-medium">{agency.rating.toFixed(1)}</span>
                </div>
              )}
              {agency.lastVerified && (
                <Badge variant="outline" className="text-xs bg-green-50 text-green-700 border-green-200">
                  Verified
                </Badge>
              )}
            </div>
          </div>
        </div>
        
        {agency.contact.address && (
          <CardDescription className="text-sm flex items-start gap-1">
            <MapPin className="h-3 w-3 mt-0.5 flex-shrink-0 text-blue-600" />
            <span>{agency.contact.address}</span>
          </CardDescription>
        )}
      </CardHeader>

      <CardContent className="space-y-4">
        {/* Specialties */}
        {agency.specialties.length > 0 && (
          <div className="space-y-2">
            <div className="text-xs font-medium text-gray-600">Specialties</div>
            <div className="flex flex-wrap gap-1">
              {agency.specialties.slice(0, 3).map((specialty, index) => (
                <Badge key={index} variant="secondary" className="text-xs">
                  {getSpecialtyIcon(specialty)} {specialty}
                </Badge>
              ))}
              {agency.specialties.length > 3 && (
                <Badge variant="secondary" className="text-xs">
                  +{agency.specialties.length - 3} more
                </Badge>
              )}
            </div>
          </div>
        )}

        {/* Quick Info */}
        <div className="grid grid-cols-2 gap-4 text-xs text-gray-600">
          {agency.languages && agency.languages.length > 0 && (
            <div className="flex items-center gap-1">
              <Languages className="h-3 w-3" />
              <span>{agency.languages.slice(0, 2).join(', ')}</span>
              {agency.languages.length > 2 && <span>+{agency.languages.length - 2}</span>}
            </div>
          )}
          
          {agency.hours && (
            <div className="flex items-center gap-1">
              <Clock className="h-3 w-3" />
              <span className="truncate">Available</span>
            </div>
          )}
        </div>

        {agency.fees && (
          <div className="text-xs text-gray-600 flex items-center gap-1">
            <DollarSign className="h-3 w-3" />
            <span>{agency.fees}</span>
          </div>
        )}

        {/* Contact Actions */}
        <div className="space-y-3 pt-2">
          {/* Primary Actions */}
          <div className="grid grid-cols-2 gap-2">
            {agency.contact.phone && (
              <Button 
                onClick={handleCall}
                variant="outline"
                size="sm"
                className="flex items-center gap-2"
              >
                <Phone className="h-4 w-4" />
                Call
              </Button>
            )}
            
            {agency.contact.email && (
              <Button 
                onClick={handleEmail}
                variant="outline"
                size="sm"
                className="flex items-center gap-2"
              >
                <Mail className="h-4 w-4" />
                Email
              </Button>
            )}
            
            {agency.contact.whatsapp && (
              <Button 
                onClick={handleWhatsApp}
                variant="outline"
                size="sm"
                className="flex items-center gap-2 bg-green-50 hover:bg-green-100 border-green-200"
              >
                <MessageSquare className="h-4 w-4" />
                WhatsApp
              </Button>
            )}
            
            {agency.contact.website && (
              <Button 
                onClick={handleWebsite}
                variant="outline"
                size="sm"
                className="flex items-center gap-2"
              >
                <ExternalLink className="h-4 w-4" />
                Website
              </Button>
            )}
          </div>

          {/* Request Quote Button */}
          {searchParams && (
            <Dialog>
              <DialogTrigger asChild>
                <Button 
                  variant="default"
                  size="sm"
                  className="w-full bg-blue-600 hover:bg-blue-700"
                >
                  <Calendar className="h-4 w-4 mr-2" />
                  Request Quote
                </Button>
              </DialogTrigger>
              <DialogContent className="max-w-md">
                <DialogHeader>
                  <DialogTitle>Request Quote from {agency.name}</DialogTitle>
                  <DialogDescription>
                    Your {type === 'flight' ? 'flight' : 'accommodation'} details will be sent to this travel agency for a personalized quote.
                  </DialogDescription>
                </DialogHeader>
                <div className="space-y-4">
                  <div className="p-4 bg-gray-50 rounded-lg space-y-2 text-sm">
                    {type === 'flight' ? (
                      <>
                        <div><strong>Route:</strong> {searchParams.from} → {searchParams.to}</div>
                        <div><strong>Departure:</strong> {searchParams.date}</div>
                        {searchParams.return_date && <div><strong>Return:</strong> {searchParams.return_date}</div>}
                        <div><strong>Passengers:</strong> {searchParams.passengers}</div>
                        <div><strong>Class:</strong> {searchParams.cabin_class}</div>
                      </>
                    ) : (
                      <>
                        <div><strong>Location:</strong> {searchParams.location}</div>
                        <div><strong>Check-in:</strong> {searchParams.checkIn ? searchParams.checkIn.toDateString() : 'TBD'}</div>
                        <div><strong>Check-out:</strong> {searchParams.checkOut ? searchParams.checkOut.toDateString() : 'TBD'}</div>
                        <div><strong>Rooms:</strong> {searchParams.rooms}</div>
                        <div><strong>Guests:</strong> {searchParams.adults} adults{searchParams.children ? `, ${searchParams.children} children` : ''}</div>
                        {searchParams.stars && <div><strong>Preferred Rating:</strong> {searchParams.stars}+ stars</div>}
                      </>
                    )}
                  </div>
                  <div className="flex gap-2">
                    <Button onClick={handleEmail} className="flex-1">
                      <Mail className="h-4 w-4 mr-2" />
                      Send Email
                    </Button>
                    {agency.contact.whatsapp && (
                      <Button onClick={handleWhatsApp} variant="outline">
                        <MessageCircle className="h-4 w-4" />
                      </Button>
                    )}
                  </div>
                </div>
              </DialogContent>
            </Dialog>
          )}
        </div>

        {/* Show Details Toggle */}
        {(agency.certifications?.length || agency.notes) && (
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setShowDetails(!showDetails)}
            className="w-full text-xs"
          >
            {showDetails ? 'Hide Details' : 'Show Details'}
          </Button>
        )}

        {/* Additional Details */}
        {showDetails && (
          <div className="space-y-2 pt-2 border-t text-xs">
            {agency.certifications && agency.certifications.length > 0 && (
              <div>
                <div className="font-medium text-gray-600 mb-1">Certifications</div>
                <div className="flex flex-wrap gap-1">
                  {agency.certifications.map((cert, index) => (
                    <Badge key={index} variant="outline" className="text-xs">
                      {cert}
                    </Badge>
                  ))}
                </div>
              </div>
            )}
            
            {agency.hours && (
              <div>
                <div className="font-medium text-gray-600">Hours</div>
                <div className="text-gray-600">{agency.hours}</div>
              </div>
            )}
            
            {agency.notes && (
              <div>
                <div className="font-medium text-gray-600">About</div>
                <div className="text-gray-600">{agency.notes}</div>
              </div>
            )}
          </div>
        )}
      </CardContent>
    </Card>
  );
}