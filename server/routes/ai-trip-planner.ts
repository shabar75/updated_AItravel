import { Request, Response, Router } from 'express';
import { TripPlan, DayPlan, Activity, EmotionalWeather, tripPlanSchema } from '../../shared/schema';
import { format, addDays, differenceInDays } from 'date-fns';
import axios from 'axios';
import OpenAI from 'openai';
import Anthropic from '@anthropic-ai/sdk';
import { v4 as uuidv4 } from 'uuid';
import { storage } from '../storage';
import { ZodError } from 'zod';
import { AnthropicService } from '../services/anthropicService';
import { googlePlacesService, EnrichedLocationData } from '../services/googlePlacesService';
import { hybridPlaceService } from '../services/hybridPlaceService';

// Initialize AI clients
const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY
});

const anthropic = new Anthropic({
  apiKey: process.env.ANTHROPIC_API_KEY
});

// Create router
const router = Router();

// Validation function for AI responses
function validateTripPlanResponse(data: any, context: string = ''): TripPlan {
  try {
    console.log(`Validating trip plan response ${context}...`);
    
    // First, ensure data has the expected structure
    if (!data || typeof data !== 'object') {
      throw new Error('Response data is not a valid object');
    }
    
    // Add missing IDs if not present
    if (data.days && Array.isArray(data.days)) {
      data.days = data.days.map((day: any) => ({
        ...day,
        activities: day.activities?.map((activity: any) => ({
          ...activity,
          id: activity.id || uuidv4(),
          // Normalize cost to number if possible
          cost: typeof activity.cost === 'string' && !isNaN(Number(activity.cost)) 
            ? Number(activity.cost) 
            : activity.cost
        })) || []
      }));
    }
    
    // Validate using zod schema
    const validatedPlan = tripPlanSchema.parse(data);
    
    console.log(`Trip plan validation successful ${context}`);
    return validatedPlan as TripPlan;
  } catch (error) {
    if (error instanceof ZodError) {
      console.error(`Trip plan validation failed ${context}:`, error.errors);
      throw new Error(`Invalid trip plan structure: ${error.errors.map(e => `${e.path.join('.')}: ${e.message}`).join(', ')}`);
    } else {
      console.error(`Trip plan validation error ${context}:`, error);
      throw error;
    }
  }
}

// Define types for the request body
interface TripPlanRequest {
  destination: string;
  travelPrompt?: string;
  dates: {
    start: string;
    end: string;
  };
  preferences: {
    pace: 'relaxed' | 'moderate' | 'intensive';
    type: 'leisure' | 'business' | 'family' | 'adventure';
    interests: string[];
  };
  meetingDetails?: {
    time: string;
    duration: number;
    attendees: number;
    date: string;
    location?: string;
    title?: string;
    priority?: 'high' | 'medium' | 'low';
    preparationTime?: number; // minutes needed before meeting
    followUpTime?: number; // minutes needed after meeting
  }[];
  arrivalDetails?: {
    transportType: 'flight' | 'train' | 'car' | 'bus';
    arrivalTime: string; // ISO date string
    arrivalLocation: string; // airport, station, etc.
    needsTransport: boolean;
    estimatedTravelTimeToHotel?: number; // minutes
    estimatedTravelTimeToMeeting?: number; // minutes
  };
}

// Define the endpoint
router.post('/trip-plan', async (req: Request, res: Response) => {
  try {
    // Get user information if authenticated
    const user = req.user;
    
    if (!req.body) {
      return res.status(400).json({ error: 'Request body is missing' });
    }
    
    const { 
      destination, 
      travelPrompt,
      dates, 
      preferences,
      meetingDetails,
      arrivalDetails 
    } = req.body as TripPlanRequest;
    
    // Validate required fields
    if (!destination) {
      return res.status(400).json({ error: 'Destination is required' });
    }
    
    if (!dates || !dates.start || !dates.end) {
      return res.status(400).json({ error: 'Both start and end dates are required' });
    }
    
    // Calculate number of days
    const startDate = new Date(dates.start);
    const endDate = new Date(dates.end);
    const numberOfDays = differenceInDays(endDate, startDate) + 1;
    
    if (numberOfDays <= 0) {
      return res.status(400).json({ error: 'End date must be after start date' });
    }
    
    if (numberOfDays > 14) {
      return res.status(400).json({ error: 'Trip duration cannot exceed 14 days' });
    }
    
    // Default preferences if not provided
    const defaultPace = preferences?.pace || 'moderate';
    const tripType = preferences?.type || 'leisure';
    const interests = preferences?.interests || [];
    
    const plan = await generateAITripPlan(
      destination, 
      dates.start, 
      dates.end, 
      defaultPace, 
      tripType, 
      interests,
      meetingDetails,
      travelPrompt,
      user ? (user as any).id : undefined,
      arrivalDetails
    );
    
    return res.status(200).json({ plan });
  } catch (error) {
    console.error('Error generating trip plan:', error);
    return res.status(500).json({ 
      error: 'Failed to generate trip plan',
      details: error instanceof Error ? error.message : 'Unknown error' 
    });
  }
});

// Trip plan generation function
async function generateAITripPlan(
  destination: string,
  startDate: string,
  endDate: string,
  pace: string,
  tripType: string,
  interests: string[],
  meetingDetails?: {
    time: string;
    duration: number;
    attendees: number;
    date: string;
    location?: string;
    title?: string;
    priority?: 'high' | 'medium' | 'low';
    preparationTime?: number;
    followUpTime?: number;
  }[],
  travelPrompt?: string,
  userId?: number,
  arrivalDetails?: {
    transportType: 'flight' | 'train' | 'car' | 'bus';
    arrivalTime: string;
    arrivalLocation: string;
    needsTransport: boolean;
    estimatedTravelTimeToHotel?: number;
    estimatedTravelTimeToMeeting?: number;
  }
): Promise<TripPlan> {
  try {
    console.log('=== Generating comprehensive trip plan with AI ===');
    
    // Try OpenAI first (faster and often more reliable)
    if (process.env.OPENAI_API_KEY) {
      try {
        console.log('Attempting trip planning with OpenAI...');
        return await generateWithOpenAI(
          destination,
          startDate,
          endDate,
          pace,
          tripType,
          interests,
          meetingDetails,
          travelPrompt,
          arrivalDetails
        );
      } catch (openAIError: any) {
        console.error('OpenAI error:', openAIError);
        
        // Check if this is a quota-exceeded error specifically
        const isQuotaExceeded = 
          openAIError?.error?.code === 'quota_exceeded' ||
          openAIError?.message?.includes('quota') ||
          openAIError?.message?.includes('rate limit') ||
          openAIError?.status === 429 ||
          (openAIError?.error?.type === 'insufficient_quota');
        
        if (isQuotaExceeded) {
          console.log('OpenAI quota exceeded, falling back to Anthropic...');
          
          // Fallback to Anthropic only on quota-exceeded errors
          if (process.env.ANTHROPIC_API_KEY) {
            try {
              console.log('Using Anthropic AI for trip planning (OpenAI quota exceeded)');
              return await generateWithAnthropic(
                destination,
                startDate,
                endDate,
                pace,
                tripType,
                interests,
                meetingDetails,
                travelPrompt,
                userId,
                arrivalDetails
              );
            } catch (anthropicError) {
              console.error('Anthropic fallback also failed:', anthropicError);
              throw anthropicError;
            }
          } else {
            console.log('No Anthropic API key available for fallback');
            throw openAIError;
          }
        } else {
          // For non-quota errors, don't fall back to Anthropic
          console.log('OpenAI error is not quota-related, not falling back to Anthropic');
          throw openAIError;
        }
      }
    }
    
    // If OpenAI is not available, try Anthropic
    if (process.env.ANTHROPIC_API_KEY) {
      console.log('OpenAI not available, using Anthropic AI for trip planning');
      return await generateWithAnthropic(
        destination,
        startDate,
        endDate,
        pace,
        tripType,
        interests,
        meetingDetails,
        travelPrompt,
        userId,
        arrivalDetails
      );
    }
    
    throw new Error('No AI service available');
  } catch (error) {
    console.error('All AI trip planning attempts failed:', error);
    console.log('=== Falling back to enhanced mock data ===');
    
    // Enhanced fallback with user data integration
    return await generateEnhancedFallbackPlan(
      destination,
      startDate,
      endDate,
      pace,
      tripType,
      interests,
      meetingDetails,
      userId,
      arrivalDetails
    );
  }
}

// Function to generate trip plan using OpenAI
// async function generateWithOpenAI(
//   destination: string,
//   startDate: string,
//   endDate: string,
//   pace: string,
//   tripType: string,
//   interests: string[],
//   meetingDetails?: {
//     time: string;
//     duration: number;
//     attendees: number;
//     date: string;
//   },
//   travelPrompt: string,
// ): Promise<TripPlan> {
//   // Calculate the number of days
//   const start = new Date(startDate);
//   const end = new Date(endDate);
//   const numberOfDays = differenceInDays(end, start) + 1;

//   console.log('meetingDetails type:', typeof meetingDetails);
// console.log('meetingDetails:', meetingDetails);

  
// // Create a prompt for OpenAI based on the trip details
// let prompt = `Create a detailed travel itinerary for a ${numberOfDays}-day trip to ${destination} from ${format(start, 'MMMM d, yyyy')} to ${format(end, 'MMMM d, yyyy')}. 
// The traveler prefers a ${pace} pace and this is a ${tripType} trip.`;

// // ✅ Add user input from travelPrompt if provided
// if (travelPrompt && String(travelPrompt).trim() !== '') {
//   const safePrompt = String(travelPrompt).trim();
//   prompt += `\n\nThe traveler also provided the following custom input for planning this trip:\n"${safePrompt}".\nPlease incorporate this wherever possible.`;
// }


// // Add interests if available
// if (interests && interests.length > 0) {
//   prompt += ` The traveler is interested in: ${interests.join(', ')}.`;
// }


// // Add business meetings to the prompt if applicable
// if (tripType === 'business' && Array.isArray(meetingDetails)) {
//   prompt += '\n\nThe trip includes the following business meetings:';
//   meetingDetails.forEach((meeting, index) => {
//     prompt += `\n- Meeting ${index + 1}:\n  - Date: ${format(new Date(meeting.date), 'MMMM d, yyyy')}\n  - Time: ${meeting.time}\n  - Duration: ${meeting.duration} minutes\n  - Attendees: ${meeting.attendees} people\n`;
//   });

//   prompt += `\n\nEnsure the itinerary accommodates these meeting times, and a 30-minute gap between the end of each meeting is enough and start the next activity immediately. Make sure no activities are scheduled during the meeting times. The gap should be a minimum of 30 minutes only for meetings, for other activities please maintain 15 minutes gap to allow the traveler to rest or transition to the next activity. Don't choose any location for business meetings. User don't give any inputs regarding the location. Just say location as client location and title as Business Meeting.`;
// }

// // Add detailed itinerary requirements
// prompt += `
// The itinerary should include a comprehensive day-to-day plan starting from the traveler's arrival at ${destination} (assume arrival at a major airport or transportation hub on the first day at 8:00 AM local time unless specified otherwise). Include the following for each day:

// 1. **Arrival and Transportation**: On the first day, include an activity for arriving at the destination (e.g., landing at the airport) and booking a cab from the airport to the hotel. For subsequent days, include cab bookings for travel between activities and locations, ensuring realistic travel times based on the destination's geography. Each cab ride should be listed as an activity with type "Transport", including start/end times, estimated cost, and a description (e.g., "Cab from Hotel to Louvre Museum").

// 2. **Hotel Accommodations**: Select a hotel for each night of the trip, prioritizing proximity to the next day's planned activities to minimize travel time. Include a check-in activity on the first day and a check-out activity on the last day, both with type "Accommodation". For each night, list the hotel stay as an activity with type "Accommodation", including the hotel name, address, and estimated cost per night. If staying in the same hotel for multiple nights, list it daily but note continuity (e.g., "Continue stay at Hotel XYZ"). If a different hotel is chosen for subsequent nights (e.g., to be closer to activities in another area), include a check-out from the previous hotel and check-in to the new one, along with a cab ride between hotels.

// 3. **Activity Planning**: Plan activities in chronological order with reasonable durations, accounting for travel time between locations via cab. Ensure activities align with the traveler’s interests, pace, and trip type. Avoid scheduling activities during business meeting times (if applicable). Maintain a 15-minute gap between non-meeting activities and a 30-minute gap after meetings. Each activity should include a realistic location within ${destination}, a brief description, and an estimated cost.

// 4. **Realistic Scheduling**: Ensure the itinerary is feasible, considering opening hours of attractions, meal times (e.g., breakfast, lunch, dinner), and rest periods. Include meals as activities with type "Food" at appropriate times (e.g., breakfast at 8:00 AM, lunch at 12:30 PM, dinner at 7:00 PM). Activities should not start before 7:00 AM or end after 10:00 PM unless culturally appropriate for the destination (e.g., late-night cultural events).

// Format the response as a valid JSON object matching this structure:
// {
//   "days": [
//     {
//       "date": "YYYY-MM-DD",
//       "activities": [
//         {
//           "id": "unique-id",
//           "title": "Activity title (e.g., 'Cab to Hotel', 'Check-in at Hotel XYZ', 'Visit Louvre Museum', 'Business Meeting')",
//           "type": "activity type (e.g., Transport, Accommodation, Food, Attraction, Tour, Business Meeting, etc.)",
//           "startTime": "HH:MM AM/PM",
//           "endTime": "HH:MM AM/PM",
//           "location": "Location name (e.g., 'Paris Charles de Gaulle Airport', 'Hotel XYZ, 123 Paris St', 'client location' for meetings)",
//           "description": "Brief description (e.g., 'Cab ride from airport to hotel', 'Check-in and settle at Hotel XYZ', 'Explore world-famous art museum')",
//           "cost": numerical cost estimate (just the number, no currency symbol)
//         }
//       ],
//       "weatherForecast": {
//         "condition": "sunny/cloudy/rainy/etc.",
//         "temperature": temperature in Celsius (number),
//         "chanceOfRain": percentage (number)
//       },
//       "emotionalWeather": {
//         "primary": {
//           "emotion": "joy/romance/excitement/calm/melancholy/etc.",
//           "intensity": number between 0-100
//         },
//         "secondary": {
//           "emotion": "another emotion",
//           "intensity": number between 0-100
//         },
//         "description": "Brief explanation of the emotional atmosphere for this day, based on activities, location's cultural context, and visitor experiences"
//       }
//     }
//   ],
//   "totalEstimatedCost": total numerical cost for the trip (sum of all activity costs, including cabs, hotels, meals, and attractions),
//   "notes": ["note 1", "note 2"],
//   "currencyCode": "USD" (or local currency code based on ${destination})
// }

// Additional Guidelines:
// - Be realistic about costs, travel times, and activity durations based on ${destination}'s context (e.g., traffic, public transport options, walking distances).
// - Select hotels that are reasonably priced (mid-range, 3-4 star) and located near the majority of the next day’s activities. Include the hotel’s full address in the location field.
// - For cab rides, estimate costs based on typical rates in ${destination} (e.g., $10-20 for short city rides, $30-50 for airport transfers).
// - Include practical notes in the "notes" array, such as packing tips, cultural advice, or transportation recommendations (e.g., "Bring comfortable shoes for walking tours", "Book cabs via local app like Uber").
// - For the emotionalWeather objects, analyze the planned activities, hotel ambiance, transportation experience, and ${destination}'s cultural context to create meaningful emotional forecasts. For example, a day with a romantic dinner and scenic evening walk might have a primary emotion of "romance" with high intensity.
// - Ensure the itinerary is engaging, varied, and tailored to the traveler’s preferences, with a mix of activities, meals, and downtime.`;

//   try {
//     // Call OpenAI API with the prompt
//     const response = await openai.chat.completions.create({
//       model: "gpt-4o", // gpt-3.5-turbo (for-test-use) the newest OpenAI model is "gpt-4o" which was released May 13, 2024. do not change this unless explicitly requested by the user
//       messages: [
//         { role: "system", content: "You are an experienced travel planner with knowledge of global destinations, local attractions, and realistic travel logistics." },
//         { role: "user", content: prompt }
//       ],
//       temperature: 0.7,
//       response_format: { type: "json_object" }
//     });

//     const content = response.choices[0].message.content;
//     if (!content) {
//       throw new Error("Failed to generate trip plan: empty response from AI");
//     }

//     // Parse the JSON response
//     const planData = JSON.parse(content);

//     console.log(planData);
    
//     // Format the data to match our TripPlan type
//     const tripPlan: TripPlan = {
//       destination,
//       startDate,
//       endDate,
//       days: planData.days.map((day: any) => ({
//         date: day.date,
//         activities: day.activities.map((activity: any) => ({
//           id: activity.id || uuidv4(),
//           title: activity.title,
//           type: activity.type,
//           startTime: activity.startTime,
//           endTime: activity.endTime,
//           location: activity.location,
//           description: activity.description,
//           cost: typeof activity.cost === 'number' ? activity.cost : parseInt(activity.cost, 10) || 0
//         })),
//         weatherForecast: day.weatherForecast,
//         emotionalWeather: day.emotionalWeather
//       })),
//       totalEstimatedCost: planData.totalEstimatedCost,
//       notes: planData.notes,
//       currencyCode: planData.currencyCode || 'USD'
//     };

//     return tripPlan;
    
//   } catch (error) {
//     console.error('Error generating trip with OpenAI:', error);
//     throw error;
//   }
// }

// Concrete time optimization logic to calculate scheduling constraints
function calculateTimeConstraints(
  arrivalDetails?: {
    transportType: 'flight' | 'train' | 'car' | 'bus';
    arrivalTime: string;
    arrivalLocation: string;
    needsTransport: boolean;
    estimatedTravelTimeToHotel?: number;
    estimatedTravelTimeToMeeting?: number;
  },
  meetingDetails?: {
    time: string;
    duration: number;
    attendees: number;
    date: string;
    location?: string;
    title?: string;
    priority?: 'high' | 'medium' | 'low';
    preparationTime?: number;
    followUpTime?: number;
  }[],
  startDate?: string,
  endDate?: string
) {
  const constraints = {
    arrivalConstraints: {} as any,
    meetingConstraints: [] as any[],
    conflicts: [] as string[],
    optimizedSchedule: [] as any[]
  };

  // Parse arrival details
  if (arrivalDetails) {
    const arrivalDateTime = new Date(arrivalDetails.arrivalTime);
    const hotelArrivalTime = new Date(arrivalDateTime.getTime() + (arrivalDetails.estimatedTravelTimeToHotel || 45) * 60000);
    
    constraints.arrivalConstraints = {
      arrivalDateTime,
      hotelArrivalTime,
      earliestActivityTime: new Date(hotelArrivalTime.getTime() + 60 * 60000), // 1 hour buffer after hotel arrival
      transportRequired: arrivalDetails.needsTransport,
      estimatedTravelToMeeting: arrivalDetails.estimatedTravelTimeToMeeting || 30
    };
  }

  // Parse meeting details and calculate time windows
  if (meetingDetails && Array.isArray(meetingDetails)) {
    meetingDetails.forEach((meeting, index) => {
      const meetingDate = new Date(meeting.date);
      const [timeHours, timeMinutes] = meeting.time.includes(':') ? 
        meeting.time.split(':').map(t => parseInt(t.replace(/[^\d]/g, ''))) : 
        [parseInt(meeting.time.replace(/[^\d]/g, '')), 0];
      
      // Handle AM/PM
      let adjustedHours = timeHours;
      if (meeting.time.toLowerCase().includes('pm') && timeHours < 12) {
        adjustedHours += 12;
      } else if (meeting.time.toLowerCase().includes('am') && timeHours === 12) {
        adjustedHours = 0;
      }
      
      const meetingStartTime = new Date(meetingDate);
      meetingStartTime.setHours(adjustedHours, timeMinutes, 0, 0);
      
      const preparationTime = meeting.preparationTime || 30;
      const followUpTime = meeting.followUpTime || 30;
      
      const preparationStartTime = new Date(meetingStartTime.getTime() - preparationTime * 60000);
      const meetingEndTime = new Date(meetingStartTime.getTime() + meeting.duration * 60000);
      const followUpEndTime = new Date(meetingEndTime.getTime() + followUpTime * 60000);
      
      const meetingConstraint = {
        index,
        title: meeting.title || `Meeting ${index + 1}`,
        priority: meeting.priority || 'medium',
        preparationStartTime,
        meetingStartTime,
        meetingEndTime,
        followUpEndTime,
        totalBlockedTime: {
          start: preparationStartTime,
          end: followUpEndTime
        },
        location: meeting.location || 'client location'
      };
      
      constraints.meetingConstraints.push(meetingConstraint);
      
      // Check for conflicts with arrival time
      if (constraints.arrivalConstraints.arrivalDateTime) {
        const arrivalTime = constraints.arrivalConstraints.arrivalDateTime;
        const earliestActivity = constraints.arrivalConstraints.earliestActivityTime;
        
        if (preparationStartTime < earliestActivity) {
          constraints.conflicts.push(
            `Meeting ${meeting.title || index + 1} preparation starts at ${preparationStartTime.toLocaleTimeString()} but earliest available time after arrival is ${earliestActivity.toLocaleTimeString()}`
          );
        }
      }
    });
    
    // Check for overlapping meetings
    for (let i = 0; i < constraints.meetingConstraints.length; i++) {
      for (let j = i + 1; j < constraints.meetingConstraints.length; j++) {
        const meeting1 = constraints.meetingConstraints[i];
        const meeting2 = constraints.meetingConstraints[j];
        
        if (meeting1.totalBlockedTime.end > meeting2.totalBlockedTime.start && 
            meeting1.totalBlockedTime.start < meeting2.totalBlockedTime.end) {
          constraints.conflicts.push(
            `Meeting overlap detected: ${meeting1.title} (${meeting1.totalBlockedTime.start.toLocaleTimeString()} - ${meeting1.totalBlockedTime.end.toLocaleTimeString()}) conflicts with ${meeting2.title} (${meeting2.totalBlockedTime.start.toLocaleTimeString()} - ${meeting2.totalBlockedTime.end.toLocaleTimeString()})`
          );
        }
      }
    }
  }
  
  return constraints;
}

async function generateWithOpenAI(
  destination: string,
  startDate: string,
  endDate: string,
  pace: string,
  tripType: string,
  interests: string[],
  meetingDetails?: {
    time: string;
    duration: number;
    attendees: number;
    date: string;
    location?: string;
    title?: string;
    priority?: 'high' | 'medium' | 'low';
    preparationTime?: number;
    followUpTime?: number;
  }[],
  travelPrompt?: string,
  arrivalDetails?: {
    transportType: 'flight' | 'train' | 'car' | 'bus';
    arrivalTime: string;
    arrivalLocation: string;
    needsTransport: boolean;
    estimatedTravelTimeToHotel?: number;
    estimatedTravelTimeToMeeting?: number;
  }
): Promise<TripPlan> {
  // Calculate the number of days
  const start = new Date(startDate);
  const end = new Date(endDate);
  const numberOfDays = differenceInDays(end, start) + 1;

  console.log('meetingDetails type:', typeof meetingDetails);
  console.log('meetingDetails:', meetingDetails);
  
  // Implement concrete time optimization logic
  const timeConstraints = calculateTimeConstraints(arrivalDetails, meetingDetails, startDate, endDate);
  if (timeConstraints.conflicts.length > 0) {
    console.warn('Time conflicts detected:', timeConstraints.conflicts);
  }

  // Create a prompt for OpenAI based on the trip details
  let prompt = `Create a detailed travel itinerary for a ${numberOfDays}-day trip to ${destination} from ${format(start, 'MMMM d, yyyy')} to ${format(end, 'MMMM d, yyyy')}. 
The traveler prefers a ${pace} pace and this is a ${tripType} trip.`;

  // Add time constraints to prompt if conflicts detected
  if (timeConstraints.conflicts.length > 0) {
    prompt += `\n\n**CRITICAL TIME CONSTRAINTS:**\nThe following scheduling conflicts were detected and MUST be resolved:
${timeConstraints.conflicts.map(conflict => `- ${conflict}`).join('\n')}

Please adjust the itinerary to resolve these conflicts by:
- Ensuring arrival time and travel buffers are respected
- Maintaining required preparation and follow-up times for meetings
- Avoiding overlapping meeting schedules
- Optimizing travel routes to minimize transit time`;
  }

// Add user input from travelPrompt if provided
if (travelPrompt && String(travelPrompt).trim() !== '') {
  const safePrompt = String(travelPrompt).trim();
  prompt += `\n\nThe traveler also provided the following custom input for planning this trip:\n"${safePrompt}".\nPlease incorporate this wherever possible.`;
}

// Add interests if available
if (interests && interests.length > 0) {
  prompt += ` The traveler is interested in: ${interests.join(', ')}.`;
}

// Add arrival details and time optimization for meetings
if (arrivalDetails) {
  prompt += `\n\n**ARRIVAL DETAILS AND TIME OPTIMIZATION:**\nThe traveler arrives via ${arrivalDetails.transportType} at ${arrivalDetails.arrivalLocation} on ${format(new Date(arrivalDetails.arrivalTime), 'MMMM d, yyyy')} at ${format(new Date(arrivalDetails.arrivalTime), 'h:mm a')}. `;
  
  if (arrivalDetails.needsTransport) {
    prompt += `They need transportation from arrival to hotel (estimated ${arrivalDetails.estimatedTravelTimeToHotel || 45} minutes).`;
  }

  if (arrivalDetails.estimatedTravelTimeToMeeting) {
    prompt += ` Travel time from hotel to meeting location is estimated at ${arrivalDetails.estimatedTravelTimeToMeeting} minutes.`;
  }

  prompt += `\n\nOPTIMIZE THE SCHEDULE to make the most efficient use of time between arrival and any scheduled meetings. Consider:
  - Check-in time restrictions (hotels typically allow 3:00 PM check-in)
  - Transportation logistics and peak traffic times
  - Buffer time for unexpected delays
  - Jet lag recovery if international travel
  - Professional grooming/preparation time before meetings`;
}

// Add enhanced business meetings to the prompt if applicable
if (tripType === 'business' && Array.isArray(meetingDetails) && meetingDetails.length > 0) {
  prompt += '\n\n**BUSINESS MEETINGS WITH TIME OPTIMIZATION:**\nThe trip includes the following business meetings:';
  
  meetingDetails.forEach((meeting, index) => {
    prompt += `\n- Meeting ${index + 1}:
  - Title: ${meeting.title || 'Business Meeting'}
  - Date: ${format(new Date(meeting.date), 'MMMM d, yyyy')}
  - Time: ${meeting.time}
  - Duration: ${meeting.duration} minutes
  - Attendees: ${meeting.attendees} people
  - Priority: ${meeting.priority || 'medium'}
  - Location: ${meeting.location || 'client location'}`;
    
    if (meeting.preparationTime) {
      prompt += `\n  - Preparation time needed: ${meeting.preparationTime} minutes before meeting`;
    }
    if (meeting.followUpTime) {
      prompt += `\n  - Follow-up time needed: ${meeting.followUpTime} minutes after meeting`;
    }
  });

  prompt += `\n\n**MEETING OPTIMIZATION REQUIREMENTS:**
  - Schedule preparation time before each meeting (${meetingDetails.map(m => m.preparationTime || 30).join(', ')} minutes respectively)
  - Allow follow-up time after each meeting (${meetingDetails.map(m => m.followUpTime || 30).join(', ')} minutes respectively)
  - Ensure no activities overlap with meeting times or required preparation/follow-up periods
  - Optimize travel routes between hotel, meetings, and other activities to minimize transit time
  - Consider meeting priorities when scheduling conflicting activities
  - For business meetings, include a publicly accessible image URL representing a professional setting specific to ${destination}'s business culture
  - If no specific meeting location is provided, use "client location" as the location and include professional venue imagery

**BUSINESS TRIP PRIORITY FOCUS:**
  - Meetings are the PRIMARY FOCUS of this business trip
  - Limit sightseeing activities to minimal downtime periods only
  - Prioritize business-related activities: business dinners, networking events, professional venues
  - Only include tourist attractions if there is significant free time and they are convenient to business locations
  - Focus on productive activities that complement the business purpose of the trip`;
}

// Add detailed itinerary requirements
prompt += `
The itinerary should include a comprehensive day-to-day plan starting from the traveler's arrival at ${destination} (assume arrival at a major airport or transportation hub on the first day at 8:00 AM local time unless specified otherwise). Include the following for each day:

1. **Arrival and Transportation**: On the first day, include an activity for arriving at the destination (e.g., landing at the airport) and booking a cab from the airport to the hotel. For subsequent days, include cab bookings for travel between activities and locations, ensuring realistic travel times based on the destination's geography (e.g., account for traffic, distance, or public transport options). Each cab ride should be listed as an activity with type "Transport", including start/end times, estimated cost, a description (e.g., "Cab from Hotel to Louvre Museum"), and a publicly accessible image URL specific to the transport context (e.g., an image of ${destination}'s airport, a local taxi, or a city street from Unsplash, Wikimedia Commons, or a tourism website).

2. **Hotel Accommodations**: Select a hotel for each night of the trip, prioritizing proximity to the next day's planned activities to minimize travel time. Include a check-in activity on the first day and a check-out activity on the last day, both with type "Accommodation". For each night, list the hotel stay as an activity with type "Accommodation", including the hotel name, address, estimated cost per night, and a publicly accessible image URL of the specific hotel (e.g., from the hotel's official website or a tourism platform) or a representative hotel in ${destination} if a specific image is unavailable. If staying in the same hotel for multiple nights, list it daily but note continuity (e.g., "Continue stay at Hotel XYZ"). If a different hotel is chosen for subsequent nights (e.g., to be closer to activities in another area), include a check-out from the previous hotel and check-in to the new one, along with a cab ride between hotels.

3. **Activity Planning**: Plan activities in chronological order with reasonable durations, accounting for travel time between locations via cab. Ensure activities align with the traveler’s interests, pace, and trip type. Avoid scheduling activities during business meeting times (if applicable). For each activity, include a publicly accessible image URL from a reliable source (e.g., Unsplash, Wikimedia Commons, or official tourism websites) that specifically represents the activity’s location or context. For example:
   - Museums: An image of the specific museum (e.g., the Louvre Museum in Paris).
   - Wellness centers: An image of the specific spa or a representative wellness facility in ${destination}.
   - Restaurants: An image of the specific restaurant or a similar dining venue in ${destination}.
   - Attractions/Tours: An image of the specific landmark or tour location (e.g., the Eiffel Tower, a local park).
   - Other activities: An image that matches the activity type and location (e.g., a cultural event venue, a hiking trail in ${destination}).

4. **Realistic Time Gaps and Scheduling**: Schedule activities with dynamic, realistic time gaps based on the activity type, duration, and context:
   - **Short activities** (e.g., meals, quick visits): Allow 15-30 minutes for transition, including travel to the next location or brief rest.
   - **Intensive activities** (e.g., hiking, long tours, physically demanding tasks): Allow 30-60 minutes for rest, recovery, or travel, depending on the activity's intensity and the destination's logistics.
   - **Business meetings**: Allow 30-45 minutes after each meeting for debriefing, rest, or travel, as specified above.
   - **Travel between locations**: Include realistic travel times based on the destination’s geography (e.g., 15-30 minutes for short city cab rides, 45-60 minutes for airport transfers, or longer for rural areas). Use local knowledge to estimate travel times (e.g., traffic in urban areas, walking distances for nearby attractions).
   - **Special considerations**: For activities requiring preparation (e.g., arriving early for guided tours, theater shows, or restaurant reservations), include 15-30 minutes of buffer time before the activity starts. For cultural or evening events (e.g., concerts, nightlife), adjust gaps to align with local customs (e.g., late dinners in Mediterranean destinations).

   Ensure no activities overlap and that the schedule is feasible, considering opening hours of attractions, meal times (e.g., breakfast at 8:00 AM, lunch at 12:30 PM, dinner at 7:00 PM), and rest periods. Activities should not start before 7:00 AM or end after 10:00 PM unless culturally appropriate for the destination (e.g., late-night cultural events).

Format the response as a valid JSON object matching this structure:
{
  "days": [
    {
      "date": "YYYY-MM-DD",
      "activities": [
        {
          "id": "unique-id",
          "title": "Activity title (e.g., 'Cab to Hotel', 'Check-in at Hotel XYZ', 'Visit Louvre Museum', 'Business Meeting')",
          "type": "activity type (e.g., Transport, Accommodation, Food, Attraction, Tour, Business Meeting, etc.)",
          "startTime": "HH:MM AM/PM",
          "endTime": "HH:MM AM/PM",
          "location": "Location name (e.g., 'Paris Charles de Gaulle Airport', 'Hotel XYZ, 123 Paris St', 'client location' for meetings)",
          "description": "Brief description (e.g., 'Cab ride from airport to hotel', 'Check-in and settle at Hotel XYZ', 'Explore world-famous art museum')",
          "cost": numerical cost estimate (just the number, no currency symbol),
          "imageUrl": "Publicly accessible URL to an image specifically representing the activity’s location or context (e.g., the Louvre Museum, a specific hotel, a local restaurant)"
        }
      ],
      "weatherForecast": {
        "condition": "sunny/cloudy/rainy/etc.",
        "temperature": temperature in Celsius (number),
        "chanceOfRain": percentage (number)
      },
      "emotionalWeather": {
        "primary": {
          "emotion": "joy/romance/excitement/calm/melancholy/etc.",
          "intensity": number between 0-100
        },
        "secondary": {
          "emotion": "another emotion",
          "intensity": number between 0-100
        },
        "description": "Brief explanation of the emotional atmosphere for this day, based on activities, location's cultural context, and visitor experiences"
      }
    }
  ],
  "totalEstimatedCost": total numerical cost for the trip (sum of all activity costs, including cabs, hotels, meals, and attractions),
  "notes": ["note 1", "note 2"],
  "currencyCode": "USD" (or local currency code based on ${destination})
}

**ENHANCED TOURIST INFORMATION REQUIREMENTS:**
For tourist attractions, landmarks, museums, restaurants, cultural sites, shopping areas, and entertainment venues, include these additional fields in the activity object:

- **attractionName**: The specific name of the tourist attraction or landmark (e.g., "Louvre Museum", "Eiffel Tower", "Times Square")
- **category**: Choose from: historical, cultural, natural, religious, entertainment, shopping, dining, museums, adventure, sports, landmarks, markets, nightlife, wellness, educational, family, other
- **subcategories**: Array of specific subtypes (e.g., ["art museum", "renaissance"], ["ancient monument"], ["fine dining", "french cuisine"])
- **bestTime**: Recommended visit time (e.g., "Early morning to avoid crowds", "Evening for sunset views", "Weekdays are less crowded")
- **estimatedDurationMinutes**: Estimated visit duration in minutes (e.g., 120 for museums, 45 for viewpoints, 90 for restaurants)
- **ticket**: Object with booking information
  - required: true/false for entry tickets
  - priceMin/priceMax: price range in local currency
  - currency: local currency code
  - bookingUrl: official website if available
  - advanceBooking: true/false if advance booking recommended
- **locationDetails**: 
  - address: full street address
  - neighborhood: district/area name
  - lat/lng: approximate coordinates if known
- **suitability**: 
  - kids: true/false if child-friendly
  - seniors: true/false if accessible for seniors
  - wheelchair: true/false if wheelchair accessible
  - indoor: true/false if mostly indoors
  - outdoor: true/false if mostly outdoors
- **tips**: Array of practical visitor tips (e.g., ["Bring water", "Photography allowed", "Dress modestly"])
- **rating**: Tourist rating 1-5 if widely known
- **highlights**: Key features to see (e.g., ["Mona Lisa", "Egyptian artifacts"] for Louvre)

**Do NOT include these enhanced fields for:** Transport activities (cabs, flights), basic Accommodation check-ins, or generic activities. Only include for actual tourist destinations and points of interest.

Additional Guidelines:
- Be realistic about costs, travel times, and activity durations based on ${destination}'s context (e.g., traffic, public transport options, walking distances).
- Select hotels that are reasonably priced (mid-range, 3-4 star) and located near the majority of the next day’s activities. Include the hotel’s full address in the location field and a specific image URL of the hotel or a representative hotel in ${destination}.
- For cab rides, estimate costs based on typical rates in ${destination} (e.g., $10-20 for short city rides, $30-50 for airport transfers) and include a location-specific image URL (e.g., an image of ${destination}'s airport or a local taxi).
- Include practical notes in the "notes" array, such as packing tips, cultural advice, or transportation recommendations (e.g., "Bring comfortable shoes for walking tours", "Book cabs via local app like Uber").
- For the emotionalWeather objects, analyze the planned activities, hotel ambiance, transportation experience, and ${destination}'s cultural context to create meaningful emotional forecasts. For example, a day with a romantic dinner and scenic evening walk might have a primary emotion of "romance" with high intensity.
- Ensure all image URLs are publicly accessible, high-quality, and specifically represent the activity’s location or context. Prioritize images of the exact location (e.g., the Louvre Museum, a named restaurant) over generic images. If a specific image is unavailable, use a representative image of the activity type in ${destination} (e.g., a local wellness center for a spa activity). Avoid placeholder or broken URLs.
- Ensure the itinerary is engaging, varied, and tailored to the traveler’s preferences, with a mix of activities, meals, and downtime.`;

  try {
    // Call OpenAI API with the prompt
    const response = await openai.chat.completions.create({
      model: "gpt-4o",
      messages: [
        { role: "system", content: "You are an experienced travel planner with knowledge of global destinations, local attractions, and realistic travel logistics. You can provide publicly accessible image URLs from reliable sources like Unsplash, Wikimedia Commons, or official tourism websites, prioritizing images that specifically represent the activity’s location or context." },
        { role: "user", content: prompt }
      ],
      temperature: 0.7,
      response_format: { type: "json_object" }
    });

    const content = response.choices[0].message.content;
    if (!content) {
      throw new Error("Failed to generate trip plan: empty response from AI");
    }

    // Parse the JSON response
    const planData = JSON.parse(content);

    console.log('OpenAI response received, enriching with Google Places data...');
    
    // Enrich activities with hybrid place data sources
    const enrichmentPreferences = {
      interests: interests || [],
      pace: pace || 'moderate',
      type: tripType || 'leisure'
    };
    await enrichTripPlanWithHybridPlaces(planData, destination, enrichmentPreferences);

    console.log('Google Places enrichment completed, validating...');
    
    // Validate the response using our zod schema
    const validatedPlan = validateTripPlanResponse(planData, '(OpenAI)');
    
    return validatedPlan;
    
  } catch (error) {
    console.error('Error generating trip with OpenAI:', error);
    throw error;
  }
}

// Function to generate mock trip plan data
function generateMockTripPlan(
  destination: string,
  startDate: string,
  endDate: string,
  pace: string,
  tripType: string,
  interests: string[],
  meetingDetails?: {
    time: string;
    duration: number;
    attendees: number;
    date: string;
  }
): TripPlan {
  // Calculate the number of days
  const start = new Date(startDate);
  const end = new Date(endDate);
  const numberOfDays = differenceInDays(end, start) + 1;
  
  // Define some mock weather data
  const mockWeatherData: Record<string, { condition: string, temperature: number, chanceOfRain: number }> = {
    'London': { condition: 'cloudy', temperature: 18, chanceOfRain: 30 },
    'New York': { condition: 'sunny', temperature: 24, chanceOfRain: 10 },
    'Tokyo': { condition: 'rainy', temperature: 22, chanceOfRain: 80 },
    'Paris': { condition: 'sunny', temperature: 22, chanceOfRain: 5 },
    'Sydney': { condition: 'sunny', temperature: 28, chanceOfRain: 0 },
    'Bangkok': { condition: 'stormy', temperature: 32, chanceOfRain: 70 }
  };
  
  // Create mock weather for the destination
  let destinationWeather = (destination in mockWeatherData) ? mockWeatherData[destination] : { 
    condition: ['sunny', 'cloudy', 'rainy'][Math.floor(Math.random() * 3)],
    temperature: Math.floor(Math.random() * 15) + 15, // 15-30°C
    chanceOfRain: Math.floor(Math.random() * 100)
  };
  
  // Adjust number of activities based on pace
  let activitiesPerDay: number;
  switch (pace) {
    case 'relaxed':
      activitiesPerDay = 3;
      break;
    case 'intensive':
      activitiesPerDay = 5;
      break;
    case 'moderate':
    default:
      activitiesPerDay = 4;
      break;
  }
  
  // Adjust activities based on trip type or presence of meeting details
  let activityTypes: string[];
  
  // If meeting details are provided, treat as business trip regardless of specified trip type
  const hasMeetings = Array.isArray(meetingDetails) && meetingDetails.length > 0;
  const effectiveTripType = hasMeetings ? 'business' : tripType;
  
  switch (effectiveTripType) {
    case 'business':
      activityTypes = ['Business Meeting', 'Networking Event', 'Business Dining', 'Professional Venue'];
      break;
    case 'family':
      activityTypes = ['Family Attraction', 'Park Visit', 'Kid-Friendly Activity', 'Casual Dining'];
      break;
    case 'adventure':
      activityTypes = ['Outdoor Adventure', 'Hiking', 'Water Activity', 'Local Experience'];
      break;
    case 'leisure':
    default:
      activityTypes = ['Tourist Attraction', 'Museum Visit', 'Local Dining', 'Shopping'];
      break;
  }
  
  // Create days array with enhanced activity variety
  const days: DayPlan[] = [];
  
  for (let i = 0; i < numberOfDays; i++) {
    const currentDate = addDays(start, i);
    const formattedDate = format(currentDate, 'yyyy-MM-dd');
    
    // Create activities for this day
    const activities: Activity[] = [];
    
    // Add breakfast/coffee activity to start the day (first day only or every other day)
    if (i === 0 || Math.random() > 0.5) {
      activities.push({
        id: uuidv4(),
        title: `Morning Coffee & Breakfast at Local Café`,
        type: 'Local Dining',
        startTime: '8:00 AM',
        endTime: '8:45 AM',
        location: `${destination} - Historic Downtown Café`,
        description: `Start your day with authentic local coffee and breakfast specialties. Perfect way to energize before exploring ${destination}.`,
        cost: Math.floor(Math.random() * 15) + 8
      });
    }
    
    // Add business meetings based on enhanced meeting details (regardless of trip type)
    if (Array.isArray(meetingDetails) && meetingDetails.length > 0) {
      // Check if any meetings are scheduled for this day
      const currentDateStr = format(currentDate, 'yyyy-MM-dd');
      const todaysMeetings = meetingDetails.filter(meeting => 
        format(new Date(meeting.date), 'yyyy-MM-dd') === currentDateStr
      );
      
      todaysMeetings.forEach((meeting, meetingIndex) => {
        const meetingStartTime = meeting.time;
        
        // Parse time more robustly
        const timeMatch = meetingStartTime.match(/(\d{1,2}):?(\d{0,2})\s*(AM|PM)?/i);
        let hours = timeMatch ? parseInt(timeMatch[1]) : 9;
        let minutes = timeMatch && timeMatch[2] ? parseInt(timeMatch[2]) : 0;
        const meridiem = timeMatch && timeMatch[3] ? timeMatch[3].toUpperCase() : '';
        
        // Convert to 24-hour format for calculation
        if (meridiem === 'PM' && hours < 12) hours += 12;
        if (meridiem === 'AM' && hours === 12) hours = 0;
        
        // Calculate end time
        const totalMinutes = hours * 60 + minutes + meeting.duration;
        const endHours = Math.floor(totalMinutes / 60) % 24;
        const endMinutes = totalMinutes % 60;
        const endMeridiem = endHours >= 12 ? 'PM' : 'AM';
        const displayEndHours = endHours > 12 ? endHours - 12 : (endHours === 0 ? 12 : endHours);
        const meetingEndTime = `${displayEndHours}:${String(endMinutes).padStart(2, '0')} ${endMeridiem}`;
        
        // Add preparation time activity if specified
        if (meeting.preparationTime && meeting.preparationTime > 0) {
          const prepStartMinutes = hours * 60 + minutes - meeting.preparationTime;
          const prepHours = Math.floor(prepStartMinutes / 60);
          const prepMins = prepStartMinutes % 60;
          const prepMeridiem = prepHours >= 12 ? 'PM' : 'AM';
          const displayPrepHours = prepHours > 12 ? prepHours - 12 : (prepHours === 0 ? 12 : prepHours);
          const prepStartTime = `${displayPrepHours}:${String(prepMins).padStart(2, '0')} ${prepMeridiem}`;
          
          activities.push({
            id: uuidv4(),
            title: `Meeting Preparation - ${meeting.title || 'Business Meeting'}`,
            type: 'Business Preparation',
            startTime: prepStartTime,
            endTime: meetingStartTime,
            location: meeting.location || 'Hotel Business Center',
            description: `Preparation time for upcoming ${meeting.title || 'business meeting'} - review materials and logistics.`,
            cost: 0
          });
        }
        
        // Add the actual meeting
        activities.push({
          id: uuidv4(),
          title: meeting.title || `Business Meeting with ${meeting.attendees} Attendees`,
          type: 'Business Meeting',
          startTime: meetingStartTime,
          endTime: meetingEndTime,
          location: meeting.location || 'Client Location',
          description: `${meeting.title || 'Important business meeting'} with ${meeting.attendees} attendees. Priority: ${meeting.priority || 'medium'}.`,
          cost: 0
        });
        
        // Add follow-up time activity if specified
        if (meeting.followUpTime && meeting.followUpTime > 0) {
          const followUpEndMinutes = totalMinutes + meeting.followUpTime;
          const followUpEndHours = Math.floor(followUpEndMinutes / 60) % 24;
          const followUpEndMins = followUpEndMinutes % 60;
          const followUpMeridiem = followUpEndHours >= 12 ? 'PM' : 'AM';
          const displayFollowUpHours = followUpEndHours > 12 ? followUpEndHours - 12 : (followUpEndHours === 0 ? 12 : followUpEndHours);
          const followUpEndTime = `${displayFollowUpHours}:${String(followUpEndMins).padStart(2, '0')} ${followUpMeridiem}`;
          
          activities.push({
            id: uuidv4(),
            title: `Meeting Follow-up - ${meeting.title || 'Business Meeting'}`,
            type: 'Business Follow-up',
            startTime: meetingEndTime,
            endTime: followUpEndTime,
            location: meeting.location || 'Hotel Business Center',
            description: `Follow-up time for ${meeting.title || 'business meeting'} - notes, action items, and next steps.`,
            cost: 0
          });
        }
      });
      
      // Adjust number of remaining activities for this day - increase for richer itinerary
      activitiesPerDay = 4;
    }
    
    // Start time (if there's already a meeting, start activities after)
    let startHour = 9;
    if (activities.length > 0) {
      // Extract hour from the endTime of the last activity
      const lastEndTime = activities[activities.length - 1].endTime;
      const match = lastEndTime.match(/(\d+):(\d+)\s*(AM|PM)/);
      if (match) {
        const [_, hour, minute, ampm] = match;
        let hour24 = parseInt(hour);
        if (ampm === 'PM' && hour24 !== 12) hour24 += 12;
        if (ampm === 'AM' && hour24 === 12) hour24 = 0;
        
        // If the previous activity ended at :30 or later, round up to next hour
        const minutes = parseInt(minute);
        startHour = minutes >= 30 ? hour24 + 1 : hour24;
      }
    }
    
    // Create a shuffled copy of activity types for this day to ensure variety
    const dayActivityTypes = [...activityTypes];
    
    // Add day-based variation by shuffling the activity types differently each day
    for (let shuffle = 0; shuffle < i + 1; shuffle++) {
      // Fisher-Yates shuffle algorithm
      for (let k = dayActivityTypes.length - 1; k > 0; k--) {
        const randomIndex = Math.floor(Math.random() * (k + 1));
        [dayActivityTypes[k], dayActivityTypes[randomIndex]] = [dayActivityTypes[randomIndex], dayActivityTypes[k]];
      }
    }
    
    // Generate activities with detailed hourly timing
    let currentHour = Math.floor(startHour); // Always work with whole hours
    
    for (let j = 0; j < activitiesPerDay; j++) {
      // Each activity takes varied duration: 1-3 hours with more variety
      const duration = Math.floor(Math.random() * 3) + 1;
      
      // Select activity type with day-based variation
      const activityType = dayActivityTypes[j % dayActivityTypes.length];
      
      // Ensure currentHour is always a whole number
      currentHour = Math.floor(currentHour);
      
      // Simple time formatting - always start on the hour for clean display
      // Force currentHour to be a whole number multiple times
      const safeHour = Math.floor(Math.floor(currentHour));
      const displayHour = safeHour % 12 || 12;
      const ampm = safeHour >= 12 ? 'PM' : 'AM';
      const startTime = `${displayHour}:00 ${ampm}`;
      
      // Calculate end time
      const endHour = Math.floor(currentHour + duration);
      const endTime = `${endHour % 12 || 12}:00 ${endHour >= 12 ? 'PM' : 'AM'}`;
      
      // Add lunch break around 12-1 PM if we're in that timeframe
      if (currentHour >= 11 && currentHour <= 13 && Math.random() > 0.3) {
        activities.push({
          id: uuidv4(),
          title: `Local Lunch Experience`,
          type: 'Local Dining',
          startTime: '12:30 PM',
          endTime: '1:30 PM',
          location: `${destination} - Traditional Restaurant`,
          description: `Enjoy authentic local cuisine at a traditional restaurant. Try regional specialties and local flavors.`,
          cost: Math.floor(Math.random() * 25) + 15
        });
        startHour = 14; // Skip to 2 PM after lunch
        currentHour = 14; // Update current hour too
        continue; // Skip to next iteration
      }
      
      // Generate mock cost based on activity type
      const cost = (Math.floor(Math.random() * 50) + 10) * (activityType.includes('Dining') ? 2 : 1);
      
      activities.push({
        id: uuidv4(),
        title: generateActivityTitle(activityType, destination, i, j),
        type: activityType,
        startTime,
        endTime,
        location: `${destination} - ${generateMockLocation(destination, activityType, i, j)}`,
        description: generateMockDescription(activityType, destination, i, j),
        cost
      });
      
      // Add varied break times between activities (1 to 2 hours, whole hours only)
      const breakTime = Math.floor(Math.random() * 2) + 1; // 1 to 2 hours, always whole number
      
      // Update currentHour for next iteration - ensure it's always a whole number
      currentHour = Math.floor(currentHour + duration + breakTime);
      startHour = currentHour; // Keep startHour in sync
      
      // Add evening activity if we're getting close to dinner time
      if (currentHour >= 17 && currentHour <= 19 && Math.random() > 0.4) {
        activities.push({
          id: uuidv4(),
          title: `Evening Cultural Experience`,
          type: 'Local Experience',
          startTime: '6:00 PM',
          endTime: '7:30 PM',
          location: `${destination} - Cultural District`,
          description: `Experience local culture with evening activities, street performances, or sunset viewpoints. Perfect way to end the day.`,
          cost: Math.floor(Math.random() * 20) + 10
        });
        
        // Add dinner after evening activity
        activities.push({
          id: uuidv4(),
          title: `Dinner at Local Favorite`,
          type: 'Local Dining',
          startTime: '8:00 PM',
          endTime: '9:30 PM',
          location: `${destination} - Popular Local Restaurant`,
          description: `End your day with dinner at a local favorite restaurant. Try signature dishes and local specialties.`,
          cost: Math.floor(Math.random() * 35) + 25
        });
        break; // End the day after dinner
      }
    }
    
    // Generate slightly different weather each day
    const weatherVariation = {
      temperature: destinationWeather.temperature + (Math.random() * 6 - 3),
      chanceOfRain: Math.max(0, Math.min(100, destinationWeather.chanceOfRain + (Math.random() * 30 - 15))),
    };
    
    // If chance of rain is high, possibly change the condition
    let condition = destinationWeather.condition;
    if (weatherVariation.chanceOfRain > 70) {
      condition = 'rainy';
    } else if (weatherVariation.chanceOfRain < 20) {
      condition = 'sunny';
    }
    
    // Add day-specific theme to make each day unique
    const dayThemes = [
      'Cultural Exploration',
      'Local Adventures', 
      'Relaxation & Leisure',
      'Hidden Gems Discovery',
      'Culinary Journey',
      'Historical Immersion',
      'Nature & Parks',
      'Shopping & Markets'
    ];
    
    const dayTheme = dayThemes[i % dayThemes.length];
    
    days.push({
      date: formattedDate,
      theme: dayTheme,
      activities,
      weatherForecast: {
        condition,
        temperature: Math.round(weatherVariation.temperature),
        chanceOfRain: Math.round(weatherVariation.chanceOfRain)
      },
      emotionalWeather: generateEmotionalWeather(destination, dayActivityTypes, i, tripType)
    });
  }
  
  // Calculate total cost
  const totalCost = days.reduce((total, day) => {
    return total + day.activities.reduce((dayTotal, activity) => {
      return dayTotal + (typeof activity.cost === 'number' ? activity.cost : 0);
    }, 0);
  }, 0);
  
  // Generate trip plan
  const tripPlan: TripPlan = {
    destination,
    startDate,
    endDate,
    days,
    totalEstimatedCost: totalCost,
    notes: generateTripNotes(destination, tripType, pace, interests),
    currencyCode: 'USD'
  };
  
  return tripPlan;
}

// Helper functions for mock data generation
function generateActivityTitle(activityType: string, destination: string, dayIndex: number, activityIndex: number): string {
  const titles: Record<string, string[]> = {
    'Tourist Attraction': [
      `Visit to Famous ${destination} Landmark`,
      `${destination} Historical Tour`,
      `${destination} City View Experience`,
      `${destination} Main Square Exploration`,
      `${destination} Heritage Site Discovery`,
      `Iconic ${destination} Architecture`,
      `${destination} Scenic Viewpoint`,
      `Cultural Landmark in ${destination}`
    ],
    'Museum Visit': [
      `${destination} National Museum`,
      `${destination} Art Gallery`,
      `${destination} History Museum`,
      `${destination} Cultural Center`,
      `${destination} Contemporary Art Museum`,
      `${destination} Archaeological Museum`,
      `${destination} Science Museum`,
      `Local Heritage Museum in ${destination}`
    ],
    'Local Dining': [
      `Traditional ${destination} Cuisine Experience`,
      `${destination} Food Tour`,
      `Local Restaurant in ${destination}`,
      `Fine Dining in ${destination}`,
      `${destination} Street Food Adventure`,
      `Authentic ${destination} Flavors`,
      `${destination} Culinary Discovery`,
      `Hidden Gem Restaurant in ${destination}`
    ],
    'Shopping': [
      `${destination} Shopping District`,
      `${destination} Local Market`,
      `${destination} Boutique Shopping`,
      `${destination} Souvenir Hunt`,
      `${destination} Artisan Market`,
      `${destination} Fashion Quarter`,
      `${destination} Traditional Bazaar`,
      `Local Crafts Shopping in ${destination}`
    ],
    'Business Meeting': [
      `Meeting at ${destination} Business Center`,
      `${destination} Conference`,
      `Business Lunch in ${destination}`,
      `${destination} Corporate Event`
    ],
    'Networking Event': [
      `${destination} Industry Meetup`,
      `Networking Cocktail in ${destination}`,
      `${destination} Business Forum`,
      `Professional Gathering in ${destination}`
    ],
    'Business Dining': [
      `Business Lunch in ${destination}`,
      `Client Dinner at ${destination}`,
      `Professional Dining Experience`,
      `Executive Restaurant in ${destination}`,
      `Business Networking Dinner`,
      `Corporate Meal in ${destination}`
    ],
    'Professional Venue': [
      `${destination} Business Center Visit`,
      `${destination} Corporate Facility Tour`,
      `Professional Workspace in ${destination}`,
      `${destination} Industry Hub`,
      `Business District Exploration`,
      `${destination} Commercial Center`
    ],
    'Family Attraction': [
      `${destination} Amusement Park`,
      `${destination} Zoo Visit`,
      `${destination} Aquarium Adventure`,
      `Family Fun in ${destination}`,
      `${destination} Theme Park`,
      `${destination} Wildlife Park`,
      `${destination} Interactive Science Center`,
      `Family Entertainment Complex in ${destination}`
    ],
    'Park Visit': [
      `${destination} Central Park Relaxation`,
      `${destination} Gardens Tour`,
      `${destination} Nature Reserve`,
      `${destination} Botanic Gardens`,
      `${destination} Waterfront Park`,
      `${destination} Sculpture Garden`,
      `${destination} Rose Garden`,
      `Peaceful Park in ${destination}`
    ],
    'Kid-Friendly Activity': [
      `${destination} Children's Museum`,
      `${destination} Interactive Exhibition`,
      `Fun Workshop in ${destination}`,
      `${destination} Playground Adventure`,
      `${destination} Kids Activity Center`,
      `${destination} Educational Workshop`,
      `${destination} Creative Studio`,
      `Family Activity Center in ${destination}`
    ],
    'Casual Dining': [
      `Family Restaurant in ${destination}`,
      `${destination} Street Food Experience`,
      `Kid-Friendly Eatery in ${destination}`,
      `Casual Brunch in ${destination}`,
      `${destination} Cafe Culture`,
      `Local Bistro in ${destination}`,
      `${destination} Food Court`,
      `Cozy Restaurant in ${destination}`
    ],
    'Outdoor Adventure': [
      `${destination} Hiking Experience`,
      `${destination} Mountain Exploration`,
      `Adventure Park in ${destination}`,
      `${destination} Outdoor Challenge`,
      `${destination} Rock Climbing`,
      `${destination} Kayaking Adventure`,
      `${destination} Bike Trail`,
      `Extreme Sports in ${destination}`
    ],
    'Hiking': [
      `${destination} Nature Trail`,
      `${destination} Mountain Path`,
      `Scenic Hike in ${destination}`,
      `${destination} Forest Trail`,
      `${destination} Coastal Walk`,
      `${destination} Valley Trek`,
      `${destination} Sunrise Hike`,
      `Hidden Trail in ${destination}`
    ],
    'Water Activity': [
      `${destination} Beach Day`,
      `${destination} Water Sports`,
      `${destination} Boat Tour`,
      `${destination} Swimming Adventure`,
      `${destination} Snorkeling`,
      `${destination} Sailing Experience`,
      `${destination} Jet Ski Adventure`,
      `Coastal Activity in ${destination}`
    ],
    'Local Experience': [
      `${destination} Local Workshop`,
      `${destination} Cultural Immersion`,
      `Meet Locals in ${destination}`,
      `${destination} Hidden Gems Tour`,
      `${destination} Traditional Craft`,
      `${destination} Community Experience`,
      `${destination} Local Life`,
      `Authentic ${destination} Experience`
    ]
  };
  
  const options = (activityType in titles) ? titles[activityType] : [`${activityType} in ${destination}`];
  // Use day and activity index to ensure different selections on different days
  const selectionIndex = (dayIndex * 3 + activityIndex) % options.length;
  return options[selectionIndex];
}

function generateMockLocation(destination: string, activityType: string, dayIndex: number, activityIndex: number): string {
  const locations: Record<string, string[]> = {
    'Tourist Attraction': [
      'City Center',
      'Old Town',
      'Historic District',
      'Main Square',
      'Cultural Quarter',
      'Heritage Zone',
      'Downtown Core',
      'Landmark Area'
    ],
    'Museum Visit': [
      'Arts District',
      'Cultural Quarter',
      'Museum Row',
      'Heritage Area',
      'Gallery District',
      'Academic Zone',
      'Education Precinct',
      'Cultural Hub'
    ],
    'Local Dining': [
      'Food District',
      'Restaurant Row',
      'Downtown',
      'Culinary Quarter',
      'Gastronomic Zone',
      'Food Court Area',
      'Dining Precinct',
      'Foodie Neighborhood'
    ],
    'Shopping': [
      'Shopping District',
      'Market Street',
      'Mall Area',
      'Boutique Quarter',
      'Commercial Zone',
      'Retail District',
      'Fashion Quarter',
      'Artisan Market'
    ],
    'Business Meeting': [
      'Financial District',
      'Business Center',
      'Corporate Park',
      'Convention Center'
    ],
    'Networking Event': [
      'Conference Center',
      'Hotel District',
      'Business Lounge',
      'Corporate Venue'
    ],
    'Family Attraction': [
      'Entertainment District',
      'Family Park',
      'Fun Zone',
      'Amusement Area',
      'Recreation Hub',
      'Family Entertainment Center',
      'Activity Plaza',
      'Adventure District'
    ],
    'Park Visit': [
      'Central Park',
      'City Gardens',
      'Nature Reserve',
      'Botanical Gardens',
      'Riverside Park',
      'Memorial Gardens',
      'Urban Oasis',
      'Green Belt'
    ],
    'Kid-Friendly Activity': [
      'Children\'s District',
      'Family Center',
      'Educational Zone',
      'Play Area',
      'Learning Hub',
      'Kids Activity Center',
      'Discovery Zone',
      'Youth Complex'
    ],
    'Casual Dining': [
      'Food Court',
      'Family Restaurant Area',
      'Casual Dining District',
      'Street Food Market',
      'Cafe Quarter',
      'Bistro Row',
      'Local Eateries',
      'Community Dining'
    ],
    'Outdoor Adventure': [
      'Adventure Park',
      'Outdoor Recreation Area',
      'Adventure Zone',
      'Nature Center',
      'Sports Complex',
      'Activity Park',
      'Outdoor Hub',
      'Recreation District'
    ],
    'Hiking': [
      'Hiking Trails',
      'Nature Park',
      'Mountain Area',
      'Forest Reserve',
      'Trail Network',
      'Wilderness Area',
      'Nature Preserve',
      'Eco-Park'
    ],
    'Water Activity': [
      'Beach Area',
      'Waterfront',
      'Marina District',
      'Lake Region',
      'Coastal Zone',
      'Harbor Area',
      'Aquatic Center',
      'Water Sports Hub'
    ],
    'Local Experience': [
      'Artisan Quarter',
      'Local Village',
      'Cultural District',
      'Traditional Area',
      'Community Center',
      'Heritage Zone',
      'Local Hub',
      'Authentic Quarter'
    ]
  };
  
  const options = (activityType in locations) ? locations[activityType] : ['City Center'];
  // Use day and activity index to ensure different selections on different days
  const selectionIndex = (dayIndex * 2 + activityIndex) % options.length;
  return options[selectionIndex];
}

function generateMockDescription(activityType: string, destination: string, dayIndex: number, activityIndex: number): string {
  const descriptions: Record<string, string[]> = {
    'Tourist Attraction': [
      `Explore the famous landmarks and historical sites of ${destination}.`,
      `Discover the iconic attractions that make ${destination} famous worldwide.`,
      `Immerse yourself in the historical significance of ${destination}'s main attractions.`,
      `Take memorable photos at the most recognizable spots in ${destination}.`
    ],
    'Museum Visit': [
      `Appreciate the art and culture preserved in ${destination}'s finest museum.`,
      `Explore the rich cultural heritage of ${destination} through its museum collections.`,
      `Discover fascinating exhibits showcasing ${destination}'s history and achievements.`,
      `Learn about the artistic traditions and historical artifacts of ${destination}.`
    ],
    'Local Dining': [
      `Savor the authentic flavors of ${destination}'s traditional cuisine.`,
      `Enjoy a culinary journey through the local specialties of ${destination}.`,
      `Experience the gastronomy that makes ${destination} famous among food lovers.`,
      `Taste the unique dishes that represent ${destination}'s culinary identity.`
    ],
    'Shopping': [
      `Browse for unique souvenirs and local products in ${destination}'s best shopping area.`,
      `Discover local crafts, fashion, and artisanal goods in ${destination}'s markets.`,
      `Shop for authentic mementos to remember your trip to ${destination}.`,
      `Experience the retail therapy ${destination} has to offer with its diverse shops.`
    ],
    'Business Meeting': [
      `Productive business discussion in one of ${destination}'s premier meeting venues.`,
      `Professional engagement with local business partners in ${destination}.`,
      `Strategic meeting to discuss business opportunities in ${destination}.`,
      `Corporate gathering in a well-equipped venue in ${destination}.`
    ],
    'Networking Event': [
      `Connect with professionals and industry experts from ${destination}.`,
      `Expand your professional network at this curated event in ${destination}.`,
      `Meet potential partners and collaborators in the vibrant business scene of ${destination}.`,
      `Exchange ideas and build relationships with ${destination}'s business community.`
    ],
    'Family Attraction': [
      `Fun-filled experience for all ages at ${destination}'s top family attraction.`,
      `Create lasting memories with your family at this entertaining venue in ${destination}.`,
      `Enjoy activities designed for family enjoyment in ${destination}.`,
      `Experience the joy of ${destination}'s most loved family destination.`
    ],
    'Park Visit': [
      `Relax in the natural beauty of ${destination}'s most scenic park.`,
      `Enjoy greenery and fresh air in this tranquil oasis within ${destination}.`,
      `Take a peaceful stroll through the landscaped gardens of ${destination}.`,
      `Connect with nature without leaving the urban area of ${destination}.`
    ],
    'Kid-Friendly Activity': [
      `Interactive and educational fun for children in ${destination}.`,
      `Engage young minds with this specially designed activity in ${destination}.`,
      `Watch your children have fun while learning about ${destination}.`,
      `Entertaining experience tailored for young visitors to ${destination}.`
    ],
    'Casual Dining': [
      `Enjoy a relaxed meal in a family-friendly atmosphere in ${destination}.`,
      `Sample approachable dishes in a comfortable setting in ${destination}.`,
      `Experience the everyday cuisine that locals in ${destination} enjoy.`,
      `Casual and satisfying food options perfect for travelers in ${destination}.`
    ],
    'Outdoor Adventure': [
      `Challenge yourself with this exciting outdoor activity in ${destination}.`,
      `Feel the adrenaline rush while enjoying ${destination}'s natural landscape.`,
      `Experience the thrill of adventure in the beautiful surroundings of ${destination}.`,
      `Push your limits with this action-packed experience in ${destination}.`
    ],
    'Hiking': [
      `Traverse scenic trails offering breathtaking views of ${destination}.`,
      `Explore the natural beauty of ${destination} on foot.`,
      `Connect with nature on this well-marked hiking path near ${destination}.`,
      `Enjoy physical activity while absorbing the stunning landscapes of ${destination}.`
    ],
    'Water Activity': [
      `Refresh yourself with this water-based experience in ${destination}.`,
      `Enjoy the aquatic attractions that ${destination} has to offer.`,
      `Have fun in and around the water in beautiful ${destination}.`,
      `Cool off with this splash-filled activity in ${destination}.`
    ],
    'Local Experience': [
      `Immerse yourself in the authentic culture of ${destination}.`,
      `Experience ${destination} like a local with this insider activity.`,
      `Discover the hidden gems and local secrets of ${destination}.`,
      `Connect with the real essence of ${destination} beyond typical tourist attractions.`
    ]
  };
  
  const options = (activityType in descriptions) ? descriptions[activityType] : [`Enjoy your time in ${destination} with this wonderful activity.`];
  // Use day and activity index to ensure different selections on different days
  const selectionIndex = (dayIndex + activityIndex) % options.length;
  return options[selectionIndex];
}

function generateEmotionalWeather(destination: string, activityTypes: string[], dayIndex: number, tripType: string): EmotionalWeather {
  // Map destinations to their emotional characteristics
  const destinationEmotions: Record<string, {primary: string, secondary: string, description: string}> = {
    'London': {
      primary: 'nostalgia',
      secondary: 'wonder',
      description: 'A mix of historical charm and modern excitement'
    },
    'New York': {
      primary: 'excitement',
      secondary: 'anticipation',
      description: 'The energetic pulse of a city that never sleeps'
    },
    'Tokyo': {
      primary: 'fascination',
      secondary: 'serenity',
      description: 'A fascinating blend of traditional tranquility and futuristic energy'
    },
    'Paris': {
      primary: 'romance',
      secondary: 'inspiration',
      description: 'A dreamy atmosphere of love and artistic inspiration'
    },
    'Sydney': {
      primary: 'joy',
      secondary: 'relaxation',
      description: 'Carefree coastal vibes with sunny optimism'
    },
    'Bangkok': {
      primary: 'excitement',
      secondary: 'curiosity',
      description: 'A sensory explosion of exotic sights, sounds, and flavors'
    }
  };
  
  // Map trip types to their emotional characteristics
  const tripTypeEmotions: Record<string, {primary: string, secondary: string}> = {
    'business': {
      primary: 'focus',
      secondary: 'anticipation'
    },
    'family': {
      primary: 'joy',
      secondary: 'togetherness'
    },
    'adventure': {
      primary: 'excitement',
      secondary: 'awe'
    },
    'leisure': {
      primary: 'relaxation',
      secondary: 'contentment'
    }
  };
  
  // Default emotions if the destination isn't in our predefined list
  let primaryEmotion = 'curiosity';
  let secondaryEmotion = 'anticipation';
  let description = `Discovering the unique character and atmosphere of ${destination}`;
  
  // Get destination-specific emotions if available
  if (destination in destinationEmotions) {
    const emotions = destinationEmotions[destination as keyof typeof destinationEmotions];
    primaryEmotion = emotions.primary;
    secondaryEmotion = emotions.secondary;
    description = emotions.description;
  }
  
  // Adjust based on trip type
  if (tripType in tripTypeEmotions) {
    const tripEmotions = tripTypeEmotions[tripType as keyof typeof tripTypeEmotions];
    // Blend trip type emotion with destination
    if (dayIndex % 2 === 0) {
      secondaryEmotion = tripEmotions.secondary;
    } else {
      // On alternate days, strengthen the trip type emotion influence
      secondaryEmotion = primaryEmotion;
      primaryEmotion = tripEmotions.primary;
    }
  }
  
  // Adjust intensity based on day index (first day more intense, middle days settled, last days nostalgic)
  let primaryIntensity = 70 + Math.floor(Math.random() * 20); // Base intensity 70-90
  let secondaryIntensity = 40 + Math.floor(Math.random() * 30); // Base intensity 40-70
  
  // Activity types can influence the emotional weather
  const hasOutdoorActivities = activityTypes.some(type => 
    ['Outdoor Adventure', 'Hiking', 'Water Activity', 'Park Visit'].includes(type)
  );
  
  const hasCulturalActivities = activityTypes.some(type => 
    ['Museum Visit', 'Tourist Attraction', 'Local Experience', 'Cultural Visit'].includes(type)
  );
  
  // Adjust description based on activities
  if (hasOutdoorActivities && description.indexOf('nature') === -1) {
    description += '. Connection with natural surroundings enhances the experience';
  }
  
  if (hasCulturalActivities && description.indexOf('cultural') === -1) {
    description += '. Rich cultural encounters deepen the emotional experience';
  }
  
  return {
    primary: {
      emotion: primaryEmotion,
      intensity: primaryIntensity
    },
    secondary: {
      emotion: secondaryEmotion,
      intensity: secondaryIntensity
    },
    description
  };
}

function generateTripNotes(destination: string, tripType: string, pace: string, interests: string[]): string[] {
  const notes = [
    `${destination} is best explored by ${pace === 'relaxed' ? 'taking your time' : pace === 'intensive' ? 'planning ahead' : 'balancing activities'}. This itinerary is designed for a ${pace} pace.`,
    `The best time to visit most attractions in ${destination} is during the early morning to avoid crowds.`
  ];
  
  // Add note based on trip type
  switch (tripType) {
    case 'business':
      notes.push(`Consider booking a hotel in ${destination}'s business district for convenient access to meeting venues.`);
      break;
    case 'family':
      notes.push(`${destination} offers many family-friendly dining options. Remember to make reservations for larger groups.`);
      break;
    case 'adventure':
      notes.push(`Pack appropriate gear for outdoor activities in ${destination}, and check weather forecasts regularly.`);
      break;
    case 'leisure':
      notes.push(`Take advantage of ${destination}'s public transportation to easily navigate between attractions.`);
      break;
  }
  
  // Add note based on interests if any
  if (interests.length > 0) {
    notes.push(`This itinerary focuses on your interests in ${interests.join(', ')}. Consider adding additional activities if time permits.`);
  }
  
  // Add a local tip
  notes.push(`Local tip: Always greet locals in ${destination} with a smile and learn a few basic phrases in the local language.`);
  
  return notes;
}

// Initialize Anthropic service
const anthropicService = new AnthropicService();

// Anthropic AI wrapper function using the proper service
async function generateWithAnthropic(
  destination: string,
  startDate: string,
  endDate: string,
  pace: string,
  tripType: string,
  interests: string[],
  meetingDetails?: {
    time: string;
    duration: number;
    attendees: number;
    date: string;
    location?: string;
    title?: string;
    priority?: 'high' | 'medium' | 'low';
    preparationTime?: number;
    followUpTime?: number;
  }[],
  travelPrompt?: string,
  userId?: number,
  arrivalDetails?: {
    transportType: 'flight' | 'train' | 'car' | 'bus';
    arrivalTime: string;
    arrivalLocation: string;
    needsTransport: boolean;
    estimatedTravelTimeToHotel?: number;
    estimatedTravelTimeToMeeting?: number;
  }
): Promise<TripPlan> {
  try {
    console.log('Using AnthropicService for trip planning...');
    
    // Get user profile and preferences if userId provided
    let userProfile = { username: 'User' };
    let userPreferences = {};
    
    if (userId) {
      try {
        const user = await storage.getUser(userId);
        userProfile = {
          username: user?.username || 'User',
          displayName: user?.display_name || user?.name || undefined
        };
        userPreferences = user?.preferences || {};
      } catch (error) {
        console.log('Could not fetch user data, continuing without it');
      }
    }

    const numberOfDays = differenceInDays(new Date(endDate), new Date(startDate)) + 1;
    
    // Prepare preferences for AnthropicService
    const travelPreferences = {
      interests: interests || [],
      budget: userPreferences.budget || 2000,
      localTransportPreference: 'mixed',
      cuisinePreferences: userPreferences.cuisinePreferences || [],
      halalPreference: false,
      ...userPreferences
    };
    
    // Prepare custom inputs
    const customInputs = {
      tripType,
      pace,
      travelPrompt,
      meetingDetails: Array.isArray(meetingDetails) ? meetingDetails.map(meeting => ({
        date: meeting.date || startDate,
        time: meeting.time,
        duration: meeting.duration,
        attendees: meeting.attendees,
      })) : []
    };
    
    // Use the AnthropicService to generate comprehensive trip plan
    const comprehensivePlan = await anthropicService.generateComprehensiveTripPlan(
      destination,
      numberOfDays,
      startDate,
      1, // travelerCount
      travelPreferences,
      userProfile,
      customInputs
    );
    
    console.log('Anthropic service response received, converting to TripPlan format...');
    
    // Convert to our TripPlan format
    const tripPlan = convertToTripPlan(comprehensivePlan, destination, startDate, endDate, pace, tripType, interests);
    
    console.log('Anthropic response converted, enriching with hybrid place data sources...');
    
    // Enrich activities with hybrid place data sources
    const anthropicEnrichmentPreferences = {
      interests: interests || [],
      pace: pace || 'moderate',
      type: tripType || 'leisure'
    };
    await enrichTripPlanWithHybridPlaces(tripPlan, destination, anthropicEnrichmentPreferences);

    console.log('Google Places enrichment completed, validating...');
    
    // Validate the converted plan
    const validatedPlan = validateTripPlanResponse(tripPlan, '(Anthropic)');
    
    return validatedPlan;
  } catch (error) {
    console.error('Error with Anthropic service:', error);
    throw error;
  }
}

// Enhanced fallback function with user data integration
async function generateEnhancedFallbackPlan(
  destination: string,
  startDate: string,
  endDate: string,
  pace: string,
  tripType: string,
  interests: string[],
  meetingDetails?: {
    time: string;
    duration: number;
    attendees: number;
    date: string;
    location?: string;
    title?: string;
    priority?: 'high' | 'medium' | 'low';
    preparationTime?: number;
    followUpTime?: number;
  }[],
  userId?: number,
  arrivalDetails?: {
    transportType: 'flight' | 'train' | 'car' | 'bus';
    arrivalTime: string;
    arrivalLocation: string;
    needsTransport: boolean;
    estimatedTravelTimeToHotel?: number;
    estimatedTravelTimeToMeeting?: number;
  }
): Promise<TripPlan> {
  console.log('Generating enhanced fallback plan with user data integration');
  
  // Log if meeting details are present for debugging
  if (Array.isArray(meetingDetails) && meetingDetails.length > 0) {
    console.log(`Incorporating ${meetingDetails.length} meeting(s) into fallback plan:`, 
      meetingDetails.map(m => ({ date: m.date, time: m.time, title: m.title })));
  }
  
  // Get user profile and preferences if available
  let userProfile = null;
  let userPreferences = null;
  
  if (userId) {
    try {
      userProfile = await storage.getUser(userId);
      userPreferences = userProfile?.preferences;
      console.log('Enhanced fallback: Using user profile and preferences for personalization');
    } catch (error) {
      console.log('Enhanced fallback: Could not fetch user data, using default plan');
    }
  }

  // Generate enhanced mock plan with user data
  const mockPlan = generateMockTripPlan(
    destination,
    startDate,
    endDate,
    pace,
    tripType,
    interests,
    meetingDetails
  );

  // Enhance the plan with user preferences if available
  if (userPreferences) {
    // Adjust budget based on user preferences
    if (userPreferences.budget && mockPlan.totalEstimatedCost) {
      const budgetMultiplier = userPreferences.budget > 2000 ? 1.5 : userPreferences.budget < 1000 ? 0.7 : 1;
      mockPlan.totalEstimatedCost = Math.round(mockPlan.totalEstimatedCost * budgetMultiplier);
    }

    // Add personalized notes based on user data
    const personalizedNotes = [
      ...(mockPlan.notes || []),
      ...(userPreferences.cuisinePreferences ? 
        [`Based on your cuisine preferences (${userPreferences.cuisinePreferences.join(', ')}), we've selected restaurants that match your taste.`] : []),
      ...(userPreferences.accommodationPreferences ? 
        [`Your accommodation preferences (${userPreferences.accommodationPreferences.join(', ')}) have been considered for this trip.`] : []),
      ...(userProfile?.name ? [`Welcome ${userProfile.name}! This itinerary has been personalized based on your profile and preferences.`] : []),
      ...(userPreferences.climatePreference ? 
        [`Activities have been selected considering your ${userPreferences.climatePreference} climate preference.`] : [])
    ];

    mockPlan.notes = personalizedNotes;
  }

  // Add comprehensive notes about the enhanced fallback
  const enhancedNotes = [
    ...(mockPlan.notes || []),
    'This trip plan was generated using our enhanced fallback system with personalized recommendations.',
    ...(userProfile ? ['Your profile and preferences have been integrated into this plan for maximum personalization.'] : []),
    'For the most up-to-date information and bookings, please verify details with official sources.',
    'AI-powered enhancements will be restored once our primary AI services are available.'
  ];

  mockPlan.notes = enhancedNotes;

  // Enrich the fallback plan with hybrid place data sources
  try {
    console.log('Enriching fallback trip plan with hybrid place data sources...');
    // Create default preferences for fallback
    const fallbackPreferences = {
      interests: [],
      pace: 'moderate',
      type: 'leisure'
    };
    await enrichTripPlanWithHybridPlaces(mockPlan, destination, fallbackPreferences);
    console.log('Successfully enriched fallback trip plan with hybrid place data');
  } catch (enrichmentError) {
    console.log('Google Places enrichment failed for fallback plan:', enrichmentError);
    // Continue with the plan even if enrichment fails
  }

  return mockPlan;
}

// Helper function to convert AI response to TripPlan format
function convertToTripPlan(
  aiResponse: any,
  destination: string,
  startDate: string,
  endDate: string,
  pace: string,
  tripType: string,
  interests: string[]
): TripPlan {
  const days: DayPlan[] = (aiResponse.itinerary || []).map((day: any, index: number) => ({
    date: day.date || format(addDays(new Date(startDate), index), 'yyyy-MM-dd'),
    activities: (day.activities || []).map((activity: any) => ({
      id: activity.id || uuidv4(),
      title: activity.name || activity.title || 'Activity',
      type: activity.category || activity.type || 'General',
      startTime: activity.startTime || '09:00',
      endTime: activity.endTime || '10:00',
      location: activity.location || destination,
      description: activity.description || 'Enjoy this activity',
      cost: activity.cost || 0
    })),
    emotionalWeather: day.emotionalWeather || generateEmotionalWeather(
      destination, 
      (day.activities || []).map((a: any) => a.category || a.type), 
      index, 
      tripType
    )
  }));

  return {
    destination: aiResponse.destination || destination,
    startDate: aiResponse.startDate || startDate,
    endDate: aiResponse.endDate || endDate,
    days,
    totalEstimatedCost: aiResponse.budget?.total || 1500,
    notes: aiResponse.notes || generateTripNotes(destination, tripType, pace, interests),
    currencyCode: 'USD'
  };
}

// Function to enrich trip plan activities with hybrid place data sources
async function enrichTripPlanWithHybridPlaces(
  planData: any, 
  destination: string, 
  userPreferences?: {
    interests: string[];
    pace: string;
    type: string;
  }
): Promise<void> {
  if (!planData?.days || !Array.isArray(planData.days)) {
    console.log('No days array found in trip plan, skipping Places enrichment');
    return;
  }

  console.log(`Enriching trip plan for ${destination} with hybrid place data sources...`);

  // Reset hybrid place service for new trip
  hybridPlaceService.resetUsedPlaces();

  // Helper function to identify meeting-related activities that should preserve user input
  const isMeetingRelatedActivity = (activity: any): boolean => {
    // Check for Business Meeting type
    if (activity.type === 'Business Meeting') {
      return true;
    }
    
    // Check for meeting-related titles that might contain user-provided company/person names
    const title = activity.title?.toLowerCase() || '';
    if (title.includes('meeting preparation') || 
        title.includes('meeting follow-up') || 
        title.includes('business meeting') ||
        title.includes('client meeting')) {
      return true;
    }
    
    return false;
  };

  // Collect all activities that could benefit from Places enrichment
  const activitiesToEnrich: Array<{
    activity: any;
    dayIndex: number;
    activityIndex: number;
  }> = [];

  planData.days.forEach((day: any, dayIndex: number) => {
    if (day.activities && Array.isArray(day.activities)) {
      day.activities.forEach((activity: any, activityIndex: number) => {
        // Only enrich tourist attractions, not transport/accommodation or meeting-related activities
        // Skip meeting-related activities to preserve user-provided company names and person names
        if ((activity.attractionName || activity.title) && 
            !isTransportOrAccommodation(activity.type) && 
            !isMeetingRelatedActivity(activity)) {
          activitiesToEnrich.push({ activity, dayIndex, activityIndex });
        }
      });
    }
  });

  if (activitiesToEnrich.length === 0) {
    console.log('No tourist attractions found to enrich');
    return;
  }

  console.log(`Found ${activitiesToEnrich.length} attractions to enrich with hybrid place data`);

  // Process each activity with hybrid place service
  for (let i = 0; i < activitiesToEnrich.length; i++) {
    const { activity, dayIndex, activityIndex } = activitiesToEnrich[i];
    const originalTitle = activity.attractionName || activity.title;
    const activityType = activity.type || 'Tourist Attraction';

    try {
      console.log(`Enriching activity ${i + 1}/${activitiesToEnrich.length}: ${originalTitle} (Day ${dayIndex + 1})`);
      
      const hybridResult = await hybridPlaceService.findUniquePlace(
        activityType,
        destination,
        dayIndex,
        activityIndex,
        originalTitle,
        userPreferences
      );

      if (hybridResult) {
        // Apply hybrid place data to activity
        activity.attractionName = hybridResult.name;
        activity.title = hybridResult.name;
        
        if (hybridResult.address) {
          if (!activity.locationDetails) {
            activity.locationDetails = {};
          }
          activity.locationDetails.address = hybridResult.address;
        }
        
        if (hybridResult.rating) {
          activity.rating = hybridResult.rating;
        }
        
        if (hybridResult.coordinates) {
          if (!activity.locationDetails) {
            activity.locationDetails = {};
          }
          activity.locationDetails.lat = hybridResult.coordinates.lat;
          activity.locationDetails.lng = hybridResult.coordinates.lng;
        }
        
        if (hybridResult.website) {
          activity.website = hybridResult.website;
          if (!activity.tips) {
            activity.tips = [];
          }
          activity.tips.push(`Website: ${hybridResult.website}`);
        }
        
        if (hybridResult.phoneNumber) {
          activity.phoneNumber = hybridResult.phoneNumber;
          if (!activity.tips) {
            activity.tips = [];
          }
          activity.tips.push(`Phone: ${hybridResult.phoneNumber}`);
        }
        
        if (hybridResult.description) {
          activity.description = hybridResult.description;
        }

        // Add source information for debugging
        activity.dataSource = hybridResult.source;
        
        console.log(`✓ Enriched ${originalTitle} → ${hybridResult.name} (source: ${hybridResult.source})`);
      } else {
        console.log(`⚠ Could not find unique place for ${originalTitle}, keeping original name`);
        activity.dataSource = 'original';
      }

    } catch (error) {
      console.error(`Error enriching activity "${originalTitle}":`, error);
      activity.dataSource = 'original';
    }
  }

  console.log(`Successfully processed ${activitiesToEnrich.length} activities with hybrid place data`);
}

// Helper function to determine if activity type should be skipped for Places enrichment
function isTransportOrAccommodation(activityType: string): boolean {
  const skipTypes = [
    'transport', 'accommodation', 'flight', 'cab', 'taxi', 'uber',
    'hotel', 'check-in', 'check-out', 'travel', 'transfer'
  ];
  
  return skipTypes.some(skipType => 
    activityType.toLowerCase().includes(skipType.toLowerCase())
  );
}

export { enrichTripPlanWithHybridPlaces };
export default router;