# API Configuration Guide

## Current Issues Identified

Based on the server logs, the following API key issues were found:

### ⚠️ Critical Issues (Causing 429 errors)
1. **OpenAI API**: Quota exceeded - "You exceeded your current quota, please check your plan and billing details"
2. **Anthropic/Claude API**: Low credit balance - "Your credit balance is too low to access the Anthropic API"

### 🔧 Missing API Keys
The following API keys need to be configured in your `.env` file:

## Required API Keys Setup

### 1. **RapidAPI** (Multiple Services)
- **Purpose**: Hotel search, flight booking, restaurant search, local attractions
- **Error Message**: "RAPID_API_KEY environment variable is not configured"
- **How to get**: 
  1. Sign up at https://rapidapi.com/
  2. Subscribe to relevant APIs for travel services
  3. Copy your API key
- **Environment Variable**: `RAPID_API_KEY=your_key_here`

### 2. **Aviation Stack API**
- **Purpose**: Real-time flight data
- **Error Message**: "Aviation Stack API key is not configured"
- **How to get**: 
  1. Register at https://aviationstack.com/
  2. Get your free or paid API key
- **Environment Variable**: `AVIATION_API_KEY=your_key_here`

### 3. **GetOTP API**
- **Purpose**: SMS verification and OTP services
- **Error Message**: "GetOTP API key missing - OTP features will be disabled"
- **How to get**: 
  1. Register at GetOTP service provider
  2. Obtain API credentials
- **Environment Variable**: `GETOTP_API_KEY=your_key_here`

### 4. **Google OAuth**
- **Purpose**: User authentication via Google
- **Error Message**: "Google OAuth is not configured. GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET environment variables are required"
- **How to get**: 
  1. Go to Google Cloud Console
  2. Create a new project or select existing
  3. Enable Google+ API
  4. Create OAuth 2.0 credentials
- **Environment Variables**: 
  - `GOOGLE_CLIENT_ID=your_client_id_here`
  - `GOOGLE_CLIENT_SECRET=your_client_secret_here`

### 5. **Amadeus API**
- **Purpose**: Travel services (flights, hotels, etc.)
- **Error Message**: "Amadeus API credentials not configured"
- **How to get**: 
  1. Register at https://developers.amadeus.com/
  2. Create an application
  3. Get client ID and secret
- **Environment Variables**: 
  - `AMADEUS_CLIENT_ID=your_client_id_here`
  - `AMADEUS_CLIENT_SECRET=your_client_secret_here`

### 6. **Ride API**
- **Purpose**: Ride sharing and transportation data
- **Error Message**: "Ride API key is not configured. Using internal service for ride data"
- **Environment Variable**: `RIDE_API_KEY=your_key_here`

## Immediate Actions Required

### 🚨 Fix API Quota Issues
1. **OpenAI Account**: 
   - Check your billing at https://platform.openai.com/account/billing
   - Add payment method or upgrade plan
   - The current key appears to be over quota

2. **Anthropic/Claude Account**: 
   - Visit https://console.anthropic.com/
   - Add credits or upgrade your plan
   - Current balance is too low

### 💡 Optional Configurations
- **SESSION_SECRET**: Generate a strong random string for session security
- **PORT**: Already set to 5000 (matches your server)
- **NODE_ENV**: Set to development

## Testing After Configuration

After updating your API keys:

1. Save the `.env` file
2. Restart your development server: `npm run dev`
3. Check the console for any remaining errors
4. Test the features that were failing

## Temporary Workarounds

While setting up API keys, the application will:
- Use fallback responses for AI features when quotas are exceeded
- Disable certain features gracefully when API keys are missing
- Continue functioning with limited capabilities

## Next Steps

1. Prioritize fixing OpenAI and Anthropic API quota issues first
2. Set up Google OAuth for proper user authentication
3. Configure RapidAPI for travel service integrations
4. Add remaining API keys based on feature requirements

## Security Notes

- Never commit API keys to version control
- Keep your `.env` file in `.gitignore`
- Rotate keys regularly for security
- Use environment-specific keys for development/production