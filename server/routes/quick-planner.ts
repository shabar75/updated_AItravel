import express from 'express';
import { requireAuth } from '../auth.js';
import { db } from '../db.js';
import { flightService } from '../services/flightService.js';
import { hotelService } from '../services/hotelService.js';
import { rideService } from '../services/rideService.js';
import CalendarService from '../services/calendarService.js';
import { storage } from '../storage.js';
import { aiService } from '../services/aiService.js';
import { 
  businessItineraries, 
  meetingRequests, 
  workflowRuns,
  itinerarySegments,
  attendeeAssignments,
  businessExpenses,
  QuickPlannerRequest,
  quickPlannerRequestSchema,
  WorkflowStep,
  BusinessItineraryWithDetails
} from '../../shared/schema.js';
import { eq, and, desc } from 'drizzle-orm';
import { v4 as uuidv4 } from 'uuid';

const router = express.Router();

// Business Travel Orchestrator Service
class BusinessTravelOrchestrator {
  private static async updateWorkflowStatus(
    workflowId: number, 
    status: string, 
    currentStep?: string, 
    stepData?: any,
    errorMessage?: string
  ) {
    const updateData: any = { status };
    if (currentStep) updateData.currentStep = currentStep;
    if (stepData) updateData.stepData = stepData;
    if (errorMessage) updateData.errorMessage = errorMessage;
    if (status === 'completed' || status === 'failed') {
      updateData.completedAt = new Date();
      console.log(`Workflow ${workflowId} marked as ${status} at ${updateData.completedAt}`);
    }

    await db.update(workflowRuns)
      .set(updateData)
      .where(eq(workflowRuns.id, workflowId));
  }

  private static async addWorkflowStep(workflowId: number, stepName: string) {
    const workflow = await db.select()
      .from(workflowRuns)
      .where(eq(workflowRuns.id, workflowId))
      .limit(1);

    if (workflow.length > 0) {
      const completedSteps = workflow[0].completedSteps || [];
      completedSteps.push(stepName);

      await db.update(workflowRuns)
        .set({ completedSteps })
        .where(eq(workflowRuns.id, workflowId));
    }
  }

  static async createBusinessItinerary(userId: number, request: QuickPlannerRequest): Promise<BusinessItineraryWithDetails> {
    console.log('Creating business itinerary for user:', userId);
    
    // Step 1: Create business itinerary
    const [itinerary] = await db.insert(businessItineraries).values({
      userId,
      title: request.title,
      destination: request.destination,
      startDate: request.startDate,
      endDate: request.endDate,
      purpose: request.purpose,
      status: 'planning',
      totalEstimatedCost: request.budget?.max?.toString() || '0',
      currency: request.budget?.currency || 'USD'
    }).returning();

    // Step 2: Create workflow run
    const [workflow] = await db.insert(workflowRuns).values({
      businessItineraryId: itinerary.id,
      workflowType: 'quick_planner',
      status: 'running',
      currentStep: 'meeting_planning',
      stepData: request,
      completedSteps: []
    }).returning();

    console.log('Created workflow:', workflow.id);

    try {
      // Step 3: Create meeting requests with calendar integration
      const meetings = [];
      for (const meeting of request.meetings) {
        const [meetingRequest] = await db.insert(meetingRequests).values({
          businessItineraryId: itinerary.id,
          title: meeting.title,
          duration: meeting.duration,
          meetingType: meeting.type,
          location: meeting.location,
          roomRequirements: meeting.roomRequirements,
          preferredTimeSlots: meeting.preferredTimes,
          status: 'scheduled'
        }).returning();

        meetings.push(meetingRequest);

        // Create attendee assignments
        const attendees = [];
        for (const attendee of request.attendees) {
          const [assignment] = await db.insert(attendeeAssignments).values({
            meetingRequestId: meetingRequest.id,
            businessItineraryId: itinerary.id,
            attendeeType: attendee.role === 'organizer' ? 'organizer' : 'required',
            externalEmail: attendee.email,
            externalName: attendee.name,
            travelRequired: attendee.travelRequired,
            responseStatus: 'pending'
          }).returning();

          attendees.push(assignment);
        }

        // Auto-schedule meeting and create calendar event
        try {
          const user = await storage.getUser(userId);
          if (user) {
            // Use first preferred time slot or default to business hours
            const startTime = meeting.preferredTimes?.[0]?.start || 
              new Date(new Date(itinerary.startDate).getTime() + 10 * 60 * 60 * 1000); // 10 AM on start date
            
            const calendarAccess = await CalendarService.checkCalendarAccess(user);
            
            if (calendarAccess.enabled) {
              const calendarEvent = {
                summary: meeting.title,
                description: `Business Meeting - ${itinerary.title}\nLocation: ${meeting.location || itinerary.destination}`,
                start: {
                  dateTime: new Date(startTime).toISOString(),
                  timeZone: 'UTC'
                },
                end: {
                  dateTime: new Date(new Date(startTime).getTime() + meeting.duration * 60000).toISOString(),
                  timeZone: 'UTC'
                },
                location: meeting.location || itinerary.destination,
                attendees: attendees.map(attendee => ({
                  email: attendee.externalEmail || '',
                  displayName: attendee.externalName || ''
                })).filter(attendee => attendee.email)
              };

              const calendarResult = await CalendarService.createMeetingEvent(user, calendarEvent);
              
              if (calendarResult.success) {
                // Update meeting with calendar details
                await db.update(meetingRequests)
                  .set({
                    calendarEventId: calendarResult.eventId,
                    meetingUrl: calendarResult.meetingUrl,
                    confirmedDateTime: new Date(startTime),
                    status: 'confirmed'
                  })
                  .where(eq(meetingRequests.id, meetingRequest.id));

                // Create meeting segment in itinerary
                await db.insert(itinerarySegments).values({
                  businessItineraryId: itinerary.id,
                  type: 'meeting',
                  title: meeting.title,
                  description: `Business meeting with ${attendees.length} attendees`,
                  startDateTime: new Date(startTime),
                  endDateTime: new Date(new Date(startTime).getTime() + meeting.duration * 60000),
                  location: meeting.location || itinerary.destination,
                  bookingDetails: {
                    meetingType: meeting.type,
                    calendarEventId: calendarResult.eventId,
                    meetingUrl: calendarResult.meetingUrl,
                    attendeeCount: attendees.length
                  },
                  bookingStatus: 'confirmed',
                  vendorName: 'Google Calendar',
                  notes: `Meeting confirmed with Google Calendar integration`
                });

                console.log(`Meeting "${meeting.title}" scheduled with calendar event: ${calendarResult.eventId}`);
              } else {
                console.warn(`Failed to create calendar event for meeting "${meeting.title}": ${calendarResult.error}`);
                // Revert to pending status when calendar creation fails
                await db.update(meetingRequests)
                  .set({
                    status: 'pending',
                    notes: `Calendar integration failed: ${calendarResult.error} - manual scheduling required`
                  })
                  .where(eq(meetingRequests.id, meetingRequest.id));
              }
            } else {
              console.log('Calendar access not enabled - reverting meeting to pending status');
              // Revert to pending status when calendar integration fails
              await db.update(meetingRequests)
                .set({
                  status: 'pending',
                  notes: 'Calendar access not available - manual scheduling required'
                })
                .where(eq(meetingRequests.id, meetingRequest.id));
            }
          }
        } catch (calendarError) {
          console.error('Calendar integration error:', calendarError);
          // Revert to pending status when calendar integration throws error
          await db.update(meetingRequests)
            .set({
              status: 'pending',
              notes: `Calendar integration error: ${calendarError.message} - manual scheduling required`
            })
            .where(eq(meetingRequests.id, meetingRequest.id));
        }
      }

      await this.addWorkflowStep(workflow.id, 'meeting_planning');
      await this.updateWorkflowStatus(workflow.id, 'running', 'travel_coordination');

      // Step 4: Initiate travel coordination
      await this.coordinateTravel(workflow.id, itinerary, request);

      // Return complete business itinerary with details
      return await this.getBusinessItineraryWithDetails(itinerary.id);

    } catch (error) {
      console.error('Error in business itinerary creation:', error);
      await this.updateWorkflowStatus(workflow.id, 'failed', undefined, undefined, error.message);
      throw error;
    }
  }

  private static async coordinateTravel(workflowId: number, itinerary: any, request: QuickPlannerRequest) {
    console.log('Coordinating travel for itinerary:', itinerary.id);

    try {
      let totalEstimatedCost = 0;

      // Step 1: Flight booking coordination
      await this.updateWorkflowStatus(workflowId, 'running', 'flight_booking');
      
      // Search for actual flights
      const flightParams = {
        dep_iata: request.travelPreferences?.departureAirport || 'JFK', // Default or get from user location
        arr_iata: request.travelPreferences?.arrivalAirport || this.getAirportCodeForDestination(itinerary.destination),
        flight_date: itinerary.startDate
      };

      console.log('Searching flights with params:', flightParams);
      const availableFlights = await flightService.searchFlights(flightParams);
      
      if (availableFlights.length > 0) {
        const selectedFlight = availableFlights[0]; // Select best flight
        
        const [flightSegment] = await db.insert(itinerarySegments).values({
          businessItineraryId: itinerary.id,
          type: 'flight',
          title: `${selectedFlight.airline?.name || 'Flight'} to ${itinerary.destination}`,
          description: `Flight ${selectedFlight.flight?.number || ''} - ${selectedFlight.departure?.airport || ''} to ${selectedFlight.arrival?.airport || ''}`,
          startDateTime: new Date(selectedFlight.departure?.scheduled || itinerary.startDate),
          endDateTime: new Date(selectedFlight.arrival?.scheduled || itinerary.startDate),
          location: itinerary.destination,
          bookingDetails: {
            flightNumber: selectedFlight.flight?.number,
            airline: selectedFlight.airline?.name,
            departure: selectedFlight.departure,
            arrival: selectedFlight.arrival,
            aircraft: selectedFlight.aircraft
          },
          cost: selectedFlight.price || '500', // Use actual price or estimate
          currency: 'USD',
          bookingStatus: 'available',
          vendorName: selectedFlight.airline?.name,
          notes: 'Real flight data from Aviation Stack API'
        }).returning();

        totalEstimatedCost += parseFloat(selectedFlight.price || '500');
        console.log('Flight segment created:', flightSegment.title);
      } else {
        console.log('No flights found, creating placeholder');
        await db.insert(itinerarySegments).values({
          businessItineraryId: itinerary.id,
          type: 'flight',
          title: `Flight to ${itinerary.destination}`,
          description: `Business travel flight - booking required`,
          startDateTime: new Date(itinerary.startDate),
          endDateTime: new Date(itinerary.startDate),
          location: itinerary.destination,
          cost: '500',
          currency: 'USD',
          bookingStatus: 'pending',
          notes: 'No flights found in search - manual booking required'
        }).returning();
        totalEstimatedCost += 500;
      }

      await this.addWorkflowStep(workflowId, 'flight_booking');

      // Step 2: Hotel booking coordination
      await this.updateWorkflowStatus(workflowId, 'running', 'hotel_booking');
      
      const hotelParams = {
        location: itinerary.destination,
        checkIn: itinerary.startDate,
        checkOut: itinerary.endDate,
        rating: request.budget?.preference === 'luxury' ? 5 : 4
      };

      console.log('Searching hotels with params:', hotelParams);
      const availableHotels = await hotelService.searchHotels(hotelParams);
      
      if (availableHotels.length > 0) {
        const selectedHotel = availableHotels[0]; // Select best hotel
        
        const [hotelSegment] = await db.insert(itinerarySegments).values({
          businessItineraryId: itinerary.id,
          type: 'hotel',
          title: selectedHotel.name,
          description: `${selectedHotel.rating}-star hotel in ${selectedHotel.location}`,
          startDateTime: new Date(selectedHotel.checkIn),
          endDateTime: new Date(selectedHotel.checkOut),
          location: selectedHotel.location,
          bookingDetails: {
            hotelId: selectedHotel.id,
            amenities: selectedHotel.amenities,
            roomsAvailable: selectedHotel.roomsAvailable,
            rating: selectedHotel.rating,
            image: selectedHotel.image
          },
          cost: selectedHotel.price.toString(),
          currency: 'USD',
          bookingStatus: 'available',
          vendorName: selectedHotel.name,
          notes: 'Real hotel data from hotel service'
        }).returning();

        const nights = Math.ceil((new Date(itinerary.endDate).getTime() - new Date(itinerary.startDate).getTime()) / (1000 * 60 * 60 * 24));
        totalEstimatedCost += selectedHotel.price * nights;
        console.log('Hotel segment created:', hotelSegment.title);
      } else {
        console.log('No hotels found, creating placeholder');
        await db.insert(itinerarySegments).values({
          businessItineraryId: itinerary.id,
          type: 'hotel',
          title: `Accommodation in ${itinerary.destination}`,
          description: `Business accommodation - booking required`,
          startDateTime: new Date(itinerary.startDate),
          endDateTime: new Date(itinerary.endDate),
          location: itinerary.destination,
          cost: '200',
          currency: 'USD',
          bookingStatus: 'pending',
          notes: 'No hotels found in search - manual booking required'
        }).returning();
        totalEstimatedCost += 200;
      }

      await this.addWorkflowStep(workflowId, 'hotel_booking');

      // Step 3: Ground transportation
      await this.updateWorkflowStatus(workflowId, 'running', 'transportation_booking');
      
      const rideParams = {
        from: flightParams.arr_iata || 'Airport',
        to: itinerary.destination,
        type: request.budget?.preference === 'luxury' ? 'premium' : 'standard',
        passengers: request.attendees?.length || 1
      };

      console.log('Searching rides with params:', rideParams);
      const availableRides = await rideService.searchRides(rideParams);
      
      if (availableRides.length > 0) {
        const selectedRide = availableRides[0]; // Select best ride
        
        const [transportSegment] = await db.insert(itinerarySegments).values({
          businessItineraryId: itinerary.id,
          type: 'transport',
          title: `${selectedRide.type} - Airport Transfer`,
          description: `${selectedRide.provider} ride from airport to ${itinerary.destination}`,
          startDateTime: new Date(itinerary.startDate),
          endDateTime: new Date(itinerary.startDate),
          location: itinerary.destination,
          bookingDetails: {
            rideId: selectedRide.id,
            provider: selectedRide.provider,
            vehicleType: selectedRide.type,
            passengers: selectedRide.passengers,
            duration: selectedRide.duration,
            distance: selectedRide.distance
          },
          cost: selectedRide.price.toString(),
          currency: 'USD',
          bookingStatus: 'available',
          vendorName: selectedRide.provider,
          notes: 'Real ride data from ride service'
        }).returning();

        totalEstimatedCost += selectedRide.price;
        console.log('Transport segment created:', transportSegment.title);
      } else {
        console.log('No rides found, creating placeholder');
        await db.insert(itinerarySegments).values({
          businessItineraryId: itinerary.id,
          type: 'transport',
          title: `Airport Transfer`,
          description: `Ground transportation - booking required`,
          startDateTime: new Date(itinerary.startDate),
          endDateTime: new Date(itinerary.startDate),
          location: itinerary.destination,
          cost: '50',
          currency: 'USD',
          bookingStatus: 'pending',
          notes: 'No rides found in search - manual booking required'
        }).returning();
        totalEstimatedCost += 50;
      }

      await this.addWorkflowStep(workflowId, 'transportation_booking');

      // Step 4: Update total estimated cost and complete workflow
      await db.update(businessItineraries)
        .set({ 
          status: 'confirmed',
          totalEstimatedCost: totalEstimatedCost.toString()
        })
        .where(eq(businessItineraries.id, itinerary.id));

      // Step 5: Generate AI-powered itinerary summary
      await this.updateWorkflowStatus(workflowId, 'running', 'itinerary_generation');
      await this.generateAIItinerary(itinerary.id, request, totalEstimatedCost);
      await this.addWorkflowStep(workflowId, 'itinerary_generation');

      // Step 6: Complete workflow with proper status transition
      await this.updateWorkflowStatus(workflowId, 'completed', 'workflow_complete');
      
      console.log('Travel coordination completed for itinerary:', itinerary.id, 'Total cost:', totalEstimatedCost);

    } catch (error) {
      console.error('Error in travel coordination:', error);
      await this.updateWorkflowStatus(workflowId, 'failed', undefined, undefined, error.message);
      throw error;
    }
  }

  private static getAirportCodeForDestination(destination: string): string {
    // Simple mapping for major cities - in production this would use a proper airport lookup service
    const airportMap: Record<string, string> = {
      'London': 'LHR',
      'New York': 'JFK',
      'Paris': 'CDG',
      'Tokyo': 'NRT',
      'Dubai': 'DXB',
      'Singapore': 'SIN',
      'Los Angeles': 'LAX',
      'Chicago': 'ORD',
      'Frankfurt': 'FRA',
      'Amsterdam': 'AMS'
    };
    
    return airportMap[destination] || 'LAX'; // Default fallback
  }

  private static async generateAIItinerary(itineraryId: number, request: QuickPlannerRequest, totalCost: number) {
    console.log('Generating AI-powered itinerary for:', itineraryId);

    try {
      // Get current itinerary segments
      const segments = await db.select()
        .from(itinerarySegments)
        .where(eq(itinerarySegments.businessItineraryId, itineraryId));

      // Get meeting details
      const meetings = await db.select()
        .from(meetingRequests)
        .where(eq(meetingRequests.businessItineraryId, itineraryId));

      // Create AI prompt for itinerary optimization and recommendations
      const aiPrompt = `You are a professional business travel assistant. Based on the following business trip details, provide intelligent recommendations and optimizations:

**Trip Details:**
- Destination: ${request.destination}
- Dates: ${request.startDate} to ${request.endDate}
- Purpose: ${request.purpose}
- Budget: $${totalCost} ${request.budget?.currency || 'USD'}

**Meetings Scheduled:**
${meetings.map(m => `- ${m.title} (${m.duration} minutes, ${m.meetingType})`).join('\n')}

**Current Travel Segments:**
${segments.map(s => `- ${s.type}: ${s.title} at ${s.location} (${s.bookingStatus})`).join('\n')}

Please provide:
1. **Travel Optimization Tips**: Ways to improve efficiency and reduce costs
2. **Local Business Insights**: Important cultural or business etiquette for ${request.destination}
3. **Recommended Activities**: 2-3 professional networking or business-relevant activities during free time
4. **Dining Recommendations**: 2-3 business-appropriate restaurants for client dinners or meetings
5. **Transportation Tips**: Best ways to get around for business purposes
6. **Emergency Contacts**: Suggest types of local emergency contacts to have

Format as JSON with clear sections.`;

      const aiResponse = await aiService.generateItinerary(aiPrompt);
      
      if (aiResponse.success && aiResponse.itinerary) {
        // Parse AI recommendations
        let recommendations;
        try {
          recommendations = typeof aiResponse.itinerary === 'string' 
            ? JSON.parse(aiResponse.itinerary) 
            : aiResponse.itinerary;
        } catch (parseError) {
          console.warn('Could not parse AI recommendations, using raw text');
          recommendations = { 
            general_recommendations: aiResponse.itinerary,
            optimization_tips: 'See general recommendations',
            local_insights: 'Cultural awareness important for business success',
            recommended_activities: ['Networking events', 'Business district tours'],
            dining_recommendations: ['Hotel restaurant', 'Local business centers'],
            transportation_tips: 'Use ride-sharing for business meetings',
            emergency_contacts: 'Keep hotel and local emergency numbers handy'
          };
        }

        // Create AI-generated activity segments
        if (recommendations.recommended_activities) {
          for (let i = 0; i < Math.min(2, recommendations.recommended_activities.length); i++) {
            const activity = recommendations.recommended_activities[i];
            const activityTime = new Date(request.startDate);
            activityTime.setDate(activityTime.getDate() + i);
            activityTime.setHours(18, 0, 0, 0); // 6 PM default

            await db.insert(itinerarySegments).values({
              businessItineraryId: itineraryId,
              type: 'activity',
              title: `Business Activity: ${activity}`,
              description: `AI-recommended professional activity in ${request.destination}`,
              startDateTime: activityTime,
              endDateTime: new Date(activityTime.getTime() + 2 * 60 * 60 * 1000), // 2 hours
              location: request.destination,
              bookingDetails: {
                aiGenerated: true,
                category: 'business_networking',
                recommendations: recommendations
              },
              cost: '0',
              currency: 'USD',
              bookingStatus: 'suggested',
              vendorName: 'AI Travel Assistant',
              notes: `AI-generated recommendation: ${activity}`
            });
          }
        }

        // Create dining recommendations
        if (recommendations.dining_recommendations) {
          for (let i = 0; i < Math.min(2, recommendations.dining_recommendations.length); i++) {
            const restaurant = recommendations.dining_recommendations[i];
            const dinnerTime = new Date(request.startDate);
            dinnerTime.setDate(dinnerTime.getDate() + i);
            dinnerTime.setHours(19, 30, 0, 0); // 7:30 PM default

            await db.insert(itinerarySegments).values({
              businessItineraryId: itineraryId,
              type: 'meal',
              title: `Business Dinner: ${restaurant}`,
              description: `AI-recommended restaurant for business dining`,
              startDateTime: dinnerTime,
              endDateTime: new Date(dinnerTime.getTime() + 90 * 60 * 1000), // 1.5 hours
              location: request.destination,
              bookingDetails: {
                aiGenerated: true,
                category: 'business_dining',
                recommendations: recommendations
              },
              cost: '75',
              currency: 'USD',
              bookingStatus: 'suggested',
              vendorName: 'AI Travel Assistant',
              notes: `AI-recommended business dining: ${restaurant}`
            });
          }
        }

        // Store comprehensive AI insights as expense record for reference
        await db.insert(businessExpenses).values({
          businessItineraryId: itineraryId,
          category: 'other',
          amount: '0',
          currency: 'USD',
          description: 'AI Travel Insights and Recommendations',
          expenseDate: request.startDate,
          reimbursementStatus: 'approved', // It's free information
          notes: JSON.stringify(recommendations)
        });

        console.log('AI itinerary generation completed with recommendations');
      } else {
        console.warn('AI itinerary generation failed:', aiResponse.error);
        
        // Create fallback recommendations
        await db.insert(itinerarySegments).values({
          businessItineraryId: itineraryId,
          type: 'activity',
          title: 'Free Time: Explore Business District',
          description: 'Explore the local business district and networking opportunities',
          startDateTime: new Date(new Date(request.startDate).getTime() + 18 * 60 * 60 * 1000),
          endDateTime: new Date(new Date(request.startDate).getTime() + 20 * 60 * 60 * 1000),
          location: request.destination,
          cost: '0',
          currency: 'USD',
          bookingStatus: 'suggested',
          vendorName: 'Travel Assistant',
          notes: 'Fallback recommendation for business exploration'
        });
      }

    } catch (error) {
      console.error('Error generating AI itinerary:', error);
      // Don't fail the entire workflow if AI generation fails
    }
  }

  static async getBusinessItineraryWithDetails(itineraryId: number): Promise<BusinessItineraryWithDetails> {
    const [itinerary] = await db.select()
      .from(businessItineraries)
      .where(eq(businessItineraries.id, itineraryId))
      .limit(1);

    if (!itinerary) {
      throw new Error('Business itinerary not found');
    }

    // Get segments
    const segments = await db.select()
      .from(itinerarySegments)
      .where(eq(itinerarySegments.businessItineraryId, itineraryId));

    // Get meetings with attendees
    const meetings = await db.select()
      .from(meetingRequests)
      .where(eq(meetingRequests.businessItineraryId, itineraryId));

    const meetingsWithAttendees = [];
    for (const meeting of meetings) {
      const attendees = await db.select()
        .from(attendeeAssignments)
        .where(eq(attendeeAssignments.meetingRequestId, meeting.id));
      
      meetingsWithAttendees.push({
        ...meeting,
        attendees
      });
    }

    // Get expenses
    const expenses = await db.select()
      .from(businessExpenses)
      .where(eq(businessExpenses.businessItineraryId, itineraryId));

    // Get workflow
    const [workflow] = await db.select()
      .from(workflowRuns)
      .where(eq(workflowRuns.businessItineraryId, itineraryId))
      .orderBy(desc(workflowRuns.startedAt))
      .limit(1);

    return {
      ...itinerary,
      segments,
      meetings: meetingsWithAttendees,
      expenses,
      workflow
    };
  }
}

// Quick Planner API Routes

// Create a new business travel plan
router.post('/create', requireAuth, async (req, res) => {
  try {
    const userId = req.user!.id;
    console.log('Quick planner request from user:', userId);

    // Validate request
    const validatedRequest = quickPlannerRequestSchema.parse(req.body);
    console.log('Validated request:', validatedRequest.title);

    // Create business itinerary with orchestrated workflow
    const result = await BusinessTravelOrchestrator.createBusinessItinerary(userId, validatedRequest);

    res.json({
      success: true,
      data: result,
      message: 'Business travel plan created successfully'
    });

  } catch (error) {
    console.error('Quick planner creation error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to create business travel plan',
      error: error.message
    });
  }
});

// Get business itinerary details
router.get('/itinerary/:id', requireAuth, async (req, res) => {
  try {
    const userId = req.user!.id;
    const itineraryId = parseInt(req.params.id);

    // Verify ownership
    const [itinerary] = await db.select()
      .from(businessItineraries)
      .where(and(
        eq(businessItineraries.id, itineraryId),
        eq(businessItineraries.userId, userId)
      ))
      .limit(1);

    if (!itinerary) {
      return res.status(404).json({
        success: false,
        message: 'Business itinerary not found'
      });
    }

    const result = await BusinessTravelOrchestrator.getBusinessItineraryWithDetails(itineraryId);

    res.json({
      success: true,
      data: result
    });

  } catch (error) {
    console.error('Get itinerary error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to get business itinerary',
      error: error.message
    });
  }
});

// Get all business itineraries for user
router.get('/itineraries', requireAuth, async (req, res) => {
  try {
    const userId = req.user!.id;

    const itineraries = await db.select()
      .from(businessItineraries)
      .where(eq(businessItineraries.userId, userId))
      .orderBy(desc(businessItineraries.createdAt));

    res.json({
      success: true,
      data: itineraries
    });

  } catch (error) {
    console.error('Get itineraries error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to get business itineraries',
      error: error.message
    });
  }
});

// Update meeting status
router.patch('/meeting/:id/status', requireAuth, async (req, res) => {
  try {
    const userId = req.user!.id;
    const user = req.user!;
    const meetingId = parseInt(req.params.id);
    const { status, confirmedDateTime, duration } = req.body;

    // Get meeting details with attendees
    const [meetingWithDetails] = await db.select()
      .from(meetingRequests)
      .leftJoin(businessItineraries, eq(meetingRequests.businessItineraryId, businessItineraries.id))
      .where(and(
        eq(meetingRequests.id, meetingId),
        eq(businessItineraries.userId, userId)
      ))
      .limit(1);

    if (!meetingWithDetails) {
      return res.status(404).json({
        success: false,
        message: 'Meeting not found'
      });
    }

    const meeting = meetingWithDetails.meeting_requests;
    const itinerary = meetingWithDetails.business_itineraries;

    let calendarEventId: string | undefined;
    let meetingUrl: string | undefined;

    // Handle calendar integration when meeting is confirmed
    if (status === 'confirmed' && confirmedDateTime) {
      try {
        // Check if user has calendar access
        const calendarAccess = await CalendarService.checkCalendarAccess(user);
        
        if (calendarAccess.enabled) {
          console.log('Creating calendar event for meeting:', meeting.title);
          
          // Get attendees for the meeting
          const attendees = await db.select()
            .from(attendeeAssignments)
            .where(eq(attendeeAssignments.meetingRequestId, meetingId));

          const startDateTime = new Date(confirmedDateTime);
          const endDateTime = new Date(startDateTime.getTime() + (duration || meeting.duration) * 60000);

          const calendarEvent = {
            summary: meeting.title,
            description: `${meeting.description || ''}\n\nBusiness Trip: ${itinerary?.title || ''}\nLocation: ${meeting.location || itinerary?.destination || ''}`,
            start: {
              dateTime: startDateTime.toISOString(),
              timeZone: 'UTC'
            },
            end: {
              dateTime: endDateTime.toISOString(),
              timeZone: 'UTC'
            },
            location: meeting.location || itinerary?.destination,
            attendees: attendees.map(attendee => ({
              email: attendee.externalEmail || '',
              displayName: attendee.externalName || ''
            })).filter(attendee => attendee.email)
          };

          const calendarResult = await CalendarService.createMeetingEvent(user, calendarEvent);
          
          if (calendarResult.success) {
            calendarEventId = calendarResult.eventId;
            meetingUrl = calendarResult.meetingUrl;
            console.log('Calendar event created successfully:', calendarEventId);
          } else {
            console.warn('Failed to create calendar event:', calendarResult.error);
          }
        } else {
          console.log('Calendar access not enabled for user');
        }
      } catch (calendarError) {
        console.error('Calendar integration error:', calendarError);
        // Don't fail the meeting update if calendar fails
      }
    }

    // Update meeting with status and calendar details
    const updateData: any = { status };
    if (confirmedDateTime) {
      updateData.confirmedDateTime = new Date(confirmedDateTime);
    }
    if (calendarEventId) {
      updateData.calendarEventId = calendarEventId;
    }
    if (meetingUrl) {
      updateData.meetingUrl = meetingUrl;
    }

    await db.update(meetingRequests)
      .set(updateData)
      .where(eq(meetingRequests.id, meetingId));

    // Create meeting segment in itinerary if confirmed
    if (status === 'confirmed' && confirmedDateTime && itinerary) {
      await db.insert(itinerarySegments).values({
        businessItineraryId: itinerary.id,
        type: 'meeting',
        title: meeting.title,
        description: meeting.description || 'Business meeting',
        startDateTime: new Date(confirmedDateTime),
        endDateTime: new Date(new Date(confirmedDateTime).getTime() + (duration || meeting.duration) * 60000),
        location: meeting.location || itinerary.destination,
        bookingDetails: {
          meetingType: meeting.meetingType,
          calendarEventId,
          meetingUrl,
          attendeeCount: attendees?.length || 0
        },
        bookingStatus: 'confirmed',
        vendorName: 'Calendar Integration',
        notes: `Meeting confirmed with ${attendees?.length || 0} attendees`
      });
    }

    res.json({
      success: true,
      message: 'Meeting status updated successfully',
      data: {
        calendarEventId,
        meetingUrl
      }
    });

  } catch (error) {
    console.error('Update meeting status error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to update meeting status',
      error: error.message
    });
  }
});

// Get workflow status
router.get('/workflow/:itineraryId/status', requireAuth, async (req, res) => {
  try {
    const userId = req.user!.id;
    const itineraryId = parseInt(req.params.itineraryId);

    // Verify ownership
    const [itinerary] = await db.select()
      .from(businessItineraries)
      .where(and(
        eq(businessItineraries.id, itineraryId),
        eq(businessItineraries.userId, userId)
      ))
      .limit(1);

    if (!itinerary) {
      return res.status(404).json({
        success: false,
        message: 'Business itinerary not found'
      });
    }

    const [workflow] = await db.select()
      .from(workflowRuns)
      .where(eq(workflowRuns.businessItineraryId, itineraryId))
      .orderBy(desc(workflowRuns.startedAt))
      .limit(1);

    res.json({
      success: true,
      data: workflow || null
    });

  } catch (error) {
    console.error('Get workflow status error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to get workflow status',
      error: error.message
    });
  }
});

export default router;