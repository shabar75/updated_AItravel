import { pgTable, text, serial, integer, boolean, jsonb, timestamp, date, real, varchar, decimal } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";

// Define subscription tiers
export const SubscriptionTier = {
  FREE: "free",
  PREMIUM: "premium",
  BUSINESS: "business"
} as const;

export type SubscriptionTierType = typeof SubscriptionTier[keyof typeof SubscriptionTier];

// Define payment status types
export const PaymentStatus = {
  PENDING: "pending",
  SUCCEEDED: "succeeded",
  FAILED: "failed",
  REFUNDED: "refunded",
  PARTIALLY_REFUNDED: "partially_refunded"
} as const;

export type PaymentStatusType = typeof PaymentStatus[keyof typeof PaymentStatus];

// Define payment method types
export const PaymentMethod = {
  CARD: "card",
  BANK_TRANSFER: "bank_transfer",
  WALLET: "wallet",
  POINTS: "loyalty_points"
} as const;

export type PaymentMethodType = typeof PaymentMethod[keyof typeof PaymentMethod];

// Define the preferences schema first for reuse
export const userPreferencesSchema = z.object({
  preferredClass: z.string().optional(),
  budget: z.number().optional(),
  cuisinePreferences: z.array(z.string()).optional(),
  travelStyle: z.array(z.string()).optional(),
  favoriteDestinations: z.array(z.string()).optional(),
  accommodationPreferences: z.array(z.string()).optional(),
  interests: z.array(z.string()).optional(),
  transportPreferences: z.array(z.string()).optional(),
  climatePreference: z.string().optional(),
  tripDurationPreference: z.string().optional(),
}).optional();

// Add location type
export type Location = {
  lat: number;
  lng: number;
};

// Add expense type
export type Expense = {
  id: string;
  title: string;
  category: 'accommodation' | 'transportation' | 'food' | 'activities' | 'other';
  amount: number;
  date: string;
  location: string;
  paymentMethod: string;
  status: 'completed' | 'pending' | 'refunded';
  receiptUrl?: string;
  tags?: string[];
  bookingType?: BookingType;
  bookingId?: string;
  icon?: string;
};

// Add OnlineUser type for presence tracking
export type OnlineUser = {
  id: number;
  username: string;
  isTyping: boolean;
  lastActive?: string;
  location?: Location;
};

// Add location to users table
export const users = pgTable("users", {
  id: serial("id").primaryKey(),
  username: text("username").notNull().unique(),
  password: text("password").notNull(),
  phone_number: text("phone_number"),
  phone_verified: boolean("phone_verified").default(false),
  otp: text("otp"),
  otp_expires: timestamp("otp_expires"),
  // Add email verification fields
  email_otp: text("email_otp"),
  email_otp_expires: timestamp("email_otp_expires"),
  preferences: jsonb("preferences").$type<z.infer<typeof userPreferencesSchema>>(),
  last_location: jsonb("last_location").$type<Location>(),
  last_active: timestamp("last_active"),
  // Add Google auth fields - using nullable() instead of optional()
  google_id: text("google_id"),
  access_token: text("access_token"),
  refresh_token: text("refresh_token"),
  display_name: text("display_name"),
  avatar_url: text("avatar_url"),
  // Add business model fields
  email: text("email"),
  email_verified: boolean("email_verified").default(false),
  subscription_tier: text("subscription_tier").default(SubscriptionTier.FREE),
  subscription_expires: timestamp("subscription_expires"),
  stripe_customer_id: text("stripe_customer_id"),
  referral_code: text("referral_code"),
  referred_by: integer("referred_by"),
  business_account_id: integer("business_account_id"),
  // Add user profile fields
  name: text("name"),
  age: integer("age"),
  gender: text("gender"),
  // Add guest user field
  is_guest: boolean("is_guest").default(false),
});

// Create base schema from the table
const baseUserSchema = createInsertSchema(users);

// Phone number validation regex
const phoneRegex = /^\+[1-9]\d{1,14}$/;

// Extend the base schema with preferences and phone
export const insertUserSchema = baseUserSchema.extend({
  preferences: userPreferencesSchema,
  phone_number: z.string()
    .regex(phoneRegex, 'Phone number must be in E.164 format (e.g. +1234567890)')
    .optional(),
  google_id: z.string().optional(),
  access_token: z.string().optional(),
  refresh_token: z.string().optional(),
  display_name: z.string().optional(),
  avatar_url: z.string().optional(),
  email: z.string().email().optional(),
  subscription_tier: z.enum([SubscriptionTier.FREE, SubscriptionTier.PREMIUM, SubscriptionTier.BUSINESS]).optional(),
  subscription_expires: z.date().optional(),
  stripe_customer_id: z.string().optional(),
  referral_code: z.string().optional(),
  referred_by: z.number().optional(),
  business_account_id: z.number().optional(),
  // Add user profile schema fields
  name: z.string().optional(),
  age: z.number().int().min(1).max(120).optional(),
  gender: z.enum(['male', 'female', 'non-binary', 'prefer-not-to-say', 'other']).optional(),
  // Add guest user schema field
  is_guest: z.boolean().optional(),
});

// Schema for verification via phone or email
export const verificationSchema = z.object({
  recipient: z.string().refine(
    val => val.match(phoneRegex) || val.match(/^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/),
    {
      message: 'Please provide a valid phone number (E.164 format) or email address'
    }
  ),
  otp: z.string().min(6).max(8),
});

// Kept for backwards compatibility
export const phoneVerificationSchema = z.object({
  phone_number: z.string().regex(phoneRegex),
  otp: z.string().length(6),
});

export type InsertUser = z.infer<typeof insertUserSchema>;
export type User = typeof users.$inferSelect;
export type PhoneVerification = z.infer<typeof phoneVerificationSchema>;
export type Verification = z.infer<typeof verificationSchema>;

export type BookingType = "flight" | "hotel" | "ride" | "dining";

export type Seat = {
  id: string;
  row: number;
  column: string;
  type: "window" | "middle" | "aisle";
  status: "available" | "occupied" | "selected";
  price?: number;
};


// User preferences table
export const userPreferences = pgTable("user_preferences", {
  id: serial("id").primaryKey(),
  user_id: integer("user_id").notNull().references(() => users.id).unique(),
  phone_number: varchar("phone_number", { length: 20 }),
  preferred_class: varchar("preferred_class", { length: 20 }),
  budget: integer("budget"),
  cuisine_preferences: text("cuisine_preferences").array(),
  travel_style: text("travel_style").array(),
  favorite_destinations: text("favorite_destinations").array(),
  accommodation_preferences: text("accommodation_preferences").array(),
  interests: text("interests").array(),
  transport_preferences: text("transport_preferences").array(),
  climate_preference: varchar("climate_preference", { length: 20 }),
  trip_duration_preference: varchar("trip_duration_preference", { length: 20 }),
});

export const airports = pgTable("airports", {
  id: serial("id").primaryKey(),
  code: varchar("code", { length: 10 }).notNull().unique(),
  name: varchar("name", { length: 255 }).notNull(),
  city: varchar("city", { length: 100 }).notNull(),
  country: varchar("country", { length: 100 }).notNull(),
  continent: varchar("continent", { length: 50 }),
  latitude: decimal("latitude", { precision: 9, scale: 6 }),
  longitude: decimal("longitude", { precision: 9, scale: 6 }),
  timezone: varchar("timezone", { length: 50 }),
});

export const ContactSchema = pgTable("user_contacts", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull().references(() => users.id),
  googleId: varchar("google_id", { length: 50 }).notNull(),
  name: varchar("name", { length: 100 }).notNull(),
  email: varchar("email", { length: 100 }),
  phone: varchar("phone", { length: 20 }),
});

export type FlightBooking = {
  id: string;
  airline: string;
  from: string;
  to: string;
  departure: string;
  arrival: string;
  price: number | string;
  class: string;
  amenities?: string[];
  availableSeats?: Seat[];
  selectedSeat?: Seat;
  stops?: number;
  isFavorite?: boolean;
};

export type HotelBooking = {
  id: string;
  name: string;
  location: string;
  checkIn: string;
  checkOut: string;
  price: number | string;
  rating: number;
  image: string;
  amenities?: string[];
  isFavorite?: boolean;
  roomsAvailable: number;
  lastUpdated: string;
};

export type RideStatus = 'pending' | 'accepted' | 'arriving' | 'in_progress' | 'completed' | 'cancelled';

export type RideBooking = {
  id: string;
  type: string;
  from: string;
  to: string;
  price: number | string;
  driver?: string;
  pickupTime: string;
  status: RideStatus;
  currentLocation?: {
    lat: number;
    lng: number;
  };
  estimatedArrival?: string;
  trackingId?: string;
};

export type DiningBooking = {
  id: string;
  restaurant: string;
  cuisine: string;
  date: string;
  time: string;
  guests: number;
  price: number | string;
  rating?: number;
  location?: string;
  image?: string;
  reservationTime: string;
};

// Google Places API Restaurant Data
export type RestaurantData = {
  id: string;
  place_id: string;
  name: string;
  address: string;
  location: {
    lat: number;
    lng: number;
  };
  rating: number;
  user_ratings_total: number;
  price_level: number; // 0-4 ($-$$$$)
  cuisine_types: string[];
  opening_hours?: {
    open_now: boolean;
    periods?: Array<{
      open: { day: number; time: string };
      close: { day: number; time: string };
    }>;
    weekday_text?: string[];
  };
  phone_number?: string;
  website?: string;
  photos?: Array<{
    photo_reference: string;
    height: number;
    width: number;
  }>;
  delivery?: boolean;
  takeout?: boolean;
  dine_in?: boolean;
  reservations?: boolean;
  serves_breakfast?: boolean;
  serves_lunch?: boolean;
  serves_dinner?: boolean;
  serves_brunch?: boolean;
  serves_vegetarian_food?: boolean;
  business_status: 'OPERATIONAL' | 'CLOSED_TEMPORARILY' | 'CLOSED_PERMANENTLY';
  distance?: number; // in meters from search location
};

// Restaurant Search Filters
export type RestaurantFilters = {
  location?: string;
  coordinates?: {
    lat: number;
    lng: number;
  };
  radius?: number; // in meters, max 50000
  cuisine_types?: string[];
  price_levels?: number[]; // array of 0-4
  rating_min?: number;
  open_now?: boolean;
  delivery?: boolean;
  takeout?: boolean;
  dine_in?: boolean;
  serves_breakfast?: boolean;
  serves_lunch?: boolean;
  serves_dinner?: boolean;
  serves_brunch?: boolean;
  serves_vegetarian_food?: boolean;
};

// Restaurant Search Response
export type RestaurantSearchResponse = {
  restaurants: RestaurantData[];
  next_page_token?: string;
  status: 'OK' | 'ZERO_RESULTS' | 'OVER_QUERY_LIMIT' | 'REQUEST_DENIED' | 'INVALID_REQUEST';
  total_results?: number;
};

export type TravelMemory = {
  id: string;
  title: string;
  location: string;
  date: string;
  description: string;
  imageUrl?: string;
  tags: string[];
  animation: {
    type: "flip" | "fade" | "slide";
    duration: number;
  };
};

export type PackingItem = {
  id: string;
  name: string;
  category: string;
  quantity: number;
  isEssential: boolean;
  weather: string[];
  tripType: string[];
  notes?: string;
};

export type PackingList = {
  id: string;
  userId: number;
  destination: string;
  tripStartDate: string;
  tripEndDate: string;
  weather: string;
  activities: string[];
  items: PackingItem[];
  recommendations: string[];
  lastUpdated: string;
};

// Trip Planning Schema
export type Activity = {
  id: string;
  title: string;
  type: string;
  startTime: string;
  endTime: string;
  location: string;
  description: string;
  cost?: number | string;
  // Enhanced tourist attraction fields
  attractionName?: string;
  category?: 'historical' | 'cultural' | 'natural' | 'religious' | 'entertainment' | 'shopping' | 'dining' | 'museums' | 'adventure' | 'sports' | 'landmarks' | 'markets' | 'nightlife' | 'wellness' | 'educational' | 'family' | 'other';
  subcategories?: string[];
  bestTime?: string;
  estimatedDurationMinutes?: number;
  ticket?: {
    required: boolean;
    priceMin?: number;
    priceMax?: number;
    currency?: string;
    bookingUrl?: string;
    advanceBooking?: boolean;
  };
  locationDetails?: {
    address?: string;
    neighborhood?: string;
    lat?: number;
    lng?: number;
    googlePlaceId?: string;
  };
  suitability?: {
    kids?: boolean;
    seniors?: boolean;
    wheelchair?: boolean;
    indoor?: boolean;
    outdoor?: boolean;
  };
  tips?: string[];
  imageUrl?: string;
  rating?: number;
  highlights?: string[];
  // Google Places enriched fields
  website?: string;
  phoneNumber?: string; 
  openingHours?: string[];
  reviewCount?: number;
  priceLevel?: number;
  isOpen?: boolean;
  googleTypes?: string[];
};

// Define emotional weather type
export type EmotionalWeather = {
  primary: {
    emotion: string;
    intensity: number; // 0-100
  };
  secondary?: {
    emotion: string;
    intensity: number; // 0-100
  };
  description: string;
};

export type DayPlan = {
  date: string;
  activities: Activity[];
  weatherForecast?: {
    condition: 'sunny' | 'cloudy' | 'rainy' | 'stormy' | string;
    temperature: number;
    chanceOfRain: number;
  };
  emotionalWeather?: EmotionalWeather;
};

export type TripPlan = {
  destination: string;
  startDate: string;
  endDate: string;
  days: DayPlan[];
  totalEstimatedCost?: number;
  notes?: string[];
  currencyCode?: string;
};

// Zod schemas for trip planning validation
export const activitySchema = z.object({
  id: z.string(),
  title: z.string().min(1, 'Activity title is required'),
  type: z.string().min(1, 'Activity type is required'),
  startTime: z.string().regex(/^\d{1,2}:\d{2}\s?(AM|PM)$/i, 'Invalid time format'),
  endTime: z.string().regex(/^\d{1,2}:\d{2}\s?(AM|PM)$/i, 'Invalid time format'),
  location: z.string().min(1, 'Activity location is required'),
  description: z.string().min(1, 'Activity description is required'),
  cost: z.union([z.number().min(0), z.string()]).optional(),
  // Enhanced tourist attraction validation
  attractionName: z.string().optional(),
  category: z.enum(['historical', 'cultural', 'natural', 'religious', 'entertainment', 'shopping', 'dining', 'museums', 'adventure', 'sports', 'landmarks', 'markets', 'nightlife', 'wellness', 'educational', 'family', 'other']).optional(),
  subcategories: z.array(z.string()).optional(),
  bestTime: z.string().optional(),
  estimatedDurationMinutes: z.number().int().min(1).optional(),
  ticket: z.object({
    required: z.boolean(),
    priceMin: z.number().min(0).optional(),
    priceMax: z.number().min(0).optional(),
    currency: z.string().optional(),
    bookingUrl: z.string().url().optional(),
    advanceBooking: z.boolean().optional(),
  }).optional(),
  locationDetails: z.object({
    address: z.string().optional(),
    neighborhood: z.string().optional(),
    lat: z.number().optional(),
    lng: z.number().optional(),
    googlePlaceId: z.string().optional(),
  }).optional(),
  suitability: z.object({
    kids: z.boolean().optional(),
    seniors: z.boolean().optional(),
    wheelchair: z.boolean().optional(),
    indoor: z.boolean().optional(),
    outdoor: z.boolean().optional(),
  }).optional(),
  tips: z.array(z.string()).optional(),
  imageUrl: z.string().url().optional(),
  rating: z.number().min(0).max(5).optional(),
  highlights: z.array(z.string()).optional(),
  // Google Places enriched fields
  website: z.string().url().optional(),
  phoneNumber: z.string().optional(), 
  openingHours: z.array(z.string()).optional(),
  reviewCount: z.number().int().min(0).optional(),
  priceLevel: z.number().int().min(1).max(4).optional(),
  isOpen: z.boolean().optional(),
  googleTypes: z.array(z.string()).optional(),
});

export const emotionalWeatherSchema = z.object({
  primary: z.object({
    emotion: z.string().min(1, 'Primary emotion is required'),
    intensity: z.number().int().min(0).max(100, 'Intensity must be between 0-100'),
  }),
  secondary: z.object({
    emotion: z.string().min(1, 'Secondary emotion is required'),
    intensity: z.number().int().min(0).max(100, 'Intensity must be between 0-100'),
  }).optional(),
  description: z.string().min(1, 'Emotional weather description is required'),
});

export const weatherForecastSchema = z.object({
  condition: z.string().min(1, 'Weather condition is required'),
  temperature: z.number(),
  chanceOfRain: z.number().min(0).max(100, 'Chance of rain must be between 0-100'),
});

export const dayPlanSchema = z.object({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Date must be in YYYY-MM-DD format'),
  activities: z.array(activitySchema).min(1, 'At least one activity is required per day'),
  weatherForecast: weatherForecastSchema.optional(),
  emotionalWeather: emotionalWeatherSchema.optional(),
});

export const tripPlanSchema = z.object({
  destination: z.string().min(1, 'Destination is required'),
  startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Start date must be in YYYY-MM-DD format'),
  endDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'End date must be in YYYY-MM-DD format'),
  days: z.array(dayPlanSchema).min(1, 'At least one day plan is required'),
  totalEstimatedCost: z.number().min(0).optional(),
  notes: z.array(z.string()).optional(),
  currencyCode: z.string().optional(),
}).refine(
  (data) => new Date(data.startDate) <= new Date(data.endDate),
  {
    message: 'Start date must be before or equal to end date',
    path: ['endDate'],
  }
);

// Business travel validation schemas
export const quickPlannerRequestSchema = z.object({
  title: z.string().min(1, 'Title is required'),
  destination: z.string().min(1, 'Destination is required'),
  startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Start date must be in YYYY-MM-DD format'),
  endDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'End date must be in YYYY-MM-DD format'),
  purpose: z.string().min(1, 'Purpose is required'),
  attendees: z.array(z.object({
    email: z.string().email('Valid email required'),
    name: z.string().min(1, 'Name is required'),
    role: z.string().min(1, 'Role is required'),
    travelRequired: z.boolean(),
  })).min(1, 'At least one attendee is required'),
  meetings: z.array(z.object({
    title: z.string().min(1, 'Meeting title is required'),
    duration: z.number().int().min(15).max(480, 'Duration must be between 15 minutes and 8 hours'),
    type: z.enum(['in_person', 'virtual', 'hybrid']),
    preferredTimes: z.array(z.object({
      start: z.string(),
      end: z.string(),
    })).min(1, 'At least one preferred time slot required'),
    location: z.string().optional(),
    roomRequirements: z.object({
      capacity: z.number().int().min(1),
      equipment: z.array(z.string()),
      accessibility: z.boolean(),
    }).optional(),
  })).min(1, 'At least one meeting is required'),
  budget: z.object({
    max: z.number().min(0),
    currency: z.string().length(3),
  }).optional(),
  preferences: z.object({
    hotelClass: z.string().optional(),
    flightClass: z.string().optional(),
    mealPreferences: z.array(z.string()).optional(),
    transportPreferences: z.array(z.string()).optional(),
  }).optional(),
}).refine(
  (data) => new Date(data.startDate) <= new Date(data.endDate),
  {
    message: 'Start date must be before or equal to end date',
    path: ['endDate'],
  }
);


// Add passenger details schema
export type PassengerDetails = {
  firstName: string;
  lastName: string;
  dateOfBirth: string;
  nationality: string;
  passportNumber?: string;
  specialRequirements?: string;
};

// Add itinerary schema
export type Itinerary = {
  id: string;
  userId: number;
  bookingDate: string;
  totalAmount: number;
  passengers: PassengerDetails[];
  paymentStatus: 'pending' | 'completed' | 'failed';
  bookingDetails: {
    flight?: FlightBooking;
    hotel?: HotelBooking;
    ride?: RideBooking;
    dining?: DiningBooking;
  };
};

// Add PaymentFormProps type
export type PaymentFormProps = {
  amount: number;
  onSuccess: () => void;
  onCancel: () => void;
  bookingType?: 'flight' | 'hotel' | 'dining' | 'ride';
  details: {
    flight?: FlightBooking | null;
    hotel?: HotelBooking | null;
    dining?: DiningBooking | null;
    ride?: RideBooking | null;
    seat?: Seat | null;
    passengers?: PassengerDetails[] | number;
  };
};

// Add Drizzle table definitions
export const passengers = pgTable("passengers", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").references(() => users.id).notNull(),
  firstName: text("first_name").notNull(),
  lastName: text("last_name").notNull(),
  dateOfBirth: text("date_of_birth").notNull(),
  nationality: text("nationality").notNull(),
  passportNumber: text("passport_number"),
  specialRequirements: text("special_requirements"),
  createdAt: timestamp("created_at").defaultNow(),
});

export const itineraries = pgTable("itineraries", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").references(() => users.id).notNull(),
  bookingDate: timestamp("booking_date").defaultNow(),
  totalAmount: integer("total_amount").notNull(),
  paymentStatus: text("payment_status").notNull(),
  bookingDetails: jsonb("booking_details").notNull(),
  passengers: jsonb("passengers").notNull().$type<PassengerDetails[]>(),
  createdAt: timestamp("created_at").defaultNow(),
});

// Business travel workflow tables
export const businessItineraries = pgTable("business_itineraries", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").references(() => users.id).notNull(),
  businessAccountId: integer("business_account_id").references(() => businessAccounts.id),
  title: text("title").notNull(),
  description: text("description"),
  status: text("status").notNull().default("planning"), // planning, confirmed, in_progress, completed, cancelled
  totalEstimatedCost: decimal("total_estimated_cost", { precision: 10, scale: 2 }),
  currency: text("currency").default("USD"),
  startDate: date("start_date").notNull(),
  endDate: date("end_date").notNull(),
  destination: text("destination").notNull(),
  purpose: text("purpose"), // meeting, conference, client_visit, etc.
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const meetingRequests = pgTable("meeting_requests", {
  id: serial("id").primaryKey(),
  businessItineraryId: integer("business_itinerary_id").references(() => businessItineraries.id).notNull(),
  title: text("title").notNull(),
  description: text("description"),
  duration: integer("duration_minutes").notNull(), // in minutes
  meetingType: text("meeting_type").notNull(), // in_person, virtual, hybrid
  location: text("location"), // for in_person meetings
  roomRequirements: jsonb("room_requirements"), // capacity, equipment, etc.
  preferredTimeSlots: jsonb("preferred_time_slots").$type<Array<{start: string, end: string}>>(),
  confirmedDateTime: timestamp("confirmed_date_time"),
  calendarEventId: text("calendar_event_id"), // Google/Outlook event ID
  meetingUrl: text("meeting_url"), // for virtual meetings
  status: text("status").notNull().default("pending"), // pending, scheduled, confirmed, completed, cancelled
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const workflowRuns = pgTable("workflow_runs", {
  id: serial("id").primaryKey(),
  businessItineraryId: integer("business_itinerary_id").references(() => businessItineraries.id).notNull(),
  workflowType: text("workflow_type").notNull(), // quick_planner, meeting_scheduler, etc.
  status: text("status").notNull().default("pending"), // pending, running, completed, failed
  currentStep: text("current_step"), // meeting_planning, flight_booking, hotel_booking, etc.
  stepData: jsonb("step_data"), // current step's data
  completedSteps: jsonb("completed_steps").$type<string[]>(), // array of completed step names
  errorMessage: text("error_message"),
  startedAt: timestamp("started_at").defaultNow(),
  completedAt: timestamp("completed_at"),
});

export const itinerarySegments = pgTable("itinerary_segments", {
  id: serial("id").primaryKey(),
  businessItineraryId: integer("business_itinerary_id").references(() => businessItineraries.id).notNull(),
  type: text("type").notNull(), // flight, hotel, meeting, meal, transport, activity
  title: text("title").notNull(),
  description: text("description"),
  startDateTime: timestamp("start_date_time").notNull(),
  endDateTime: timestamp("end_date_time").notNull(),
  location: text("location"),
  bookingDetails: jsonb("booking_details"), // flight info, hotel details, etc.
  cost: decimal("cost", { precision: 10, scale: 2 }),
  currency: text("currency").default("USD"),
  bookingStatus: text("booking_status").default("pending"), // pending, confirmed, cancelled
  bookingReference: text("booking_reference"),
  vendorName: text("vendor_name"), // airline, hotel, restaurant name
  vendorContactInfo: jsonb("vendor_contact_info"),
  notes: text("notes"),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const attendeeAssignments = pgTable("attendee_assignments", {
  id: serial("id").primaryKey(),
  meetingRequestId: integer("meeting_request_id").references(() => meetingRequests.id),
  businessItineraryId: integer("business_itinerary_id").references(() => businessItineraries.id),
  attendeeType: text("attendee_type").notNull(), // organizer, required, optional, external
  userId: integer("user_id").references(() => users.id), // for internal attendees
  externalEmail: text("external_email"), // for external attendees
  externalName: text("external_name"),
  responseStatus: text("response_status").default("pending"), // pending, accepted, declined, tentative
  responseDate: timestamp("response_date"),
  travelRequired: boolean("travel_required").default(false),
  accommodationBooked: boolean("accommodation_booked").default(false),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const businessExpenses = pgTable("business_expenses", {
  id: serial("id").primaryKey(),
  businessItineraryId: integer("business_itinerary_id").references(() => businessItineraries.id).notNull(),
  itinerarySegmentId: integer("itinerary_segment_id").references(() => itinerarySegments.id),
  category: text("category").notNull(), // accommodation, transportation, meals, meeting_costs, other
  amount: decimal("amount", { precision: 10, scale: 2 }).notNull(),
  currency: text("currency").default("USD"),
  description: text("description").notNull(),
  expenseDate: date("expense_date").notNull(),
  receiptUrl: text("receipt_url"),
  reimbursementStatus: text("reimbursement_status").default("pending"), // pending, approved, reimbursed
  approvedBy: integer("approved_by").references(() => users.id),
  approvedAt: timestamp("approved_at"),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// Create insert schemas
export const insertPassengerSchema = createInsertSchema(passengers, {
  passportNumber: z.string().optional(),
  specialRequirements: z.string().optional(),
});

export const insertItinerarySchema = createInsertSchema(itineraries);

// Business travel insert schemas
export const businessItinerarySchema = createInsertSchema(businessItineraries, {
  startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Start date must be in YYYY-MM-DD format'),
  endDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'End date must be in YYYY-MM-DD format'),
  totalEstimatedCost: z.string().optional(),
});

export const meetingRequestSchema = createInsertSchema(meetingRequests, {
  duration: z.number().int().min(15).max(480),
  preferredTimeSlots: z.array(z.object({
    start: z.string(),
    end: z.string(),
  })).optional(),
  roomRequirements: z.record(z.any()).optional(),
});

export const itinerarySegmentSchema = createInsertSchema(itinerarySegments, {
  cost: z.string().optional(),
  bookingDetails: z.record(z.any()).optional(),
  vendorContactInfo: z.record(z.any()).optional(),
});

// Export types
export type InsertPassenger = z.infer<typeof insertPassengerSchema>;
export type Passenger = typeof passengers.$inferSelect;
export type InsertItinerary = z.infer<typeof insertItinerarySchema>;
export type DbItinerary = typeof itineraries.$inferSelect;

// Business travel types
export type BusinessItinerary = typeof businessItineraries.$inferSelect;
export type InsertBusinessItinerary = typeof businessItineraries.$inferInsert;
export type MeetingRequest = typeof meetingRequests.$inferSelect;
export type InsertMeetingRequest = typeof meetingRequests.$inferInsert;
export type WorkflowRun = typeof workflowRuns.$inferSelect;
export type InsertWorkflowRun = typeof workflowRuns.$inferInsert;
export type ItinerarySegment = typeof itinerarySegments.$inferSelect;
export type InsertItinerarySegment = typeof itinerarySegments.$inferInsert;
export type AttendeeAssignment = typeof attendeeAssignments.$inferSelect;
export type InsertAttendeeAssignment = typeof attendeeAssignments.$inferInsert;
export type BusinessExpense = typeof businessExpenses.$inferSelect;
export type InsertBusinessExpense = typeof businessExpenses.$inferInsert;

// Business workflow specific types
export type QuickPlannerRequest = {
  title: string;
  destination: string;
  startDate: string;
  endDate: string;
  purpose: string;
  attendees: Array<{
    email: string;
    name: string;
    role: string;
    travelRequired: boolean;
  }>;
  meetings: Array<{
    title: string;
    duration: number; // minutes
    type: 'in_person' | 'virtual' | 'hybrid';
    preferredTimes: Array<{start: string, end: string}>;
    location?: string;
    roomRequirements?: {
      capacity: number;
      equipment: string[];
      accessibility: boolean;
    };
  }>;
  budget?: {
    max: number;
    currency: string;
  };
  preferences?: {
    hotelClass: string;
    flightClass: string;
    mealPreferences: string[];
    transportPreferences: string[];
  };
};

export type WorkflowStep = {
  id: string;
  name: string;
  status: 'pending' | 'in_progress' | 'completed' | 'failed' | 'skipped';
  result?: any;
  error?: string;
  startedAt?: Date;
  completedAt?: Date;
};

export type BusinessItineraryWithDetails = BusinessItinerary & {
  segments: ItinerarySegment[];
  meetings: (MeetingRequest & {
    attendees: AttendeeAssignment[];
  })[];
  expenses: BusinessExpense[];
  workflow?: WorkflowRun;
};


// Add RideHistory table
export const rideHistory = pgTable("ride_history", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").references(() => users.id).notNull(),
  rideId: text("ride_id").notNull(),
  fromLocation: text("from_location").notNull(),
  toLocation: text("to_location").notNull(),
  price: integer("price").notNull(),
  driverName: text("driver_name"),
  pickupTime: timestamp("pickup_time").notNull(),
  dropoffTime: timestamp("dropoff_time"),
  status: text("status").notNull(),
  rating: integer("rating"),
  feedback: text("feedback"),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// Add tracking table
export const rideTracking = pgTable("ride_tracking", {
  id: serial("id").primaryKey(),
  rideId: text("ride_id").notNull(),
  currentLat: text("current_lat").notNull(),
  currentLng: text("current_lng").notNull(),
  estimatedArrival: timestamp("estimated_arrival"),
  lastUpdated: timestamp("last_updated").defaultNow(),
});

// Business account table
export const businessAccounts = pgTable("business_accounts", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  address: text("address"),
  taxId: text("tax_id"),
  contactEmail: text("contact_email").notNull(),
  contactPhone: text("contact_phone"),
  maxUsers: integer("max_users").default(5),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// Subscription table
export const subscriptions = pgTable("subscriptions", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").references(() => users.id).notNull(),
  tier: text("tier").notNull(),
  startDate: timestamp("start_date").defaultNow().notNull(),
  endDate: timestamp("end_date").notNull(),
  autoRenew: boolean("auto_renew").default(true),
  stripeSubscriptionId: text("stripe_subscription_id"),
  status: text("status").notNull().default("active"),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// Commission records table
export const commissionRecords = pgTable("commission_records", {
  id: serial("id").primaryKey(),
  bookingId: integer("booking_id").references(() => itineraries.id).notNull(),
  userId: integer("user_id").references(() => users.id).notNull(),
  bookingType: text("booking_type").notNull(),
  commissionAmount: real("commission_amount").notNull(),
  baseAmount: real("base_amount").notNull(),
  commissionRate: real("commission_rate").notNull(),
  status: text("status").notNull().default("pending"),
  partnerName: text("partner_name"),
  partnerReferenceId: text("partner_reference_id"),
  createdAt: timestamp("created_at").defaultNow(),
});

// Referral table
export const referrals = pgTable("referrals", {
  id: serial("id").primaryKey(),
  referrerId: integer("referrer_id").references(() => users.id).notNull(),
  referredId: integer("referred_id").references(() => users.id).notNull(), 
  status: text("status").notNull().default("pending"),
  rewardAmount: real("reward_amount"),
  rewardIssued: boolean("reward_issued").default(false),
  createdAt: timestamp("created_at").defaultNow(),
});

// Affiliate link tracking
export const affiliateLinks = pgTable("affiliate_links", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").references(() => users.id).notNull(),
  code: text("code").notNull().unique(),
  description: text("description"),
  destination: text("destination").notNull(),
  clicks: integer("clicks").default(0),
  conversions: integer("conversions").default(0),
  commission: real("commission").default(0),
  active: boolean("active").default(true),
  createdAt: timestamp("created_at").defaultNow(),
});

// Create insert schemas
export const insertRideHistorySchema = createInsertSchema(rideHistory);
export const insertRideTrackingSchema = createInsertSchema(rideTracking);
export const insertBusinessAccountSchema = createInsertSchema(businessAccounts);
export const insertSubscriptionSchema = createInsertSchema(subscriptions);
export const insertCommissionRecordSchema = createInsertSchema(commissionRecords);
export const insertReferralSchema = createInsertSchema(referrals);
export const insertAffiliateLinkSchema = createInsertSchema(affiliateLinks);

// Add payment records table
export const paymentRecords = pgTable("payment_records", {
  id: text("id").primaryKey(), // Stripe payment intent ID
  userId: integer("user_id").references(() => users.id).notNull(),
  bookingType: text("booking_type").notNull(),
  bookingId: integer("booking_id"),
  amount: decimal("amount", { precision: 10, scale: 2 }).notNull(),
  currency: text("currency").default("usd").notNull(),
  status: text("status").notNull(), // pending, succeeded, failed, refunded
  paymentMethod: text("payment_method"), // card, bank_transfer, wallet, etc.
  metadata: jsonb("metadata"),
  receiptUrl: text("receipt_url"),
  refundId: text("refund_id"),
  refundAmount: decimal("refund_amount", { precision: 10, scale: 2 }),
  customerEmail: text("customer_email"),
  description: text("description"),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// Add saved payment methods
export const savedPaymentMethods = pgTable("saved_payment_methods", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").references(() => users.id).notNull(),
  paymentMethodId: text("payment_method_id").notNull(), // Stripe payment method ID
  type: text("type").notNull(), // card, bank_account
  last4: text("last4"),
  brand: text("brand"), // visa, mastercard, etc.
  expiryMonth: integer("expiry_month"),
  expiryYear: integer("expiry_year"),
  isDefault: boolean("is_default").default(false),
  createdAt: timestamp("created_at").defaultNow(),
});

// Create insert schemas for payment tables
export const insertPaymentRecordSchema = createInsertSchema(paymentRecords);
export const insertSavedPaymentMethodSchema = createInsertSchema(savedPaymentMethods);

// Export types
export type InsertRideHistory = z.infer<typeof insertRideHistorySchema>;
export type RideHistoryRecord = typeof rideHistory.$inferSelect;
export type InsertRideTracking = z.infer<typeof insertRideTrackingSchema>;
export type RideTrackingRecord = typeof rideTracking.$inferSelect;
export type InsertBusinessAccount = z.infer<typeof insertBusinessAccountSchema>;
export type BusinessAccount = typeof businessAccounts.$inferSelect;
export type InsertSubscription = z.infer<typeof insertSubscriptionSchema>;
export type Subscription = typeof subscriptions.$inferSelect;
export type InsertCommissionRecord = z.infer<typeof insertCommissionRecordSchema>;
export type CommissionRecord = typeof commissionRecords.$inferSelect;
export type InsertReferral = z.infer<typeof insertReferralSchema>;
export type Referral = typeof referrals.$inferSelect;
export type InsertAffiliateLink = z.infer<typeof insertAffiliateLinkSchema>;
export type AffiliateLink = typeof affiliateLinks.$inferSelect;
// UPI Payment Records
export const upiPaymentRecords = pgTable("upi_payment_records", {
  id: text("id").primaryKey(),
  userId: integer("user_id").notNull(),
  bookingType: text("booking_type").notNull(),
  amount: integer("amount").notNull(),
  status: text("status").notNull().default("pending"),
  upiId: text("upi_id"),
  referenceId: text("reference_id").notNull().unique(),
  metadata: jsonb("metadata"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull()
});

export const schema = {
  users,
  userPreferences,
};

export type InsertPaymentRecord = z.infer<typeof insertPaymentRecordSchema>;
export type PaymentRecord = typeof paymentRecords.$inferSelect;
export type InsertSavedPaymentMethod = z.infer<typeof insertSavedPaymentMethodSchema>;
export type SavedPaymentMethod = typeof savedPaymentMethods.$inferSelect;
export const insertUpiPaymentRecordSchema = createInsertSchema(upiPaymentRecords);
export type InsertUpiPaymentRecord = z.infer<typeof insertUpiPaymentRecordSchema>;
export type UpiPaymentRecord = typeof upiPaymentRecords.$inferSelect;