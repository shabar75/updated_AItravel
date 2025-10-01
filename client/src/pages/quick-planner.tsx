import React, { useState, useEffect } from 'react';
import { useAuth } from '../hooks/use-auth';
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '../components/ui/card';
import { Button } from '../components/ui/button';
import { Input } from '../components/ui/input';
import { Label } from '../components/ui/label';
import { Textarea } from '../components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../components/ui/select';
import { Badge } from '../components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '../components/ui/tabs';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from '../components/ui/dialog';
import { Alert, AlertDescription } from '../components/ui/alert';
import { Separator } from '../components/ui/separator';
import { Progress } from '../components/ui/progress';
import { Calendar, Clock, MapPin, Users, Plane, Hotel, Car, Plus, CheckCircle, AlertCircle, Calendar as CalendarIcon } from 'lucide-react';
import { useToast } from '../hooks/use-toast';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';

interface Attendee {
  id?: string;
  name: string;
  email: string;
  role: 'organizer' | 'required' | 'optional';
  travelRequired: boolean;
}

interface Meeting {
  id?: string;
  title: string;
  duration: number;
  type: 'in_person' | 'virtual' | 'hybrid';
  location?: string;
  roomRequirements?: {
    capacity: number;
    equipment: string[];
  };
  preferredTimes: Array<{
    start: string;
    end: string;
  }>;
}

interface QuickPlannerRequest {
  title: string;
  destination: string;
  startDate: string;
  endDate: string;
  purpose: string;
  meetings: Meeting[];
  attendees: Attendee[];
  budget?: {
    max: number;
    currency: string;
    preference: 'budget' | 'standard' | 'luxury';
  };
  travelPreferences?: {
    departureAirport?: string;
    arrivalAirport?: string;
    hotelPreference?: string;
    transportPreference?: string;
  };
}

interface BusinessItinerary {
  id: number;
  title: string;
  destination: string;
  startDate: string;
  endDate: string;
  status: string;
  totalEstimatedCost: string;
  currency: string;
  segments: Array<{
    id: number;
    type: string;
    title: string;
    description: string;
    startDateTime: string;
    endDateTime: string;
    location: string;
    cost: string;
    bookingStatus: string;
    vendorName: string;
    bookingDetails?: any;
  }>;
  meetings: Array<{
    id: number;
    title: string;
    status: string;
    confirmedDateTime?: string;
    calendarEventId?: string;
    meetingUrl?: string;
  }>;
  workflow?: {
    status: string;
    currentStep: string;
    completedSteps: string[];
  };
}

export default function QuickPlannerPage() {
  const { user } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [selectedItinerary, setSelectedItinerary] = useState<BusinessItinerary | null>(null);
  const [formData, setFormData] = useState<QuickPlannerRequest>({
    title: '',
    destination: '',
    startDate: '',
    endDate: '',
    purpose: '',
    meetings: [],
    attendees: [],
    budget: {
      max: 5000,
      currency: 'USD',
      preference: 'standard'
    }
  });

  // Fetch user's business itineraries
  const { data: itineraries = [], isLoading: isLoadingItineraries } = useQuery({
    queryKey: ['business-itineraries'],
    queryFn: async () => {
      const response = await fetch('/api/quick-planner/itineraries', {
        credentials: 'include'
      });
      if (!response.ok) throw new Error('Failed to fetch itineraries');
      const result = await response.json();
      return result.data;
    },
    enabled: !!user
  });

  // Create new business travel plan
  const createPlanMutation = useMutation({
    mutationFn: async (planData: QuickPlannerRequest) => {
      const response = await fetch('/api/quick-planner/create', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        credentials: 'include',
        body: JSON.stringify(planData)
      });
      if (!response.ok) throw new Error('Failed to create business travel plan');
      return response.json();
    },
    onSuccess: (result) => {
      toast({
        title: 'Success',
        description: 'Business travel plan created successfully'
      });
      setIsCreateModalOpen(false);
      setFormData({
        title: '',
        destination: '',
        startDate: '',
        endDate: '',
        purpose: '',
        meetings: [],
        attendees: [],
        budget: {
          max: 5000,
          currency: 'USD',
          preference: 'standard'
        }
      });
      queryClient.invalidateQueries({ queryKey: ['business-itineraries'] });
      setSelectedItinerary(result.data);
    },
    onError: (error) => {
      toast({
        title: 'Error',
        description: 'Failed to create business travel plan',
        variant: 'destructive'
      });
    }
  });

  // Fetch detailed itinerary
  const { data: itineraryDetails } = useQuery({
    queryKey: ['business-itinerary', selectedItinerary?.id],
    queryFn: async () => {
      const response = await fetch(`/api/quick-planner/itinerary/${selectedItinerary!.id}`, {
        credentials: 'include'
      });
      if (!response.ok) throw new Error('Failed to fetch itinerary details');
      const result = await response.json();
      return result.data;
    },
    enabled: !!selectedItinerary?.id
  });

  const addMeeting = () => {
    setFormData(prev => ({
      ...prev,
      meetings: [...prev.meetings, {
        title: '',
        duration: 60,
        type: 'in_person',
        preferredTimes: []
      }]
    }));
  };

  const addAttendee = () => {
    setFormData(prev => ({
      ...prev,
      attendees: [...prev.attendees, {
        name: '',
        email: '',
        role: 'required',
        travelRequired: false
      }]
    }));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!formData.title || !formData.destination || !formData.startDate || !formData.endDate) {
      toast({
        title: 'Error',
        description: 'Please fill in all required fields',
        variant: 'destructive'
      });
      return;
    }

    createPlanMutation.mutate(formData);
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'completed': return 'bg-green-100 text-green-800';
      case 'running': return 'bg-blue-100 text-blue-800';
      case 'failed': return 'bg-red-100 text-red-800';
      default: return 'bg-gray-100 text-gray-800';
    }
  };

  const getSegmentIcon = (type: string) => {
    switch (type) {
      case 'flight': return <Plane className="h-4 w-4" />;
      case 'hotel': return <Hotel className="h-4 w-4" />;
      case 'transport': return <Car className="h-4 w-4" />;
      case 'meeting': return <Users className="h-4 w-4" />;
      default: return <MapPin className="h-4 w-4" />;
    }
  };

  return (
    <div className="container mx-auto py-6 space-y-6">
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-3xl font-bold">Quick Planner</h1>
          <p className="text-muted-foreground">AI-powered business travel planning with automated booking coordination</p>
        </div>
        
        <Dialog open={isCreateModalOpen} onOpenChange={setIsCreateModalOpen}>
          <DialogTrigger asChild>
            <Button className="flex items-center gap-2">
              <Plus className="h-4 w-4" />
              New Business Trip
            </Button>
          </DialogTrigger>
          <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle>Create Business Travel Plan</DialogTitle>
              <DialogDescription>
                Plan meetings, coordinate travel, and generate a comprehensive business itinerary
              </DialogDescription>
            </DialogHeader>
            
            <form onSubmit={handleSubmit} className="space-y-6">
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="title">Trip Title *</Label>
                  <Input
                    id="title"
                    value={formData.title}
                    onChange={(e) => setFormData(prev => ({ ...prev, title: e.target.value }))}
                    placeholder="Q1 Sales Meeting - New York"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="destination">Destination *</Label>
                  <Input
                    id="destination"
                    value={formData.destination}
                    onChange={(e) => setFormData(prev => ({ ...prev, destination: e.target.value }))}
                    placeholder="New York"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="startDate">Start Date *</Label>
                  <Input
                    id="startDate"
                    type="date"
                    value={formData.startDate}
                    onChange={(e) => setFormData(prev => ({ ...prev, startDate: e.target.value }))}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="endDate">End Date *</Label>
                  <Input
                    id="endDate"
                    type="date"
                    value={formData.endDate}
                    onChange={(e) => setFormData(prev => ({ ...prev, endDate: e.target.value }))}
                  />
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="purpose">Purpose</Label>
                <Textarea
                  id="purpose"
                  value={formData.purpose}
                  onChange={(e) => setFormData(prev => ({ ...prev, purpose: e.target.value }))}
                  placeholder="Quarterly sales review, client meetings, team presentations..."
                />
              </div>

              <div className="space-y-4">
                <div className="flex justify-between items-center">
                  <Label>Meetings</Label>
                  <Button type="button" variant="outline" size="sm" onClick={addMeeting}>
                    <Plus className="h-4 w-4 mr-2" />
                    Add Meeting
                  </Button>
                </div>
                
                {formData.meetings.map((meeting, index) => (
                  <Card key={index} className="p-4">
                    <div className="grid grid-cols-2 gap-4">
                      <Input
                        placeholder="Meeting title"
                        value={meeting.title}
                        onChange={(e) => {
                          const newMeetings = [...formData.meetings];
                          newMeetings[index].title = e.target.value;
                          setFormData(prev => ({ ...prev, meetings: newMeetings }));
                        }}
                      />
                      <div className="flex gap-2">
                        <Input
                          type="number"
                          placeholder="Duration (min)"
                          value={meeting.duration}
                          onChange={(e) => {
                            const newMeetings = [...formData.meetings];
                            newMeetings[index].duration = parseInt(e.target.value);
                            setFormData(prev => ({ ...prev, meetings: newMeetings }));
                          }}
                        />
                        <Select
                          value={meeting.type}
                          onValueChange={(value: 'in_person' | 'virtual' | 'hybrid') => {
                            const newMeetings = [...formData.meetings];
                            newMeetings[index].type = value;
                            setFormData(prev => ({ ...prev, meetings: newMeetings }));
                          }}
                        >
                          <SelectTrigger>
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="in_person">In Person</SelectItem>
                            <SelectItem value="virtual">Virtual</SelectItem>
                            <SelectItem value="hybrid">Hybrid</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>
                    </div>
                  </Card>
                ))}
              </div>

              <div className="space-y-4">
                <div className="flex justify-between items-center">
                  <Label>Attendees</Label>
                  <Button type="button" variant="outline" size="sm" onClick={addAttendee}>
                    <Plus className="h-4 w-4 mr-2" />
                    Add Attendee
                  </Button>
                </div>
                
                {formData.attendees.map((attendee, index) => (
                  <Card key={index} className="p-4">
                    <div className="grid grid-cols-3 gap-4">
                      <Input
                        placeholder="Name"
                        value={attendee.name}
                        onChange={(e) => {
                          const newAttendees = [...formData.attendees];
                          newAttendees[index].name = e.target.value;
                          setFormData(prev => ({ ...prev, attendees: newAttendees }));
                        }}
                      />
                      <Input
                        placeholder="Email"
                        type="email"
                        value={attendee.email}
                        onChange={(e) => {
                          const newAttendees = [...formData.attendees];
                          newAttendees[index].email = e.target.value;
                          setFormData(prev => ({ ...prev, attendees: newAttendees }));
                        }}
                      />
                      <Select
                        value={attendee.role}
                        onValueChange={(value: 'organizer' | 'required' | 'optional') => {
                          const newAttendees = [...formData.attendees];
                          newAttendees[index].role = value;
                          setFormData(prev => ({ ...prev, attendees: newAttendees }));
                        }}
                      >
                        <SelectTrigger>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="organizer">Organizer</SelectItem>
                          <SelectItem value="required">Required</SelectItem>
                          <SelectItem value="optional">Optional</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                  </Card>
                ))}
              </div>

              <DialogFooter>
                <Button type="button" variant="outline" onClick={() => setIsCreateModalOpen(false)}>
                  Cancel
                </Button>
                <Button type="submit" disabled={createPlanMutation.isPending}>
                  {createPlanMutation.isPending ? 'Creating...' : 'Create Business Trip'}
                </Button>
              </DialogFooter>
            </form>
          </DialogContent>
        </Dialog>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Itineraries List */}
        <div className="lg:col-span-1">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Calendar className="h-5 w-5" />
                Your Business Trips
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {isLoadingItineraries ? (
                <div className="text-center py-4">Loading...</div>
              ) : itineraries.length === 0 ? (
                <div className="text-center py-8 text-muted-foreground">
                  <Calendar className="h-8 w-8 mx-auto mb-2 opacity-50" />
                  <p>No business trips yet</p>
                  <p className="text-sm">Create your first automated travel plan</p>
                </div>
              ) : (
                itineraries.map((itinerary: BusinessItinerary) => (
                  <div
                    key={itinerary.id}
                    className={`p-3 border rounded-lg cursor-pointer transition-colors hover:bg-muted/50 ${
                      selectedItinerary?.id === itinerary.id ? 'border-primary bg-primary/5' : ''
                    }`}
                    onClick={() => setSelectedItinerary(itinerary)}
                  >
                    <div className="flex justify-between items-start mb-2">
                      <h3 className="font-medium truncate">{itinerary.title}</h3>
                      <Badge variant="outline" className={getStatusColor(itinerary.status)}>
                        {itinerary.status}
                      </Badge>
                    </div>
                    <div className="text-sm text-muted-foreground space-y-1">
                      <div className="flex items-center gap-1">
                        <MapPin className="h-3 w-3" />
                        {itinerary.destination}
                      </div>
                      <div className="flex items-center gap-1">
                        <CalendarIcon className="h-3 w-3" />
                        {new Date(itinerary.startDate).toLocaleDateString()} - {new Date(itinerary.endDate).toLocaleDateString()}
                      </div>
                      {itinerary.totalEstimatedCost && (
                        <div className="font-medium text-primary">
                          ${itinerary.totalEstimatedCost} {itinerary.currency}
                        </div>
                      )}
                    </div>
                  </div>
                ))
              )}
            </CardContent>
          </Card>
        </div>

        {/* Itinerary Details */}
        <div className="lg:col-span-2">
          {selectedItinerary ? (
            <ItineraryDetailsView itinerary={itineraryDetails || selectedItinerary} />
          ) : (
            <Card>
              <CardContent className="flex flex-col items-center justify-center py-16">
                <Calendar className="h-16 w-16 text-muted-foreground/30 mb-4" />
                <h3 className="text-lg font-medium mb-2">Select a Business Trip</h3>
                <p className="text-muted-foreground text-center max-w-md">
                  Choose an itinerary from the list to view travel details, meeting schedules, and booking status
                </p>
              </CardContent>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}

function ItineraryDetailsView({ itinerary }: { itinerary: BusinessItinerary }) {
  return (
    <Tabs defaultValue="overview" className="space-y-4">
      <TabsList className="grid w-full grid-cols-4">
        <TabsTrigger value="overview">Overview</TabsTrigger>
        <TabsTrigger value="itinerary">Itinerary</TabsTrigger>
        <TabsTrigger value="meetings">Meetings</TabsTrigger>
        <TabsTrigger value="workflow">Workflow</TabsTrigger>
      </TabsList>

      <TabsContent value="overview">
        <Card>
          <CardHeader>
            <div className="flex justify-between items-start">
              <div>
                <CardTitle>{itinerary.title}</CardTitle>
                <CardDescription className="flex items-center gap-4 mt-2">
                  <span className="flex items-center gap-1">
                    <MapPin className="h-4 w-4" />
                    {itinerary.destination}
                  </span>
                  <span className="flex items-center gap-1">
                    <CalendarIcon className="h-4 w-4" />
                    {new Date(itinerary.startDate).toLocaleDateString()} - {new Date(itinerary.endDate).toLocaleDateString()}
                  </span>
                </CardDescription>
              </div>
              <Badge className={getStatusColor(itinerary.status)}>
                {itinerary.status}
              </Badge>
            </div>
          </CardHeader>
          <CardContent className="space-y-6">
            {itinerary.totalEstimatedCost && (
              <div className="bg-primary/5 p-4 rounded-lg">
                <div className="flex justify-between items-center">
                  <span className="text-sm font-medium">Total Estimated Cost</span>
                  <span className="text-2xl font-bold text-primary">
                    ${itinerary.totalEstimatedCost} {itinerary.currency}
                  </span>
                </div>
              </div>
            )}

            <div className="grid grid-cols-3 gap-4">
              <div className="text-center p-4 border rounded-lg">
                <div className="text-2xl font-bold text-blue-600">{itinerary.segments?.filter(s => s.type === 'flight').length || 0}</div>
                <div className="text-sm text-muted-foreground">Flights</div>
              </div>
              <div className="text-center p-4 border rounded-lg">
                <div className="text-2xl font-bold text-green-600">{itinerary.segments?.filter(s => s.type === 'hotel').length || 0}</div>
                <div className="text-sm text-muted-foreground">Hotels</div>
              </div>
              <div className="text-center p-4 border rounded-lg">
                <div className="text-2xl font-bold text-purple-600">{itinerary.meetings?.length || 0}</div>
                <div className="text-sm text-muted-foreground">Meetings</div>
              </div>
            </div>

            {itinerary.workflow && (
              <div className="space-y-3">
                <div className="flex justify-between items-center">
                  <h4 className="font-medium">Workflow Progress</h4>
                  <Badge variant="outline" className={getStatusColor(itinerary.workflow.status)}>
                    {itinerary.workflow.status}
                  </Badge>
                </div>
                <div className="space-y-2">
                  <div className="flex justify-between text-sm">
                    <span>Current Step: {itinerary.workflow.currentStep}</span>
                    <span>{itinerary.workflow.completedSteps?.length || 0} steps completed</span>
                  </div>
                  <Progress value={(itinerary.workflow.completedSteps?.length || 0) * 25} className="h-2" />
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      </TabsContent>

      <TabsContent value="itinerary">
        <Card>
          <CardHeader>
            <CardTitle>Travel Itinerary</CardTitle>
            <CardDescription>Detailed schedule of flights, accommodations, and transportation</CardDescription>
          </CardHeader>
          <CardContent>
            {itinerary.segments && itinerary.segments.length > 0 ? (
              <div className="space-y-4">
                {itinerary.segments
                  .sort((a, b) => new Date(a.startDateTime).getTime() - new Date(b.startDateTime).getTime())
                  .map((segment) => (
                    <div key={segment.id} className="flex gap-4 p-4 border rounded-lg">
                      <div className="flex-shrink-0 mt-1">
                        {getSegmentIcon(segment.type)}
                      </div>
                      <div className="flex-1">
                        <div className="flex justify-between items-start mb-2">
                          <h4 className="font-medium">{segment.title}</h4>
                          <div className="flex gap-2">
                            <Badge variant="outline" className={getStatusColor(segment.bookingStatus)}>
                              {segment.bookingStatus}
                            </Badge>
                            {segment.cost && (
                              <Badge variant="secondary">
                                ${segment.cost} {itinerary.currency}
                              </Badge>
                            )}
                          </div>
                        </div>
                        <p className="text-sm text-muted-foreground mb-2">{segment.description}</p>
                        <div className="flex gap-4 text-sm text-muted-foreground">
                          <span className="flex items-center gap-1">
                            <Clock className="h-3 w-3" />
                            {new Date(segment.startDateTime).toLocaleString()}
                          </span>
                          {segment.location && (
                            <span className="flex items-center gap-1">
                              <MapPin className="h-3 w-3" />
                              {segment.location}
                            </span>
                          )}
                          {segment.vendorName && (
                            <span>{segment.vendorName}</span>
                          )}
                        </div>
                      </div>
                    </div>
                  ))}
              </div>
            ) : (
              <div className="text-center py-8 text-muted-foreground">
                <MapPin className="h-8 w-8 mx-auto mb-2 opacity-50" />
                <p>No itinerary segments yet</p>
                <p className="text-sm">Segments will appear as the workflow processes your travel plan</p>
              </div>
            )}
          </CardContent>
        </Card>
      </TabsContent>

      <TabsContent value="meetings">
        <Card>
          <CardHeader>
            <CardTitle>Meeting Schedule</CardTitle>
            <CardDescription>Business meetings and calendar integration status</CardDescription>
          </CardHeader>
          <CardContent>
            {itinerary.meetings && itinerary.meetings.length > 0 ? (
              <div className="space-y-4">
                {itinerary.meetings.map((meeting) => (
                  <div key={meeting.id} className="p-4 border rounded-lg">
                    <div className="flex justify-between items-start mb-3">
                      <h4 className="font-medium">{meeting.title}</h4>
                      <Badge className={getStatusColor(meeting.status)}>
                        {meeting.status}
                      </Badge>
                    </div>
                    
                    {meeting.confirmedDateTime && (
                      <div className="space-y-2 text-sm">
                        <div className="flex items-center gap-2">
                          <Clock className="h-4 w-4" />
                          <span>{new Date(meeting.confirmedDateTime).toLocaleString()}</span>
                        </div>
                        
                        {meeting.calendarEventId && (
                          <div className="flex items-center gap-2 text-green-600">
                            <CheckCircle className="h-4 w-4" />
                            <span>Added to calendar</span>
                          </div>
                        )}
                        
                        {meeting.meetingUrl && (
                          <div className="mt-2">
                            <a 
                              href={meeting.meetingUrl} 
                              target="_blank" 
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-2 text-blue-600 hover:text-blue-800"
                            >
                              <Users className="h-4 w-4" />
                              Join Google Meet
                            </a>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            ) : (
              <div className="text-center py-8 text-muted-foreground">
                <Users className="h-8 w-8 mx-auto mb-2 opacity-50" />
                <p>No meetings scheduled</p>
                <p className="text-sm">Add meetings to your business travel plan</p>
              </div>
            )}
          </CardContent>
        </Card>
      </TabsContent>

      <TabsContent value="workflow">
        <Card>
          <CardHeader>
            <CardTitle>Workflow Status</CardTitle>
            <CardDescription>Automated processing and coordination progress</CardDescription>
          </CardHeader>
          <CardContent>
            {itinerary.workflow ? (
              <div className="space-y-6">
                <div className="flex items-center justify-between">
                  <h4 className="font-medium">Current Status</h4>
                  <Badge className={getStatusColor(itinerary.workflow.status)}>
                    {itinerary.workflow.status}
                  </Badge>
                </div>
                
                <div className="space-y-3">
                  <div className="flex justify-between text-sm">
                    <span>Current Step: {itinerary.workflow.currentStep}</span>
                    <span>{itinerary.workflow.completedSteps?.length || 0} / 4 steps completed</span>
                  </div>
                  <Progress value={(itinerary.workflow.completedSteps?.length || 0) * 25} />
                </div>

                <div className="space-y-3">
                  <h5 className="font-medium">Workflow Steps</h5>
                  {[
                    { key: 'meeting_planning', label: 'Meeting Planning', description: 'Creating meeting requests and attendee assignments' },
                    { key: 'flight_booking', label: 'Flight Coordination', description: 'Searching and coordinating flight options' },
                    { key: 'hotel_booking', label: 'Hotel Coordination', description: 'Finding and coordinating accommodation' },
                    { key: 'transportation_booking', label: 'Transportation', description: 'Arranging ground transportation' }
                  ].map((step) => {
                    const isCompleted = itinerary.workflow?.completedSteps?.includes(step.key);
                    const isCurrent = itinerary.workflow?.currentStep === step.key;
                    
                    return (
                      <div key={step.key} className="flex gap-3 p-3 border rounded-lg">
                        <div className="flex-shrink-0 mt-1">
                          {isCompleted ? (
                            <CheckCircle className="h-5 w-5 text-green-600" />
                          ) : isCurrent ? (
                            <Clock className="h-5 w-5 text-blue-600" />
                          ) : (
                            <AlertCircle className="h-5 w-5 text-gray-400" />
                          )}
                        </div>
                        <div>
                          <h6 className="font-medium">{step.label}</h6>
                          <p className="text-sm text-muted-foreground">{step.description}</p>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            ) : (
              <div className="text-center py-8 text-muted-foreground">
                <AlertCircle className="h-8 w-8 mx-auto mb-2 opacity-50" />
                <p>No workflow information available</p>
              </div>
            )}
          </CardContent>
        </Card>
      </TabsContent>
    </Tabs>
  );
}

function getStatusColor(status: string) {
  switch (status) {
    case 'completed':
    case 'confirmed': return 'bg-green-100 text-green-800';
    case 'running':
    case 'available': return 'bg-blue-100 text-blue-800';
    case 'failed': return 'bg-red-100 text-red-800';
    case 'pending': return 'bg-yellow-100 text-yellow-800';
    default: return 'bg-gray-100 text-gray-800';
  }
}