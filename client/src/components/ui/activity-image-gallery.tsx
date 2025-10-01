import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Activity } from '@/shared/schema';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import {
  Eye,
  EyeOff,
  ImageIcon,
  ExternalLink,
  Star,
  MapPin,
  Clock,
  DollarSign,
  Loader2,
  Camera,
} from 'lucide-react';
import { formatCurrency } from '@/lib/utils';

interface ActivityImageGalleryProps {
  activities: Activity[];
  showImages?: boolean;
  onToggleImages?: (show: boolean) => void;
  className?: string;
}

interface ActivityImage {
  url: string;
  alt: string;
  attribution?: string;
}

interface ActivityWithImage extends Activity {
  image?: ActivityImage;
  isLoadingImage?: boolean;
}

export function ActivityImageGallery({ 
  activities, 
  showImages = false, 
  onToggleImages, 
  className 
}: ActivityImageGalleryProps) {
  const [activitiesWithImages, setActivitiesWithImages] = useState<ActivityWithImage[]>(activities);
  const [selectedActivity, setSelectedActivity] = useState<ActivityWithImage | null>(null);

  // Fetch images for activities when showImages is enabled
  useEffect(() => {
    if (!showImages) {
      setActivitiesWithImages(activities.map(activity => ({ ...activity, image: undefined, isLoadingImage: false })));
      return;
    }

    const fetchImages = async () => {
      const updatedActivities = await Promise.all(
        activities.map(async (activity) => {
          const activityWithImage: ActivityWithImage = { 
            ...activity, 
            isLoadingImage: true 
          };

          try {
            const searchQuery = `${activity.activity || activity.name} ${activity.location} travel destination`;
            const response = await fetch('/api/stock-images', {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json',
              },
              body: JSON.stringify({
                description: searchQuery,
                limit: 1,
                orientation: 'horizontal'
              }),
            });

            if (response.ok) {
              const data = await response.json();
              if (data.images && data.images.length > 0) {
                const imageData = data.images[0];
                activityWithImage.image = {
                  url: imageData.urls?.regular || imageData.url,
                  alt: imageData.alt_description || `Image of ${activity.activity || activity.name} in ${activity.location}`,
                  attribution: imageData.user?.name || 'Unknown'
                };
              }
            }
          } catch (error) {
            console.error('Error fetching image for activity:', error);
          } finally {
            activityWithImage.isLoadingImage = false;
          }

          return activityWithImage;
        })
      );

      setActivitiesWithImages(updatedActivities);
    };

    fetchImages();
  }, [activities, showImages]);

  const handleToggleImages = () => {
    const newShowImages = !showImages;
    onToggleImages?.(newShowImages);
  };

  if (activities.length === 0) {
    return (
      <div className="text-center py-8 text-gray-500">
        <Camera className="h-12 w-12 mx-auto mb-2 opacity-50" />
        <p>No activities to display</p>
      </div>
    );
  }

  return (
    <div className={className}>
      {/* Image Toggle Controls */}
      <div className="flex items-center justify-between mb-6">
        <div className="flex items-center gap-2">
          <Camera className="h-5 w-5 text-gray-600" />
          <span className="font-medium text-gray-900">Activity Images</span>
          <Badge variant="secondary" className="ml-2">
            {activities.length} activities
          </Badge>
        </div>
        <Button
          variant="outline"
          size="sm"
          onClick={handleToggleImages}
          className="flex items-center gap-2"
        >
          {showImages ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
          {showImages ? 'Hide Images' : 'Show Images'}
        </Button>
      </div>

      {/* Activity Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        <AnimatePresence>
          {activitiesWithImages.map((activity, index) => (
            <motion.div
              key={`${activity.location}-${index}`}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              transition={{ delay: index * 0.1 }}
              className="group"
            >
              <Card className="overflow-hidden hover:shadow-lg transition-all duration-200 cursor-pointer">
                {/* Image Section */}
                {showImages && (
                  <div className="relative aspect-video bg-gray-100">
                    {activity.isLoadingImage ? (
                      <div className="absolute inset-0 flex items-center justify-center">
                        <Loader2 className="h-8 w-8 animate-spin text-gray-400" />
                      </div>
                    ) : activity.image ? (
                      <motion.img
                        initial={{ opacity: 0, scale: 1.1 }}
                        animate={{ opacity: 1, scale: 1 }}
                        transition={{ duration: 0.5 }}
                        src={activity.image.url}
                        alt={activity.image.alt}
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                        onError={(e) => {
                          e.currentTarget.style.display = 'none';
                        }}
                      />
                    ) : (
                      <div className="absolute inset-0 flex items-center justify-center bg-gray-50">
                        <ImageIcon className="h-12 w-12 text-gray-300" />
                      </div>
                    )}
                    
                    {/* Image overlay with quick info */}
                    {showImages && (
                      <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-200">
                        <div className="absolute bottom-2 left-2 right-2">
                          <div className="flex items-center justify-between text-white text-sm">
                            {activity.rating && (
                              <div className="flex items-center gap-1">
                                <Star className="h-3 w-3 fill-current text-yellow-400" />
                                <span>{activity.rating}</span>
                              </div>
                            )}
                            {activity.cost && (
                              <span className="font-medium">
                                {typeof activity.cost === 'number' ? formatCurrency(activity.cost) : activity.cost}
                              </span>
                            )}
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                )}

                <CardContent className="p-4">
                  <div className="space-y-3">
                    {/* Activity Title and Category */}
                    <div>
                      <h3 className="font-semibold text-gray-900 line-clamp-1 group-hover:text-blue-600 transition-colors">
                        {activity.activity || activity.name || 'Untitled Activity'}
                      </h3>
                      {activity.category && (
                        <Badge variant="secondary" className="mt-1 text-xs">
                          {activity.category}
                        </Badge>
                      )}
                    </div>

                    {/* Location and Time */}
                    <div className="space-y-2">
                      <div className="flex items-center gap-2 text-sm text-gray-600">
                        <MapPin className="h-3 w-3 flex-shrink-0" />
                        <span className="line-clamp-1">{activity.location}</span>
                      </div>
                      
                      <div className="flex items-center gap-4 text-sm text-gray-600">
                        {activity.time && (
                          <div className="flex items-center gap-1">
                            <Clock className="h-3 w-3" />
                            <span>{activity.time}</span>
                          </div>
                        )}
                        {activity.cost && (
                          <div className="flex items-center gap-1 text-green-600">
                            <DollarSign className="h-3 w-3" />
                            <span className="font-medium">
                              {typeof activity.cost === 'number' ? formatCurrency(activity.cost) : activity.cost}
                            </span>
                          </div>
                        )}
                      </div>
                    </div>

                    {/* Description preview */}
                    {activity.description && (
                      <p className="text-sm text-gray-700 line-clamp-2">
                        {activity.description}
                      </p>
                    )}

                    {/* Action buttons */}
                    <div className="flex items-center gap-2 pt-2">
                      <Dialog>
                        <DialogTrigger asChild>
                          <Button
                            size="sm"
                            variant="outline"
                            className="flex-1"
                            onClick={() => setSelectedActivity(activity)}
                          >
                            <Eye className="h-4 w-4 mr-2" />
                            View Details
                          </Button>
                        </DialogTrigger>
                        <DialogContent className="sm:max-w-md">
                          <DialogHeader>
                            <DialogTitle>
                              {activity.activity || activity.name}
                            </DialogTitle>
                            <DialogDescription>
                              {activity.location}
                            </DialogDescription>
                          </DialogHeader>
                          <div className="space-y-4">
                            {activity.image && (
                              <img
                                src={activity.image.url}
                                alt={activity.image.alt}
                                className="w-full h-48 object-cover rounded-lg"
                              />
                            )}
                            {activity.description && (
                              <p className="text-sm text-gray-700">
                                {activity.description}
                              </p>
                            )}
                            <div className="flex items-center justify-between text-sm">
                              {activity.rating && (
                                <div className="flex items-center gap-1 text-amber-600">
                                  <Star className="h-4 w-4 fill-current" />
                                  <span className="font-medium">{activity.rating}</span>
                                </div>
                              )}
                              {activity.cost && (
                                <span className="text-green-600 font-medium">
                                  {typeof activity.cost === 'number' ? formatCurrency(activity.cost) : activity.cost}
                                </span>
                              )}
                            </div>
                          </div>
                        </DialogContent>
                      </Dialog>
                      
                      <Button size="sm" variant="outline">
                        <ExternalLink className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </motion.div>
          ))}
        </AnimatePresence>
      </div>

      {/* Show loading state when images are being fetched */}
      {showImages && activitiesWithImages.some(a => a.isLoadingImage) && (
        <div className="text-center py-4">
          <div className="flex items-center justify-center gap-2 text-sm text-gray-600">
            <Loader2 className="h-4 w-4 animate-spin" />
            <span>Loading high-quality travel images...</span>
          </div>
        </div>
      )}
    </div>
  );
}