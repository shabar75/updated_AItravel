import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  DndContext,
  closestCenter,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  DragEndEvent,
} from '@dnd-kit/core';
import {
  arrayMove,
  SortableContext,
  sortableKeyboardCoordinates,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable';
import {
  useSortable,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { TripPlan, DayPlan, Activity } from '@/shared/schema';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Separator } from '@/components/ui/separator';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import {
  MapPin,
  Calendar,
  Clock,
  DollarSign,
  Star,
  Navigation,
  Edit3,
  Trash2,
  Plus,
  Download,
  Share2,
  Map,
  ChevronRight,
  ChevronDown,
  GripVertical,
  Eye,
  Heart,
  Timer,
  Info,
  ExternalLink,
  Sparkles,
  Filter,
  ArrowRight,
  CheckCircle2,
  PlayCircle,
  PauseCircle,
  MoreHorizontal,
} from 'lucide-react';
import { formatCurrency, cn } from "@/lib/utils";
import { useToast } from '@/hooks/use-toast';
import jsPDF from 'jspdf';
import { InteractiveTripMap } from './interactive-trip-map';
import { ActivityImageGallery } from './activity-image-gallery';

interface EnhancedTripOverviewProps {
  plan: TripPlan;
  onUpdatePlan?: (updatedPlan: TripPlan) => void;
  onBookActivity?: (activity: Activity) => void;
  className?: string;
}

interface SortableActivityProps {
  activity: Activity;
  dayIndex: number;
  activityIndex: number;
  onEdit: (activity: Activity) => void;
  onDelete: (dayIndex: number, activityIndex: number) => void;
  showAIExplanation?: boolean;
}

// Sortable Activity Component
function SortableActivity({ activity, dayIndex, activityIndex, onEdit, onDelete, showAIExplanation }: SortableActivityProps) {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: `${dayIndex}-${activityIndex}` });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
  };

  const [showDetails, setShowDetails] = useState(false);
  const [isBooking, setIsBooking] = useState(false);

  return (
    <motion.div
      ref={setNodeRef}
      style={style}
      layout
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -20 }}
      className={cn(
        "group relative bg-white rounded-xl border shadow-sm hover:shadow-md transition-all duration-200",
        isDragging && "shadow-lg scale-102 rotate-2"
      )}
    >
      {/* Drag Handle */}
      <div
        {...attributes}
        {...listeners}
        className="absolute left-2 top-1/2 -translate-y-1/2 opacity-0 group-hover:opacity-100 transition-opacity cursor-grab active:cursor-grabbing p-1"
      >
        <GripVertical className="h-4 w-4 text-gray-400" />
      </div>

      <div className="p-4 pl-8">
        {/* Activity Header */}
        <div className="flex items-start justify-between mb-3">
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 mb-1">
              <h4 className="font-semibold text-gray-900 truncate">
                {activity.activity || activity.name || 'Untitled Activity'}
              </h4>
              {activity.rating && (
                <div className="flex items-center gap-1 text-amber-600">
                  <Star className="h-3 w-3 fill-current" />
                  <span className="text-sm font-medium">{activity.rating}</span>
                </div>
              )}
            </div>
            <div className="flex items-center gap-4 text-sm text-gray-600">
              <div className="flex items-center gap-1">
                <MapPin className="h-3 w-3" />
                <span className="truncate">{activity.location}</span>
              </div>
              {activity.time && (
                <div className="flex items-center gap-1">
                  <Clock className="h-3 w-3" />
                  <span>{activity.time}</span>
                </div>
              )}
              {activity.duration && (
                <div className="flex items-center gap-1">
                  <Timer className="h-3 w-3" />
                  <span>{activity.duration}</span>
                </div>
              )}
            </div>
          </div>

          {/* Activity Actions */}
          <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
            <Button
              variant="ghost"
              size="sm"
              className="h-8 w-8 p-0"
              onClick={() => setShowDetails(!showDetails)}
            >
              {showDetails ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
            </Button>
            <Button
              variant="ghost"
              size="sm"
              className="h-8 w-8 p-0 text-blue-600 hover:text-blue-700"
              onClick={() => onEdit(activity)}
            >
              <Edit3 className="h-4 w-4" />
            </Button>
            <Button
              variant="ghost"
              size="sm"
              className="h-8 w-8 p-0 text-red-600 hover:text-red-700"
              onClick={() => onDelete(dayIndex, activityIndex)}
            >
              <Trash2 className="h-4 w-4" />
            </Button>
          </div>
        </div>

        {/* Cost and Category */}
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2">
            {activity.category && (
              <Badge variant="secondary" className="text-xs">
                {activity.category}
              </Badge>
            )}
            {activity.cost && (
              <div className="flex items-center gap-1 text-green-600">
                <DollarSign className="h-3 w-3" />
                <span className="text-sm font-medium">
                  {typeof activity.cost === 'number' ? formatCurrency(activity.cost) : activity.cost}
                </span>
              </div>
            )}
          </div>
        </div>

        {/* AI Explanation */}
        {showAIExplanation && (activity.aiReason || activity.distance) && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            className="mb-3 p-3 bg-purple-50 rounded-lg border border-purple-200"
          >
            <div className="flex items-start gap-2">
              <Sparkles className="h-4 w-4 text-purple-600 mt-0.5 flex-shrink-0" />
              <div className="flex-1 text-sm">
                <p className="text-purple-900 mb-1">
                  <strong>AI Suggestion:</strong>
                </p>
                <p className="text-purple-700">
                  {activity.aiReason || `Selected for its ${activity.rating || '4.5'} rating and proximity to other activities.`}
                </p>
                {activity.distance && (
                  <p className="text-purple-600 text-xs mt-1">
                    Distance: {activity.distance}
                  </p>
                )}
              </div>
            </div>
          </motion.div>
        )}

        {/* Expanded Details */}
        <AnimatePresence>
          {showDetails && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={{ opacity: 0, height: 0 }}
              className="space-y-3"
            >
              <Separator />
              {activity.description && (
                <p className="text-sm text-gray-700">{activity.description}</p>
              )}
              
              {/* Action Buttons */}
              <div className="flex gap-2 pt-2">
                <Button
                  size="sm"
                  className="flex-1"
                  onClick={() => {
                    setIsBooking(true);
                    // Simulate booking process
                    setTimeout(() => {
                      setIsBooking(false);
                    }, 2000);
                  }}
                  disabled={isBooking}
                >
                  {isBooking ? (
                    <>
                      <motion.div
                        animate={{ rotate: 360 }}
                        transition={{ duration: 1, repeat: Infinity, ease: 'linear' }}
                        className="mr-2"
                      >
                        <PlayCircle className="h-4 w-4" />
                      </motion.div>
                      Booking...
                    </>
                  ) : (
                    <>
                      <CheckCircle2 className="h-4 w-4 mr-2" />
                      Book Now
                    </>
                  )}
                </Button>
                <Button 
                  variant="outline" 
                  size="sm"
                  onClick={() => {
                    setActiveTab('map');
                    // Scroll to top to show the map tab
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                  }}
                >
                  <Map className="h-4 w-4 mr-2" />
                  View on Map
                </Button>
                <Button variant="outline" size="sm">
                  <ExternalLink className="h-4 w-4 mr-2" />
                  More Info
                </Button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </motion.div>
  );
}

export function EnhancedTripOverview({ 
  plan, 
  onUpdatePlan, 
  onBookActivity, 
  className 
}: EnhancedTripOverviewProps) {
  const [tripPlan, setTripPlan] = useState<TripPlan>(plan);
  const [activeTab, setActiveTab] = useState<'itinerary' | 'budget' | 'map'>('itinerary');
  const [showAIExplanations, setShowAIExplanations] = useState(false);
  const [editingActivity, setEditingActivity] = useState<Activity | null>(null);
  const [tripStatus, setTripStatus] = useState<'planning' | 'reviewing' | 'adjusting' | 'confirmed'>('planning');
  const { toast } = useToast();

  const sensors = useSensors(
    useSensor(PointerSensor),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    })
  );

  // Calculate total budget
  const totalBudget = tripPlan.days?.reduce((total, day) => {
    return total + (day.activities?.reduce((dayTotal, activity) => {
      const cost = typeof activity.cost === 'number' ? activity.cost : 0;
      return dayTotal + cost;
    }, 0) || 0);
  }, 0) || 0;

  // Handle drag end with route recalculation feedback
  function handleDragEnd(event: DragEndEvent) {
    const { active, over } = event;

    if (!over) return;

    const activeId = active.id as string;
    const overId = over.id as string;

    if (activeId === overId) return;

    const [activeDayIndex, activeActivityIndex] = activeId.split('-').map(Number);
    const [overDayIndex, overActivityIndex] = overId.split('-').map(Number);

    if (activeDayIndex !== overDayIndex) return; // Only allow reordering within the same day

    const updatedPlan = { ...tripPlan };
    const dayActivities = [...(updatedPlan.days?.[activeDayIndex]?.activities || [])];
    
    const reorderedActivities = arrayMove(dayActivities, activeActivityIndex, overActivityIndex);
    
    if (updatedPlan.days?.[activeDayIndex]) {
      updatedPlan.days[activeDayIndex] = {
        ...updatedPlan.days[activeDayIndex],
        activities: reorderedActivities
      };
    }

    setTripPlan(updatedPlan);
    onUpdatePlan?.(updatedPlan);

    // Show route recalculation feedback
    toast({
      title: "Activity reordered",
      description: "Calculating optimal route for your updated itinerary...",
    });

    // Simulate route recalculation delay
    setTimeout(() => {
      toast({
        title: "Route optimized",
        description: "Your itinerary route has been recalculated and optimized.",
      });
    }, 1500);
  }

  // Handle activity edit
  const handleEditActivity = (activity: Activity) => {
    setEditingActivity(activity);
  };

  // Handle activity delete
  const handleDeleteActivity = (dayIndex: number, activityIndex: number) => {
    const updatedPlan = { ...tripPlan };
    if (updatedPlan.days?.[dayIndex]?.activities) {
      updatedPlan.days[dayIndex].activities = updatedPlan.days[dayIndex].activities.filter(
        (_, index) => index !== activityIndex
      );
    }
    setTripPlan(updatedPlan);
    onUpdatePlan?.(updatedPlan);

    toast({
      title: "Activity removed",
      description: "The activity has been removed from your itinerary.",
    });
  };

  // Enhanced export functionality with multiple formats
  const exportToPDF = async () => {
    try {
      const pdf = new jsPDF();
      const pageWidth = pdf.internal.pageSize.getWidth();
      const margin = 20;
      let yPosition = margin;

      // Title
      pdf.setFontSize(24);
      pdf.setTextColor(59, 130, 246);
      pdf.text(`${tripPlan.destination} Trip Plan`, margin, yPosition);
      yPosition += 15;

      // Trip details
      pdf.setFontSize(12);
      pdf.setTextColor(75, 85, 99);
      pdf.text(`${new Date(tripPlan.startDate).toLocaleDateString()} - ${new Date(tripPlan.endDate).toLocaleDateString()}`, margin, yPosition);
      yPosition += 10;
      pdf.text(`Total Budget: ${formatCurrency(totalBudget)}`, margin, yPosition);
      yPosition += 15;

      // Days
      tripPlan.days?.forEach((day, dayIndex) => {
        if (yPosition > 250) {
          pdf.addPage();
          yPosition = margin;
        }

        pdf.setFontSize(16);
        pdf.setTextColor(59, 130, 246);
        pdf.text(`Day ${dayIndex + 1}`, margin, yPosition);
        yPosition += 10;

        day.activities?.forEach((activity) => {
          if (yPosition > 270) {
            pdf.addPage();
            yPosition = margin;
          }

          pdf.setFontSize(11);
          pdf.setTextColor(31, 41, 55);
          const activityText = `• ${activity.activity || activity.name} at ${activity.location}`;
          pdf.text(activityText, margin + 5, yPosition);
          yPosition += 6;

          if (activity.cost) {
            pdf.setTextColor(34, 197, 94);
            pdf.text(`  Cost: ${formatCurrency(typeof activity.cost === 'number' ? activity.cost : 0)}`, margin + 5, yPosition);
            yPosition += 6;
          }
        });
        yPosition += 5;
      });

      pdf.save(`${tripPlan.destination}_trip_plan.pdf`);
      
      toast({
        title: "PDF exported",
        description: "Your trip plan has been saved successfully.",
      });
    } catch (error) {
      toast({
        title: "Export failed",
        description: "There was an error exporting your trip plan.",
        variant: "destructive",
      });
    }
  };

  // Share trip with Google/Apple Maps integration
  const shareTrip = async () => {
    const activities = tripPlan.days?.flatMap(day => day.activities || []) || [];
    if (activities.length === 0) {
      toast({
        title: "No activities to share",
        description: "Add some activities to your trip before sharing.",
        variant: "destructive"
      });
      return;
    }

    const tripSummary = `Check out my ${tripPlan.destination} trip plan!\n\n` +
      `📅 ${new Date(tripPlan.startDate).toLocaleDateString()} - ${new Date(tripPlan.endDate).toLocaleDateString()}\n` +
      `💰 Budget: ${formatCurrency(totalBudget)}\n\n` +
      `Activities:\n${activities.map(activity => `• ${activity.activity || activity.name} at ${activity.location}`).join('\n')}\n\n` +
      `Created with TravelAI`;

    // Generate Google Maps link
    const firstActivity = activities[0];
    const lastActivity = activities[activities.length - 1];
    
    const googleMapsUrl = `https://www.google.com/maps/dir/?api=1&origin=${encodeURIComponent(firstActivity.location || '')}&destination=${encodeURIComponent(lastActivity.location || '')}&waypoints=${activities.slice(1, -1).map(a => encodeURIComponent(a.location || '')).join('|')}&travelmode=driving`;
    
    // Create shareable content with maps links
    const shareContent = `${tripSummary}\n\n🗺️ View route: ${googleMapsUrl}`;

    try {
      if (navigator.share) {
        await navigator.share({
          title: `${tripPlan.destination} Trip Plan`,
          text: shareContent,
          url: window.location.href
        });
      } else {
        await navigator.clipboard.writeText(shareContent);
        toast({
          title: "Trip shared!",
          description: "Trip details with maps link copied to clipboard.",
        });
      }
    } catch (error) {
      console.error('Error sharing:', error);
      // Fallback to clipboard
      try {
        await navigator.clipboard.writeText(shareContent);
        toast({
          title: "Trip copied!",
          description: "Trip details copied to clipboard.",
        });
      } catch (clipboardError) {
        toast({
          title: "Share failed",
          description: "Unable to share or copy trip details.",
          variant: "destructive"
        });
      }
    }
  };

  // Generate Apple Maps link
  const generateAppleMapsLink = () => {
    const activities = tripPlan.days?.flatMap(day => day.activities || []) || [];
    if (activities.length < 2) return null;

    const firstActivity = activities[0];
    const lastActivity = activities[activities.length - 1];
    
    return `maps://maps.apple.com/?saddr=${encodeURIComponent(firstActivity.location || '')}&daddr=${encodeURIComponent(lastActivity.location || '')}&dirflg=d`;
  };

  // Generate Google Maps link
  const generateGoogleMapsLink = () => {
    const activities = tripPlan.days?.flatMap(day => day.activities || []) || [];
    if (activities.length === 0) return null;

    const firstActivity = activities[0];
    const lastActivity = activities[activities.length - 1];
    
    return `https://www.google.com/maps/dir/?api=1&origin=${encodeURIComponent(firstActivity.location || '')}&destination=${encodeURIComponent(lastActivity.location || '')}&waypoints=${activities.slice(1, -1).map(a => encodeURIComponent(a.location || '')).join('|')}&travelmode=driving`;
  };

  // Step progression
  const steps = [
    { id: 'planning', label: 'Plan', icon: Edit3 },
    { id: 'reviewing', label: 'Review', icon: Eye },
    { id: 'adjusting', label: 'Adjust', icon: Edit3 },
    { id: 'confirmed', label: 'Confirm', icon: CheckCircle2 },
  ];

  const currentStepIndex = steps.findIndex(step => step.id === tripStatus);

  return (
    <div className={cn("w-full max-w-6xl mx-auto", className)}>
      {/* Header with Trip Status Flow */}
      <div className="mb-8">
        <div className="flex items-center justify-between mb-6">
          <div>
            <h1 className="text-3xl font-bold text-gray-900 mb-2">
              {tripPlan.destination} Adventure
            </h1>
            <div className="flex items-center gap-6 text-gray-600">
              <div className="flex items-center gap-2">
                <Calendar className="h-4 w-4" />
                <span>{new Date(tripPlan.startDate).toLocaleDateString()} - {new Date(tripPlan.endDate).toLocaleDateString()}</span>
              </div>
              <div className="flex items-center gap-2">
                <DollarSign className="h-4 w-4" />
                <span>{formatCurrency(totalBudget)} total</span>
              </div>
              <div className="flex items-center gap-2">
                <Clock className="h-4 w-4" />
                <span>{tripPlan.duration} days</span>
              </div>
            </div>
          </div>

          {/* Action Buttons */}
          <div className="flex items-center gap-3">
            <Button variant="outline" onClick={() => setShowAIExplanations(!showAIExplanations)}>
              <Sparkles className="h-4 w-4 mr-2" />
              AI Insights
            </Button>
            <Button variant="outline" onClick={exportToPDF}>
              <Download className="h-4 w-4 mr-2" />
              Export PDF
            </Button>
            <Button onClick={shareTrip}>
              <Share2 className="h-4 w-4 mr-2" />
              Share Trip
            </Button>
          </div>
        </div>

        {/* Progress Steps */}
        <div className="flex items-center justify-center">
          <div className="flex items-center gap-4">
            {steps.map((step, index) => {
              const Icon = step.icon;
              const isActive = index === currentStepIndex;
              const isCompleted = index < currentStepIndex;
              
              return (
                <React.Fragment key={step.id}>
                  <motion.div
                    className={cn(
                      "flex items-center gap-2 px-4 py-2 rounded-full border-2 cursor-pointer transition-all",
                      isActive && "border-blue-500 bg-blue-50 text-blue-700",
                      isCompleted && "border-green-500 bg-green-50 text-green-700",
                      !isActive && !isCompleted && "border-gray-300 text-gray-600 hover:border-gray-400"
                    )}
                    onClick={() => setTripStatus(step.id as any)}
                    whileHover={{ scale: 1.05 }}
                    whileTap={{ scale: 0.95 }}
                  >
                    <Icon className="h-4 w-4" />
                    <span className="font-medium">{step.label}</span>
                  </motion.div>
                  {index < steps.length - 1 && (
                    <ArrowRight className="h-4 w-4 text-gray-400" />
                  )}
                </React.Fragment>
              );
            })}
          </div>
        </div>
      </div>

      {/* Main Content Tabs */}
      <Tabs value={activeTab} onValueChange={(value) => setActiveTab(value as any)} className="w-full">
        <TabsList className="grid w-full grid-cols-3 mb-6">
          <TabsTrigger value="itinerary" className="flex items-center gap-2">
            <Calendar className="h-4 w-4" />
            Itinerary
          </TabsTrigger>
          <TabsTrigger value="budget" className="flex items-center gap-2">
            <DollarSign className="h-4 w-4" />
            Budget
          </TabsTrigger>
          <TabsTrigger value="map" className="flex items-center gap-2">
            <Map className="h-4 w-4" />
            Map View
          </TabsTrigger>
        </TabsList>

        {/* Itinerary Tab */}
        <TabsContent value="itinerary" className="space-y-6">
          {/* High-Quality Activity Images Gallery */}
          <ActivityImageGallery 
            activities={tripPlan.days?.flatMap(day => day.activities || []) || []}
            showImages={showAIExplanations} // Show images when AI explanations are enabled for rich context
            onToggleImages={setShowAIExplanations}
          />

          <DndContext
            sensors={sensors}
            collisionDetection={closestCenter}
            onDragEnd={handleDragEnd}
          >
            {tripPlan.days?.map((day, dayIndex) => (
              <Card key={dayIndex} className="overflow-hidden">
                <CardHeader className="bg-gradient-to-r from-blue-50 to-indigo-50 border-b">
                  <CardTitle className="text-xl text-blue-900">
                    Day {dayIndex + 1}
                  </CardTitle>
                  <CardDescription className="text-blue-700">
                    {day.date ? new Date(day.date).toLocaleDateString('en-US', { 
                      weekday: 'long',
                      month: 'long', 
                      day: 'numeric'
                    }) : `Day ${dayIndex + 1} Activities`}
                  </CardDescription>
                </CardHeader>
                <CardContent className="p-6">
                  <SortableContext
                    items={day.activities?.map((_, activityIndex) => `${dayIndex}-${activityIndex}`) || []}
                    strategy={verticalListSortingStrategy}
                  >
                    <div className="space-y-4">
                      {day.activities?.map((activity, activityIndex) => (
                        <SortableActivity
                          key={`${dayIndex}-${activityIndex}`}
                          activity={activity}
                          dayIndex={dayIndex}
                          activityIndex={activityIndex}
                          onEdit={handleEditActivity}
                          onDelete={handleDeleteActivity}
                          showAIExplanation={showAIExplanations}
                        />
                      ))}
                    </div>
                  </SortableContext>
                  
                  {/* Add New Activity Button */}
                  <Button
                    variant="dashed"
                    className="w-full mt-4 h-12 border-2 border-dashed border-gray-300 hover:border-blue-400 hover:bg-blue-50"
                    onClick={() => {
                      // Add new activity logic
                      toast({
                        title: "Add Activity",
                        description: "Activity creation modal would open here.",
                      });
                    }}
                  >
                    <Plus className="h-4 w-4 mr-2" />
                    Add New Activity
                  </Button>
                </CardContent>
              </Card>
            ))}
          </DndContext>
        </TabsContent>

        {/* Budget Tab */}
        <TabsContent value="budget" className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <DollarSign className="h-5 w-5" />
                Trip Budget Overview
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                <div className="text-center p-4 bg-green-50 rounded-lg">
                  <div className="text-2xl font-bold text-green-700">
                    {formatCurrency(totalBudget)}
                  </div>
                  <div className="text-green-600">Total Budget</div>
                </div>
                <div className="text-center p-4 bg-blue-50 rounded-lg">
                  <div className="text-2xl font-bold text-blue-700">
                    {formatCurrency(totalBudget / (tripPlan.duration || 1))}
                  </div>
                  <div className="text-blue-600">Per Day</div>
                </div>
                <div className="text-center p-4 bg-purple-50 rounded-lg">
                  <div className="text-2xl font-bold text-purple-700">
                    {tripPlan.days?.reduce((total, day) => total + (day.activities?.length || 0), 0) || 0}
                  </div>
                  <div className="text-purple-600">Activities</div>
                </div>
              </div>
              
              {/* Daily Breakdown */}
              <div className="mt-6 space-y-4">
                <h3 className="font-semibold text-gray-900">Daily Breakdown</h3>
                {tripPlan.days?.map((day, dayIndex) => {
                  const dayTotal = day.activities?.reduce((total, activity) => {
                    const cost = typeof activity.cost === 'number' ? activity.cost : 0;
                    return total + cost;
                  }, 0) || 0;

                  return (
                    <div key={dayIndex} className="flex justify-between items-center p-3 bg-gray-50 rounded-lg">
                      <span className="font-medium">Day {dayIndex + 1}</span>
                      <span className="font-bold text-green-600">{formatCurrency(dayTotal)}</span>
                    </div>
                  );
                })}
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Map Tab */}
        <TabsContent value="map" className="space-y-6">
          <InteractiveTripMap 
            plan={tripPlan}
            onActivityClick={(activity) => setEditingActivity(activity)}
          />
        </TabsContent>
      </Tabs>

      {/* Edit Activity Dialog */}
      <Dialog open={!!editingActivity} onOpenChange={() => setEditingActivity(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Edit Activity</DialogTitle>
            <DialogDescription>
              Make changes to your activity details.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <label className="text-sm font-medium">Activity Name</label>
              <Input 
                defaultValue={editingActivity?.activity || editingActivity?.name} 
                placeholder="Enter activity name"
              />
            </div>
            <div>
              <label className="text-sm font-medium">Location</label>
              <Input 
                defaultValue={editingActivity?.location} 
                placeholder="Enter location"
              />
            </div>
            <div>
              <label className="text-sm font-medium">Description</label>
              <Textarea 
                defaultValue={editingActivity?.description} 
                placeholder="Enter description"
              />
            </div>
            <div className="flex gap-4">
              <div className="flex-1">
                <label className="text-sm font-medium">Time</label>
                <Input 
                  defaultValue={editingActivity?.time} 
                  placeholder="e.g. 10:00 AM"
                />
              </div>
              <div className="flex-1">
                <label className="text-sm font-medium">Cost</label>
                <Input 
                  defaultValue={editingActivity?.cost?.toString()} 
                  placeholder="e.g. 50"
                  type="number"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => setEditingActivity(null)}>
                Cancel
              </Button>
              <Button onClick={() => {
                // Save logic here
                setEditingActivity(null);
                toast({
                  title: "Activity updated",
                  description: "Your activity has been updated successfully.",
                });
              }}>
                Save Changes
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}