import React, { useState, useEffect } from 'react';
import { TripPlan, DayPlan, Activity, EmotionalWeather } from '@/shared/schema';
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Separator } from '@/components/ui/separator';
import { ScrollArea } from '@/components/ui/scroll-area';
import { MapPin, Calendar, Clock, Sun, Cloud, CloudRain, CloudLightning, Banknote, Info, ImageOff, Lightbulb, Loader2, Sparkles, TrendingUp, DollarSign, Heart, Star, Timer, Ticket, AlertCircle, ExternalLink, Phone, Globe, Download, FileText, Image as ImageIcon, Eye, EyeOff, ChevronUp, ChevronDown, Navigation } from 'lucide-react';
import { formatCurrency } from "@/lib/utils";
import { EmotionalWeatherView } from '@/components/ui/emotional-weather';
import { useToast } from '@/hooks/use-toast';
import jsPDF from 'jspdf';
import { isBusinessMeeting, isBusinessTrip } from '@/lib/business-meeting-utils';
import '@/styles/smooth-scroll.css';

interface TripPlanViewProps {
  plan: TripPlan;
  onBookActivity?: (activity: Activity) => void;
  onExportPlan?: () => void;
}

interface PlaceImage {
  url: string;
  alt: string;
}

// Hook to fetch images for places
function usePlaceImages(activities: any[], shouldFetch: boolean) {
  const [images, setImages] = useState<{ [key: string]: PlaceImage }>({});
  const [loadingImages, setLoadingImages] = useState<{ [key: string]: boolean }>({});

  const fetchImageForPlace = async (placeName: string, location: string) => {
    if (!shouldFetch) return;
    
    const cacheKey = `${placeName}-${location}`;
    
    if (images[cacheKey] || loadingImages[cacheKey]) {
      return;
    }

    setLoadingImages(prev => ({ ...prev, [cacheKey]: true }));

    try {
      const searchQuery = `${placeName} ${location} travel destination`;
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
          setImages(prev => ({
            ...prev,
            [cacheKey]: {
              url: data.images[0].urls?.regular || data.images[0].url,
              alt: data.images[0].alt_description || `Image of ${placeName} in ${location}`
            }
          }));
        }
      }
    } catch (error) {
      console.log('Error fetching image for', placeName, ':', error);
    } finally {
      setLoadingImages(prev => ({ ...prev, [cacheKey]: false }));
    }
  };

  useEffect(() => {
    if (!shouldFetch) return;
    
    activities.forEach(activity => {
      const placeName = activity.activity || activity.name || activity.title;
      const location = activity.location;
      if (placeName && location) {
        fetchImageForPlace(placeName, location);
      }
    });
  }, [activities, shouldFetch]);

  return { images, loadingImages };
}

export function TripPlanView({ plan, onBookActivity, onExportPlan }: TripPlanViewProps) {
  const [showImages, setShowImages] = useState(false); // Disabled by default for authenticity
  const [activeDay, setActiveDay] = useState(0);
  const { toast } = useToast();
  
  if (!plan || (!plan.days && !plan.itinerary)) {
    return (
      <Card className="w-full">
        <CardContent className="p-6">
          <div className="text-center text-muted-foreground">
            No trip plan available
          </div>
        </CardContent>
      </Card>
    );
  }

  const { destination, startDate, endDate, duration } = plan;
  // Handle both frontend (days) and backend (itinerary) structures  
  const daysList = plan.days || plan.itinerary;
  
  // Get all activities for image fetching (always call hook but control fetching behavior)
  const allActivities = daysList?.flatMap((day: any) => day.activities || []) || [];
  const { images, loadingImages } = usePlaceImages(allActivities, showImages);
  
  // Format dates for display
  const formattedStartDate = new Date(startDate).toLocaleDateString('en-US', { 
    weekday: 'short', 
    month: 'short', 
    day: 'numeric' 
  });
  
  const formattedEndDate = new Date(endDate).toLocaleDateString('en-US', { 
    weekday: 'short', 
    month: 'short', 
    day: 'numeric' 
  });

  // Helper to get activity type badge styling
  const getActivityTypeStyle = (category: string) => {
    const categoryLower = category?.toLowerCase() || '';
    if (categoryLower.includes('food') || categoryLower.includes('dining')) return 'bg-orange-100 text-orange-800 border-orange-200';
    if (categoryLower.includes('attraction') || categoryLower.includes('sightseeing')) return 'bg-purple-100 text-purple-800 border-purple-200';
    if (categoryLower.includes('tour') || categoryLower.includes('experience')) return 'bg-blue-100 text-blue-800 border-blue-200';
    if (categoryLower.includes('relax') || categoryLower.includes('leisure')) return 'bg-green-100 text-green-800 border-green-200';
    if (categoryLower.includes('outdoor') || categoryLower.includes('nature')) return 'bg-emerald-100 text-emerald-800 border-emerald-200';
    if (categoryLower.includes('transport')) return 'bg-gray-100 text-gray-800 border-gray-200';
    if (categoryLower.includes('cultural')) return 'bg-indigo-100 text-indigo-800 border-indigo-200';
    return 'bg-sky-100 text-sky-800 border-sky-200';
  };

  // Helper to get icon for activity category
  const getCategoryIcon = (category: string) => {
    const categoryLower = category?.toLowerCase() || '';
    if (categoryLower.includes('food') || categoryLower.includes('dining')) return '🍽️';
    if (categoryLower.includes('attraction') || categoryLower.includes('sightseeing')) return '🏛️';
    if (categoryLower.includes('tour') || categoryLower.includes('experience')) return '🎭';
    if (categoryLower.includes('relax') || categoryLower.includes('leisure')) return '🌿';
    if (categoryLower.includes('outdoor') || categoryLower.includes('nature')) return '🌲';
    if (categoryLower.includes('transport')) return '🚗';
    if (categoryLower.includes('cultural')) return '🎨';
    return '📍';
  };


  // Enhanced PDF export with images - Always in English
  const exportToPDF = async () => {
    try {
      const pdf = new jsPDF();
      const pageWidth = pdf.internal.pageSize.getWidth();
      const margin = 25; // Increased margin for better presentation
      const rightMargin = 25;
      const topMargin = 30;
      const bottomMargin = 30;
      let yPosition = topMargin;

      // Helper to add images to PDF
      const addImageToPDF = async (imageUrl: string, x: number, y: number, width: number, height: number) => {
        try {
          // Convert image URL to base64 for PDF
          const canvas = document.createElement('canvas');
          const ctx = canvas.getContext('2d');
          const img = new Image();
          img.crossOrigin = 'anonymous';
          
          return new Promise((resolve) => {
            img.onload = () => {
              canvas.width = width * 2;
              canvas.height = height * 2;
              ctx?.drawImage(img, 0, 0, canvas.width, canvas.height);
              const dataUrl = canvas.toDataURL('image/jpeg', 0.8);
              pdf.addImage(dataUrl, 'JPEG', x, y, width, height);
              resolve(dataUrl);
            };
            img.onerror = () => resolve(null);
            img.src = imageUrl;
          });
        } catch (error) {
          console.log('Error adding image to PDF:', error);
        }
      };

      // Detect if this is a business trip using centralized utility
      const businessTrip = isBusinessTrip(daysList || []);

      // Title with trip type indicator (English only)
      pdf.setFontSize(22);
      pdf.setFont('helvetica', 'bold');
      const titleText = businessTrip 
        ? `✈️ ${destination} Business Trip Itinerary`
        : `✈️ ${destination} Travel Itinerary`;
      pdf.text(titleText, margin, yPosition);
      yPosition += 15;

      // Trip type and details (English only)
      pdf.setFontSize(12);
      pdf.setFont('helvetica', 'normal');
      if (businessTrip) {
        pdf.text(`📋 Trip Type: Business Travel`, margin, yPosition);
        yPosition += 8;
      }
      pdf.text(`📅 Dates: ${formattedStartDate} - ${formattedEndDate} (${duration} days)`, margin, yPosition);
      yPosition += 20;

      // Add days with images
      for (const [dayIndex, day] of (daysList || []).entries()) {
        if (yPosition > 250) {
          pdf.addPage();
          yPosition = margin;
        }

        // Day header (English only)
        pdf.setFontSize(16);
        pdf.setFont('helvetica', 'bold');
        const dayTheme = businessTrip 
          ? `Day ${dayIndex + 1}: Business Schedule`
          : `Day ${dayIndex + 1}: ${day.theme || 'Exploring'}`;
        pdf.text(dayTheme, margin, yPosition);
        yPosition += 15;

        // Sort activities for business trips - meetings first using centralized helper
        const sortedActivities = businessTrip 
          ? [...(day.activities || [])].sort((a, b) => {
              const aIsMeeting = isBusinessMeeting(a);
              const bIsMeeting = isBusinessMeeting(b);
              if (aIsMeeting && !bIsMeeting) return -1;
              if (!aIsMeeting && bIsMeeting) return 1;
              return 0;
            })
          : day.activities || [];

        // Activities with enhanced business meeting details
        for (const activity of sortedActivities) {
          if (yPosition > 220) {
            pdf.addPage();
            yPosition = topMargin;
          }

          const placeName = activity.activity || activity.name || activity.title;
          const location = activity.location;
          const imageKey = `${placeName}-${location}`;
          
          // Check if this is a business meeting using centralized helper
          const isMeeting = isBusinessMeeting(activity);
          
          // Enhanced business meeting details for PDF (English only)
          if (isMeeting) {
            // Special formatting for business meetings
            pdf.setFontSize(14);
            pdf.setFont('helvetica', 'bold');
            pdf.text(`🤝 ${placeName}`, margin, yPosition);
            yPosition += 10;
            
            pdf.setFontSize(11);
            pdf.setFont('helvetica', 'normal');
            pdf.text(`📍 Venue: ${location}`, margin, yPosition);
            yPosition += 8;
            
            // Add meeting time if available
            if (activity.startTime && activity.endTime) {
              pdf.text(`🕐 Time: ${activity.startTime} - ${activity.endTime}`, margin, yPosition);
              yPosition += 8;
            }
            
            // Add meeting description/purpose
            if (activity.description) {
              pdf.setFont('helvetica', 'italic');
              const desc = activity.description.length > 150 
                ? activity.description.substring(0, 150) + '...'
                : activity.description;
              const wrappedDesc = pdf.splitTextToSize(desc, pageWidth - margin - rightMargin);
              pdf.text(wrappedDesc, margin, yPosition);
              yPosition += wrappedDesc.length * 6;
            }
            
            // Add priority indicator if this is high priority
            if (activity.priority === 'high') {
              pdf.setFont('helvetica', 'bold');
              pdf.setTextColor(200, 0, 0); // Red text
              pdf.text(`⚠️ HIGH PRIORITY MEETING`, margin, yPosition);
              pdf.setTextColor(0, 0, 0); // Reset to black
              yPosition += 8;
            }
            
            yPosition += 15;
          } else {
            // Regular activity formatting
            if (images[imageKey]) {
              await addImageToPDF(images[imageKey].url, margin, yPosition, 80, 45);
              
              // Activity details next to image
              pdf.setFontSize(12);
              pdf.setFont('helvetica', 'bold');
              pdf.text(placeName, margin + 90, yPosition + 10);
              
              pdf.setFontSize(10);
              pdf.setFont('helvetica', 'normal');
              pdf.text(`📍 ${location}`, margin + 90, yPosition + 20);
              
              if (activity.description) {
                const desc = activity.description.substring(0, 100) + '...';
                pdf.text(desc, margin + 90, yPosition + 30, { maxWidth: 90 });
              }
              
              yPosition += 55;
            } else {
              // Activity without image
              pdf.setFontSize(12);
              pdf.setFont('helvetica', 'bold');
              pdf.text(`🗺️ ${placeName}`, margin, yPosition);
              yPosition += 8;
              
              pdf.setFontSize(10);
              pdf.setFont('helvetica', 'normal');
              pdf.text(`📍 ${location}`, margin, yPosition);
              yPosition += 15;
            }
          }
        }
        yPosition += 10;
      }

      // Save PDF with appropriate filename (English only)
      const filename = businessTrip 
        ? `${destination}_Business_Trip_Itinerary.pdf`
        : `${destination}_Travel_Itinerary.pdf`;
      pdf.save(filename);
      
      toast({
        title: "PDF Export Complete",
        description: "Your travel itinerary with images has been downloaded!",
      });
    } catch (error) {
      console.error('Error exporting PDF:', error);
      toast({
        title: "Export Error",
        description: "Failed to export PDF. Please try again.",
        variant: "destructive",
      });
    }
  };

  // ChatGPT export function
  const exportToChatGPT = () => {
    const activities = daysList?.flatMap((day: any, dayIndex: number) => 
      (day.activities || []).map((activity: any) => {
        const placeName = activity.activity || activity.name || activity.title;
        const location = activity.location;
        const imageKey = `${placeName}-${location}`;
        const imageUrl = images[imageKey]?.url;
        
        return `**Day ${dayIndex + 1}**: ${placeName}
📍 Location: ${location}
${activity.description ? `ℹ️ Description: ${activity.description}` : ''}
${activity.startTime ? `🕐 Time: ${activity.startTime}` : ''}
${activity.cost ? `💰 Cost: ${activity.cost}` : ''}
${imageUrl ? `🖼️ Image: ${imageUrl}` : ''}
---`;
      })
    ).join('\n\n') || '';

    const chatGPTText = `# 🗺️ ${destination} Travel Itinerary

**📅 Trip Dates:** ${formattedStartDate} - ${formattedEndDate}
**⏱️ Duration:** ${duration} days

## 📋 Daily Activities

${activities}

## 📝 Additional Notes
${plan.notes ? plan.notes.map((note: string) => `• ${note}`).join('\n') : 'No additional notes'}

---
*Generated by AI Travel Assistant*

This itinerary includes real images of destinations and detailed information for each activity. You can use this format to discuss travel plans, get recommendations, or make modifications to your trip!`;

    // Copy to clipboard
    navigator.clipboard.writeText(chatGPTText).then(() => {
      toast({
        title: "Copied to Clipboard!",
        description: "Your travel itinerary with images is ready to paste into ChatGPT!",
      });
    }).catch(() => {
      toast({
        title: "Copy Failed",
        description: "Please manually copy the text from the modal.",
        variant: "destructive",
      });
    });

    // Also show in a modal or download as text file
    const blob = new Blob([chatGPTText], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${destination}_ChatGPT_Export.txt`;
    a.click();
    URL.revokeObjectURL(url);
  };

  // Function to share trip plan on WhatsApp
  const shareOnWhatsApp = () => {
    const activitiesSummary = daysList
      ?.flatMap((day: any) => day.activities || [])
      .map((activity: any) => `• ${activity.activity || activity.name || activity.title} at ${activity.location}`)
      .join('\n') || '';
    
    const text = `Check out my trip plan to ${destination} from ${formattedStartDate} to ${formattedEndDate}\n\n${activitiesSummary}\n\nI created it with AI Trip Planner!`;
    const encodedText = encodeURIComponent(text);
    const whatsappUrl = `https://api.whatsapp.com/send?text=${encodedText}`;
    window.open(whatsappUrl, '_blank', 'noopener,noreferrer');
  };

  // Scroll to specific day
  const scrollToDay = (dayIndex: number) => {
    setActiveDay(dayIndex);
    const dayElement = document.getElementById(`day-${dayIndex}`);
    if (dayElement) {
      dayElement.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  // Navigate between days
  const navigateToNextDay = () => {
    if (activeDay < (daysList?.length || 1) - 1) {
      scrollToDay(activeDay + 1);
    }
  };

  const navigateToPrevDay = () => {
    if (activeDay > 0) {
      scrollToDay(activeDay - 1);
    }
  };

  return (
    <Card className="w-full">
      <CardHeader className="bg-gradient-to-r from-primary/10 to-primary/5">
        <CardTitle className="flex items-center gap-2 text-2xl">
          <MapPin className="h-6 w-6 text-primary" />
          {destination} Adventure
        </CardTitle>
        <div className="text-sm text-primary/80 font-medium mt-1">
          📅 Detailed Hour-by-Hour Itinerary • Multiple Activities Per Day
        </div>
        <CardDescription className="flex items-center gap-4 text-base">
          <div className="flex items-center gap-1">
            <Calendar className="h-4 w-4" />
            {formattedStartDate} – {formattedEndDate}
          </div>
          <div className="flex items-center gap-1">
            <Clock className="h-4 w-4" />
            {duration} day{duration > 1 ? 's' : ''}
          </div>
        </CardDescription>

        {/* Day Navigation */}
        {daysList && daysList.length > 1 && (
          <div className="flex items-center justify-between mt-4 p-3 bg-background/60 rounded-lg border">
            <div className="flex items-center gap-2">
              <Navigation className="h-4 w-4 text-primary" />
              <span className="text-sm font-medium">Quick Navigation:</span>
            </div>
            <div className="flex items-center gap-2">
              <Button
                variant="ghost"
                size="sm"
                onClick={navigateToPrevDay}
                disabled={activeDay === 0}
                className="h-8 px-2"
              >
                <ChevronUp className="h-4 w-4" />
              </Button>
              <div className="flex gap-1">
                {daysList.map((_: any, index: number) => (
                  <Button
                    key={index}
                    variant={activeDay === index ? "default" : "outline"}
                    size="sm"
                    onClick={() => scrollToDay(index)}
                    className="h-8 w-8 p-0 text-xs"
                  >
                    {index + 1}
                  </Button>
                ))}
              </div>
              <Button
                variant="ghost"
                size="sm"
                onClick={navigateToNextDay}
                disabled={activeDay === (daysList?.length || 1) - 1}
                className="h-8 px-2"
              >
                <ChevronDown className="h-4 w-4" />
              </Button>
            </div>
          </div>
        )}
      </CardHeader>

      <ScrollArea className="max-h-[80vh] min-h-[500px] smooth-scroll">
        <CardContent className="p-6 space-y-8">
          {daysList?.map((day: any, dayIndex: number) => (
            <div 
              key={dayIndex}
              id={`day-${dayIndex}`}
              className="space-y-6 scroll-smooth transition-all duration-300 ease-in-out animate-fade-in"
              style={{ animationDelay: `${dayIndex * 100}ms` }}
            >
              <div className={`flex items-center gap-4 sticky top-0 bg-background/95 backdrop-blur-sm z-10 py-3 -mx-2 px-2 rounded-lg border transition-all duration-300 ${
                activeDay === dayIndex ? 'border-primary/50 bg-primary/5' : 'border-border/50'
              }`}>
                <div className={`w-10 h-10 rounded-full text-primary-foreground flex items-center justify-center font-bold text-sm shadow-lg transition-all duration-300 ${
                  activeDay === dayIndex 
                    ? 'bg-gradient-to-r from-primary to-primary/80 scale-110' 
                    : 'bg-gradient-to-r from-primary/80 to-primary/60'
                }`}>
                  {dayIndex + 1}
                </div>
                <div className="flex-1">
                  <h3 className={`text-xl font-bold transition-colors duration-300 ${
                    activeDay === dayIndex ? 'text-primary' : 'text-primary/80'
                  }`}>
                    Day {dayIndex + 1}
                  </h3>
                  <p className="text-sm text-muted-foreground">
                    {day.theme || 'Exploring'} • 
                    <Badge variant="secondary" className="ml-1 bg-primary/10 text-primary border-primary/20">
                      {day.activities?.length || 0} activities planned
                    </Badge>
                  </p>
                </div>
                <div className="text-xs text-muted-foreground font-medium">
                  {new Date(new Date(plan.startDate).getTime() + dayIndex * 24 * 60 * 60 * 1000).toLocaleDateString('en-US', { 
                    month: 'short', 
                    day: 'numeric' 
                  })}
                </div>
              </div>

              <div className="ml-6 space-y-4">
                {day.activities?.map((activity: any, activityIndex: number) => {
                  const placeName = activity.activity || activity.name || activity.title;
                  const location = activity.location;
                  const imageKey = `${placeName}-${location}`;
                  const image = images[imageKey];
                  const isLoadingImage = loadingImages[imageKey];

                  return (
                    <Card 
                      key={activityIndex} 
                      className="border-l-4 border-l-primary/20 hover:border-l-primary transition-all duration-500 hover:shadow-xl hover:scale-[1.02] overflow-hidden group"
                      style={{ 
                        animationDelay: `${(dayIndex * day.activities.length + activityIndex) * 150}ms`,
                        opacity: 0,
                        animation: `fadeInUp 0.6s ease-out ${(dayIndex * day.activities.length + activityIndex) * 150}ms forwards`
                      }}
                    >
                      {/* Activity Image */}
                      {showImages && (image || isLoadingImage) && (
                        <div className="relative h-52 w-full bg-gradient-to-r from-blue-100 via-purple-100 to-pink-100 group-hover:h-56 transition-all duration-500">
                          {isLoadingImage ? (
                            <div className="absolute inset-0 flex items-center justify-center bg-gray-100">
                              <div className="flex items-center gap-2 text-gray-500">
                                <Loader2 className="h-5 w-5 animate-spin" />
                                <span className="text-sm">Loading image...</span>
                              </div>
                            </div>
                          ) : image ? (
                            <img
                              src={image.url}
                              alt={image.alt}
                              className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-700"
                              onError={(e) => {
                                e.currentTarget.style.display = 'none';
                              }}
                            />
                          ) : null}
                          
                          {/* Enhanced Overlay with basic info */}
                          <div className="absolute bottom-0 left-0 right-0 bg-gradient-to-t from-black/80 via-black/40 to-transparent p-5">
                            <h4 className="text-white font-bold text-xl mb-2 drop-shadow-lg">
                              {placeName}
                            </h4>
                            <p className="text-white/95 text-sm flex items-center gap-2 drop-shadow-md">
                              <MapPin className="h-4 w-4" />
                              {location}
                            </p>
                            {activity.rating && (
                              <div className="flex items-center gap-1 mt-2">
                                <Star className="h-4 w-4 fill-yellow-400 text-yellow-400" />
                                <span className="text-white font-semibold">{activity.rating}</span>
                                {activity.reviewCount && (
                                  <span className="text-white/80 text-xs">({activity.reviewCount.toLocaleString()} reviews)</span>
                                )}
                              </div>
                            )}
                          </div>
                        </div>
                      )}

                      <CardContent className="p-4">
                        <div className="flex items-start gap-3">
                          {/* Timeline visual element */}
                          <div className="flex flex-col items-center">
                            <div className="w-3 h-3 rounded-full bg-primary/60 ring-4 ring-primary/20"></div>
                            {activityIndex < day.activities.length - 1 && (
                              <div className="w-0.5 h-8 bg-gradient-to-b from-primary/40 to-transparent mt-2"></div>
                            )}
                          </div>
                          <div className="text-2xl">
                            {getCategoryIcon(activity.category)}
                          </div>
                          <div className="flex-1 space-y-2">
                          <div className="flex items-start justify-between gap-2">
                            <h4 className="font-semibold text-base leading-tight">
                              {activity.activity || activity.name || activity.title}
                            </h4>
                            {activity.rating && (
                              <div className="flex items-center gap-1 text-sm bg-yellow-50 text-yellow-700 px-2 py-1 rounded-md border border-yellow-200">
                                <Star className="h-3.5 w-3.5 fill-current" />
                                <span className="font-medium">{activity.rating}</span>
                                {activity.reviewCount && (
                                  <span className="text-yellow-600">({activity.reviewCount.toLocaleString()})</span>
                                )}
                              </div>
                            )}
                          </div>

                          {activity.location && (
                            <div className="flex items-center gap-1.5 text-sm text-muted-foreground">
                              <MapPin className="h-3.5 w-3.5" />
                              <span>{activity.location}</span>
                            </div>
                          )}

                          {activity.verifiedAddress && (
                            <div className="flex items-center gap-1.5 text-sm text-muted-foreground">
                              <MapPin className="h-3.5 w-3.5" />
                              <span className="font-medium">Address:</span>
                              <span>{activity.verifiedAddress}</span>
                            </div>
                          )}

                          {(activity.locationDetails?.lat && activity.locationDetails?.lng) && (
                            <div className="flex items-center gap-1.5 text-sm text-muted-foreground">
                              <MapPin className="h-3.5 w-3.5" />
                              <span className="font-medium">Coordinates:</span>
                              <button
                                onClick={() => window.open(`https://www.google.com/maps?q=${activity.locationDetails.lat},${activity.locationDetails.lng}`, '_blank', 'noopener,noreferrer')}
                                className="text-blue-600 hover:text-blue-700 underline cursor-pointer"
                              >
                                {activity.locationDetails.lat.toFixed(6)}, {activity.locationDetails.lng.toFixed(6)}
                              </button>
                            </div>
                          )}

                          {(activity.startTime || activity.duration) && (
                            <div className="flex items-center gap-2 text-sm bg-blue-50 text-blue-700 px-3 py-2 rounded-lg border border-blue-200">
                              <Clock className="h-4 w-4 text-blue-600" />
                              <div className="flex items-center gap-2">
                                {activity.startTime && (
                                  <span className="font-semibold">
                                    {activity.startTime}
                                  </span>
                                )}
                                {activity.endTime && (
                                  <>
                                    <span className="text-blue-600">→</span>
                                    <span className="font-semibold">
                                      {activity.endTime}
                                    </span>
                                  </>
                                )}
                                {activity.duration && (
                                  <span className="text-blue-600 ml-2">
                                    ({activity.duration})
                                  </span>
                                )}
                              </div>
                            </div>
                          )}

                          <div className="flex flex-wrap gap-2">
                            {activity.category && (
                              <Badge variant="outline" className={getActivityTypeStyle(activity.category)}>
                                {activity.category}
                              </Badge>
                            )}
                            
                            {activity.priceLevel && (
                              <Badge variant="outline" className="bg-green-50 text-green-700 border-green-200">
                                {'$'.repeat(activity.priceLevel)} Price Level
                              </Badge>
                            )}

                            {activity.isOpen !== undefined && (
                              <Badge 
                                variant="outline" 
                                className={activity.isOpen 
                                  ? "bg-green-50 text-green-700 border-green-200"
                                  : "bg-red-50 text-red-700 border-red-200"
                                }
                              >
                                {activity.isOpen ? '🟢 Open' : '🔴 Closed'}
                              </Badge>
                            )}
                          </div>

                          {activity.description && (
                            <p className="text-sm text-muted-foreground leading-relaxed">
                              {activity.description}
                            </p>
                          )}

                          {/* Enhanced Google Places data display */}
                          <div className="flex flex-wrap gap-2 pt-2">
                            {activity.website && (
                              <Button
                                variant="ghost"
                                size="sm"
                                className="h-7 px-2 text-xs text-blue-600 hover:text-blue-700 hover:bg-blue-50"
                                onClick={() => window.open(activity.website, '_blank', 'noopener,noreferrer')}
                              >
                                <Globe className="h-3 w-3 mr-1" />
                                Website
                              </Button>
                            )}

                            {activity.phoneNumber && (
                              <Button
                                variant="ghost"
                                size="sm"
                                className="h-7 px-2 text-xs text-green-600 hover:text-green-700 hover:bg-green-50"
                                onClick={() => window.open(`tel:${activity.phoneNumber}`, '_self')}
                              >
                                <Phone className="h-3 w-3 mr-1" />
                                Call
                              </Button>
                            )}

                            {(activity.locationDetails?.lat && activity.locationDetails?.lng) && (
                              <Button
                                variant="ghost"
                                size="sm"
                                className="h-7 px-2 text-xs text-purple-600 hover:text-purple-700 hover:bg-purple-50"
                                onClick={() => window.open(`https://www.google.com/maps/dir/?api=1&destination=${activity.locationDetails.lat},${activity.locationDetails.lng}`, '_blank', 'noopener,noreferrer')}
                              >
                                <ExternalLink className="h-3 w-3 mr-1" />
                                Directions
                              </Button>
                            )}

                            {(activity.verifiedName || activity.activity || activity.name) && (
                              <Button
                                variant="ghost"
                                size="sm"
                                className="h-7 px-2 text-xs text-orange-600 hover:text-orange-700 hover:bg-orange-50"
                                onClick={() => window.open(`https://www.google.com/search?q=${encodeURIComponent(activity.verifiedName || activity.activity || activity.name)}`, '_blank', 'noopener,noreferrer')}
                              >
                                <ExternalLink className="h-3 w-3 mr-1" />
                                Search
                              </Button>
                            )}

                            {activity.placeId && (
                              <Button
                                variant="ghost"
                                size="sm"
                                className="h-7 px-2 text-xs text-red-600 hover:text-red-700 hover:bg-red-50"
                                onClick={() => window.open(`https://www.google.com/maps/place/?q=place_id:${activity.placeId}`, '_blank', 'noopener,noreferrer')}
                              >
                                <MapPin className="h-3 w-3 mr-1" />
                                View on Maps
                              </Button>
                            )}
                          </div>

                          {activity.openingHours && (
                            <div className="bg-blue-50 border border-blue-200 rounded-md p-2 mt-2">
                              <p className="text-xs font-medium text-blue-800 mb-1">Opening Hours:</p>
                              <p className="text-xs text-blue-700">{activity.openingHours}</p>
                            </div>
                          )}

                          {activity.tips && Array.isArray(activity.tips) && activity.tips.length > 0 && (
                            <div className="bg-amber-50 border border-amber-200 rounded-md p-2 mt-2">
                              <p className="text-xs font-medium text-amber-800 mb-1 flex items-center gap-1">
                                <Lightbulb className="h-3 w-3" />
                                Tips:
                              </p>
                              <ul className="text-xs text-amber-700 space-y-1">
                                {activity.tips.slice(0, 3).map((tip: string, tipIndex: number) => (
                                  <li key={tipIndex} className="flex items-start gap-1">
                                    <span className="text-amber-500 mt-0.5">•</span>
                                    <span>{tip}</span>
                                  </li>
                                ))}
                              </ul>
                            </div>
                          )}

                          {activity.cost && (
                            <div className="flex items-center gap-1.5 text-sm text-muted-foreground mt-2">
                              <Banknote className="h-3.5 w-3.5" />
                              <span>Estimated cost: {activity.cost}</span>
                            </div>
                          )}
                        </div>
                      </div>
                    </CardContent>
                    </Card>
                  );
                })}
              </div>

              {day.notes && Array.isArray(day.notes) && day.notes.length > 0 && (
                <div className="ml-5 bg-slate-50 border border-slate-200 rounded-md p-3">
                  <p className="text-xs font-medium text-slate-700 mb-1 flex items-center gap-1">
                    <Info className="h-3 w-3" />
                    Day {dayIndex + 1} Notes:
                  </p>
                  <ul className="text-xs text-slate-600 space-y-1">
                    {day.notes.map((note: string, noteIndex: number) => (
                      <li key={noteIndex} className="flex items-start gap-1">
                        <span className="text-slate-400 mt-0.5">•</span>
                        <span>{note}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {dayIndex < daysList.length - 1 && (
                <div className="relative my-8">
                  <Separator className="my-4" />
                  <div className="absolute left-1/2 top-1/2 transform -translate-x-1/2 -translate-y-1/2 bg-background px-4">
                    <div className="w-3 h-3 rounded-full bg-primary/20 animate-pulse"></div>
                  </div>
                </div>
              )}
            </div>
          ))}

          {plan.notes && Array.isArray(plan.notes) && plan.notes.length > 0 && (
            <div className="mt-6 bg-primary/5 border border-primary/20 rounded-lg p-4">
              <h3 className="font-semibold text-lg mb-2 flex items-center text-primary">
                <Info className="h-4 w-4 mr-2" /> Trip Notes
              </h3>
              <ul className="space-y-2 text-sm text-muted-foreground">
                {plan.notes.map((note: string, index: number) => (
                  <li key={index} className="flex items-start gap-2">
                    <span className="text-primary mt-1">•</span>
                    <span>{note}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </CardContent>
      </ScrollArea>
      
      <CardFooter className="bg-muted/20 pt-4">
        <div className="flex flex-wrap gap-2 w-full">
          {/* Navigation Controls */}
          {daysList && daysList.length > 1 && (
            <div className="flex items-center gap-1 mr-4">
              <Button
                variant="ghost"
                size="sm"
                onClick={navigateToPrevDay}
                disabled={activeDay === 0}
                className="h-9 px-3"
              >
                <ChevronUp className="h-4 w-4 mr-1" />
                Prev
              </Button>
              <span className="text-sm text-muted-foreground px-2">
                {activeDay + 1} of {daysList.length}
              </span>
              <Button
                variant="ghost"
                size="sm"
                onClick={navigateToNextDay}
                disabled={activeDay === (daysList?.length || 1) - 1}
                className="h-9 px-3"
              >
                Next
                <ChevronDown className="h-4 w-4 ml-1" />
              </Button>
            </div>
          )}
          
          <Button 
            onClick={() => setShowImages(!showImages)}
            variant={showImages ? "default" : "outline"}
            className="flex-1 min-w-[140px]"
          >
            {showImages ? <EyeOff className="h-4 w-4 mr-2" /> : <Eye className="h-4 w-4 mr-2" />}
            {showImages ? "Hide Images" : "Show Images"}
          </Button>
          <Button 
            onClick={exportToPDF} 
            variant="outline" 
            className="flex-1 min-w-[140px]"
          >
            <Download className="h-4 w-4 mr-2" />
            Export PDF
          </Button>
          <Button 
            onClick={exportToChatGPT} 
            variant="outline" 
            className="flex-1 min-w-[140px]"
          >
            <FileText className="h-4 w-4 mr-2" />
            Export to ChatGPT
          </Button>
          <Button 
            onClick={shareOnWhatsApp}
            variant="outline"
            className="flex items-center justify-center bg-green-500 hover:bg-green-600 text-white border-none min-w-[140px]"
          >
            <svg viewBox="0 0 24 24" className="h-4 w-4 mr-2" fill="currentColor">
              <path d="M17.498 14.382c-.301-.15-1.767-.867-2.04-.966-.273-.101-.473-.15-.673.15-.197.295-.771.964-.944 1.162-.175.195-.349.21-.646.075-.3-.15-1.263-.465-2.403-1.485-.888-.795-1.484-1.77-1.66-2.07-.174-.3-.019-.465.13-.615.136-.135.301-.345.451-.523.146-.181.194-.301.297-.496.1-.21.049-.375-.025-.524-.075-.15-.672-1.62-.922-2.206-.24-.584-.487-.51-.672-.51-.172-.015-.371-.015-.571-.015-.2 0-.523.074-.797.359-.273.3-1.045 1.02-1.045 2.475s1.07 2.865 1.219 3.075c.149.195 2.105 3.195 5.1 4.485.714.3 1.27.48 1.704.629.714.227 1.365.195 1.88.121.574-.091 1.767-.721 2.016-1.426.255-.705.255-1.29.18-1.425-.074-.135-.27-.21-.57-.345m-5.446 7.443h-.016c-1.77 0-3.524-.48-5.055-1.38l-.36-.214-3.75.975 1.005-3.645-.239-.375c-.99-1.576-1.516-3.391-1.516-5.26 0-5.445 4.455-9.885 9.942-9.885 2.654 0 5.145 1.035 7.021 2.91 1.875 1.859 2.909 4.35 2.909 6.99-.004 5.444-4.46 9.885-9.935 9.885M20.52 3.449C18.24 1.245 15.24 0 12.045 0 5.463 0 .104 5.334.101 11.893c0 2.096.549 4.14 1.595 5.945L0 24l6.335-1.652c1.746.943 3.71 1.444 5.71 1.447h.006c6.585 0 11.946-5.336 11.949-11.896 0-3.176-1.24-6.165-3.495-8.411" />
            </svg>
            WhatsApp
          </Button>
        </div>
      </CardFooter>
    </Card>
  );
}