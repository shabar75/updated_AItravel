CREATE TABLE "user_contacts" (
	"id" serial PRIMARY KEY NOT NULL,
	"user_id" integer NOT NULL,
	"google_id" varchar(50) NOT NULL,
	"name" varchar(100) NOT NULL,
	"email" varchar(100),
	"phone" varchar(20)
);
--> statement-breakpoint
CREATE TABLE "affiliate_links" (
	"id" serial PRIMARY KEY NOT NULL,
	"user_id" integer NOT NULL,
	"code" text NOT NULL,
	"description" text,
	"destination" text NOT NULL,
	"clicks" integer DEFAULT 0,
	"conversions" integer DEFAULT 0,
	"commission" real DEFAULT 0,
	"active" boolean DEFAULT true,
	"created_at" timestamp DEFAULT now(),
	CONSTRAINT "affiliate_links_code_unique" UNIQUE("code")
);
--> statement-breakpoint
CREATE TABLE "airports" (
	"id" serial PRIMARY KEY NOT NULL,
	"code" varchar(10) NOT NULL,
	"name" varchar(255) NOT NULL,
	"city" varchar(100) NOT NULL,
	"country" varchar(100) NOT NULL,
	"continent" varchar(50),
	"latitude" numeric(9, 6),
	"longitude" numeric(9, 6),
	"timezone" varchar(50),
	CONSTRAINT "airports_code_unique" UNIQUE("code")
);
--> statement-breakpoint
CREATE TABLE "attendee_assignments" (
	"id" serial PRIMARY KEY NOT NULL,
	"meeting_request_id" integer,
	"business_itinerary_id" integer,
	"attendee_type" text NOT NULL,
	"user_id" integer,
	"external_email" text,
	"external_name" text,
	"response_status" text DEFAULT 'pending',
	"response_date" timestamp,
	"travel_required" boolean DEFAULT false,
	"accommodation_booked" boolean DEFAULT false,
	"created_at" timestamp DEFAULT now(),
	"updated_at" timestamp DEFAULT now()
);
--> statement-breakpoint
CREATE TABLE "business_accounts" (
	"id" serial PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"address" text,
	"tax_id" text,
	"contact_email" text NOT NULL,
	"contact_phone" text,
	"max_users" integer DEFAULT 5,
	"created_at" timestamp DEFAULT now(),
	"updated_at" timestamp DEFAULT now()
);
--> statement-breakpoint
CREATE TABLE "business_expenses" (
	"id" serial PRIMARY KEY NOT NULL,
	"business_itinerary_id" integer NOT NULL,
	"itinerary_segment_id" integer,
	"category" text NOT NULL,
	"amount" numeric(10, 2) NOT NULL,
	"currency" text DEFAULT 'USD',
	"description" text NOT NULL,
	"expense_date" date NOT NULL,
	"receipt_url" text,
	"reimbursement_status" text DEFAULT 'pending',
	"approved_by" integer,
	"approved_at" timestamp,
	"created_at" timestamp DEFAULT now(),
	"updated_at" timestamp DEFAULT now()
);
--> statement-breakpoint
CREATE TABLE "business_itineraries" (
	"id" serial PRIMARY KEY NOT NULL,
	"user_id" integer NOT NULL,
	"business_account_id" integer,
	"title" text NOT NULL,
	"description" text,
	"status" text DEFAULT 'planning' NOT NULL,
	"total_estimated_cost" numeric(10, 2),
	"currency" text DEFAULT 'USD',
	"start_date" date NOT NULL,
	"end_date" date NOT NULL,
	"destination" text NOT NULL,
	"purpose" text,
	"created_at" timestamp DEFAULT now(),
	"updated_at" timestamp DEFAULT now()
);
--> statement-breakpoint
CREATE TABLE "commission_records" (
	"id" serial PRIMARY KEY NOT NULL,
	"booking_id" integer NOT NULL,
	"user_id" integer NOT NULL,
	"booking_type" text NOT NULL,
	"commission_amount" real NOT NULL,
	"base_amount" real NOT NULL,
	"commission_rate" real NOT NULL,
	"status" text DEFAULT 'pending' NOT NULL,
	"partner_name" text,
	"partner_reference_id" text,
	"created_at" timestamp DEFAULT now()
);
--> statement-breakpoint
CREATE TABLE "itineraries" (
	"id" serial PRIMARY KEY NOT NULL,
	"user_id" integer NOT NULL,
	"booking_date" timestamp DEFAULT now(),
	"total_amount" integer NOT NULL,
	"payment_status" text NOT NULL,
	"booking_details" jsonb NOT NULL,
	"passengers" jsonb NOT NULL,
	"created_at" timestamp DEFAULT now()
);
--> statement-breakpoint
CREATE TABLE "itinerary_segments" (
	"id" serial PRIMARY KEY NOT NULL,
	"business_itinerary_id" integer NOT NULL,
	"type" text NOT NULL,
	"title" text NOT NULL,
	"description" text,
	"start_date_time" timestamp NOT NULL,
	"end_date_time" timestamp NOT NULL,
	"location" text,
	"booking_details" jsonb,
	"cost" numeric(10, 2),
	"currency" text DEFAULT 'USD',
	"booking_status" text DEFAULT 'pending',
	"booking_reference" text,
	"vendor_name" text,
	"vendor_contact_info" jsonb,
	"notes" text,
	"created_at" timestamp DEFAULT now(),
	"updated_at" timestamp DEFAULT now()
);
--> statement-breakpoint
CREATE TABLE "meeting_requests" (
	"id" serial PRIMARY KEY NOT NULL,
	"business_itinerary_id" integer NOT NULL,
	"title" text NOT NULL,
	"description" text,
	"duration_minutes" integer NOT NULL,
	"meeting_type" text NOT NULL,
	"location" text,
	"room_requirements" jsonb,
	"preferred_time_slots" jsonb,
	"confirmed_date_time" timestamp,
	"calendar_event_id" text,
	"meeting_url" text,
	"status" text DEFAULT 'pending' NOT NULL,
	"created_at" timestamp DEFAULT now(),
	"updated_at" timestamp DEFAULT now()
);
--> statement-breakpoint
CREATE TABLE "passengers" (
	"id" serial PRIMARY KEY NOT NULL,
	"user_id" integer NOT NULL,
	"first_name" text NOT NULL,
	"last_name" text NOT NULL,
	"date_of_birth" text NOT NULL,
	"nationality" text NOT NULL,
	"passport_number" text,
	"special_requirements" text,
	"created_at" timestamp DEFAULT now()
);
--> statement-breakpoint
CREATE TABLE "payment_records" (
	"id" text PRIMARY KEY NOT NULL,
	"user_id" integer NOT NULL,
	"booking_type" text NOT NULL,
	"booking_id" integer,
	"amount" numeric(10, 2) NOT NULL,
	"currency" text DEFAULT 'usd' NOT NULL,
	"status" text NOT NULL,
	"payment_method" text,
	"metadata" jsonb,
	"receipt_url" text,
	"refund_id" text,
	"refund_amount" numeric(10, 2),
	"customer_email" text,
	"description" text,
	"created_at" timestamp DEFAULT now(),
	"updated_at" timestamp DEFAULT now()
);
--> statement-breakpoint
CREATE TABLE "referrals" (
	"id" serial PRIMARY KEY NOT NULL,
	"referrer_id" integer NOT NULL,
	"referred_id" integer NOT NULL,
	"status" text DEFAULT 'pending' NOT NULL,
	"reward_amount" real,
	"reward_issued" boolean DEFAULT false,
	"created_at" timestamp DEFAULT now()
);
--> statement-breakpoint
CREATE TABLE "ride_history" (
	"id" serial PRIMARY KEY NOT NULL,
	"user_id" integer NOT NULL,
	"ride_id" text NOT NULL,
	"from_location" text NOT NULL,
	"to_location" text NOT NULL,
	"price" integer NOT NULL,
	"driver_name" text,
	"pickup_time" timestamp NOT NULL,
	"dropoff_time" timestamp,
	"status" text NOT NULL,
	"rating" integer,
	"feedback" text,
	"created_at" timestamp DEFAULT now(),
	"updated_at" timestamp DEFAULT now()
);
--> statement-breakpoint
CREATE TABLE "ride_tracking" (
	"id" serial PRIMARY KEY NOT NULL,
	"ride_id" text NOT NULL,
	"current_lat" text NOT NULL,
	"current_lng" text NOT NULL,
	"estimated_arrival" timestamp,
	"last_updated" timestamp DEFAULT now()
);
--> statement-breakpoint
CREATE TABLE "saved_payment_methods" (
	"id" serial PRIMARY KEY NOT NULL,
	"user_id" integer NOT NULL,
	"payment_method_id" text NOT NULL,
	"type" text NOT NULL,
	"last4" text,
	"brand" text,
	"expiry_month" integer,
	"expiry_year" integer,
	"is_default" boolean DEFAULT false,
	"created_at" timestamp DEFAULT now()
);
--> statement-breakpoint
CREATE TABLE "subscriptions" (
	"id" serial PRIMARY KEY NOT NULL,
	"user_id" integer NOT NULL,
	"tier" text NOT NULL,
	"start_date" timestamp DEFAULT now() NOT NULL,
	"end_date" timestamp NOT NULL,
	"auto_renew" boolean DEFAULT true,
	"stripe_subscription_id" text,
	"status" text DEFAULT 'active' NOT NULL,
	"created_at" timestamp DEFAULT now(),
	"updated_at" timestamp DEFAULT now()
);
--> statement-breakpoint
CREATE TABLE "upi_payment_records" (
	"id" text PRIMARY KEY NOT NULL,
	"user_id" integer NOT NULL,
	"booking_type" text NOT NULL,
	"amount" integer NOT NULL,
	"status" text DEFAULT 'pending' NOT NULL,
	"upi_id" text,
	"reference_id" text NOT NULL,
	"metadata" jsonb,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "upi_payment_records_reference_id_unique" UNIQUE("reference_id")
);
--> statement-breakpoint
CREATE TABLE "user_preferences" (
	"id" serial PRIMARY KEY NOT NULL,
	"user_id" integer NOT NULL,
	"phone_number" varchar(20),
	"preferred_class" varchar(20),
	"budget" integer,
	"cuisine_preferences" text[],
	"travel_style" text[],
	"favorite_destinations" text[],
	"accommodation_preferences" text[],
	"interests" text[],
	"transport_preferences" text[],
	"climate_preference" varchar(20),
	"trip_duration_preference" varchar(20),
	CONSTRAINT "user_preferences_user_id_unique" UNIQUE("user_id")
);
--> statement-breakpoint
CREATE TABLE "users" (
	"id" serial PRIMARY KEY NOT NULL,
	"username" text NOT NULL,
	"password" text NOT NULL,
	"phone_number" text,
	"phone_verified" boolean DEFAULT false,
	"otp" text,
	"otp_expires" timestamp,
	"email_otp" text,
	"email_otp_expires" timestamp,
	"preferences" jsonb,
	"last_location" jsonb,
	"last_active" timestamp,
	"google_id" text,
	"access_token" text,
	"refresh_token" text,
	"display_name" text,
	"avatar_url" text,
	"email" text,
	"email_verified" boolean DEFAULT false,
	"subscription_tier" text DEFAULT 'free',
	"subscription_expires" timestamp,
	"stripe_customer_id" text,
	"referral_code" text,
	"referred_by" integer,
	"business_account_id" integer,
	"name" text,
	"age" integer,
	"gender" text,
	"is_guest" boolean DEFAULT false,
	CONSTRAINT "users_username_unique" UNIQUE("username")
);
--> statement-breakpoint
CREATE TABLE "workflow_runs" (
	"id" serial PRIMARY KEY NOT NULL,
	"business_itinerary_id" integer NOT NULL,
	"workflow_type" text NOT NULL,
	"status" text DEFAULT 'pending' NOT NULL,
	"current_step" text,
	"step_data" jsonb,
	"completed_steps" jsonb,
	"error_message" text,
	"started_at" timestamp DEFAULT now(),
	"completed_at" timestamp
);
--> statement-breakpoint
ALTER TABLE "user_contacts" ADD CONSTRAINT "user_contacts_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "affiliate_links" ADD CONSTRAINT "affiliate_links_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "attendee_assignments" ADD CONSTRAINT "attendee_assignments_meeting_request_id_meeting_requests_id_fk" FOREIGN KEY ("meeting_request_id") REFERENCES "public"."meeting_requests"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "attendee_assignments" ADD CONSTRAINT "attendee_assignments_business_itinerary_id_business_itineraries_id_fk" FOREIGN KEY ("business_itinerary_id") REFERENCES "public"."business_itineraries"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "attendee_assignments" ADD CONSTRAINT "attendee_assignments_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "business_expenses" ADD CONSTRAINT "business_expenses_business_itinerary_id_business_itineraries_id_fk" FOREIGN KEY ("business_itinerary_id") REFERENCES "public"."business_itineraries"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "business_expenses" ADD CONSTRAINT "business_expenses_itinerary_segment_id_itinerary_segments_id_fk" FOREIGN KEY ("itinerary_segment_id") REFERENCES "public"."itinerary_segments"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "business_expenses" ADD CONSTRAINT "business_expenses_approved_by_users_id_fk" FOREIGN KEY ("approved_by") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "business_itineraries" ADD CONSTRAINT "business_itineraries_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "business_itineraries" ADD CONSTRAINT "business_itineraries_business_account_id_business_accounts_id_fk" FOREIGN KEY ("business_account_id") REFERENCES "public"."business_accounts"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "commission_records" ADD CONSTRAINT "commission_records_booking_id_itineraries_id_fk" FOREIGN KEY ("booking_id") REFERENCES "public"."itineraries"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "commission_records" ADD CONSTRAINT "commission_records_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "itineraries" ADD CONSTRAINT "itineraries_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "itinerary_segments" ADD CONSTRAINT "itinerary_segments_business_itinerary_id_business_itineraries_id_fk" FOREIGN KEY ("business_itinerary_id") REFERENCES "public"."business_itineraries"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "meeting_requests" ADD CONSTRAINT "meeting_requests_business_itinerary_id_business_itineraries_id_fk" FOREIGN KEY ("business_itinerary_id") REFERENCES "public"."business_itineraries"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "passengers" ADD CONSTRAINT "passengers_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "payment_records" ADD CONSTRAINT "payment_records_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "referrals" ADD CONSTRAINT "referrals_referrer_id_users_id_fk" FOREIGN KEY ("referrer_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "referrals" ADD CONSTRAINT "referrals_referred_id_users_id_fk" FOREIGN KEY ("referred_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ride_history" ADD CONSTRAINT "ride_history_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "saved_payment_methods" ADD CONSTRAINT "saved_payment_methods_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "subscriptions" ADD CONSTRAINT "subscriptions_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "user_preferences" ADD CONSTRAINT "user_preferences_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "workflow_runs" ADD CONSTRAINT "workflow_runs_business_itinerary_id_business_itineraries_id_fk" FOREIGN KEY ("business_itinerary_id") REFERENCES "public"."business_itineraries"("id") ON DELETE no action ON UPDATE no action;