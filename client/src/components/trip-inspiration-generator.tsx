import { useState, useRef, useCallback, useMemo, useEffect } from 'react';
import axios from 'axios';
import { useQuery } from '@tanstack/react-query';
import { useAuth } from '@/hooks/use-auth';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardFooter, CardHeader } from '@/components/ui/card';
import { Separator } from '@/components/ui/separator';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { useToast } from '@/hooks/use-toast';
import { Sparkles, ChevronDown, ChevronUp, Play, Pause, Volume2, VolumeX, Maximize2, Image as ImageIcon, Video } from 'lucide-react';
import { VideoPlayerModal } from '@/components/ui/video-player-modal';

// Interface for trip inspiration data
interface TripInspiration {
  destination: string;
  description: string;
  activities: string[];
  budget: {
    currency: string;
    range: {
      min: number;
      max: number;
    };
    perDay: number;
  };
  bestTimeToVisit: string[];
  transportationOptions: string[];
  accommodationSuggestions: string[];
  localCuisine: string[];
  culturalTips: string[];
  imageUrl: string;
  videoUrl?: string;
  images?: string[];
}

// Interface for user preferences
interface UserPreferences {
  userId: number;
  budget: string;
  travelStyle: string[];
  interests: string[];
  preferredClass: string;
  climatePreference: string;
  tripDurationPreference: string;
}

// Type for travel categories
type CategoryType = 'beach' | 'mountain' | 'city' | 'culture' | 'adventure' | 'food' | 'wellness' | 'nature' | 'history' | 'luxury';

const TripInspirationGenerator = () => {
  // State for loading, inspirations, selected category, and card expansion
  const [isLoading, setIsLoading] = useState(false);
  const [inspirations, setInspirations] = useState<TripInspiration[]>([]);
  const [selectedCategory, setSelectedCategory] = useState<CategoryType | null>(null);
  const [expandedCards, setExpandedCards] = useState<{ [key: string]: boolean }>({});
  const [dynamicImages, setDynamicImages] = useState<{ [key: string]: string }>({});
  const [imagesLoading, setImagesLoading] = useState<{ [key: string]: boolean }>({});
  const [videoModal, setVideoModal] = useState<{ isOpen: boolean; videoData: any }>({ isOpen: false, videoData: null });
  const [imageGallery, setImageGallery] = useState<{ isOpen: boolean; images: string[]; currentIndex: number }>({ isOpen: false, images: [], currentIndex: 0 });
  const [playingVideos, setPlayingVideos] = useState<{ [key: string]: boolean }>({});
  const [mutedVideos, setMutedVideos] = useState<{ [key: string]: boolean }>({});
  const [loadedVideos, setLoadedVideos] = useState<{ [key: string]: boolean }>({});
  const [visibleCards, setVisibleCards] = useState<{ [key: string]: boolean }>({});
  const videoRefs = useRef<{ [key: string]: HTMLVideoElement | null }>({});
  const cardRefs = useRef<{ [key: string]: HTMLDivElement | null }>({});
  const { toast } = useToast();
  const { user } = useAuth();

  // Function to get dynamic images for destinations
  const fetchDynamicImage = async (destination: string) => {
    if (dynamicImages[destination] || imagesLoading[destination]) {
      return; // Already have image or currently loading
    }

    setImagesLoading(prev => ({ ...prev, [destination]: true }));

    try {
      // Create descriptive search terms for better image quality
      const searchTerms = [
        `${destination} travel destination beautiful`,
        `${destination} tourism landmark`,
        `${destination} city view architecture`,
        `${destination} scenic travel photography`
      ];
      
      const randomSearchTerm = searchTerms[Math.floor(Math.random() * searchTerms.length)];
      
      const response = await fetch('/api/stock-images', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          description: randomSearchTerm,
          limit: 5, // Get multiple images for gallery
          orientation: 'horizontal'
        }),
      });

      if (response.ok) {
        const data = await response.json();
        if (data.images && data.images.length > 0) {
          setDynamicImages(prev => ({
            ...prev,
            [destination]: data.images[0].urls.regular || data.images[0].urls.full
          }));
        }
      }
    } catch (error: any) {
      console.error(`Failed to fetch dynamic image for ${destination}:`, {
        destination,
        message: error?.message || 'Unknown error',
        status: error?.status || 'No status'
      });
      // Keep fallback image from API
    } finally {
      setImagesLoading(prev => ({ ...prev, [destination]: false }));
    }
  };

  // Function to validate video URL
  const validateVideoUrl = async (url: string): Promise<boolean> => {
    try {
      const response = await fetch(url, { method: 'HEAD' });
      return response.ok && response.headers.get('content-type')?.startsWith('video/');
    } catch {
      return false;
    }
  };

  // Function to get destination videos with fallback
  const getDestinationVideo = (destination: string): string | null => {
    // For now, disable videos to prevent errors
    // In production, you would:
    // 1. Use a proper video CDN service
    // 2. Store video URLs in your database
    // 3. Validate video availability before displaying
    // 4. Provide proper fallback handling
    
    // Temporarily disabled to fix the "no supported sources" error
    return null;
    
    /* 
    // Example of how to implement when you have proper video sources:
    const videoMap: { [key: string]: string } = {
      'Paris': 'https://your-cdn.com/videos/paris.mp4',
      'Tokyo': 'https://your-cdn.com/videos/tokyo.mp4',
      'New York': 'https://your-cdn.com/videos/newyork.mp4',
      // ... other destinations
    };
    
    return videoMap[destination] || null;
    */
  };

  // Video control functions
  const toggleVideoPlay = (destination: string) => {
    const video = videoRefs.current[destination];
    if (video) {
      if (playingVideos[destination]) {
        video.pause();
      } else {
        video.play();
      }
      setPlayingVideos(prev => ({ ...prev, [destination]: !prev[destination] }));
    }
  };

  const toggleVideoMute = (destination: string) => {
    const video = videoRefs.current[destination];
    if (video) {
      video.muted = !video.muted;
      setMutedVideos(prev => ({ ...prev, [destination]: !prev[destination] }));
    }
  };

  const openVideoModal = (destination: string) => {
    const videoUrl = getDestinationVideo(destination);
    if (videoUrl) {
      setVideoModal({
        isOpen: true,
        videoData: {
          title: destination,
          src: videoUrl,
          index: 0
        }
      });
    } else {
      toast({
        title: 'Video Not Available',
        description: 'No video is available for this destination.',
        variant: 'default',
      });
    }
  };

  const openImageGallery = (destination: string, images: string[]) => {
    setImageGallery({
      isOpen: true,
      images: images,
      currentIndex: 0
    });
  };

  // Intersection Observer for lazy loading
  const observerCallback = useCallback((entries: IntersectionObserverEntry[]) => {
    entries.forEach((entry) => {
      if (entry.isIntersecting) {
        const destination = entry.target.getAttribute('data-destination');
        if (destination && !visibleCards[destination]) {
          setVisibleCards(prev => ({ ...prev, [destination]: true }));
          // Load video when card becomes visible
          if (!loadedVideos[destination]) {
            setLoadedVideos(prev => ({ ...prev, [destination]: true }));
          }
        }
      }
    });
  }, [loadedVideos, visibleCards]);

  // Memoized video URL to prevent unnecessary re-renders
  const memoizedVideoUrls = useMemo(() => {
    const urls: { [key: string]: string | null } = {};
    inspirations.forEach(inspiration => {
      urls[inspiration.destination] = getDestinationVideo(inspiration.destination);
    });
    return urls;
  }, [inspirations]);

  // Optimized video loading function
  const loadVideoForDestination = useCallback((destination: string) => {
    if (loadedVideos[destination] || !visibleCards[destination]) {
      return;
    }
    
    const video = videoRefs.current[destination];
    const videoUrl = memoizedVideoUrls[destination];
    
    if (video && !video.src && videoUrl) {
      video.src = videoUrl;
      video.load();
    }
  }, [loadedVideos, visibleCards, memoizedVideoUrls]);

  // Fetch user preferences using react-query
  const { data: preferences, isLoading: isPreferencesLoading, isError: isPreferencesError } = useQuery<UserPreferences>({
    queryKey: ['/api/preferences', user?.id],
    queryFn: async () => {
      if (!user?.id) {
        throw new Error('User ID is required');
      }
      const response = await axios.get<UserPreferences>(`/api/preferences?userId=${user.id}`);
      console.log('GET /api/preferences response:', response.data);
      return response.data;
    },
    enabled: !!user?.id,
  });

  // Handle preferences error
  if (isPreferencesError && user?.id) {
    toast({
      title: 'Error',
      description: 'Failed to fetch user preferences. Using default inspiration settings.',
      variant: 'destructive',
    });
  }

  // Define travel categories with labels and emojis
  const categories: { value: CategoryType; label: string; emoji: string }[] = [
    { value: 'beach', label: 'Beach', emoji: '🏖️' },
    { value: 'mountain', label: 'Mountain', emoji: '⛰️' },
    { value: 'city', label: 'City', emoji: '🏙️' },
    { value: 'culture', label: 'Culture', emoji: '🏛️' },
    { value: 'adventure', label: 'Adventure', emoji: '🧗' },
    { value: 'food', label: 'Food', emoji: '🍲' },
    { value: 'wellness', label: 'Wellness', emoji: '🧘' },
    { value: 'nature', label: 'Nature', emoji: '🌳' },
    { value: 'history', label: 'History', emoji: '🏺' },
    { value: 'luxury', label: 'Luxury', emoji: '✨' },
  ];

  // Generate random trip inspirations
  const generateRandomTrip = async (category?: CategoryType) => {
    setIsLoading(true);
    setInspirations([]);
    setExpandedCards({});

    // Prepare query parameters  
    const params: any = {};

    try {

      // If a category is provided, use it
      if (category) {
        params.category = category;
      } else {
        // Check if preferences are valid and usable
        if (
          preferences &&
          !isPreferencesError &&
          preferences.travelStyle?.length > 0 &&
          preferences.interests?.length > 0
        ) {
          params.budget = preferences.budget;
          params.travelStyle = preferences.travelStyle.join(',');
          params.interests = preferences.interests.join(',');
          params.preferredClass = preferences.preferredClass;
          params.climatePreference = preferences.climatePreference;
          params.tripDurationPreference = preferences.tripDurationPreference;
          toast({
            title: 'Personalized Suggestions',
            description: 'Trip inspirations tailored to your preferences!',
            variant: 'default',
          });
        } else {
          // No valid preferences or category, select a random category
          const randomCategory = categories[Math.floor(Math.random() * categories.length)].value;
          params.category = randomCategory;
          toast({
            title: 'Random Category Selected',
            description: `No preferences found. Generating inspirations for ${randomCategory} destinations.`,
            variant: 'default',
          });
        }
      }

      // Call trip inspiration API
      const response = await axios.get<TripInspiration[]>('/api/trip-inspiration/random', { params });
      setInspirations(response.data);

      // Fetch dynamic images for each destination
      response.data.forEach((inspiration) => {
        console.log('Trip inspiration generated:', inspiration.destination);
        fetchDynamicImage(inspiration.destination);
      });
    } catch (error: any) {
      const errorDetails = {
        message: error?.message || 'Unknown error',
        response: error?.response?.data || 'No response data',
        status: error?.response?.status || 'No status',
        params: params,
      };
      console.error('Error generating trip inspirations:', errorDetails);
      toast({
        title: 'Error',
        description: 'Failed to generate trip inspirations. Please try again.',
        variant: 'destructive',
      });
    } finally {
      setIsLoading(false);
    }
  };

  // Toggle card expansion state
  const toggleCardExpansion = (destination: string) => {
    setExpandedCards((prev) => ({
      ...prev,
      [destination]: !prev[destination],
    }));
  };

  // Combine loading states for preferences and inspirations
  const isAnyLoading = isLoading || isPreferencesLoading;

  // Set up intersection observer for lazy loading
  useEffect(() => {
    if (inspirations.length === 0) return;

    const observer = new IntersectionObserver(observerCallback, {
      root: null,
      rootMargin: '50px',
      threshold: 0.1
    });

    // Observe all card elements
    Object.values(cardRefs.current).forEach(card => {
      if (card) {
        observer.observe(card);
      }
    });

    return () => {
      observer.disconnect();
    };
  }, [inspirations.length, observerCallback]);

  // Load videos when cards become visible
  useEffect(() => {
    Object.keys(visibleCards).forEach(destination => {
      if (visibleCards[destination] && loadedVideos[destination]) {
        loadVideoForDestination(destination);
      }
    });
  }, [visibleCards, loadedVideos, loadVideoForDestination]);

  return (
    <div className="w-full max-w-7xl mx-auto px-4 py-8">
      {/* Header */}
      <div className="flex justify-between items-center mb-8">
        <div className="text-center flex-1">
          <h2 className="text-3xl font-bold mb-2 flex items-center justify-center">
            <Sparkles className="h-6 w-6 mr-2 text-yellow-500" />
            One-Click Trip Inspiration
            <Sparkles className="h-6 w-6 ml-2 text-yellow-500" />
          </h2>
          <p className="text-muted-foreground">
            Discover your next adventure with a single click or refine by category
          </p>
        </div>
        {inspirations.length > 0 && (
          <div className="flex gap-2">
            <Button
              variant="outline"
              onClick={() => {
                setInspirations([]);
                setExpandedCards({});
              }}
            >
              Clear
            </Button>
            <Button onClick={() => generateRandomTrip(selectedCategory || undefined)} disabled={isAnyLoading}>
              Generate More
            </Button>
          </div>
        )}
      </div>

      {/* Category Buttons */}
      <div className="flex flex-wrap justify-center gap-2 mb-8">
        {categories.map((category) => (
          <Button
            key={category.value}
            variant={selectedCategory === category.value ? 'default' : 'outline'}
            className="flex items-center gap-1"
            onClick={() => {
              setSelectedCategory(category.value);
              generateRandomTrip(category.value);
            }}
            disabled={isAnyLoading}
          >
            <span>{category.emoji}</span>
            <span>{category.label}</span>
          </Button>
        ))}
      </div>

      {/* Surprise Me Button */}
      <div className="flex justify-center mb-8">
        <Button
          size="lg"
          onClick={() => {
            window.open('https://www.bing.com/videos/search?q=world+wide+tourist+places+to+visit+inspiration+website&FORM=HDRSC4', '_blank');
          }}
          disabled={isAnyLoading}
          className="relative overflow-hidden group"
        >
          <span className="relative z-10">
            {isAnyLoading ? 'Generating Inspirations...' : 'Surprise Me!'}
          </span>
          <span className="absolute inset-0 bg-gradient-to-r from-indigo-500 via-purple-500 to-pink-500 opacity-0 group-hover:opacity-100 transition-opacity"></span>
        </Button>
      </div>

      {/* Loading State */}
      {isAnyLoading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {[...Array(3)].map((_, index) => (
            <Card key={index} className="w-full">
              <CardHeader>
                <Skeleton className="h-8 w-[250px] mb-2" />
                <Skeleton className="h-4 w-full" />
                <Skeleton className="h-4 w-3/4" />
              </CardHeader>
              <CardContent>
                <Skeleton className="h-[200px] w-full mb-4" />
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <Skeleton className="h-6 w-[100px] mb-2" />
                    <Skeleton className="h-4 w-full mb-2" />
                    <Skeleton className="h-4 w-full mb-2" />
                    <Skeleton className="h-4 w-3/4" />
                  </div>
                  <div>
                    <Skeleton className="h-6 w-[100px] mb-2" />
                    <Skeleton className="h-4 w-full mb-2" />
                    <Skeleton className="h-4 w-full mb-2" />
                    <Skeleton className="h-4 w-3/4" />
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      ) : inspirations.length > 0 ? (
        /* Inspirations Grid */
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {inspirations.map((inspiration) => (
            <Card key={inspiration.destination} className="w-full flex flex-col group">
              {/* Media Header with Video and Image Support */}
              <div 
                ref={(el) => {
                  if (el) {
                    cardRefs.current[inspiration.destination] = el;
                  }
                }}
                data-destination={inspiration.destination}
                className="relative h-[300px] overflow-hidden rounded-t-lg"
              >
                {/* Video Background - Lazy Loaded */}
                {visibleCards[inspiration.destination] && memoizedVideoUrls[inspiration.destination] && (
                  <video
                    ref={(el) => {
                      if (el && !videoRefs.current[inspiration.destination]) {
                        videoRefs.current[inspiration.destination] = el;
                        el.muted = true; // Start muted
                        // Only set muted state if not already set
                        if (!mutedVideos[inspiration.destination]) {
                          setMutedVideos(prev => ({ ...prev, [inspiration.destination]: true }));
                        }
                        // Load video source when element is ready
                        if (loadedVideos[inspiration.destination] && memoizedVideoUrls[inspiration.destination]) {
                          el.src = memoizedVideoUrls[inspiration.destination]!;
                          el.load();
                        }
                      }
                    }}
                    className="w-full h-full object-cover opacity-0 group-hover:opacity-100 transition-opacity duration-500"
                    loop
                    playsInline
                    preload="none"
                    onLoadedData={(e) => {
                      // Auto-play on hover
                      const video = e.currentTarget;
                      video.currentTime = 0;
                    }}
                    onError={(e) => {
                      console.error('Video failed to load:', {
                        destination: inspiration.destination,
                        videoSrc: e.currentTarget.src || 'no source',
                        error: e.type || 'unknown error'
                      });
                      // Hide video on error, show image instead
                      e.currentTarget.style.display = 'none';
                      // Remove from loaded videos to prevent further attempts
                      setLoadedVideos(prev => ({ ...prev, [inspiration.destination]: false }));
                    }}
                    onLoadStart={() => {
                      console.log('Video loading started for:', inspiration.destination);
                    }}
                  />
                )}
                
                {/* Image Fallback/Background */}
                {imagesLoading[inspiration.destination] ? (
                  <div className="absolute inset-0 w-full h-full bg-gradient-to-br from-primary/20 to-secondary/20 flex items-center justify-center">
                    <div className="text-center">
                      <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary mx-auto mb-2"></div>
                      <p className="text-sm text-muted-foreground">Loading media...</p>
                    </div>
                  </div>
                ) : (
                  <img
                    src={dynamicImages[inspiration.destination] || inspiration.imageUrl}
                    alt={`${inspiration.destination} travel destination`}
                    className="absolute inset-0 w-full h-full object-cover group-hover:scale-105 transform transition-transform duration-700"
                    loading="lazy"
                    decoding="async"
                    onError={(e) => {
                      // Fallback to original image if dynamic image fails
                      if (e.currentTarget.src !== inspiration.imageUrl) {
                        e.currentTarget.src = inspiration.imageUrl;
                      }
                    }}
                  />
                )}

                {/* Media Controls Overlay - Only show when video is available */}
                {memoizedVideoUrls[inspiration.destination] && (
                  <div className="absolute top-4 right-4 flex gap-2 opacity-0 group-hover:opacity-100 transition-opacity duration-300">
                    <Button
                      size="sm"
                      variant="secondary"
                      className="h-8 w-8 p-0 bg-black/50 hover:bg-black/70 text-white"
                      onClick={() => toggleVideoPlay(inspiration.destination)}
                    >
                      {playingVideos[inspiration.destination] ? (
                        <Pause className="h-4 w-4" />
                      ) : (
                        <Play className="h-4 w-4" />
                      )}
                    </Button>
                    <Button
                      size="sm"
                      variant="secondary"
                      className="h-8 w-8 p-0 bg-black/50 hover:bg-black/70 text-white"
                      onClick={() => toggleVideoMute(inspiration.destination)}
                    >
                      {mutedVideos[inspiration.destination] ? (
                        <VolumeX className="h-4 w-4" />
                      ) : (
                        <Volume2 className="h-4 w-4" />
                      )}
                    </Button>
                    <Button
                      size="sm"
                      variant="secondary"
                      className="h-8 w-8 p-0 bg-black/50 hover:bg-black/70 text-white"
                      onClick={() => openVideoModal(inspiration.destination)}
                    >
                      <Maximize2 className="h-4 w-4" />
                    </Button>
                  </div>
                )}

                {/* Image Gallery Button */}
                <div className="absolute top-4 left-4 opacity-0 group-hover:opacity-100 transition-opacity duration-300">
                  <Button
                    size="sm"
                    variant="secondary"
                    className="h-8 w-8 p-0 bg-black/50 hover:bg-black/70 text-white"
                    onClick={() => {
                      const images = [
                        dynamicImages[inspiration.destination] || inspiration.imageUrl,
                        inspiration.imageUrl
                      ].filter(Boolean);
                      openImageGallery(inspiration.destination, images);
                    }}
                  >
                    <ImageIcon className="h-4 w-4" />
                  </Button>
                </div>

                {/* Destination Title Overlay */}
                <div className="absolute bottom-0 left-0 right-0 bg-gradient-to-t from-black/80 to-transparent p-4">
                  <h3 className="text-2xl font-bold text-white">{inspiration.destination}</h3>
                  <div className="flex items-center gap-2 mt-1">
                    {dynamicImages[inspiration.destination] && (
                      <span className="text-xs bg-green-500/20 text-green-200 px-2 py-1 rounded-full">
                        ✨ Dynamic Image
                      </span>
                    )}
                    {memoizedVideoUrls[inspiration.destination] && (
                      <span className="text-xs bg-blue-500/20 text-blue-200 px-2 py-1 rounded-full flex items-center gap-1">
                        <Video className="h-3 w-3" />
                        Video Available
                      </span>
                    )}
                  </div>
                </div>
              </div>
              <CardHeader className="flex-1">
                <CardDescription className="text-lg">{inspiration.description}</CardDescription>
              </CardHeader>
              {expandedCards[inspiration.destination] && (
                <>
                  <CardContent className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <div>
                      <h4 className="font-semibold text-lg mb-2">Activities</h4>
                      <ul className="space-y-2">
                        {inspiration.activities.map((activity, idx) => (
                          <li key={idx} className="flex items-center gap-2">
                            <span className="text-base leading-tight">•</span>
                            <span className="text-base">{activity}</span>
                          </li>
                        ))}
                      </ul>

                      <h4 className="font-semibold text-lg mt-4 mb-2">Budget</h4>
                      <div className="space-y-1">
                        <p>
                          <span className="font-medium">Range:</span> {inspiration.budget.currency}{' '}
                          {inspiration.budget.range.min.toLocaleString()} -{' '}
                          {inspiration.budget.range.max.toLocaleString()}
                        </p>
                        <p>
                          <span className="font-medium">Per Day:</span> ~{inspiration.budget.currency}{' '}
                          {inspiration.budget.perDay.toLocaleString()}
                        </p>
                      </div>

                      <h4 className="font-semibold text-lg mt-4 mb-2">Best Time to Visit</h4>
                      <div className="flex flex-wrap gap-2">
                        {inspiration.bestTimeToVisit.map((time, idx) => (
                          <Badge key={idx} variant="outline">
                            {time}
                          </Badge>
                        ))}
                      </div>
                    </div>

                    <div>
                      <h4 className="font-semibold text-lg mb-2">Accommodations</h4>
                      <ul className="space-y-2">
                        {inspiration.accommodationSuggestions.map((accommodation, idx) => (
                          <li key={idx} className="flex items-center gap-2">
                            <span className="text-base leading-tight">•</span>
                            <span className="text-base">{accommodation}</span>
                          </li>
                        ))}
                      </ul>

                      <h4 className="font-semibold text-lg mt-4 mb-2">Local Cuisine</h4>
                      <ul className="space-y-2">
                        {inspiration.localCuisine.map((cuisine, idx) => (
                          <li key={idx} className="flex items-center gap-2">
                            <span className="text-base leading-tight">•</span>
                            <span className="text-base">{cuisine}</span>
                          </li>
                        ))}
                      </ul>

                      <h4 className="font-semibold text-lg mt-4 mb-2">Cultural Tips</h4>
                      <ul className="space-y-2">
                        {inspiration.culturalTips.map((tip, idx) => (
                          <li key={idx} className="flex items-center gap-2">
                            <span className="text-base leading-tight">•</span>
                            <span className="text-base">{tip}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  </CardContent>
                  <Separator />
                </>
              )}
              <CardFooter className="pt-4">
                <Button
                  variant="ghost"
                  onClick={() => toggleCardExpansion(inspiration.destination)}
                  className="w-full flex items-center justify-center gap-2"
                >
                  {expandedCards[inspiration.destination] ? (
                    <>
                      <ChevronUp className="h-4 w-4" /> Collapse
                    </>
                  ) : (
                    <>
                      <ChevronDown className="h-4 w-4" /> Expand
                    </>
                  )}
                </Button>
              </CardFooter>
            </Card>
          ))}
        </div>
      ) : null}

      {/* Video Player Modal */}
      <VideoPlayerModal
        isOpen={videoModal.isOpen}
        onClose={() => setVideoModal({ isOpen: false, videoData: null })}
        videoData={videoModal.videoData}
      />

      {/* Image Gallery Modal */}
      {imageGallery.isOpen && (
        <div className="fixed inset-0 bg-black/90 z-50 flex items-center justify-center p-4">
          <div className="relative max-w-4xl max-h-full w-full">
            <Button
              variant="ghost"
              size="sm"
              className="absolute top-4 right-4 z-10 bg-black/50 hover:bg-black/70 text-white"
              onClick={() => setImageGallery({ isOpen: false, images: [], currentIndex: 0 })}
            >
              ✕
            </Button>
            
            <div className="relative">
              <img
                src={imageGallery.images[imageGallery.currentIndex]}
                alt="Gallery image"
                className="w-full h-auto max-h-[80vh] object-contain rounded-lg"
                loading="eager"
                decoding="async"
              />
              
              {imageGallery.images.length > 1 && (
                <>
                  <Button
                    variant="ghost"
                    size="sm"
                    className="absolute left-4 top-1/2 -translate-y-1/2 bg-black/50 hover:bg-black/70 text-white"
                    onClick={() => setImageGallery(prev => ({
                      ...prev,
                      currentIndex: prev.currentIndex > 0 ? prev.currentIndex - 1 : prev.images.length - 1
                    }))}
                  >
                    ‹
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    className="absolute right-4 top-1/2 -translate-y-1/2 bg-black/50 hover:bg-black/70 text-white"
                    onClick={() => setImageGallery(prev => ({
                      ...prev,
                      currentIndex: prev.currentIndex < prev.images.length - 1 ? prev.currentIndex + 1 : 0
                    }))}
                  >
                    ›
                  </Button>
                </>
              )}
            </div>
            
            {imageGallery.images.length > 1 && (
              <div className="flex justify-center mt-4 gap-2">
                {imageGallery.images.map((_, index) => (
                  <button
                    key={index}
                    className={`w-2 h-2 rounded-full transition-colors ${
                      index === imageGallery.currentIndex ? 'bg-white' : 'bg-white/50'
                    }`}
                    onClick={() => setImageGallery(prev => ({ ...prev, currentIndex: index }))}
                  />
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export default TripInspirationGenerator;