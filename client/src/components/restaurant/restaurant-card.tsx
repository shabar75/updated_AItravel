import { useState } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { 
  MapPin, 
  Star, 
  Phone, 
  ExternalLink, 
  Clock, 
  DollarSign,
  ChefHat,
  Car,
  ShoppingBag,
  UtensilsCrossed,
  Leaf,
  Calendar,
  MessageCircle,
  Share2
} from 'lucide-react';
import { RestaurantData } from '@shared/schema';

interface RestaurantCardProps {
  restaurant: RestaurantData;
  onViewDetails?: (restaurant: RestaurantData) => void;
}

export function RestaurantCard({ restaurant, onViewDetails }: RestaurantCardProps) {
  const [imageError, setImageError] = useState(false);

  const getPriceDisplay = (priceLevel: number) => {
    const symbols = ['Free', '$', '$$', '$$$', '$$$$'];
    return symbols[priceLevel] || 'N/A';
  };

  const getPriceColor = (priceLevel: number) => {
    const colors = [
      'bg-green-100 text-green-700 border-green-200',  // Free
      'bg-green-100 text-green-700 border-green-200',  // $
      'bg-yellow-100 text-yellow-700 border-yellow-200', // $$
      'bg-orange-100 text-orange-700 border-orange-200', // $$$
      'bg-red-100 text-red-700 border-red-200'        // $$$$
    ];
    return colors[priceLevel] || 'bg-gray-100 text-gray-700 border-gray-200';
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'OPERATIONAL':
        return 'bg-green-100 text-green-700 border-green-200';
      case 'CLOSED_TEMPORARILY':
        return 'bg-yellow-100 text-yellow-700 border-yellow-200';
      case 'CLOSED_PERMANENTLY':
        return 'bg-red-100 text-red-700 border-red-200';
      default:
        return 'bg-gray-100 text-gray-700 border-gray-200';
    }
  };

  const formatDistance = (distance?: number) => {
    if (!distance) return '';
    if (distance < 1000) return `${Math.round(distance)}m away`;
    return `${(distance / 1000).toFixed(1)}km away`;
  };

  const getPhotoUrl = (photoReference: string) => {
    return `/api/restaurants/photo/${photoReference}?maxWidth=400`;
  };

  const handleCall = () => {
    if (restaurant.phone_number) {
      window.open(`tel:${restaurant.phone_number}`, '_self');
    }
  };

  const handleWebsite = () => {
    if (restaurant.website) {
      window.open(restaurant.website, '_blank', 'noopener,noreferrer');
    }
  };

  const handleDirections = () => {
    const mapsUrl = `https://www.google.com/maps/search/?api=1&query=${restaurant.location.lat},${restaurant.location.lng}&query_place_id=${restaurant.place_id}`;
    window.open(mapsUrl, '_blank', 'noopener,noreferrer');
  };

  const handleBooking = (platform: string) => {
    const restaurantName = encodeURIComponent(restaurant.name);
    const location = encodeURIComponent(restaurant.address);
    
    let bookingUrl = '';
    
    switch (platform) {
      case 'opentable':
        bookingUrl = `https://www.opentable.com/s?covers=2&dateTime=${new Date().toISOString().split('T')[0]}%2019%3A00&size=2&query=${restaurantName}`;
        break;
      case 'resy':
        bookingUrl = `https://resy.com/cities/new-york-ny/${restaurantName.toLowerCase().replace(/\s+/g, '-')}`;
        break;
      case 'yelp':
        bookingUrl = `https://www.yelp.com/reservations/find?find_desc=${restaurantName}&find_loc=${location}`;
        break;
      case 'google':
        bookingUrl = `https://www.google.com/search?q=${restaurantName}+${location}+reservations`;
        break;
      case 'direct':
        if (restaurant.website) {
          bookingUrl = restaurant.website;
        } else {
          bookingUrl = `https://www.google.com/search?q=${restaurantName}+${location}+book+reservation`;
        }
        break;
      default:
        return;
    }
    
    window.open(bookingUrl, '_blank', 'noopener,noreferrer');
  };

  const handleShare = () => {
    const shareData = {
      title: restaurant.name,
      text: `Check out ${restaurant.name} - ${restaurant.rating ? `${restaurant.rating}⭐` : ''} ${restaurant.address}`,
      url: `https://www.google.com/maps/search/?api=1&query=${restaurant.location.lat},${restaurant.location.lng}&query_place_id=${restaurant.place_id}`
    };

    if (navigator.share && navigator.canShare?.(shareData)) {
      navigator.share(shareData);
    } else {
      // Fallback to copying link to clipboard
      navigator.clipboard.writeText(`${restaurant.name} - https://www.google.com/maps/search/?api=1&query=${restaurant.location.lat},${restaurant.location.lng}&query_place_id=${restaurant.place_id}`);
      // Could add a toast notification here
    }
  };

  return (
    <Card className="hover:shadow-lg transition-all duration-200 border-2 hover:border-primary/20 overflow-hidden">
      {/* Restaurant Image */}
      {restaurant.photos && restaurant.photos.length > 0 && !imageError && (
        <div className="relative h-48 overflow-hidden">
          <img
            src={getPhotoUrl(restaurant.photos[0].photo_reference)}
            alt={restaurant.name}
            className="w-full h-full object-cover"
            onError={() => setImageError(true)}
          />
          <div className="absolute top-2 right-2 flex gap-2">
            {restaurant.opening_hours?.open_now !== undefined && (
              <Badge 
                variant="outline" 
                className={restaurant.opening_hours.open_now 
                  ? 'bg-green-500 text-white border-green-500' 
                  : 'bg-red-500 text-white border-red-500'
                }
              >
                <Clock className="h-3 w-3 mr-1" />
                {restaurant.opening_hours.open_now ? 'Open' : 'Closed'}
              </Badge>
            )}
          </div>
        </div>
      )}

      <CardHeader className="pb-3">
        <div className="flex items-start justify-between">
          <div className="flex-1 min-w-0">
            <CardTitle className="text-lg truncate">{restaurant.name}</CardTitle>
            <div className="flex items-center gap-2 mt-1">
              {restaurant.rating > 0 && (
                <div className="flex items-center gap-1">
                  <Star className="h-4 w-4 fill-yellow-400 text-yellow-400" />
                  <span className="text-sm font-medium">{restaurant.rating.toFixed(1)}</span>
                  {restaurant.user_ratings_total > 0 && (
                    <span className="text-sm text-muted-foreground">
                      ({restaurant.user_ratings_total})
                    </span>
                  )}
                </div>
              )}
              {restaurant.price_level > 0 && (
                <Badge variant="outline" className={getPriceColor(restaurant.price_level)}>
                  <DollarSign className="h-3 w-3 mr-1" />
                  {getPriceDisplay(restaurant.price_level)}
                </Badge>
              )}
            </div>
          </div>
        </div>
        
        <CardDescription className="text-sm">
          <div className="flex items-start gap-1 mb-1">
            <MapPin className="h-3 w-3 mt-0.5 flex-shrink-0" />
            <span className="text-xs">{restaurant.address}</span>
          </div>
          {restaurant.distance && (
            <div className="text-xs text-muted-foreground">
              {formatDistance(restaurant.distance)}
            </div>
          )}
        </CardDescription>
      </CardHeader>

      <CardContent className="space-y-4">
        {/* Cuisine Types */}
        {restaurant.cuisine_types.length > 0 && (
          <div className="flex flex-wrap gap-1">
            {restaurant.cuisine_types.slice(0, 3).map((cuisine, index) => (
              <Badge key={index} variant="secondary" className="text-xs">
                {cuisine}
              </Badge>
            ))}
            {restaurant.cuisine_types.length > 3 && (
              <Badge variant="secondary" className="text-xs">
                +{restaurant.cuisine_types.length - 3} more
              </Badge>
            )}
          </div>
        )}

        {/* Service Options */}
        <div className="flex flex-wrap gap-2">
          {restaurant.dine_in && (
            <div className="flex items-center gap-1 text-xs text-muted-foreground">
              <UtensilsCrossed className="h-3 w-3" />
              <span>Dine-in</span>
            </div>
          )}
          {restaurant.takeout && (
            <div className="flex items-center gap-1 text-xs text-muted-foreground">
              <ShoppingBag className="h-3 w-3" />
              <span>Takeout</span>
            </div>
          )}
          {restaurant.delivery && (
            <div className="flex items-center gap-1 text-xs text-muted-foreground">
              <Car className="h-3 w-3" />
              <span>Delivery</span>
            </div>
          )}
          {restaurant.serves_vegetarian_food && (
            <div className="flex items-center gap-1 text-xs text-muted-foreground">
              <Leaf className="h-3 w-3" />
              <span>Vegetarian</span>
            </div>
          )}
        </div>

        {/* Meal Times */}
        {(restaurant.serves_breakfast || restaurant.serves_lunch || restaurant.serves_dinner || restaurant.serves_brunch) && (
          <div className="flex flex-wrap gap-2">
            {restaurant.serves_breakfast && (
              <Badge variant="outline" className="text-xs">
                <ChefHat className="h-3 w-3 mr-1" />
                Breakfast
              </Badge>
            )}
            {restaurant.serves_brunch && (
              <Badge variant="outline" className="text-xs">
                <ChefHat className="h-3 w-3 mr-1" />
                Brunch
              </Badge>
            )}
            {restaurant.serves_lunch && (
              <Badge variant="outline" className="text-xs">
                <ChefHat className="h-3 w-3 mr-1" />
                Lunch
              </Badge>
            )}
            {restaurant.serves_dinner && (
              <Badge variant="outline" className="text-xs">
                <ChefHat className="h-3 w-3 mr-1" />
                Dinner
              </Badge>
            )}
          </div>
        )}

        {/* Business Status */}
        {restaurant.business_status !== 'OPERATIONAL' && (
          <Badge variant="outline" className={getStatusColor(restaurant.business_status)}>
            {restaurant.business_status.replace('_', ' ').toLowerCase().replace(/\b\w/g, l => l.toUpperCase())}
          </Badge>
        )}

        {/* Communication & Booking Actions */}
        <div className="space-y-3 pt-2">
          {/* Quick Actions Row */}
          <div className="flex gap-2">
            <Button 
              onClick={handleDirections}
              variant="default"
              size="sm"
              className="flex-1"
            >
              <MapPin className="h-4 w-4 mr-2" />
              Directions
            </Button>
            
            {restaurant.phone_number && (
              <Button 
                onClick={handleCall}
                variant="outline"
                size="sm"
                title="Call restaurant"
              >
                <Phone className="h-4 w-4" />
              </Button>
            )}
            
            {restaurant.website && (
              <Button 
                onClick={handleWebsite}
                variant="outline"
                size="sm"
                title="Visit website"
              >
                <ExternalLink className="h-4 w-4" />
              </Button>
            )}

            <Button 
              onClick={handleShare}
              variant="outline"
              size="sm"
              title="Share restaurant"
            >
              <Share2 className="h-4 w-4" />
            </Button>
          </div>

          {/* Booking Platform Redirects */}
          <div className="border-t pt-3">
            <div className="text-xs font-medium text-muted-foreground mb-2 flex items-center">
              <Calendar className="h-3 w-3 mr-1" />
              Make a Reservation
            </div>
            <div className="grid grid-cols-2 gap-2">
              <Button 
                onClick={() => handleBooking('opentable')}
                variant="outline"
                size="sm"
                className="text-xs justify-center"
              >
                OpenTable
              </Button>
              <Button 
                onClick={() => handleBooking('resy')}
                variant="outline"
                size="sm"
                className="text-xs justify-center"
              >
                Resy
              </Button>
              <Button 
                onClick={() => handleBooking('yelp')}
                variant="outline"
                size="sm"
                className="text-xs justify-center"
              >
                Yelp
              </Button>
              <Button 
                onClick={() => handleBooking('direct')}
                variant="outline"
                size="sm"
                className="text-xs justify-center"
              >
                {restaurant.website ? 'Direct' : 'Search'}
              </Button>
            </div>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}