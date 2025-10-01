# WARP.md

This file provides guidance to WARP (warp.dev) when working with code in this repository.

## Project Overview

This is an advanced, mobile-optimized travel communication platform called "AI Travel Companion" that delivers real-time, location-aware trip planning with intelligent AI assistance. It's built as a modern full-stack TypeScript application with a React frontend and Express backend.

## Architecture Overview

### High-Level Structure
- **`/client`**: React frontend with TypeScript (served via Vite)
- **`/server`**: Express.js backend with TypeScript
- **`/shared`**: Shared schemas, types, and utilities between frontend and backend
- **`/public`**: Static assets and files

### Technology Stack
- **Frontend**: React 18, TypeScript, Vite, Tailwind CSS, Shadcn/UI components
- **Backend**: Express.js, TypeScript, Node.js with ESM modules
- **Database**: PostgreSQL with Drizzle ORM
- **Authentication**: Passport.js (Google OAuth, local auth)
- **Real-time**: Socket.IO for live communication
- **Payments**: Stripe integration with UPI support
- **AI Services**: OpenAI, Anthropic Claude integration
- **External APIs**: Amadeus, RapidAPI, Google Maps, Aviation Stack

### Key Architectural Patterns
- **Monorepo Structure**: Client and server in same repository with shared code
- **Service Layer**: Business logic organized in `server/services/` directory
- **Route Modularity**: API routes organized by feature in `server/routes/`
- **Type Safety**: Full TypeScript with shared schemas via `@shared/*` imports
- **Real-time Communication**: WebSocket server for live tracking and updates

## Development Commands

### Primary Development Workflow
```bash
# Start development server (both client and server)
npm run dev

# Build for production (client + server transpilation)
npm run build

# Start production server
npm run start

# Type checking only (no output files)
npm run check

# Database schema changes
npm run db:push
```

### Individual Component Development
```bash
# Client development (if working on frontend only)
cd client && npm run dev

# Server development with TypeScript watch
tsx server/index.ts

# Database inspection/management
npx drizzle-kit studio
```

## Project Structure Details

### Frontend Architecture (`/client/src/`)
- **`components/`**: Reusable UI components (Shadcn/UI based)
- **`pages/`**: Route-level page components
- **`hooks/`**: Custom React hooks for state management
- **`lib/`**: Utility functions, API clients, and configurations
- **`services/`**: Frontend API service layer
- **`styles/`**: Global CSS and Tailwind configurations

### Backend Architecture (`/server/`)
- **`index.ts`**: Main server entry point with middleware setup
- **`routes.ts`**: Central route registration and API endpoints
- **`routes/`**: Feature-specific route modules (flights, subscriptions, etc.)
- **`services/`**: Business logic services (AI, payment, booking services)
- **`auth.ts`**: Authentication configuration and middleware
- **`websocket.ts`**: Socket.IO real-time communication setup
- **`db.ts`**: Database connection and Drizzle configuration
- **`storage.ts`**: Data access layer abstraction

### Shared Code (`/shared/`)
- **`schema.ts`**: Database schemas, types, and Zod validators
- **`mockData.ts`**: Development mock data generators

## API Integration Points

### Required Environment Variables
The application requires multiple API keys for full functionality:

```bash
# Database
DATABASE_URL=postgresql://user:password@localhost:5432/travel_app

# AI Services
OPENAI_API_KEY=your_openai_key
ANTHROPIC_API_KEY=your_anthropic_key

# Travel APIs
AVIATION_API_KEY=your_aviation_key
AMADEUS_CLIENT_ID=your_amadeus_id
AMADEUS_CLIENT_SECRET=your_amadeus_secret
RAPID_API_KEY=your_rapidapi_key

# Payment Processing
STRIPE_SECRET_KEY=your_stripe_key
STRIPE_PUBLISHABLE_KEY=your_stripe_public_key

# Authentication
GOOGLE_CLIENT_ID=your_google_client_id
GOOGLE_CLIENT_SECRET=your_google_client_secret

# Communications
TWILIO_ACCOUNT_SID=your_twilio_sid
TWILIO_AUTH_TOKEN=your_twilio_token
GETOTP_API_KEY=your_getotp_key

# Maps and Location
GOOGLE_MAPS_API_KEY=your_maps_key
```

See `API_SETUP_GUIDE.md` for detailed setup instructions.

## Testing and Quality Assurance

### Development Testing
- The application includes mock data generators in `/shared/mockData.ts`
- Demo payment functionality is available for testing payment flows
- Health check endpoints: `/api/health`, `/api/status`
- Diagnostic endpoints for debugging: `/api/deployment-diagnostics`

### Key Testing Scenarios
1. **Authentication Flow**: Test Google OAuth and local registration
2. **Booking Flow**: Test flight/hotel search and booking process
3. **Real-time Features**: Test location tracking and live updates
4. **Payment Processing**: Test both real and demo payment flows
5. **AI Integration**: Test trip planning and cultural insights features

## Database and Schema Management

### Schema Files
- Primary schema: `/shared/schema.ts` (using Drizzle ORM)
- Database configuration: `/server/db.ts`
- Migration tool: `drizzle-kit`

### Key Database Operations
```bash
# Push schema changes to database
npm run db:push

# Generate migrations (if needed)
npx drizzle-kit generate

# Open database studio
npx drizzle-kit studio
```

## Deployment Considerations

### Build Process
The build process creates two outputs:
1. **Client build**: Vite builds React app to `/dist/public`
2. **Server build**: ESBuild transpiles TypeScript server to `/dist/server`

### Production Requirements
- Node.js 18+ with ESM support
- PostgreSQL database
- All required API keys configured
- WebSocket support for real-time features

See `DEPLOYMENT.md` for detailed deployment instructions.

## Development Best Practices

### Code Organization
- Use the shared schema types from `@shared/*` for type safety
- Keep business logic in service classes (`/server/services/`)
- Use custom hooks for complex client-side state management
- Follow existing patterns for API route organization

### API Development
- All routes should include proper authentication checks
- Use the existing error handling patterns
- Follow RESTful conventions where applicable
- Include proper CORS and security headers

### State Management
- React Query (`@tanstack/react-query`) for server state
- Local component state for UI-only concerns
- Socket.IO for real-time state synchronization

### External Service Integration
- All external API calls should include error handling and fallbacks
- Use service classes for external API integration
- Cache expensive API calls where appropriate
- Implement graceful degradation when services are unavailable

## Common Issues and Solutions

### API Quota Issues
- OpenAI/Anthropic quota exceeded: Check billing and upgrade plan
- Check `API_SETUP_GUIDE.md` for detailed troubleshooting

### Development Server Issues
- Port conflicts: Server runs on port 5000, client dev on Vite's default
- TypeScript errors: Run `npm run check` for type validation
- Database connection: Ensure PostgreSQL is running and credentials are correct

### Build Issues
- ESM module compatibility: Ensure all imports use proper ESM syntax
- TypeScript circular references: Check shared schema imports
- Missing environment variables: Verify all required env vars are set

## Security Considerations

- Never commit API keys to version control
- All routes should validate user authentication where required
- Input validation using Zod schemas from shared code
- CSRF protection via session middleware
- Secure payment processing through Stripe
- Content Security Policy headers configured for production

This codebase represents a production-ready travel platform with extensive integrations and real-time features. Focus on understanding the service layer architecture and shared type system for effective development.