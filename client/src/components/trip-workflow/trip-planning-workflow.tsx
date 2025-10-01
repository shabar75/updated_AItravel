'use client';

import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useLocation } from 'wouter';
import { toast } from '@/hooks/use-toast';
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Separator } from '@/components/ui/separator';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Label } from '@/components/ui/label';
import { Checkbox } from '@/components/ui/checkbox';
import { LocationSearch, Location } from '@/components/ui/location-search';
import { BookingOptions } from '@/components/ui/booking-options';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { TripPlanView } from '@/components/ui/trip-plan-view';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Calendar } from '@/components/ui/calendar';
import { CalendarIcon, CheckCircle, Loader2, MapPin, Plane, Calendar as CalendarIcon2, Clock, Briefcase, User, Users, Heart, Trash2, Settings, Link } from 'lucide-react';
import { cn } from '@/lib/utils';
import { format, addDays, isAfter, isBefore, isEqual } from 'date-fns';
import { TripPlan, Activity } from '@/shared/schema';
import { v4 as uuidv4 } from 'uuid';
import jsPDF from 'jspdf';
import { isBusinessMeeting, isBusinessTrip } from '@/lib/business-meeting-utils';

// Import journey storage utilities
import { getJourneyPlan, hasJourneyPlan } from '@/lib/journey-storage';

// Import trip data synchronization
import { useTripDataSync } from '@/hooks/use-trip-data-sync';

interface MeetingDetails {
  id: string;
  date?: string; // Added date field for meetings
  time: string;
  duration: number;
  attendees: number;
  title?: string; // Optional title field
  location?: string; // Optional location field
  companyName?: string; // Company name for the meeting
  personName?: string; // Person name to meet with
}

interface TripPlanFormData {
  destination: string;
  travelPrompt: string; // New field for landing and hotel preference
  dates: {
    start: Date | undefined;
    end: Date | undefined;
  };
  preferences: {
    pace: 'relaxed' | 'moderate' | 'intensive';
    type: 'leisure' | 'business' | 'family' | 'adventure';
    interests: string[];
  };
  meetingDetails?: MeetingDetails[];
}

export function TripPlanningWorkflow() {
  const [currentStep, setCurrentStep] = useState<number>(1);
  const [formData, setFormData] = useState<TripPlanFormData>({
    destination: '',
    travelPrompt: '',
    dates: {
      start: undefined,
      end: undefined,
    },
    preferences: {
      pace: 'moderate',
      type: 'leisure',
      interests: [],
    },
  });
  const [tripPlan, setTripPlan] = useState<TripPlan | null>(null);
  const [aiRecommendations, setAiRecommendations] = useState<any[]>([]);
  const [appliedRecommendations, setAppliedRecommendations] = useState<any[]>([]);
  const [, setLocation] = useLocation();
  const queryClient = useQueryClient();

  // Initialize trip data synchronization
  const { data: tripSyncData, updatePlanning, syncFromJourneyPlan } = useTripDataSync();

  // Load saved user preferences from correct endpoint with explicit queryFn
  const { data: savedPreferences, isLoading: isPreferencesLoading } = useQuery({
    queryKey: ['/api/user/preferences'],
    queryFn: async () => {
      const response = await fetch('/api/user/preferences', {
        credentials: 'include',
      });
      if (response.status === 401) {
        return null; // User not authenticated, return null instead of throwing
      }
      if (!response.ok) {
        throw new Error(`Failed to fetch preferences: ${response.status}`);
      }
      const data = await response.json();
      // Unwrap preferences to store raw object in cache
      return data.preferences || {};
    },
    retry: false,
  });

  // Auto-save preferences mutation
  const savePreferencesMutation = useMutation({
    mutationFn: async (preferences: any) => {
      const response = await fetch('/api/user/preferences', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        credentials: 'include',
        body: JSON.stringify({ preferences }),
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(errorData.message || `HTTP ${response.status}: ${response.statusText}`);
      }

      return response.json();
    },
    onSuccess: (data, variables) => {
      console.log('✅ Travel preferences auto-saved successfully');
      // Update cache directly with raw preferences object (unwrapped)
      queryClient.setQueryData(['/api/user/preferences'], variables);
    },
    onError: (error: Error) => {
      console.error('❌ Failed to auto-save travel preferences:', error);
      // Only show toast for non-authentication errors to inform user of actual issues
      if (error.message && !error.message.includes('401') && !error.message.includes('Authentication required')) {
        toast({
          title: "Preferences Save Error",
          description: "Unable to save your preferences. Please try again later.",
          variant: "destructive",
        });
      }
    },
  });
  // Only show hasUserPreferences after loading is complete to prevent UI flicker
  // Check for meaningful preference fields (interests or travel style)
  const hasUserPreferences = !isPreferencesLoading && !!(savedPreferences && 
    ((Array.isArray(savedPreferences.interests) && savedPreferences.interests.length > 0) ||
     (Array.isArray(savedPreferences.travelStyle) && savedPreferences.travelStyle.length > 0)));

  // Pre-populate form with saved preferences when available
  useEffect(() => {
    if (savedPreferences && !isPreferencesLoading && Object.keys(savedPreferences).length > 0) {
      console.log('Pre-populating form with saved preferences:', savedPreferences);
      setFormData(prevData => ({
        ...prevData,
        preferences: {
          ...prevData.preferences,
          // Map saved preferences to form structure - null-safe with fallbacks
          interests: Array.isArray(savedPreferences.interests) ? savedPreferences.interests : prevData.preferences.interests,
          // Map travel style array to single type (use first item or fallback to default)
          type: (savedPreferences.travelStyle && Array.isArray(savedPreferences.travelStyle) && savedPreferences.travelStyle.length > 0) 
                ? (savedPreferences.travelStyle[0] as 'leisure' | 'business' | 'family' | 'adventure') 
                : prevData.preferences.type,
          // Map climatePreference to pace if available, otherwise keep form default
          pace: savedPreferences.climatePreference ? 
                (savedPreferences.climatePreference as 'relaxed' | 'moderate' | 'intensive') : 
                prevData.preferences.pace,
        },
      }));
    }
  }, [savedPreferences, isPreferencesLoading]);

  // Auto-save preferences when form data changes (debounced)
  useEffect(() => {
    // Skip auto-save if preferences are still loading or if user is not authenticated
    if (isPreferencesLoading || savedPreferences === null) return;
    
    // Create form preferences in saved format for comparison
    const currentFormPreferences = {
      interests: formData.preferences.interests,
      travelStyle: [formData.preferences.type],
      climatePreference: formData.preferences.pace,
    };

    // Create current saved preferences (default to empty for comparison)
    const currentSavedPreferences = savedPreferences || {};

    // Check if form preferences actually differ from saved preferences
    const formInterestsChanged = JSON.stringify(currentFormPreferences.interests) !== JSON.stringify(currentSavedPreferences.interests || []);
    const formTravelStyleChanged = JSON.stringify(currentFormPreferences.travelStyle) !== JSON.stringify(currentSavedPreferences.travelStyle || ['leisure']);
    // Only save climatePreference change if pace was explicitly changed from saved value
    const savedPace = currentSavedPreferences.climatePreference || 'moderate';
    const formPaceChanged = currentFormPreferences.climatePreference !== savedPace;

    // Only save if something actually changed
    if (!formInterestsChanged && !formTravelStyleChanged && !formPaceChanged) {
      return;
    }

    // Create a debounced save function
    const autoSaveTimer = setTimeout(() => {
      // Convert form preferences to saved format - preserve existing fields, only update form-controlled ones
      const preferencesToSave = {
        // Start with existing preferences to preserve all non-form fields
        ...(savedPreferences || {}),
        // Only override the three form-controlled fields
        interests: formData.preferences.interests,
        travelStyle: [formData.preferences.type], // Convert single type back to array format
        climatePreference: formData.preferences.pace, // Map pace to climate
      };

      console.log('🔄 Auto-saving travel preferences...', preferencesToSave);
      savePreferencesMutation.mutate(preferencesToSave);
    }, 2000); // 2 second debounce

    // Cleanup timer on dependency change
    return () => clearTimeout(autoSaveTimer);
  }, [formData.preferences, isPreferencesLoading]); // Remove savedPreferences to prevent infinite loop

  // Load journey plan data on component mount
  useEffect(() => {
    if (hasJourneyPlan()) {
      const journeyPlan = getJourneyPlan();
      if (journeyPlan) {
        // Pre-fill form with journey plan data
        setFormData(prevData => ({
          ...prevData,
          destination: journeyPlan.destination || prevData.destination,
          dates: {
            start: journeyPlan.dates.departure || prevData.dates.start,
            end: journeyPlan.dates.return || prevData.dates.end,
          },
          preferences: {
            ...prevData.preferences,
            // Map journey plan travel type to form preferences
            type: journeyPlan.preferences.budget === 'luxury' ? 'leisure' : prevData.preferences.type,
          },
        }));
        
        toast({
          title: "Journey Plan Loaded",
          description: "Your travel preferences have been automatically filled in.",
          variant: "default"
        });
      }
    }
  }, []);

  // Function to handle destination selection
  const handleDestinationSelect = (location: Location | null) => {
    const newDestination = location ? `${location.name}, ${location.country}` : '';
    setFormData({
      ...formData,
      destination: newDestination,
    });
    
    // Sync destination change to trip data
    if (newDestination) {
      updatePlanning({
        destination: newDestination,
        startDate: formData.dates.start,
        endDate: formData.dates.end,
        travelers: 1,
        preferences: {
          pace: formData.preferences.pace,
          type: formData.preferences.type,
          interests: formData.preferences.interests,
        }
      });
    }
  };

  // Function to handle travel prompt input
  const handleTravelPromptChange = (travelPrompt: string) => {
    if (travelPrompt.length <= 500) {
      setFormData({
        ...formData,
        travelPrompt,
      });
    }
  };

  // Function to handle date selection
  const handleDateSelect = (date: Date | undefined, type: 'start' | 'end') => {
    const newDates = {
      ...formData.dates,
      [type]: date,
    };
    
    setFormData({
      ...formData,
      dates: newDates,
    });
    
    // Sync date changes to trip data
    updatePlanning({
      destination: formData.destination,
      startDate: newDates.start,
      endDate: newDates.end,
      travelers: 1,
      preferences: {
        pace: formData.preferences.pace,
        type: formData.preferences.type,
        interests: formData.preferences.interests,
      }
    });
  };

  // Function to handle pace selection
  const handlePaceChange = (pace: 'relaxed' | 'moderate' | 'intensive') => {
    setFormData({
      ...formData,
      preferences: {
        ...formData.preferences,
        pace,
      },
    });
    
    // Sync pace change to trip data
    updatePlanning({
      destination: formData.destination,
      startDate: formData.dates.start,
      endDate: formData.dates.end,
      travelers: 1,
      preferences: {
        pace: pace,
        type: formData.preferences.type,
        interests: formData.preferences.interests,
      }
    });
  };

  // Function to handle trip type selection
  const handleTripTypeChange = (type: 'leisure' | 'business' | 'family' | 'adventure') => {
    setFormData({
      ...formData,
      preferences: {
        ...formData.preferences,
        type,
      },
      meetingDetails: type === 'business' ? [{
        id: uuidv4(),
        time: '09:00',
        duration: 60,
        attendees: 2,
      }] : undefined,
    });
  };

  // Function to handle interests selection
  const handleInterestToggle = (interest: string) => {
    const currentInterests = [...formData.preferences.interests];
    
    if (currentInterests.includes(interest)) {
      setFormData({
        ...formData,
        preferences: {
          ...formData.preferences,
          interests: currentInterests.filter(i => i !== interest),
        },
      });
    } else {
      setFormData({
        ...formData,
        preferences: {
          ...formData.preferences,
          interests: [...currentInterests, interest],
        },
      });
    }
  };

  // Function to handle meeting details changes
  const handleMeetingDetailsChange = (id: string, field: 'date' | 'time' | 'duration' | 'attendees' | 'companyName' | 'personName', value: string | number) => {
    if (!formData.meetingDetails) return;

    setFormData({
      ...formData,
      meetingDetails: formData.meetingDetails.map(meeting =>
        meeting.id === id ? { ...meeting, [field]: value } : meeting
      ),
    });
  };

  // Function to add a new meeting
  const handleAddMeeting = () => {
    if (!formData.meetingDetails) return;

    setFormData({
      ...formData,
      meetingDetails: [
        ...formData.meetingDetails,
        {
          id: uuidv4(),
          time: '09:00',
          duration: 60,
          attendees: 2,
        },
      ],
    });
  };

  // Function to remove a meeting
  const handleRemoveMeeting = (id: string) => {
    if (!formData.meetingDetails || formData.meetingDetails.length <= 1) return;

    setFormData({
      ...formData,
      meetingDetails: formData.meetingDetails.filter(meeting => meeting.id !== id),
    });
  };

  // Interest options
  const interests = [
    { id: 'food', label: 'Food & Dining', icon: '🍴' },
    { id: 'culture', label: 'Culture & Arts', icon: '🎭' },
    { id: 'history', label: 'History', icon: '🏛️' },
    { id: 'nature', label: 'Nature', icon: '🌿' },
    { id: 'adventure', label: 'Adventure', icon: '🧗‍♂️' },
    { id: 'nightlife', label: 'Nightlife', icon: '🌃' },
    { id: 'shopping', label: 'Shopping', icon: '🛍️' },
    { id: 'wellness', label: 'Wellness & Spa', icon: '💆‍♀️' },
    { id: 'sports', label: 'Sports', icon: '🏅' },
    { id: 'local', label: 'Local Experiences', icon: '👨‍👩‍👧‍👦' },
  ];

  // Get AI Recommendations mutation
  const getRecommendationsMutation = useMutation({
    mutationFn: async () => {
      // Calculate duration
      const startDate = formData.dates.start!;
      const endDate = formData.dates.end!;
      const duration = Math.ceil((endDate.getTime() - startDate.getTime()) / (1000 * 60 * 60 * 24)) + 1;

      // Create a basic trip plan structure for recommendations
      const basicTripPlan = {
        destination: formData.destination,
        duration: duration,
        startDate: format(startDate, 'yyyy-MM-dd'),
        travelerCount: 1,
        preferences: {
          interests: formData.preferences.interests,
          budget: 2000,
          localTransportPreference: 'mixed',
          cuisinePreferences: [],
          halalPreference: false,
        },
        customInputs: {
          tripType: formData.preferences.type,
          pace: formData.preferences.pace,
          travelPrompt: formData.travelPrompt,
        }
      };

      console.log('Getting AI recommendations for:', basicTripPlan);
      // Only log preference summary for security
      console.log('Sending user preferences:', savedPreferences ? 'Preferences loaded' : 'No preferences');
      const response = await axios.post('/api/ai/trip-recommendations', { 
        tripPlan: basicTripPlan,
        userPreferences: savedPreferences || null
      });
      console.log('Received AI recommendations:', response.data);
      return response.data;
    },
    onSuccess: (data) => {
      setAiRecommendations(data.recommendations || []);
      setCurrentStep(2.5); // Move to recommendations step
      toast({
        title: 'AI Recommendations Ready!',
        description: `Found ${data.recommendations?.length || 0} personalized suggestions for your trip`,
        variant: 'default',
      });
    },
    onError: (error) => {
      console.error('AI recommendations error:', error);
      
      // Handle authentication errors
      if (error.response?.status === 401) {
        toast({
          title: 'Authentication required',
          description: 'Please log in to use AI trip planning features',
          variant: 'destructive',
        });
        // Reset to preferences step instead of continuing
        setCurrentStep(2);
        return;
      }
      
      // For other errors, show message but continue to trip generation
      toast({
        title: 'AI recommendations unavailable',
        description: 'Continuing with basic trip planning...',
        variant: 'default',
      });
      setCurrentStep(3); // Move to generation step first
      generatePlanMutation.mutate();
    },
  });

  // Generate Comprehensive Trip Plan mutation
  const generatePlanMutation = useMutation({
    mutationFn: async () => {
      // Validate form data
      if (!formData.destination) {
        throw new Error('Please select a destination');
      }
      if (!formData.dates.start || !formData.dates.end) {
        throw new Error('Please select both start and end dates');
      }
      if (formData.preferences.type === 'business' && formData.meetingDetails?.some(meeting => !meeting.date)) {
        throw new Error('Please specify dates for all business meetings');
      }

      // Calculate duration
      const startDate = formData.dates.start;
      const endDate = formData.dates.end;
      const duration = Math.ceil((endDate.getTime() - startDate.getTime()) / (1000 * 60 * 60 * 24)) + 1;

      // Format request for AI trip planner API endpoint
      const requestData = {
        destination: formData.destination,
        dates: {
          start: format(startDate, 'yyyy-MM-dd'),
          end: format(endDate, 'yyyy-MM-dd')
        },
        preferences: {
          pace: formData.preferences.pace,
          type: formData.preferences.type,
          interests: formData.preferences.interests
        },
        meetingDetails: formData.meetingDetails?.map(meeting => ({
          date: meeting.date || format(startDate, 'yyyy-MM-dd'),
          time: meeting.time,
          duration: meeting.duration,
          attendees: meeting.attendees,
          title: meeting.title || 'Business Meeting',
          location: meeting.location || 'Client Location',
          companyName: meeting.companyName || '',
          personName: meeting.personName || '',
          priority: 'high',
          preparationTime: 30,
          followUpTime: 30
        })) || [],
        travelPrompt: formData.travelPrompt || '',
        // Include arrivalDetails when meetings are present to ensure proper processing
        ...(formData.meetingDetails && formData.meetingDetails.length > 0 && {
          arrivalDetails: {
            transportType: 'flight',
            arrivalTime: format(startDate, 'yyyy-MM-dd') + 'T08:00:00Z',
            arrivalLocation: formData.destination,
            needsTransport: true,
            estimatedTravelTimeToHotel: 45,
            estimatedTravelTimeToMeeting: 30
          }
        })
      };

      // Only log summary for security
      // Debug logging for trip generation
      console.log('=== TRIP GENERATION DEBUG ===');
      console.log('Destination:', formData.destination);
      console.log('Duration:', duration, 'days');
      console.log('Start Date:', format(startDate, 'yyyy-MM-dd'));
      console.log('End Date:', format(endDate, 'yyyy-MM-dd'));
      console.log('Trip type:', formData.preferences.type);
      console.log('Interests:', formData.preferences.interests);
      console.log('Meeting details count:', requestData.meetingDetails.length);
      console.log('=====================================');
      const response = await axios.post('/api/ai-trip-planner/trip-plan', requestData);
      
      // Debug response
      console.log('=== TRIP GENERATION RESPONSE ===');
      console.log('Response status:', response.status);
      console.log('Response data keys:', Object.keys(response.data || {}));
      console.log('Trip plan destination:', response.data?.plan?.destination);
      console.log('Trip plan duration:', response.data?.plan?.duration);
      console.log('Days count:', response.data?.plan?.days?.length || 0);
      console.log('=====================================');
      
      return response.data.plan;
    },
    onSuccess: (data) => {
      // Validate that we have a complete trip plan before proceeding
      if (!data || !data.destination || !data.days || data.days.length === 0) {
        console.error('Incomplete trip plan data received:', data);
        toast({
          title: 'Trip plan incomplete',
          description: 'The generated trip plan is missing important details. Please try again.',
          variant: 'destructive',
        });
        // Reset to preferences step with clear retry option
        setCurrentStep(2);
        return;
      }
      
      // Save preferences after successful trip generation
      if (savedPreferences !== null) { // Only save if user is authenticated
        const preferencesToSave = {
          // Start with existing preferences to preserve all non-form fields
          ...(savedPreferences || {}),
          // Only override the three form-controlled fields
          interests: formData.preferences.interests,
          travelStyle: [formData.preferences.type],
          climatePreference: formData.preferences.pace,
        };
        
        console.log('💾 Saving preferences after successful trip generation');
        savePreferencesMutation.mutate(preferencesToSave);
      }
      
      // The new API returns the complete trip plan directly
      setTripPlan(data);
      setCurrentStep(4); // Step 4: Final trip plan view
      toast({
        title: 'Detailed trip plan generated!',
        description: `Your comprehensive ${data.duration || 'multi'}-day itinerary for ${data.destination} is ready with day-by-day activities, accommodations, and budget breakdown!`,
        variant: 'default',
      });
    },
    onError: (error) => {
      console.error('=== TRIP GENERATION ERROR ===');
      console.error('Error details:', error);
      console.error('Error response:', error.response?.data);
      console.error('Error status:', error.response?.status);
      console.error('=====================================');
      
      let errorMessage = error.response?.data?.message || error.message || 'An unexpected error occurred';
      let title = 'Trip plan generation failed';
      
      // Handle specific error types
      if (error.response?.status === 401) {
        title = 'Authentication required';
        errorMessage = 'Please log in to use AI trip planning features';
      } else if (error.response?.status === 503 || error.message.includes('timeout')) {
        title = 'Service temporarily unavailable';
        errorMessage = 'Our AI service is busy. Please try again in a moment.';
      }
      
      // Show detailed error information
      toast({
        title,
        description: `${errorMessage}. Please try again or adjust your preferences.`,
        variant: 'destructive',
      });
      
      // Reset to preferences step so user can try again without losing data
      setCurrentStep(2);
    },
  });

  // Function to handle activity booking
  const handleBookActivity = (activity: Activity) => {
    toast({
      title: 'Booking initiated',
      description: `You're about to book "${activity.title}" - This feature is coming soon!`,
      variant: 'default',
    });
  };


  // Function to handle exporting the plan as PDF
  const handleExportPlan = () => {
    if (!tripPlan) {
      toast({
        title: 'No trip plan',
        description: 'Please generate a trip plan first before exporting.',
        variant: 'destructive',
      });
      return;
    }

    try {
      // Create PDF document with enhanced formatting
      const pdf = new jsPDF();
      const pageWidth = pdf.internal.pageSize.getWidth();
      const margin = 25; // Enhanced margin
      const rightMargin = 25;
      const topMargin = 30;
      const bottomMargin = 30;
      let yPosition = topMargin;

      // Get days data (handle both frontend and backend structures)
      const daysList = tripPlan.days || tripPlan.itinerary;

      // Detect if this is a business trip using centralized utility
      const businessTrip = isBusinessTrip(daysList || []);

      // Helper function to add text with word wrapping
      const addWrappedText = (text: string, x: number, y: number, maxWidth: number, fontSize: number = 10) => {
        pdf.setFontSize(fontSize);
        const lines = pdf.splitTextToSize(text, maxWidth);
        pdf.text(lines, x, y);
        return y + (lines.length * fontSize * 0.4);
      };

      // Helper function to check if we need a new page
      const checkNewPage = (requiredSpace: number) => {
        if (yPosition + requiredSpace > pdf.internal.pageSize.getHeight() - bottomMargin) {
          pdf.addPage();
          yPosition = topMargin;
        }
      };

      // Enhanced title with business trip indicator (English only)
      pdf.setFontSize(20);
      pdf.setFont('helvetica', 'bold');
      const titleText = businessTrip 
        ? `✈️ Business Trip Plan: ${tripPlan.destination}`
        : `✈️ Trip Plan: ${tripPlan.destination}`;
      pdf.text(titleText, margin, yPosition);
      yPosition += 15;

      // Trip details (English only)
      pdf.setFontSize(12);
      pdf.setFont('helvetica', 'normal');
      if (businessTrip) {
        pdf.text(`📋 Trip Type: Business Travel`, margin, yPosition);
        yPosition += 8;
      }
      const startDate = new Date(tripPlan.startDate).toLocaleDateString('en-US');
      const endDate = new Date(tripPlan.endDate).toLocaleDateString('en-US');
      pdf.text(`📅 Dates: ${startDate} - ${endDate}`, margin, yPosition);
      yPosition += 8;
      pdf.text(`⏱️ Duration: ${tripPlan.duration} day${tripPlan.duration > 1 ? 's' : ''}`, margin, yPosition);
      yPosition += 15;

      if (daysList && Array.isArray(daysList)) {
        daysList.forEach((day: any, dayIndex: number) => {
          checkNewPage(40);

          // Day header (English only)
          pdf.setFontSize(14);
          pdf.setFont('helvetica', 'bold');
          const dayHeaderText = businessTrip 
            ? `Day ${dayIndex + 1}: Business Schedule`
            : `Day ${dayIndex + 1}`;
          pdf.text(dayHeaderText, margin, yPosition);
          yPosition += 10;

          if (day.theme && !businessTrip) {
            pdf.setFontSize(10);
            pdf.setFont('helvetica', 'italic');
            pdf.text(`Theme: ${day.theme}`, margin, yPosition);
            yPosition += 8;
          }

          // Sort activities for business trips - meetings first using centralized helper
          const sortedActivities = businessTrip && day.activities && Array.isArray(day.activities)
            ? [...day.activities].sort((a, b) => {
                const aIsMeeting = isBusinessMeeting(a);
                const bIsMeeting = isBusinessMeeting(b);
                if (aIsMeeting && !bIsMeeting) return -1;
                if (!aIsMeeting && bIsMeeting) return 1;
                return 0;
              })
            : day.activities || [];

          // Activities with enhanced business meeting details
          if (sortedActivities && Array.isArray(sortedActivities)) {
            sortedActivities.forEach((activity: any, activityIndex: number) => {
              checkNewPage(25);

              const activityName = activity.activity || activity.name || activity.title || 'Untitled Activity';
              const isMeeting = isBusinessMeeting(activity);

              // Enhanced business meeting formatting
              if (isMeeting && businessTrip) {
                // Special formatting for business meetings
                pdf.setFont('helvetica', 'bold');
                pdf.setFontSize(12);
                yPosition = addWrappedText(`🤝 ${activityName}`, margin + 10, yPosition, pageWidth - margin * 2 - 10, 12);
                yPosition += 3;
                
                pdf.setFont('helvetica', 'normal');
                pdf.setFontSize(10);
                
                // Venue (prominently displayed for business meetings)
                if (activity.location) {
                  yPosition = addWrappedText(`📍 Venue: ${activity.location}`, margin + 15, yPosition, pageWidth - margin * 2 - 15, 10);
                  yPosition += 3;
                }
                
                // Priority indicator for meetings
                if (activity.priority === 'high') {
                  pdf.setFont('helvetica', 'bold');
                  pdf.setTextColor(200, 0, 0); // Red text
                  yPosition = addWrappedText(`⚠️ HIGH PRIORITY MEETING`, margin + 15, yPosition, pageWidth - margin * 2 - 15, 10);
                  pdf.setTextColor(0, 0, 0); // Reset to black
                  yPosition += 3;
                }
              } else {
                // Regular activity formatting
                pdf.setFont('helvetica', 'bold');
                pdf.setFontSize(11);
                yPosition = addWrappedText(activityName, margin + 10, yPosition, pageWidth - margin * 2 - 10, 11);
                yPosition += 2;

                pdf.setFont('helvetica', 'normal');
                pdf.setFontSize(9);

                // Location
                if (activity.location) {
                  yPosition = addWrappedText(`📍 Location: ${activity.location}`, margin + 15, yPosition, pageWidth - margin * 2 - 15, 9);
                  yPosition += 2;
                }
              }

              // Time and duration
              if (activity.startTime || activity.duration) {
                let timeText = 'Time: ';
                if (activity.startTime) timeText += activity.startTime;
                if (activity.duration) timeText += ` (${activity.duration})`;
                yPosition = addWrappedText(timeText, margin + 15, yPosition, pageWidth - margin * 2 - 15, 9);
                yPosition += 2;
              }

              // Rating and reviews
              if (activity.rating) {
                let ratingText = `Rating: ${activity.rating} stars`;
                if (activity.reviewCount) ratingText += ` (${activity.reviewCount.toLocaleString()} reviews)`;
                yPosition = addWrappedText(ratingText, margin + 15, yPosition, pageWidth - margin * 2 - 15, 9);
                yPosition += 2;
              }

              // Category and price level
              let detailsText = '';
              if (activity.category) detailsText += `Category: ${activity.category}`;
              if (activity.priceLevel) {
                if (detailsText) detailsText += ' • ';
                // Safely handle price level - ensure it's a number
                const priceLevel = typeof activity.priceLevel === 'number' ? activity.priceLevel : 1;
                const clampedLevel = Math.max(1, Math.min(4, priceLevel)); // Clamp to 1-4 range
                detailsText += `Price: ${'$'.repeat(clampedLevel)}`;
              }
              if (activity.isOpen !== undefined) {
                if (detailsText) detailsText += ' • ';
                detailsText += activity.isOpen ? 'Open' : 'Closed';
              }
              if (detailsText) {
                yPosition = addWrappedText(detailsText, margin + 15, yPosition, pageWidth - margin * 2 - 15, 9);
                yPosition += 2;
              }

              // Opening hours
              if (activity.openingHours) {
                yPosition = addWrappedText(`Hours: ${activity.openingHours}`, margin + 15, yPosition, pageWidth - margin * 2 - 15, 9);
                yPosition += 2;
              }

              // Website and phone
              if (activity.website) {
                yPosition = addWrappedText(`Website: ${activity.website}`, margin + 15, yPosition, pageWidth - margin * 2 - 15, 8);
                yPosition += 2;
              }
              if (activity.phoneNumber) {
                yPosition = addWrappedText(`Phone: ${activity.phoneNumber}`, margin + 15, yPosition, pageWidth - margin * 2 - 15, 8);
                yPosition += 2;
              }

              // Description
              if (activity.description) {
                yPosition = addWrappedText(activity.description, margin + 15, yPosition, pageWidth - margin * 2 - 15, 9);
                yPosition += 2;
              }

              // Cost
              if (activity.cost) {
                yPosition = addWrappedText(`Cost: ${activity.cost}`, margin + 15, yPosition, pageWidth - margin * 2 - 15, 9);
                yPosition += 2;
              }

              yPosition += 5; // Space between activities
            });
          }

          // Day notes
          if (day.notes && Array.isArray(day.notes) && day.notes.length > 0) {
            checkNewPage(15);
            pdf.setFont('helvetica', 'italic');
            pdf.setFontSize(9);
            yPosition = addWrappedText('Notes: ' + day.notes.join('; '), margin + 10, yPosition, pageWidth - margin * 2 - 10, 9);
            yPosition += 8;
          }

          yPosition += 10; // Space between days
        });
      }

      // Trip notes
      if (tripPlan.notes && Array.isArray(tripPlan.notes) && tripPlan.notes.length > 0) {
        checkNewPage(25);
        pdf.setFontSize(12);
        pdf.setFont('helvetica', 'bold');
        pdf.text('Trip Notes', margin, yPosition);
        yPosition += 10;

        pdf.setFont('helvetica', 'normal');
        pdf.setFontSize(9);
        tripPlan.notes.forEach((note: string) => {
          yPosition = addWrappedText(`• ${note}`, margin + 5, yPosition, pageWidth - margin * 2 - 5, 9);
          yPosition += 3;
        });
      }

      // Footer
      const totalPages = pdf.getNumberOfPages();
      for (let i = 1; i <= totalPages; i++) {
        pdf.setPage(i);
        pdf.setFontSize(8);
        pdf.setFont('helvetica', 'normal');
        pdf.text(`Generated by TravelAI Platform - ${new Date().toLocaleDateString()}`, margin, pdf.internal.pageSize.getHeight() - 10);
        pdf.text(`Page ${i} of ${totalPages}`, pageWidth - margin - 30, pdf.internal.pageSize.getHeight() - 10);
      }

      // Save the PDF with appropriate filename (English only)
      const filePrefix = businessTrip ? 'business-trip' : 'trip-plan';
      const exportFileName = `${filePrefix}-${tripPlan.destination.replace(/[^a-z0-9]/gi, '_')}-${tripPlan.startDate}.pdf`;
      pdf.save(exportFileName);

      toast({
        title: 'Trip plan exported',
        description: `Successfully exported to ${exportFileName}`,
        variant: 'default',
      });
    } catch (error) {
      console.error('Export error:', error);
      toast({
        title: 'Export failed',
        description: 'There was an error exporting your trip plan. Please try again.',
        variant: 'destructive',
      });
    }
  };

  // Function to go to next step with proper validation
  const goToNextStep = () => {
    if (currentStep === 1) {
      if (!formData.destination) {
        toast({
          title: 'Destination required',
          description: 'Please select a destination for your trip',
          variant: 'destructive',
        });
        return;
      }
      if (!formData.dates.start || !formData.dates.end) {
        toast({
          title: 'Dates required',
          description: 'Please select both start and end dates for your trip',
          variant: 'destructive',
        });
        return;
      }
      if (isAfter(formData.dates.start, formData.dates.end)) {
        toast({
          title: 'Invalid dates',
          description: 'End date must be after start date',
          variant: 'destructive',
        });
        return;
      }
      
      // Sync planning data when moving from step 1 to step 2
      updatePlanning({
        destination: formData.destination,
        startDate: formData.dates.start,
        endDate: formData.dates.end,
        travelers: 1, // Default to 1 traveler for now
        preferences: {
          pace: formData.preferences.pace,
          type: formData.preferences.type,
          interests: formData.preferences.interests,
        }
      });
    }

    if (currentStep < 2) {
      setCurrentStep(currentStep + 1);
    } else if (currentStep === 2) {
      // Don't allow proceeding if already loading recommendations
      if (getRecommendationsMutation.isPending) {
        return;
      }
      getRecommendationsMutation.mutate(); // First get AI recommendations
    } else if (currentStep === 2.5) {
      // Don't allow proceeding if already generating plan
      if (generatePlanMutation.isPending) {
        return;
      }
      setCurrentStep(3); // Move to Step 3: Generation transition
      generatePlanMutation.mutate(); // Then generate trip plan with applied recommendations
    }
  };

  // Function to apply a recommendation
  const applyRecommendation = (recommendation: any) => {
    setAppliedRecommendations(prev => [...prev, recommendation]);
    toast({
      title: 'Recommendation Applied!',
      description: `Applied: ${recommendation.title}`,
      variant: 'default',
    });
  };

  // Function to remove an applied recommendation
  const removeAppliedRecommendation = (recommendationId: string) => {
    setAppliedRecommendations(prev => prev.filter(rec => rec.id !== recommendationId));
    toast({
      title: 'Recommendation Removed',
      description: 'The recommendation has been removed from your trip plan',
      variant: 'default',
    });
  };

  // Function to skip recommendations and proceed to trip generation
  const skipRecommendations = () => {
    // Don't allow skipping if already generating plan
    if (generatePlanMutation.isPending) {
      return;
    }
    setCurrentStep(3); // Move to generation step
    generatePlanMutation.mutate();
  };

  // Function to go to previous step
  const goToPreviousStep = () => {
    if (currentStep === 2.5) {
      setCurrentStep(2); // Go back to preferences from recommendations
    } else if (currentStep > 1) {
      setCurrentStep(currentStep - 1);
    }
  };

  // Show loading state during preferences fetch to prevent flicker
  if (isPreferencesLoading) {
    return (
      <div className="w-full max-w-3xl mx-auto">
        <Card className="bg-gradient-to-r from-gray-50 to-gray-100 border-gray-200 mb-6">
          <CardContent className="pt-6">
            <div className="flex items-center space-x-3">
              <div className="p-2 bg-gray-200 rounded-full animate-pulse">
                <Settings className="h-5 w-5 text-gray-400" />
              </div>
              <div>
                <h3 className="font-semibold text-gray-600">Loading Preferences...</h3>
                <p className="text-sm text-gray-500">
                  Checking your saved travel preferences
                </p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="w-full max-w-3xl mx-auto">
      {/* AI Preferences Active (BLUE) */}
      {hasUserPreferences && (
        <Card className="bg-gradient-to-r from-blue-500 to-blue-600 border-blue-600 text-white mb-6">
          <CardContent className="pt-6">
            <div className="flex items-center justify-between">
              <div className="flex items-center space-x-3">
                <div className="p-2 bg-white/20 rounded-full">
                  <Settings className="h-5 w-5 text-white" />
                </div>
                <div>
                  <h3 className="font-semibold text-white">AI Preferences Active</h3>
                  <p className="text-sm text-blue-50">
                    Your saved preferences will be used to personalize this trip plan
                  </p>
                </div>
              </div>
              <Button
                variant="outline"
                size="sm"
                onClick={() => setLocation('/preferences')}
                className="border-white/40 text-white hover:bg-white/10"
              >
                <Link className="h-4 w-4 mr-2" />
                Manage Preferences
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {/* No Preferences Notice (Amber) */}
      {!hasUserPreferences && (
        <Card className="bg-gradient-to-r from-amber-50 to-orange-50 border-amber-200 mb-6">
          <CardContent className="pt-6">
            <div className="flex items-center justify-between">
              <div className="flex items-center space-x-3">
                <div className="p-2 bg-amber-100 rounded-full">
                  <Heart className="h-5 w-5 text-amber-600" />
                </div>
                <div>
                  <h3 className="font-semibold text-amber-900">Set Your AI Preferences</h3>
                  <p className="text-sm text-amber-700">
                    Save your preferences for personalized travel recommendations
                  </p>
                </div>
              </div>
              <Button
                variant="outline"
                size="sm"
                onClick={() => setLocation('/preferences')}
                className="border-amber-200 text-amber-700 hover:bg-amber-50"
              >
                <Settings className="h-4 w-4 mr-2" />
                Set Preferences
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Progress Indicator */}
      <div className="mb-6">
        <div className="flex items-center justify-between">
          <div className="flex items-center">
            <div className={`flex items-center justify-center h-8 w-8 rounded-full ${currentStep >= 1 ? 'bg-primary text-primary-foreground' : 'bg-muted text-muted-foreground'}`}>
              <MapPin className="h-4 w-4" />
            </div>
            <div className={`h-1 w-12 ${currentStep >= 2 ? 'bg-primary' : 'bg-muted'} mx-2`}></div>
            <div className={`flex items-center justify-center h-8 w-8 rounded-full ${currentStep >= 2 ? 'bg-primary text-primary-foreground' : 'bg-muted text-muted-foreground'}`}>
              <Heart className="h-4 w-4" />
            </div>
            <div className={`h-1 w-12 ${currentStep >= 3 ? 'bg-primary' : 'bg-muted'} mx-2`}></div>
            <div className={`flex items-center justify-center h-8 w-8 rounded-full ${currentStep >= 3 ? 'bg-primary text-primary-foreground' : 'bg-muted text-muted-foreground'}`}>
              <CheckCircle className="h-4 w-4" />
            </div>
          </div>
          <div className="text-sm text-muted-foreground">
            Step {currentStep} of 3
          </div>
        </div>
        <div className="flex items-center justify-between mt-2 px-1">
          <span className={`text-xs ${currentStep >= 1 ? 'text-primary font-medium' : 'text-muted-foreground'}`}>
            Destination
          </span>
          <span className={`text-xs ${currentStep >= 2 ? 'text-primary font-medium' : 'text-muted-foreground'}`}>
            Preferences
          </span>
          <span className={`text-xs ${currentStep >= 3 ? 'text-primary font-medium' : 'text-muted-foreground'}`}>
            Your Plan
          </span>
        </div>
      </div>

      {/* Step 1: Destination and Dates */}
      {currentStep === 1 && (
        <Card>
          <CardHeader>
            <CardTitle>Where do you want to go?</CardTitle>
            <CardDescription>Select your destination, travel dates, and specify your arrival and hotel preferences</CardDescription>
          </CardHeader>

          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="destination">Destination</Label>
              <LocationSearch
                onLocationSelect={handleDestinationSelect}
                initialValue={formData.destination}
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="travelPrompt">Arrival and Hotel Preference (max 500 characters)</Label>
              <Input
                id="travelPrompt"
                value={formData.travelPrompt}
                onChange={(e) => handleTravelPromptChange(e.target.value)}
                placeholder="e.g., Land in Mumbai, stay at Taj Banjara"
                maxLength={500}
              />
              <p className="text-xs text-muted-foreground">
                {formData.travelPrompt.length}/500 characters
              </p>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="startDate">Start Date</Label>
                <Popover>
                  <PopoverTrigger asChild>
                    <Button
                      variant="outline"
                      className={cn(
                        "w-full justify-start text-left font-normal",
                        !formData.dates.start && "text-muted-foreground"
                      )}
                    >
                      <CalendarIcon className="mr-2 h-4 w-4" />
                      {formData.dates.start ? format(formData.dates.start, "PPP") : "Select date"}
                    </Button>
                  </PopoverTrigger>
                  <PopoverContent className="w-auto p-0">
                    <Calendar
                      mode="single"
                      selected={formData.dates.start}
                      onSelect={(date) => handleDateSelect(date, 'start')}
                      initialFocus
                      disabled={(date) => {
                        return isBefore(date, new Date());
                      }}
                    />
                  </PopoverContent>
                </Popover>
              </div>

              <div className="space-y-2">
                <Label htmlFor="endDate">End Date</Label>
                <Popover>
                  <PopoverTrigger asChild>
                    <Button
                      variant="outline"
                      className={cn(
                        "w-full justify-start text-left font-normal",
                        !formData.dates.end && "text-muted-foreground"
                      )}
                    >
                      <CalendarIcon className="mr-2 h-4 w-4" />
                      {formData.dates.end ? format(formData.dates.end, "PPP") : "Select date"}
                    </Button>
                  </PopoverTrigger>
                  <PopoverContent className="w-auto p-0">
                    <Calendar
                      mode="single"
                      selected={formData.dates.end}
                      onSelect={(date) => handleDateSelect(date, 'end')}
                      initialFocus
                      disabled={(date) => {
                        if (isBefore(date, new Date())) return true;
                        if (formData.dates.start && isBefore(date, formData.dates.start)) return true;
                        return false;
                      }}
                    />
                  </PopoverContent>
                </Popover>
              </div>
            </div>
          </CardContent>

          <CardFooter className="flex justify-end">
            <Button onClick={goToNextStep}>
              Continue
            </Button>
          </CardFooter>
        </Card>
      )}

      {/* Step 2: Trip Preferences */}
      {currentStep === 2 && (
        <Card>
          <CardHeader>
            <CardTitle>Customize your trip</CardTitle>
            <CardDescription>Tell us about your preferences so we can create a personalized plan</CardDescription>
          </CardHeader>

          <CardContent className="space-y-6">
            <div className="space-y-2">
              <Label>Trip Type</Label>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                <Button
                  type="button"
                  variant={formData.preferences.type === 'leisure' ? 'default' : 'outline'}
                  className="flex flex-col items-center justify-center h-20 gap-1"
                  onClick={() => handleTripTypeChange('leisure')}
                >
                  <Heart className="h-5 w-5" />
                  <span>Leisure</span>
                </Button>
                <Button
                  type="button"
                  variant={formData.preferences.type === 'business' ? 'default' : 'outline'}
                  className="flex flex-col items-center justify-center h-20 gap-1"
                  onClick={() => handleTripTypeChange('business')}
                >
                  <Briefcase className="h-5 w-5" />
                  <span>Business</span>
                </Button>
                <Button
                  type="button"
                  variant={formData.preferences.type === 'family' ? 'default' : 'outline'}
                  className="flex flex-col items-center justify-center h-20 gap-1"
                  onClick={() => handleTripTypeChange('family')}
                >
                  <Users className="h-5 w-5" />
                  <span>Family</span>
                </Button>
                <Button
                  type="button"
                  variant={formData.preferences.type === 'adventure' ? 'default' : 'outline'}
                  className="flex flex-col items-center justify-center h-20 gap-1"
                  onClick={() => handleTripTypeChange('adventure')}
                >
                  <Plane className="h-5 w-5" />
                  <span>Adventure</span>
                </Button>
              </div>
            </div>

            <div className="space-y-2">
              <Label>Trip Pace</Label>
              <div className="grid grid-cols-3 gap-2">
                <Button
                  type="button"
                  variant={formData.preferences.pace === 'relaxed' ? 'default' : 'outline'}
                  onClick={() => handlePaceChange('relaxed')}
                >
                  Relaxed
                </Button>
                <Button
                  type="button"
                  variant={formData.preferences.pace === 'moderate' ? 'default' : 'outline'}
                  onClick={() => handlePaceChange('moderate')}
                >
                  Moderate
                </Button>
                <Button
                  type="button"
                  variant={formData.preferences.pace === 'intensive' ? 'default' : 'outline'}
                  onClick={() => handlePaceChange('intensive')}
                >
                  Intensive
                </Button>
              </div>
            </div>

            {formData.preferences.type === 'business' && formData.meetingDetails && (
              <div className="space-y-3 border rounded-md p-3 bg-muted/20">
                <div className="flex justify-between items-center">
                  <Label className="font-medium">Meeting Details</Label>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={handleAddMeeting}
                  >
                    Add Meeting
                  </Button>
                </div>
                {formData.meetingDetails.map((meeting, index) => (
                  <div key={meeting.id} className="space-y-3 pt-2 border-t first:border-t-0">
                    <div className="flex justify-between items-center">
                      <Label className="text-sm font-medium">Meeting {index + 1}</Label>
                      {formData.meetingDetails!.length > 1 && (
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => handleRemoveMeeting(meeting.id)}
                        >
                          <Trash2 className="h-4 w-4 text-destructive" />
                        </Button>
                      )}
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                      <div className="space-y-1">
                        <Label htmlFor={`meetingDate-${meeting.id}`} className="text-xs">Meeting Date</Label>
                        <Popover>
                          <PopoverTrigger asChild>
                            <Button
                              variant="outline"
                              className={cn(
                                "w-full justify-start text-left font-normal",
                                !meeting.date && "text-muted-foreground"
                              )}
                            >
                              <CalendarIcon className="mr-2 h-4 w-4" />
                              {meeting.date ? format(new Date(meeting.date), "MMMM dd'th', yyyy") : "Select Date"}
                            </Button>
                          </PopoverTrigger>
                          <PopoverContent className="w-auto p-0">
                            <Calendar
                              mode="single"
                              selected={meeting.date ? new Date(meeting.date) : undefined}
                              onSelect={(date) => date && handleMeetingDetailsChange(meeting.id, 'date', format(date, "yyyy-MM-dd"))}
                              initialFocus
                              disabled={(date) => {
                                return isBefore(date, new Date(formData.dates.start!)) || isAfter(date, new Date(formData.dates.end!));
                              }}
                            />
                          </PopoverContent>
                        </Popover>
                      </div>
                      <div className="space-y-1">
                        <Label htmlFor={`meetingTime-${meeting.id}`} className="text-xs">Meeting Time</Label>
                        <Input
                          type="time"
                          id={`meetingTime-${meeting.id}`}
                          value={meeting.time}
                          onChange={(e) => handleMeetingDetailsChange(meeting.id, 'time', e.target.value)}
                        />
                      </div>
                      <div className="space-y-1">
                        <Label htmlFor={`duration-${meeting.id}`} className="text-xs">Duration (min)</Label>
                        <Select
                          value={meeting.duration.toString()}
                          onValueChange={(val) => handleMeetingDetailsChange(meeting.id, 'duration', parseInt(val))}
                        >
                          <SelectTrigger>
                            <SelectValue placeholder="Duration" />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="30">30 minutes</SelectItem>
                            <SelectItem value="60">60 minutes</SelectItem>
                            <SelectItem value="90">90 minutes</SelectItem>
                            <SelectItem value="120">2 hours</SelectItem>
                            <SelectItem value="180">3 hours</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>
                      <div className="space-y-1">
                        <Label htmlFor={`attendees-${meeting.id}`} className="text-xs">Number of Attendees</Label>
                        <Input
                          type="number"
                          id={`attendees-${meeting.id}`}
                          min={1}
                          max={50}
                          value={meeting.attendees}
                          onChange={(e) => handleMeetingDetailsChange(meeting.id, 'attendees', parseInt(e.target.value))}
                        />
                      </div>
                      <div className="space-y-1">
                        <Label htmlFor={`companyName-${meeting.id}`} className="text-xs">Company Name</Label>
                        <Input
                          type="text"
                          id={`companyName-${meeting.id}`}
                          placeholder="Enter company name"
                          value={meeting.companyName || ''}
                          onChange={(e) => handleMeetingDetailsChange(meeting.id, 'companyName', e.target.value)}
                        />
                      </div>
                      <div className="space-y-1">
                        <Label htmlFor={`personName-${meeting.id}`} className="text-xs">Person to Meet</Label>
                        <Input
                          type="text"
                          id={`personName-${meeting.id}`}
                          placeholder="Enter person's name"
                          value={meeting.personName || ''}
                          onChange={(e) => handleMeetingDetailsChange(meeting.id, 'personName', e.target.value)}
                        />
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}

            <div className="space-y-3">
              <Label>Interests (Select all that apply)</Label>
              <div className="grid grid-cols-2 gap-2">
                {interests.map((interest) => (
                  <div
                    key={interest.id}
                    className={`flex items-center border rounded-md p-2 cursor-pointer transition-colors ${
                      formData.preferences.interests.includes(interest.id)
                        ? 'border-primary bg-primary/10'
                        : 'border-input hover:bg-muted/50'
                    }`}
                    onClick={() => handleInterestToggle(interest.id)}
                  >
                    <Checkbox
                      id={`interest-${interest.id}`}
                      checked={formData.preferences.interests.includes(interest.id)}
                      className="mr-2"
                    />
                    <Label
                      htmlFor={`interest-${interest.id}`}
                      className="flex-1 cursor-pointer text-sm"
                    >
                      <span className="mr-1">{interest.icon}</span> {interest.label}
                    </Label>
                  </div>
                ))}
              </div>
            </div>
          </CardContent>

          <CardFooter className="flex justify-between">
            <Button variant="outline" onClick={goToPreviousStep}>
              Back
            </Button>
            <Button 
              onClick={goToNextStep} 
              disabled={generatePlanMutation.isPending || getRecommendationsMutation.isPending}
            >
              {getRecommendationsMutation.isPending ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Getting Recommendations...
                </>
              ) : generatePlanMutation.isPending ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Generating...
                </>
              ) : (
                'Continue to AI Analysis'
              )}
            </Button>
          </CardFooter>
        </Card>
      )}

      {/* Step 2.5: AI Recommendations */}
      {currentStep === 2.5 && (
        <Card className="bg-muted/30">
          <CardHeader>
            <CardTitle>🤖 AI Recommendations for Your Trip</CardTitle>
            <CardDescription>
              Our AI has analyzed your preferences and suggests these improvements for your {formData.destination} trip
            </CardDescription>
          </CardHeader>

          <CardContent className="space-y-4">
            {getRecommendationsMutation.isPending && (
              <div className="flex items-center justify-center py-8">
                <Loader2 className="h-8 w-8 animate-spin mr-3" />
                <span>Getting personalized AI recommendations...</span>
              </div>
            )}

            {aiRecommendations.length === 0 && !getRecommendationsMutation.isPending && (
              <div className="text-center py-8 text-muted-foreground">
                <p>No specific recommendations available at this time.</p>
                <p className="text-sm">We'll proceed with your original preferences.</p>
              </div>
            )}

            {aiRecommendations.length > 0 && (
              <div className="space-y-4">
                <div className="grid gap-3">
                  {aiRecommendations.map((recommendation) => (
                    <div
                      key={recommendation.id}
                      className="border rounded-lg p-4 bg-gradient-to-r from-slate-50 to-blue-50/30"
                    >
                      <div className="flex items-start justify-between">
                        <div className="flex-1">
                          <div className="flex items-center gap-2 mb-2">
                            <span className="text-lg">
                              {recommendation.type === 'timing_optimization' && '🕐'}
                              {recommendation.type === 'cost_reduction' && '💰'}
                              {recommendation.type === 'experience_enhancement' && '✨'}
                              {recommendation.type === 'weather_adjustment' && '🌤️'}
                            </span>
                            <span className="font-medium text-sm">{recommendation.title}</span>
                            <span className={`px-2 py-1 rounded text-xs font-medium
                              ${recommendation.type === 'timing_optimization' ? 'bg-blue-100 text-blue-800' : ''}
                              ${recommendation.type === 'cost_reduction' ? 'bg-green-100 text-green-800' : ''}
                              ${recommendation.type === 'experience_enhancement' ? 'bg-purple-100 text-purple-800' : ''}
                              ${recommendation.type === 'weather_adjustment' ? 'bg-yellow-100 text-yellow-800' : ''}
                            `}>
                              {recommendation.type.replace('_', ' ')}
                            </span>
                          </div>
                          
                          <p className="text-sm text-muted-foreground mb-2">
                            {recommendation.description}
                          </p>
                          
                          <div className="flex items-center justify-between mb-2">
                            <div className="text-xs text-green-600 font-medium">
                              Impact: {typeof recommendation.impact === 'object' && recommendation.impact ? 
                                `Cost: ${recommendation.impact.cost || 0}, Time: ${recommendation.impact.time || 0}min, Experience: ${recommendation.impact.experience || 0}` : 
                                recommendation.impact || 'N/A'
                              }
                            </div>
                            <div className="text-xs text-muted-foreground">
                              Confidence: {Math.round(recommendation.confidence * 100)}%
                            </div>
                          </div>

                          <div className="text-xs text-slate-600 italic mb-3">
                            {recommendation.reasoning}
                          </div>

                          <div className="flex gap-2">
                            {appliedRecommendations.find(rec => rec.id === recommendation.id) ? (
                              <Button
                                size="sm"
                                variant="outline"
                                onClick={() => removeAppliedRecommendation(recommendation.id)}
                                className="bg-green-50 border-green-200 text-green-700"
                              >
                                ✓ Applied - Click to Remove
                              </Button>
                            ) : (
                              <Button
                                size="sm"
                                onClick={() => applyRecommendation(recommendation)}
                                className="bg-blue-600 hover:bg-blue-700"
                              >
                                Apply This Suggestion
                              </Button>
                            )}
                          </div>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>

                {appliedRecommendations.length > 0 && (
                  <div className="mt-4 p-3 bg-green-50 border border-green-200 rounded-lg">
                    <h4 className="font-medium text-green-800 mb-2">
                      ✓ Applied Recommendations ({appliedRecommendations.length})
                    </h4>
                    <div className="space-y-1">
                      {appliedRecommendations.map((rec) => (
                        <p key={rec.id} className="text-sm text-green-700">
                          • {rec.title}
                        </p>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}
          </CardContent>

          <CardFooter className="flex justify-between">
            <Button variant="outline" onClick={goToPreviousStep}>
              Back to Preferences
            </Button>
            <div className="flex gap-2">
              <Button 
                variant="outline" 
                onClick={skipRecommendations}
                disabled={generatePlanMutation.isPending || getRecommendationsMutation.isPending}
              >
                {generatePlanMutation.isPending ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    Generating...
                  </>
                ) : (
                  'Skip Recommendations'
                )}
              </Button>
              <Button 
                onClick={goToNextStep}
                disabled={generatePlanMutation.isPending || getRecommendationsMutation.isPending}
                className="bg-gradient-to-r from-purple-600 to-blue-600 hover:from-purple-700 hover:to-blue-700"
              >
                {generatePlanMutation.isPending ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    Generating Trip...
                  </>
                ) : (
                  <>
                    Generate Trip Plan
                    {appliedRecommendations.length > 0 && (
                      <span className="ml-2 bg-white/20 px-2 py-1 rounded text-xs">
                        +{appliedRecommendations.length} suggestions
                      </span>
                    )}
                  </>
                )}
              </Button>
            </div>
          </CardFooter>
        </Card>
      )}

      {/* Step 3: Generating Trip Plan */}
      {currentStep === 3 && (
        <Card className="bg-muted/30">
          <CardHeader>
            <CardTitle>🎯 Generating Your Personalized Trip Plan</CardTitle>
            <CardDescription>
              Our AI is creating a detailed itinerary for your {formData.destination} trip
              {appliedRecommendations.length > 0 && (
                <span className="block mt-2 text-green-600 font-medium">
                  ✨ Incorporating {appliedRecommendations.length} AI recommendation{appliedRecommendations.length !== 1 ? 's' : ''}
                </span>
              )}
            </CardDescription>
          </CardHeader>

          <CardContent className="space-y-4">
            <div className="flex items-center justify-center py-8">
              <Loader2 className="h-8 w-8 animate-spin mr-3 text-primary" />
              <div className="text-center">
                <p className="text-lg font-medium">
                  {generatePlanMutation.isPending ? 'Creating your trip plan...' : 'Preparing to generate...'}
                </p>
                <p className="text-sm text-muted-foreground mt-1">
                  This may take up to 30 seconds as we craft the perfect itinerary
                </p>
                <p className="text-xs text-muted-foreground mt-2">
                  Please don't navigate away - we're building something amazing!
                </p>
              </div>
            </div>
            
            {generatePlanMutation.isError && (
              <div className="mt-4 p-4 bg-red-50 border border-red-200 rounded-lg">
                <p className="text-red-800 font-medium mb-2">Generation failed</p>
                <p className="text-red-700 text-sm mb-3">
                  There was an issue creating your trip plan. You can try again or adjust your preferences.
                </p>
                <div className="flex gap-2">
                  <Button 
                    size="sm" 
                    variant="outline" 
                    onClick={() => generatePlanMutation.mutate()}
                    disabled={generatePlanMutation.isPending}
                  >
                    {generatePlanMutation.isPending ? (
                      <><Loader2 className="mr-2 h-3 w-3 animate-spin" /> Retrying...</>
                    ) : (
                      'Try Again'
                    )}
                  </Button>
                  <Button size="sm" variant="outline" onClick={() => setCurrentStep(2)}>
                    Adjust Preferences
                  </Button>
                </div>
              </div>
            )}

            {appliedRecommendations.length > 0 && (
              <div className="mt-6 p-4 bg-green-50 border border-green-200 rounded-lg">
                <h4 className="font-medium text-green-800 mb-2">
                  ✨ AI Recommendations Being Applied:
                </h4>
                <div className="space-y-2">
                  {appliedRecommendations.map((rec) => (
                    <div key={rec.id} className="flex items-start gap-2">
                      <div className="w-2 h-2 bg-green-500 rounded-full mt-2 flex-shrink-0"></div>
                      <div>
                        <p className="text-sm font-medium text-green-700">{rec.title}</p>
                        <p className="text-xs text-green-600">{rec.description}</p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {/* Step 4: Final Trip Plan View */}
      {currentStep === 4 && tripPlan && (
        <div className="space-y-4">
          <Card className="bg-muted/30">
            <CardHeader className="pb-2">
              <CardTitle>Your Trip Plan is Ready!</CardTitle>
              <CardDescription>
                We've created a personalized itinerary for your trip to {formData.destination}
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="flex flex-wrap gap-2 mb-4">
                <div className="bg-primary/10 text-primary rounded-full px-3 py-1 text-sm flex items-center">
                  <CalendarIcon2 className="h-3.5 w-3.5 mr-1" />
                  {format(new Date(tripPlan.startDate), 'MMM d')} - {format(new Date(tripPlan.endDate), 'MMM d, yyyy')}
                </div>
                <div className="bg-primary/10 text-primary rounded-full px-3 py-1 text-sm flex items-center">
                  <Clock className="h-3.5 w-3.5 mr-1" />
                  {formData.preferences.pace} pace
                </div>
                <div className="bg-primary/10 text-primary rounded-full px-3 py-1 text-sm flex items-center">
                  <User className="h-3.5 w-3.5 mr-1" />
                  {formData.preferences.type} trip
                </div>
                {formData.preferences.interests.length > 0 && (
                  <div className="bg-primary/10 text-primary rounded-full px-3 py-1 text-sm flex items-center truncate max-w-[200px]">
                    <Heart className="h-3.5 w-3.5 mr-1 shrink-0" />
                    <span className="truncate">
                      {formData.preferences.interests.map(id => 
                        interests.find(i => i.id === id)?.label
                      ).join(', ')}
                    </span>
                  </div>
                )}
              </div>
            </CardContent>
          </Card>

          <TripPlanView 
            plan={tripPlan} 
            onBookActivity={handleBookActivity}
            onExportPlan={handleExportPlan}
          />

          {/* Booking Options - Smart recommendations based on AI trip plan */}
          <BookingOptions tripPlan={tripPlan} />

          <div className="flex justify-between">
            <Button variant="outline" onClick={goToPreviousStep}>
              Adjust Preferences
            </Button>
            <Button variant="default" onClick={() => {
              // Reset all state for new trip
              setCurrentStep(1);
              setTripPlan(null);
              setAiRecommendations([]);
              setAppliedRecommendations([]);
              setFormData({
                destination: '',
                travelPrompt: '',
                dates: { start: undefined, end: undefined },
                preferences: { pace: 'moderate', type: 'leisure', interests: [] },
              });
            }}>
              Plan New Trip
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}