import type { Express } from "express";
import express from "express";
import fetch from "node-fetch";
import NodeCache from "node-cache";
import { createServer, type Server } from "http";
import { setupAuth, hashPassword, comparePasswords } from "./auth";
import { aiService } from "./services/aiService";
import { anthropicService } from "./services/anthropicService";
import { db } from './db';
import { users, airports } from '@shared/schema';
import * as schema from '@shared/schema';
import { storage } from './storage';
import { paymentService } from "./services/paymentService";
import { hotelService } from "./services/hotelService";
import { flightService } from "./services/flightService";
import { rapidApiService } from "./services/rapidApiService";

import { rideService } from "./services/rideService";
import { generateSampleFlights } from "../shared/mockData";
import { rideHistory, rideTracking } from '@shared/schema';
import { eq, and } from 'drizzle-orm';
import { generateHotels, generateRides, generateDining } from "../shared/mockData";
import Stripe from "stripe";
import { User, BookingType } from '@shared/schema';
import { emergencyValidationService } from "./services/emergencyValidationService";
import axios from 'axios';
import { otpService } from "./services/otpService";
import { treasureHuntService } from "./services/treasureHuntService";
import { subscriptionService } from "./services/subscriptionService";
import { diagnosticService } from "./services/diagnosticService";
import { expenseService } from "./services/expenseService";
import { restaurantService } from "./services/restaurantService";
import { Server as SocketIOServer } from 'socket.io';
import OpenAI from 'openai';
import subscriptionRoutes from "./routes/subscriptionRoutes";
import { registerTripInspirationRoutes } from "./routes/trip-inspiration";
import aiTripPlannerRoutes from "./routes/ai-trip-planner";
import aiOrchestratorRoutes from "./routes/ai-orchestrator";
import flightsRoutes from "./routes/flights";
import stockImagesRoutes from "./routes/stock-images";
import quickPlannerRoutes from "./routes/quick-planner";
import notificationRoutes from "./routes/notifications";
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';

import { URLSearchParams } from "url"; // for safety in CommonJS
import { Request, Response } from 'express';

// Initialize in-memory cache
const cache = new NodeCache({ stdTTL: 3600, checkperiod: 120 }); // Cache for 1 hour


// Mock flight data (replace with your database logic)
// const flights = {
//   'flight-QA8533-2025-08-03': {
//     id: 'flight-QA8533-2025-08-03',
//     airline: 'Qatar Airways',
//     from: 'AMS',
//     to: 'CDG',
//     departure: '2025-08-03T07:30:00.000Z',
//     arrival: '2025-08-03T09:30:00.000Z',
//     price: 260.00,
//     class: 'Economy',
//     stops: 1,
//     duration: '2h 0m',
//   },
//   // Add more flights as needed
// };

// Environment configuration
const isDevelopment = process.env.NODE_ENV !== 'production';

// Initialize Stripe only if the secret key is available
const stripe = process.env.STRIPE_SECRET_KEY ? 
  new Stripe(process.env.STRIPE_SECRET_KEY, {
    apiVersion: "2023-10-16"
  }) : null;


export async function registerRoutes(app: Express): Promise<Server> {
  console.log('Starting server initialization...');
  const httpServer = createServer(app);

  const openai = new OpenAI({
    apiKey: process.env.OPENAI_API_KEY, // ✅ This is how you initialize the SDK
  });
  

  // Store active location trackers - will be handled by WebSocket server
  const locationTrackers = new Map();

  // Set up security headers including CSP
  app.use((req, res, next) => {
    // CORS is handled centrally in server/index.ts - no need to duplicate here

    // Set up Content Security Policy for security
    const isProd = process.env.NODE_ENV === 'production' || !!process.env.REPL_SLUG;
    
    // Create comprehensive CSP policy that allows all required external domains
    const cspDirectives = [
      "default-src 'self'",
      // Allow connections to all required APIs and WebSocket
      "connect-src 'self' ws: wss: " +
      "https://*.replit.app https://*.replit.dev https://*.repl.co https://*.aitravelglobe.com " +
      "https://*.stripe.com https://api.stripe.com " +
      "https://*.googleapis.com https://accounts.google.com " +
      "https://*.openstreetmap.org https://nominatim.openstreetmap.org " +
      "https://images.unsplash.com https://source.unsplash.com " +
      "https://api.openai.com https://api.anthropic.com " +
      "https://*.api.amadeus.com https://test.api.amadeus.com " +
      "https://*.rapidapi.com https://rapidapi.com " +
      "https://*.twilio.com https://api.twilio.com " +
      "https://api.getotp.dev " +
      "https://www.google.com https://maps.google.com " +
      "https://book.olacabs.com https://m.uber.com " +
      "https://www.booking.com https://www.agoda.com https://www.hotels.com " +
      "https://flagcdn.com https://artsandculture.google.com " +
      "https://images.pexels.com",
      // Allow scripts from required domains including inline for framework compatibility
      "script-src 'self' 'unsafe-inline' 'unsafe-eval' " +
      "https://*.stripe.com https://js.stripe.com " +
      "https://*.googleapis.com https://maps.googleapis.com " +
      "https://accounts.google.com " +
      "https://*.replit.app https://*.replit.dev https://*.repl.co " +
      "https://*.aitravelglobe.com",
      // Allow styles from required domains including inline for components
      "style-src 'self' 'unsafe-inline' " +
      "https://fonts.googleapis.com " +
      "https://*.googleapis.com " +
      "https://*.stripe.com",
      // Allow fonts from Google Fonts and other sources
      "font-src 'self' " +
      "https://fonts.gstatic.com " +
      "https://*.gstatic.com " +
      "data:",
      // Allow images from all required sources
      "img-src 'self' data: blob: " +
      "https://*.stripe.com " +
      "https://*.openstreetmap.org " +
      "https://images.unsplash.com https://source.unsplash.com " +
      "https://images.pexels.com " +
      "https://flagcdn.com " +
      "https://*.googleapis.com " +
      "https://maps.google.com https://maps.googleapis.com " +
      "https://*.gstatic.com " +
      "https://artsandculture.google.com",
      // Allow frames from required domains
      "frame-src 'self' " +
      "https://*.stripe.com " +
      "https://accounts.google.com " +
      "https://maps.google.com " +
      "https://artsandculture.google.com",
      // Security directives
      "frame-ancestors 'self'",
      "base-uri 'self'",
      "object-src 'none'",
      // Allow workers and media for application functionality
      "worker-src 'self' blob:",
      "media-src 'self' blob: data: https:",
      // Upgrade insecure requests in production
      ...(isProd ? ["upgrade-insecure-requests"] : [])
    ];

    res.header('Content-Security-Policy', cspDirectives.join('; '));
    next();
  });

  // Handle CORS preflight requests for credentialed API calls
  app.options('*', (req, res) => {
    res.status(204).end();
  });

  // Set up session middleware explicitly for WebSocket upgrade
  app.use((req, res, next) => {
    if (req.headers.upgrade === 'websocket') {
      console.log('WebSocket upgrade request detected');
      // Allow WebSocket upgrades without authentication in development
      if (app.get('env') === 'development') {
        return next();
      }
    }
    next();
  });

  // Add enhanced health check endpoint
  app.get("/api/health", (_req, res) => {
    res.json({ 
      status: "ok",
      activeTrackers: locationTrackers.size,
      timestamp: new Date().toISOString()
    });
  });
  
  // Add status endpoint for frontend loading page to check
  app.get("/api/status", (_req, res) => {
    res.json({
      status: "ready",
      message: "Application is fully loaded and ready to use",
      timestamp: new Date().toISOString(),
      uptime: process.uptime(),
      initialized: true
    });
  });
  
  // Add deployment diagnostic endpoint for debugging custom domain issues
  app.get("/api/deployment-diagnostics", async (req, res) => {
    try {
      // Get hostname and request information
      const hostname = req.hostname;
      const headers = req.headers;
      const protocol = req.protocol;
      const secure = req.secure;
      const originalUrl = req.originalUrl;
      
      // Get database status
      const dbStatus = await db.select().from(users).limit(1)
        .then(() => ({ connected: true }))
        .catch(err => ({ connected: false, error: err.message }));
      
      // Server environment information
      const environment = {
        NODE_ENV: process.env.NODE_ENV || 'development',
        PORT: process.env.PORT,
        REPL_SLUG: process.env.REPL_SLUG ? 'set' : 'not set',
        REPL_OWNER: process.env.REPL_OWNER ? 'set' : 'not set',
        REPL_ID: process.env.REPL_ID ? 'set' : 'not set',
        DATABASE_URL: process.env.DATABASE_URL ? 'set' : 'not set',
        isProduction: process.env.NODE_ENV === 'production' || !!process.env.REPL_SLUG
      };
      
      // Check API services
      const services = {
        stripe: !!stripe,
        openai: !!process.env.OPENAI_API_KEY,
        twilioSms: !!process.env.TWILIO_ACCOUNT_SID && !!process.env.TWILIO_AUTH_TOKEN,
        googleMaps: !!process.env.GOOGLE_MAPS_API_KEY
      };

     
      // Send diagnostic information
      res.json({
        status: "ok",
        timestamp: new Date().toISOString(),
        request: {
          hostname,
          protocol,
          secure,
          originalUrl,
          userAgent: headers['user-agent'],
          ip: req.ip,
          headers: {
            host: headers.host,
            origin: headers.origin,
            referer: headers.referer,
            'x-forwarded-for': headers['x-forwarded-for'],
            'x-forwarded-host': headers['x-forwarded-host'],
            'x-forwarded-proto': headers['x-forwarded-proto']
          }
        },
        server: {
          environment,
          database: dbStatus,
          services,
          uptime: process.uptime(),
          memoryUsage: process.memoryUsage()
        }
      });
    } catch (error) {
      console.error('Error in diagnostics endpoint:', error);
      res.status(500).json({
        status: 'error',
        message: 'Failed to get diagnostic information',
        error: error instanceof Error ? error.message : 'Unknown error'
      });
    }
  });
  
  // Special route to reset test user passwords (development only)
  app.get("/api/reset-test-users", async (req, res) => {
    if (app.get('env') !== 'development') {
      return res.status(404).json({ message: "Not found" });
    }
    
    try {
      console.log("Starting test user password reset");
      
      // Reset test123 user
      const user1 = await storage.getUserByUsername('test123');
      if (user1) {
        const hashedPassword1 = await hashPassword('test123');
        await storage.updateUserPassword(user1.id, hashedPassword1);
        console.log(`Reset test123 user (ID: ${user1.id}) password successfully`);
        
        // Verify password
        const updatedUser1 = await storage.getUserByUsername('test123');
        const check1 = await comparePasswords('test123', updatedUser1?.password || '');
        console.log(`Verification check for test123: ${check1 ? 'PASSED' : 'FAILED'}`);
      }
      
      // Reset test456 user
      const user2 = await storage.getUserByUsername('test456');
      if (user2) {
        const hashedPassword2 = await hashPassword('test456');
        await storage.updateUserPassword(user2.id, hashedPassword2);
        console.log(`Reset test456 user (ID: ${user2.id}) password successfully`);
        
        // Verify password
        const updatedUser2 = await storage.getUserByUsername('test456');
        const check2 = await comparePasswords('test456', updatedUser2?.password || '');
        console.log(`Verification check for test456: ${check2 ? 'PASSED' : 'FAILED'}`);
      }
      
      res.json({ success: true, message: "Test user passwords reset successfully" });
    } catch (error) {
      console.error("Error resetting test users:", error);
      res.status(500).json({ error: "Failed to reset test users" });
    }
  });

  // Add route to get active trackers
  app.get("/api/location/trackers", async (req, res) => {
    try {
      const activeTrackers = Array.from(locationTrackers.entries()).map(([id, data]) => ({
        id,
        ...data
      }));
      res.json(activeTrackers);
    } catch (error) {
      console.error('Error fetching location trackers:', error);
      res.status(500).json({ message: 'Failed to fetch location trackers' });
    }
  });

  // Add route to get specific tracker location
  app.get("/api/location/tracker/:id", async (req, res) => {
    try {
      const { id } = req.params;
      const trackerData = locationTrackers.get(id);

      if (!trackerData) {
        return res.status(404).json({ message: 'Tracker not found' });
      }

      res.json(trackerData);
    } catch (error) {
      console.error('Error fetching tracker location:', error);
      res.status(500).json({ message: 'Failed to fetch tracker location' });
    }
  });
  
  // Add minimal redirector with no middleware - should help with 502 errors
  app.get("/redirect", (req, res) => {
    res.redirect("/aitravelglobe-check");
  });
  
  // Simple HTML diagnostic endpoint
  app.get("/minimal-check", (req, res) => {
    res.send(`
      <!DOCTYPE html>
      <html>
      <head>
        <title>AI Travel Globe - Minimal Check</title>
        <meta charset="UTF-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1.0" />
      </head>
      <body>
        <h1>Server is responding correctly</h1>
        <p>Time: ${new Date().toISOString()}</p>
        <p>Hostname: ${req.hostname}</p>
        <p>Headers: ${JSON.stringify({
          host: req.headers.host,
          'x-forwarded-host': req.headers['x-forwarded-host'],
          'x-forwarded-proto': req.headers['x-forwarded-proto']
        }, null, 2)}</p>
      </body>
      </html>
    `);
  });

  // Setup authentication routes
  try {
    await setupAuth(app);
    console.log('Authentication setup completed successfully');
  } catch (error) {
    console.error('Failed to setup authentication:', error);
  }
  
  // Mount subscription routes
  app.use('/api/subscriptions', subscriptionRoutes);
  console.log('Subscription routes mounted successfully');

  // Mount flights routes
  app.use('/api/flights', flightsRoutes);
  console.log('Flights routes mounted successfully');

  // Mount stock images routes
  app.use('/api/stock-images', stockImagesRoutes);
  console.log('Stock images routes mounted successfully');

  // Mount quick planner routes
  app.use('/api/quick-planner', quickPlannerRoutes);
  console.log('Quick Planner routes mounted successfully');

  // Password reset request route
  app.post("/api/forgot-password", async (req, res) => {
    try {
      const { identifier } = req.body;
      
      if (!identifier) {
        return res.status(400).json({
          success: false,
          message: 'Username or email is required'
        });
      }
      
      // Determine if identifier is email, phone, or username
      const isEmail = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/.test(identifier);
      const isPhoneNumber = /^\+\d{1,15}$/.test(identifier);
      
      let user;
      if (isEmail) {
        user = await storage.getUserByEmail(identifier);
      } else if (isPhoneNumber) {
        user = await storage.getUserByPhone(identifier);
      } else {
        user = await storage.getUserByUsername(identifier);
      }
      
      if (!user) {
        // For security reasons, don't reveal that the user doesn't exist
        return res.json({
          success: true,
          message: 'If your account exists, a recovery code has been sent to your registered email'
        });
      }
      
      // Get the email to send the OTP to
      let emailToUse = user.email;
      
      // If the identifier is an email and we found a user, use that email directly
      if (isEmail) {
        emailToUse = identifier;
      }
      
      // If we don't have an email to use, return an error
      if (!emailToUse) {
        return res.status(400).json({ 
          success: false,
          message: "Account doesn't have a verified email address. Please contact support." 
        });
      }
      
      // Send OTP to the user's email
      console.log('Sending password reset OTP to email:', emailToUse);
      
      // Require valid session for secure OTP
      if (!req.sessionID) {
        return res.status(400).json({
          success: false,
          message: 'Session required for secure verification. Please refresh and try again.'
        });
      }
      
      const result = await otpService.sendOTP(emailToUse, undefined, req.sessionID);
      
      if (result.success) {
        // Set security headers for on-screen OTP
        if (result.onscreen) {
          res.header('Cache-Control', 'no-store, no-cache, must-revalidate, private');
          res.header('Pragma', 'no-cache');
          res.header('Expires', '0');
        }
        
        // Store info that this OTP is for password reset
        return res.json({
          success: true,
          message: 'Recovery code sent to your email address',
          channel: 'email',
          ...result // Include onscreen/otp fields if present
        });
      } else {
        return res.status(500).json({
          success: false,
          message: result.message || "Failed to send verification code"
        });
      }
      
    } catch (error) {
      console.error('Password reset request error:', error);
      res.status(500).json({
        success: false,
        message: 'Failed to process password reset request'
      });
    }
  });
  
  // Verify reset code and set new password
  app.post("/api/verify-reset-token", async (req, res) => {
    try {
      const { identifier, otp } = req.body;
      
      if (!identifier || !otp) {
        return res.status(400).json({
          success: false,
          message: 'Identifier and verification code are required'
        });
      }
      
      console.log('Verifying reset token for:', identifier, 'OTP:', otp);
      
      // Determine if identifier is email, phone, or username
      const isEmail = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/.test(identifier);
      const isPhoneNumber = /^\+\d{1,15}$/.test(identifier);
      
      let user;
      if (isEmail) {
        user = await storage.getUserByEmail(identifier);
      } else if (isPhoneNumber) {
        user = await storage.getUserByPhone(identifier);
      } else {
        user = await storage.getUserByUsername(identifier);
      }
      
      if (!user) {
        return res.status(404).json({
          success: false,
          message: 'User not found'
        });
      }
      
      // Determine which contact method to verify (prioritize email)
      const verificationRecipient = isEmail ? identifier : (user.email || user.phone_number);
      
      if (!verificationRecipient) {
        return res.status(400).json({
          success: false,
          message: 'No verified contact method available for this account'
        });
      }
      
      console.log('Verifying reset token with recipient:', verificationRecipient, 'OTP:', otp);
      
      // Verify the OTP manually since we're in a password reset flow
      // Check both email_otp and regular otp fields
      const isEmailOtpValid = user.email_otp && user.email_otp === otp && 
                             user.email_otp_expires && new Date(user.email_otp_expires) > new Date();
      
      const isPhoneOtpValid = user.otp && user.otp === otp && 
                             user.otp_expires && new Date(user.otp_expires) > new Date();
      
      console.log('OTP validation check:', {
        email: user.email,
        email_otp: user.email_otp,
        email_otp_expires: user.email_otp_expires,
        phone_otp: user.otp,
        phone_otp_expires: user.otp_expires,
        provided_otp: otp,
        isEmailOtpValid,
        isPhoneOtpValid
      });
      
      // Check if OTP is valid, either through direct check or service
      let isOtpValid = isEmailOtpValid || isPhoneOtpValid;
      let verificationErrorMessage = '';
      
      if (isOtpValid) {
        console.log('OTP is valid through direct check');
      } else {
        console.log('OTP is invalid through direct check, trying OTP service');
        // Fallback to OTP service verification 
        try {
          const verificationResult = await otpService.verifyOTP(verificationRecipient, otp);
          isOtpValid = verificationResult.success;
          verificationErrorMessage = verificationResult.message || 'Invalid verification code';
        } catch (verifyError) {
          console.error('Error in OTP service verification:', verifyError);
          isOtpValid = false;
          verificationErrorMessage = 'Error verifying OTP';
        }
      }
      
      if (!isOtpValid) {
        return res.status(400).json({
          success: false,
          message: verificationErrorMessage || 'Invalid verification code'
        });
      }
      
      // If we get here, OTP is valid
      
      // Generate a secure reset token
      const resetToken = crypto.randomBytes(32).toString('hex');
      
      // Save the reset token in the user's OTP field temporarily
      // In a production system, you would want a dedicated reset_token field with expiry
      if (user.email) {
        await storage.updateUserEmailOTP(
          user.email, 
          resetToken, 
          new Date(Date.now() + 15 * 60 * 1000) // 15 min expiry
        );
      } else if (user.phone_number) {
        await storage.updateUserOTP(
          user.phone_number, 
          resetToken, 
          new Date(Date.now() + 15 * 60 * 1000) // 15 min expiry
        );
      }
      
      res.json({
        success: true,
        message: 'Verification successful',
        token: resetToken
      });
    } catch (error) {
      console.error('OTP verification error:', error);
      res.status(500).json({
        success: false,
        message: error instanceof Error ? error.message : 'Server error verifying code'
      });
    }
  });

  app.post("/api/reset-password", async (req, res) => {
    try {
      const { identifier, token, password } = req.body;
      
      if (!identifier || !token || !password) {
        return res.status(400).json({
          success: false,
          message: 'All fields are required'
        });
      }
      
      if (password.length < 6) {
        return res.status(400).json({
          success: false,
          message: 'Password must be at least 6 characters'
        });
      }
      
      // Determine if identifier is email, phone, or username
      const isEmail = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/.test(identifier);
      const isPhoneNumber = /^\+\d{1,15}$/.test(identifier);
      
      let user;
      if (isEmail) {
        user = await storage.getUserByEmail(identifier);
      } else if (isPhoneNumber) {
        user = await storage.getUserByPhone(identifier);
      } else {
        user = await storage.getUserByUsername(identifier);
      }
      
      if (!user) {
        return res.status(404).json({
          success: false,
          message: 'User not found'
        });
      }
      
      // Verify token from OTP field (tokens could be in email_otp or regular otp field)
      const validToken = 
        (user.email_otp && user.email_otp === token) || 
        (user.otp && user.otp === token);
        
      if (!validToken) {
        return res.status(400).json({
          success: false,
          message: 'Invalid or expired reset token'
        });
      }
      
      // Check if token is expired - either email_otp_expires or otp_expires
      const tokenExpiry = user.email_otp ? user.email_otp_expires : user.otp_expires;
      
      if (!tokenExpiry || new Date() > new Date(tokenExpiry)) {
        return res.status(400).json({
          success: false,
          message: 'Reset token has expired'
        });
      }
      
      // Hash the new password and update it
      const hashedPassword = await hashPassword(password);
      await storage.updateUserPassword(user.id, hashedPassword);
      
      // Clear both OTP fields
      if (user.email) {
        await storage.updateUserEmailOTP(user.email, "", new Date());
      }
      if (user.phone_number) {
        await storage.updateUserOTP(user.phone_number, "", new Date());
      }
      
      console.log(`Password reset successful for user ID: ${user.id}`);
      
      return res.json({
        success: true,
        message: 'Your password has been reset successfully. You can now log in with your new password.'
      });
      
    } catch (error) {
      console.error('Password reset error:', error);
      res.status(500).json({
        success: false,
        message: 'Failed to reset password'
      });
    }
  });

  // Add OTP routes
  app.post("/api/send-otp", async (req, res) => {
    try {
    let { email, phone_number } = req.body;

    if (!email && !phone_number) {
      return res.status(400).json({
        success: false,
        message: 'At least one of email or phone number is required',
      });
    }

    // Format phone number to E.164 if provided (assuming India country code +91)
    if (phone_number) {
      // Remove any non-digit characters
      phone_number = phone_number.replace(/\D/g, '');
      // Add +91 if not already in E.164 format
      if (!phone_number.startsWith('+')) {
        phone_number = `+91${phone_number}`;
      }
    }

    console.log('Sending OTP to:', { email, phone_number });
    
    // Require valid session for secure OTP
    if (!req.sessionID) {
      return res.status(400).json({
        success: false,
        message: 'Session required for secure verification. Please refresh and try again.'
      });
    }
    
    const result = await otpService.sendOTP(email, phone_number, req.sessionID);

    if (result.success) {
      // Set security headers for on-screen OTP
      if (result.onscreen) {
        res.header('Cache-Control', 'no-store, no-cache, must-revalidate, private');
        res.header('Pragma', 'no-cache');
        res.header('Expires', '0');
      }
      
      return res.json(result);
    } else {
      return res.status(400).json(result);
    }
  } catch (error) {
    console.error('OTP send error:', error);
    return res.status(500).json({
      success: false,
      message: error instanceof Error ? error.message : 'Failed to send verification code',
    });
  }
  });

  // For backward compatibility - redirect to the new endpoint
  app.post("/api/send-email-otp", async (req, res) => {
    try {
      const { email } = req.body;
      if (!email) {
        return res.status(400).json({
          success: false,
          message: 'Email is required'
        });
      }
      
      // Since we can't use next middleware directly, just call the sendOTP with email
      console.log('Sending OTP to email (legacy endpoint):', email);
      
      // Require valid session for secure OTP
      if (!req.sessionID) {
        return res.status(400).json({
          success: false,
          message: 'Session required for secure verification. Please refresh and try again.'
        });
      }
      
      const result = await otpService.sendOTP(email, undefined, req.sessionID);
      
      if (result.success) {
        // Set security headers for on-screen OTP
        if (result.onscreen) {
          res.header('Cache-Control', 'no-store, no-cache, must-revalidate, private');
          res.header('Pragma', 'no-cache');
          res.header('Expires', '0');
        }
        
        res.json({
          ...result,
          channel: 'email'
        });
      } else {
        res.status(400).json(result);
      }
      
    } catch (error) {
      console.error('Email OTP send error:', error);
      res.status(500).json({
        success: false,
        message: error instanceof Error ? error.message : 'Failed to send verification code'
      });
    }
  });

  app.post("/api/verify-otp", async (req, res) => {
    try {
      const { phone_number, email, recipient, otp } = req.body;
      
      // Support both new recipient param and legacy params
      const actualRecipient = recipient || phone_number || email;

      if (!actualRecipient || !otp) {
        return res.status(400).json({
          success: false,
          message: 'Recipient (email or phone) and OTP are required'
        });
      }

      console.log('Verifying OTP for:', actualRecipient);
      const sessionId = req.sessionID || crypto.randomBytes(16).toString('hex');
      const result = await otpService.verifyOTP(actualRecipient, otp, sessionId);

      if (result.success) {
        // Set security headers for sensitive operations
        res.header('Cache-Control', 'no-store, no-cache, must-revalidate, private');
        res.header('Pragma', 'no-cache');
        res.header('Expires', '0');
        
        res.json({
          ...result,
          channel: actualRecipient.includes('@') ? 'email' : 'phone'
        });
      } else {
        res.status(400).json(result);
      }
    } catch (error) {
      console.error('OTP verification error:', error);
      res.status(500).json({
        success: false,
        message: error instanceof Error ? error.message : 'Failed to verify code'
      });
    }
  });


  // Add GetOTP API test endpoint (admin only)
  app.get("/api/diagnostics/getotp", async (req, res) => {
    if (!req.isAuthenticated()) {
      return res.status(401).json({ success: false, message: 'Authentication required' });
    }
    
    const user = req.user as User;
    if (!user.is_admin) {
      return res.status(403).json({ success: false, message: 'Admin access required' });
    }

    try {
      // Check GetOTP API configuration
      const getOtpConfigured = !!process.env.GETOTP_API_KEY;
      
      // Simple status check of the GetOTP API
      let apiConnectivity = false;
      if (getOtpConfigured) {
        try {
          const statusUrl = 'https://api.getotp.dev/v1/status'; // Adjust based on actual GetOTP API
          const response = await axios.get(statusUrl, {
            headers: {
              'Authorization': `Bearer ${process.env.GETOTP_API_KEY}`
            }
          });
          apiConnectivity = response.status === 200;
        } catch (error) {
          console.error('GetOTP API status check failed:', error);
          apiConnectivity = false;
        }
      }
      
      res.json({
        success: true,
        getotp: {
          configured: getOtpConfigured,
          apiConnectivity,
          apiKeyPresent: !!process.env.GETOTP_API_KEY,
          apiKeyLength: process.env.GETOTP_API_KEY ? process.env.GETOTP_API_KEY.length : 0
        }
      });
    } catch (error) {
      console.error('GetOTP diagnostic error:', error);
      res.status(500).json({
        success: false,
        message: error instanceof Error ? error.message : 'Failed to run GetOTP diagnostics'
      });
    }
  });

  // Add session check endpoint
  app.get("/api/session", (req, res) => {
    console.log('Session check:', {
      sessionId: req.session?.id,
      authenticated: req.isAuthenticated(),
      user: req.user
    });
    res.json({
      authenticated: req.isAuthenticated(),
      user: req.user || null
    });
  });
  
  // Add endpoint to get user expenses from bookings
  app.get("/api/expenses", async (req, res) => {
    try {
      if (!req.isAuthenticated()) {
        return res.status(401).json({ message: 'Unauthorized' });
      }
      
      const user = req.user as User;
      const { startDate, endDate } = req.query;
      
      // Fetch expenses from the user's bookings
      const expenses = await expenseService.getUserExpenses(
        user.id,
        startDate as string | undefined,
        endDate as string | undefined
      );
      
      console.log(`Fetched ${expenses.length} expenses for user ${user.id}`);
      
      res.json(expenses);
    } catch (error) {
      console.error('Error fetching user expenses:', error);
      res.status(500).json({ message: 'Failed to fetch expenses' });
    }
  });
  
  // Enhanced expense analytics endpoint
  app.get("/api/expenses/analytics", async (req, res) => {
    try {
      if (!req.isAuthenticated()) {
        return res.status(401).json({ message: 'Unauthorized' });
      }
      
      const user = req.user as User;
      const { startDate, endDate, timeframe = 'monthly' } = req.query;
      
      // Fetch expenses from the user's bookings
      const expenses = await expenseService.getUserExpenses(
        user.id,
        startDate as string | undefined,
        endDate as string | undefined
      );
      
      // Get spending by category
      const categorySummary = expenseService.getSpendingSummaryByCategory(expenses);
      
      // Get spending by timeframe (daily, weekly, monthly)
      const timeframeSummary = expenseService.getSpendingSummaryByDateRange(
        expenses,
        timeframe as 'daily' | 'weekly' | 'monthly'
      );
      
      // Calculate total spent
      const totalSpent = Object.values(categorySummary).reduce((sum, value) => sum + value, 0);
      
      // Get top expense categories
      const topCategories = Object.entries(categorySummary)
        .sort((a, b) => b[1] - a[1])
        .slice(0, 3)
        .map(([category, amount]) => ({ 
          category, 
          amount, 
          percentage: totalSpent > 0 ? Math.round((amount / totalSpent) * 100) : 0 
        }));
      
      res.json({
        expenses,
        analytics: {
          totalSpent,
          categorySummary,
          timeframeSummary,
          topCategories
        }
      });
    } catch (error) {
      console.error('Error fetching expense analytics:', error);
      res.status(500).json({ message: 'Failed to fetch expense analytics' });
    }
  });

  // Updated payment routes using enhanced payment service
  app.post("/api/payment/create-intent", async (req, res) => {
    try {
      if (!req.isAuthenticated()) {
        return res.status(401).json({ message: 'Unauthorized' });
      }

      const { amount, bookingType, metadata } = req.body;
      
      if (!amount || amount <= 0) {
        return res.status(400).json({ 
          message: 'Invalid amount', 
          details: 'Amount must be a positive number'
        });
      }
      
      if (!bookingType) {
        return res.status(400).json({ 
          message: 'Missing booking type', 
          details: 'A valid booking type (flight, hotel, dining, ride) is required'
        });
      }
      
      const user = req.user as User;
      console.log('Creating payment intent for user:', user.id, user.username);
      console.log('Payment details:', { amount, bookingType, metadata });

      // Add user ID to metadata
      const enhancedMetadata = {
        userId: user.id,
        username: user.username,
        email: user.email || 'no-email',
        ...metadata
      };

      try {
        // Check if STRIPE_SECRET_KEY environment variable is available
        if (!process.env.STRIPE_SECRET_KEY) {
          console.error('STRIPE_SECRET_KEY is missing');
          return res.status(500).json({
            message: 'Payment system is not properly configured',
            details: 'Server configuration issue'
          });
        }
        
        const result = await paymentService.createPaymentIntent(
          amount, 
          bookingType as BookingType, 
          enhancedMetadata
        );

        console.log('Payment intent created successfully:', result.id);
        
        res.json({
          clientSecret: result.clientSecret,
          paymentIntentId: result.id,
          paymentMethods: result.paymentMethods
        });
      } catch (serviceError: any) {
        console.error('Payment service error:', serviceError);
        res.status(500).json({
          message: 'Payment service error',
          error: serviceError.message,
          details: serviceError.stack
        });
      }
    } catch (error: any) {
      console.error('Payment intent creation failed:', error);
      console.error('Error stack:', error.stack);
      res.status(500).json({
        message: 'Failed to create payment intent',
        error: error.message,
        details: error.stack
      });
    }
  });

  // Handle demo/mock payments (no actual payment processing)
  app.post("/api/payment/demo-payment", async (req, res) => {
    try {
      // Verify user is authenticated
      if (!req.isAuthenticated()) {
        return res.status(401).json({ message: "You must be logged in to process payments" });
      }
      
      const user = req.user as User;
      console.log(`Processing demo payment for user: ${user.id} ${user.username}`);
      console.log('Demo payment request received');
      
      const { amount, bookingType, metadata, paymentMethod = 'card' } = req.body;
      
      if (!amount || amount <= 0) {
        return res.status(400).json({ message: "Invalid payment amount" });
      }
      
      // Generate a realistic transaction ID
      const transactionId = `demo_${Date.now()}_${Math.floor(Math.random() * 1000)}`;
      
      // Create mock payment record
      const mockPaymentRecord = {
        userId: user.id,
        amount: amount,
        status: 'succeeded',
        paymentMethod: paymentMethod || 'demo',
        paymentMethodType: paymentMethod === 'card' ? 'credit_card' : 
                          paymentMethod === 'upi' ? 'upi_payment' : 
                          paymentMethod === 'wallet' ? 'digital_wallet' : 
                          'demo_payment',
        currency: 'usd',
        description: `Demo payment for ${bookingType}`,
        metadata: {
          demo: true,
          bookingType,
          ...metadata
        },
        createdAt: new Date(),
        transactionId: transactionId
      };
      
      // Insert into payment_records table if table exists
      try {
        await db.insert(schema.paymentRecords).values({
          userId: user.id,
          amount: parseFloat(amount.toString()),
          paymentMethod: mockPaymentRecord.paymentMethodType,
          status: 'succeeded',
          currency: 'usd',
          description: mockPaymentRecord.description,
          createdAt: new Date(),
          metadata: JSON.stringify(mockPaymentRecord.metadata)
        });
        console.log('Demo payment record saved to database');
      } catch (dbError) {
        // It's okay if this fails (table might not exist) - just log it
        console.warn('Could not save demo payment record to database:', dbError);
      }
      
      // If it's a bookable item, save to itineraries table too
      if (['hotel', 'dining', 'flight', 'ride'].includes(bookingType)) {
        try {
          // Prepare booking details based on booking type
          const bookingDetails: any = {};
          bookingDetails[bookingType] = metadata;
          
          // Number of passengers/guests
          const passengerCount = metadata.guests || metadata.passengers || 1;
          
          // Create mock passenger details if needed
          const passengers: any[] = [];
          for (let i = 0; i < passengerCount; i++) {
            passengers.push({
              firstName: i === 0 ? user.display_name?.split(' ')[0] || 'Demo' : `Guest ${i}`,
              lastName: i === 0 ? user.display_name?.split(' ')[1] || 'User' : `${i}`,
              dateOfBirth: '1990-01-01',
              nationality: 'US',
              specialRequirements: ''
            });
          }
          
          // Calculate total amount
          const totalAmount = parseFloat(amount.toString());
          
          // Try to insert into itineraries table
          try {
            await db.insert(schema.itineraries).values({
              userId: user.id,
              bookingDate: new Date(),
              totalAmount: totalAmount,
              paymentStatus: 'completed',
              bookingDetails: JSON.stringify(bookingDetails),
              passengers: passengers as any
            });
            console.log('Demo itinerary saved to database');
          } catch (itineraryError) {
            console.warn('Could not save demo itinerary to database:', itineraryError);
          }
        } catch (bookingError) {
          console.warn('Error creating booking record:', bookingError);
        }
      }
      
      // Simulate processing delay
      await new Promise(resolve => setTimeout(resolve, 800));
      
      // Return success response
      res.status(200).json({
        success: true,
        message: 'Demo payment processed successfully',
        demoPayment: true,
        amount: amount,
        bookingType: bookingType,
        transactionId: transactionId,
        paymentMethod: paymentMethod,
        paymentMethodType: mockPaymentRecord.paymentMethodType,
        currency: 'usd',
        timestamp: new Date().toISOString(),
        authorizationCode: `AUTH${Math.floor(Math.random() * 1000000).toString().padStart(6, '0')}`,
        receiptUrl: `/receipts/${transactionId}`,
        merchantName: bookingType === 'dining' ? metadata.restaurant : 
                      bookingType === 'hotel' ? metadata.hotel?.name || 'Hotel Booking' : 
                      bookingType === 'flight' ? metadata.flight?.airline || 'Air Travel' : 
                      'Travel Global'
      });
    } catch (error) {
      console.error('Error processing demo payment:', error);
      res.status(500).json({ 
        message: 'Failed to process demo payment',
        details: error instanceof Error ? error.message : 'Unknown error'
      });
    }
  });

  // Confirm payment route
  app.post("/api/payment/confirm", async (req, res) => {
    try {
      if (!req.isAuthenticated()) {
        return res.status(401).json({ message: 'Unauthorized' });
      }

      const { paymentIntentId } = req.body;
      
      if (!paymentIntentId) {
        return res.status(400).json({ message: 'Payment intent ID is required' });
      }

      const result = await paymentService.confirmPayment(paymentIntentId);

      res.json({
        status: result.status,
        succeeded: result.succeeded
      });
    } catch (error: any) {
      console.error('Payment confirmation failed:', error);
      res.status(500).json({
        message: 'Failed to confirm payment',
        error: error.message
      });
    }
  });

  // Create customer and set up payment method
  app.post("/api/payment/setup", async (req, res) => {
    try {
      if (!req.isAuthenticated()) {
        return res.status(401).json({ message: 'Unauthorized' });
      }

      const user = req.user as User;
      
      // Create or retrieve customer
      let customerId = user.stripe_customer_id;
      
      if (!customerId) {
        // Create new customer
        const customer = await paymentService.createCustomer(
          user.email || `${user.username}@example.com`,
          user.display_name || user.username
        );
        
        customerId = customer.id;
        
        // Update user with customer ID
        try {
          await storage.updateUser(user.id, { stripe_customer_id: customerId });
        } catch (err) {
          console.error('Failed to update user with customer ID:', err);
        }
      }
      
      // Create setup intent for saving payment method
      const setupIntent = await paymentService.createSetupIntent(user.id);
      
      res.json({
        customerId,
        clientSecret: setupIntent.clientSecret
      });
    } catch (error: any) {
      console.error('Payment setup failed:', error);
      res.status(500).json({
        message: 'Failed to set up payment method',
        error: error.message
      });
    }
  });

  // Get saved payment methods
  app.get("/api/payment/methods", async (req, res) => {
    try {
      if (!req.isAuthenticated()) {
        return res.status(401).json({ message: 'Unauthorized' });
      }

      const user = req.user as User;
      
      if (!user.stripe_customer_id) {
        return res.json([]);
      }
      
      // Get saved payment methods from Stripe
      const paymentMethods = await paymentService.getPaymentMethods(user.stripe_customer_id);
      
      // Get default payment method from database
      const savedMethods = await db.query.savedPaymentMethods.findMany({
        where: eq(schema.savedPaymentMethods.userId, user.id)
      });
      
      // Map payment methods to our format
      const formattedMethods = paymentMethods.map(pm => {
        // Find if this payment method is saved in our database
        const savedMethod = savedMethods.find(sm => sm.paymentMethodId === pm.id);
        const isDefault = savedMethod?.isDefault || false;
        
        // Parse metadata if it exists and is a string
        let metadataObj = null;
        if (savedMethod?.metadata && typeof savedMethod.metadata === 'string') {
          try {
            metadataObj = JSON.parse(savedMethod.metadata);
          } catch (err) {
            console.error('Error parsing payment method metadata:', err);
          }
        }
        
        return {
          id: pm.id,
          type: pm.type,
          brand: pm.card?.brand,
          last4: pm.card?.last4 || '****',
          expiryMonth: pm.card?.exp_month,
          expiryYear: pm.card?.exp_year,
          isDefault,
          holderName: metadataObj?.holderName || null
        };
      });
      
      res.json(formattedMethods);
    } catch (error: any) {
      console.error('Failed to get payment methods:', error);
      res.status(500).json({
        message: 'Failed to retrieve payment methods',
        error: error.message
      });
    }
  });
  
  // Add new payment method
  app.post("/api/payment/methods", async (req, res) => {
    try {
      if (!req.isAuthenticated()) {
        return res.status(401).json({ message: 'Unauthorized' });
      }

      const user = req.user as User;
      const { number, name, expMonth, expYear, cvc } = req.body;
      
      // Get or create customer in Stripe
      let customerId = user.stripe_customer_id;
      if (!customerId) {
        const customer = await paymentService.createCustomer(
          user.email || `${user.username}@example.com`, 
          user.display_name || user.username
        );
        customerId = customer.id;
        
        // Update user record with customer ID
        await storage.updateUser(user.id, { stripe_customer_id: customerId });
      }
      
      // Create payment method in Stripe
      const paymentMethod = await paymentService.createPaymentMethod({
        type: 'card',
        card: {
          number,
          exp_month: expMonth,
          exp_year: expYear,
          cvc
        },
        billing_details: {
          name
        }
      });
      
      // Attach payment method to customer
      await paymentService.attachPaymentMethod(paymentMethod.id, customerId);
      
      // Check if this is the first payment method (make it default)
      const existingMethods = await db.query.savedPaymentMethods.findMany({
        where: eq(schema.savedPaymentMethods.userId, user.id)
      });
      
      const isDefault = existingMethods.length === 0;
      
      // Save payment method in our database
      await db.insert(schema.savedPaymentMethods).values({
        userId: user.id,
        paymentMethodId: paymentMethod.id,
        type: 'card',
        last4: paymentMethod.card?.last4 || '****',
        brand: paymentMethod.card?.brand || 'unknown',
        expiryMonth: parseInt(expMonth),
        expiryYear: parseInt(expYear),
        isDefault,
        metadata: JSON.stringify({ holderName: name })
      });
      
      // If this is the default method, also update in Stripe
      if (isDefault) {
        await paymentService.updateCustomerDefaultMethod(customerId, paymentMethod.id);
      }
      
      res.json({
        id: paymentMethod.id,
        type: 'card',
        brand: paymentMethod.card?.brand || 'unknown',
        last4: paymentMethod.card?.last4 || '****',
        expiryMonth: parseInt(expMonth),
        expiryYear: parseInt(expYear),
        isDefault,
        holderName: name
      });
    } catch (error: any) {
      console.error('Failed to add payment method:', error);
      res.status(500).json({
        message: 'Failed to add payment method',
        error: error.message
      });
    }
  });
  
  // Set default payment method
  app.post("/api/payment/methods/default", async (req, res) => {
    try {
      if (!req.isAuthenticated()) {
        return res.status(401).json({ message: 'Unauthorized' });
      }

      const user = req.user as User;
      const { paymentMethodId } = req.body;
      
      if (!user.stripe_customer_id) {
        return res.status(400).json({ message: 'User does not have a customer ID' });
      }
      
      if (!paymentMethodId) {
        return res.status(400).json({ message: 'Payment method ID is required' });
      }
      
      // Update default payment method in Stripe
      await paymentService.updateCustomerDefaultMethod(user.stripe_customer_id, paymentMethodId);
      
      // Update all payment methods in our database (set all to non-default)
      await db.update(schema.savedPaymentMethods)
        .set({ isDefault: false })
        .where(eq(schema.savedPaymentMethods.userId, user.id));
      
      // Set the chosen payment method as default
      await db.update(schema.savedPaymentMethods)
        .set({ isDefault: true })
        .where(and(
          eq(schema.savedPaymentMethods.userId, user.id),
          eq(schema.savedPaymentMethods.paymentMethodId, paymentMethodId)
        ));
      
      res.json({ success: true });
    } catch (error: any) {
      console.error('Failed to set default payment method:', error);
      res.status(500).json({
        message: 'Failed to set default payment method',
        error: error.message
      });
    }
  });
  
  // Delete payment method
  app.delete("/api/payment/methods/:id", async (req, res) => {
    try {
      if (!req.isAuthenticated()) {
        return res.status(401).json({ message: 'Unauthorized' });
      }

      const user = req.user as User;
      const paymentMethodId = req.params.id;
      
      if (!paymentMethodId) {
        return res.status(400).json({ message: 'Payment method ID is required' });
      }
      
      // Check if this payment method belongs to the user
      const paymentMethod = await db.query.savedPaymentMethods.findFirst({
        where: and(
          eq(schema.savedPaymentMethods.userId, user.id),
          eq(schema.savedPaymentMethods.paymentMethodId, paymentMethodId)
        )
      });
      
      if (!paymentMethod) {
        return res.status(404).json({ message: 'Payment method not found' });
      }
      
      // Check if this is the default method
      const isDefault = paymentMethod.isDefault;
      
      // Delete payment method from Stripe
      await paymentService.detachPaymentMethod(paymentMethodId);
      
      // Delete payment method from our database
      await db.delete(schema.savedPaymentMethods)
        .where(and(
          eq(schema.savedPaymentMethods.userId, user.id),
          eq(schema.savedPaymentMethods.paymentMethodId, paymentMethodId)
        ));
      
      // If this was the default method, set a new default if available
      if (isDefault) {
        const remainingMethods = await db.query.savedPaymentMethods.findMany({
          where: eq(schema.savedPaymentMethods.userId, user.id)
        });
        
        if (remainingMethods.length > 0) {
          const newDefaultId = remainingMethods[0].paymentMethodId;
          
          // Update default in our database
          await db.update(schema.savedPaymentMethods)
            .set({ isDefault: true })
            .where(and(
              eq(schema.savedPaymentMethods.userId, user.id),
              eq(schema.savedPaymentMethods.paymentMethodId, newDefaultId)
            ));
          
          // Update default in Stripe
          if (user.stripe_customer_id) {
            await paymentService.updateCustomerDefaultMethod(user.stripe_customer_id, newDefaultId);
          }
        }
      }
      
      res.json({ success: true });
    } catch (error: any) {
      console.error('Failed to delete payment method:', error);
      res.status(500).json({
        message: 'Failed to delete payment method',
        error: error.message
      });
    }
  });

  // Process refunds
  app.post("/api/payment/refund", async (req, res) => {
    try {
      if (!req.isAuthenticated()) {
        return res.status(401).json({ message: 'Unauthorized' });
      }

      const { paymentIntentId, amount } = req.body;
      
      if (!paymentIntentId) {
        return res.status(400).json({ message: 'Payment intent ID is required' });
      }

      const refund = await paymentService.refundPayment(paymentIntentId, amount);
      
      res.json({
        refundId: refund.id,
        status: refund.status,
        amount: amount ? amount : refund.amount / 100 // Convert from cents
      });
    } catch (error: any) {
      console.error('Refund failed:', error);
      res.status(500).json({
        message: 'Failed to process refund',
        error: error.message
      });
    }
  });

  // Generate invoice
  app.post("/api/payment/invoice", async (req, res) => {
    try {
      if (!req.isAuthenticated()) {
        return res.status(401).json({ message: 'Unauthorized' });
      }

      const user = req.user as User;
      const { items } = req.body;
      
      if (!user.stripe_customer_id) {
        return res.status(400).json({ message: 'User does not have a customer ID' });
      }
      
      if (!items || !Array.isArray(items) || items.length === 0) {
        return res.status(400).json({ message: 'Invoice items are required' });
      }

      const invoice = await paymentService.generateInvoice(user.stripe_customer_id, items);
      
      res.json({
        invoiceId: invoice.id,
        status: invoice.status,
        total: invoice.total / 100, // Convert from cents
        invoiceUrl: invoice.hosted_invoice_url
      });
    } catch (error: any) {
      console.error('Invoice generation failed:', error);
      res.status(500).json({
        message: 'Failed to generate invoice',
        error: error.message
      });
    }
  });

  // Legacy payment route for backward compatibility
  app.post("/api/create-payment-intent", async (req, res) => {
    try {
      if (!req.isAuthenticated()) {
        return res.status(401).json({ message: 'Unauthorized' });
      }

      const { amount, bookingType, metadata } = req.body;
      const user = req.user as User;

      const result = await paymentService.createPaymentIntent(
        amount, 
        bookingType as BookingType, 
        { userId: user.id, ...metadata }
      );

      res.json({
        clientSecret: result.clientSecret,
        paymentIntentId: result.id
      });
    } catch (error: any) {
      console.error('Legacy payment intent creation failed:', error);
      res.status(500).json({
        message: 'Failed to create payment intent',
        error: error.message
      });
    }
  });
  
  // UPI Payment routes
  app.post("/api/payment/create-upi-request", async (req, res) => {
    try {
      if (!req.isAuthenticated()) {
        return res.status(401).json({ message: 'Unauthorized' });
      }
      
      const { upiPaymentService } = await import('./services/upiPaymentService');
      const user = req.user as User;
      const { amount, bookingType, metadata = {}, upiId } = req.body;
      
      if (!amount || amount <= 0) {
        return res.status(400).json({ 
          message: 'Invalid amount', 
          details: 'Amount must be a positive number'
        });
      }
      
      if (!bookingType) {
        return res.status(400).json({ 
          message: 'Missing booking type', 
          details: 'A valid booking type (flight, hotel, dining, ride) is required'
        });
      }
      
      console.log('Creating UPI payment request for user:', user.id, user.username);
      console.log('UPI Payment details:', { amount, bookingType, metadata, upiId });
      
      // Add user info to metadata
      const enrichedMetadata = {
        userId: user.id,
        username: user.username,
        email: user.email || 'no-email',
        ...metadata
      };
      
      // Create the UPI payment request
      const paymentRequest = await upiPaymentService.createPaymentRequest(
        amount,
        bookingType as BookingType,
        enrichedMetadata,
        upiId
      );
      
      res.status(200).json(paymentRequest);
    } catch (error: any) {
      console.error('Error creating UPI payment request:', error);
      res.status(500).json({ 
        message: 'Failed to create UPI payment request',
        details: error.message || 'Unknown error' 
      });
    }
  });
  
  app.post("/api/payment/verify-upi", async (req, res) => {
    try {
      if (!req.isAuthenticated()) {
        return res.status(401).json({ message: 'Unauthorized' });
      }
      
      const { upiPaymentService } = await import('./services/upiPaymentService');
      const { referenceId } = req.body;
      
      if (!referenceId) {
        return res.status(400).json({ message: 'Reference ID is required' });
      }
      
      console.log('Verifying UPI payment:', referenceId);
      
      // Verify the UPI payment
      const verification = await upiPaymentService.verifyPayment(referenceId);
      
      res.status(200).json(verification);
    } catch (error: any) {
      console.error('Error verifying UPI payment:', error);
      res.status(500).json({ 
        message: 'Failed to verify UPI payment',
        details: error.message || 'Unknown error' 
      });
    }
  });

  // Keep existing routes...
  // app.get("/api/hotels", async (req, res) => {
  //   try {
  //     const { location, checkIn, checkOut, guests, rating, priceRange } = req.query;
      
  //     // Validate required parameters
  //     if (!location) {
  //       return res.status(400).json({ message: 'Location is required' });
  //     }
      
  //     console.log('Hotel search params:', { location, checkIn, checkOut, guests, rating, priceRange });
      
  //     // Try to get real-time hotel data from RapidAPI
  //     try {
  //       if (location && checkIn && checkOut) {
  //         const guestCount = guests ? parseInt(guests as string) : 2;
          
  //         // Use RapidAPI for real-time hotel data
  //         const rapidApiHotels = await rapidApiService.searchHotels(
  //           location as string,
  //           checkIn as string,
  //           checkOut as string,
  //           guestCount
  //         );
          
  //         if (rapidApiHotels && rapidApiHotels.length > 0) {
  //           console.log(`Retrieved ${rapidApiHotels.length} hotels from RapidAPI`);
  //           return res.json(rapidApiHotels);
  //         }
  //       }
        
  //       // If RapidAPI doesn't return results, fallback to our internal hotel service
  //       console.log('Falling back to internal hotel service');
  //       const internalHotels = await hotelService.searchHotels({
  //         location: location as string,
  //         rating: rating ? parseInt(rating as string) : undefined,
  //         priceRange: priceRange as string,
  //       });
        
  //       if (internalHotels && internalHotels.length > 0) {
  //         console.log(`Retrieved ${internalHotels.length} hotels from internal service`);
  //         return res.json(internalHotels);
  //       }
        
  //       // If no results are found with either service
  //       return res.json({
  //         hotels: [],
  //         message: 'No hotels found matching your criteria. Try different search parameters.'
  //       });

  //     } catch (apiError) {
  //       console.error('Hotel API search error:', apiError);
        
  //       // Try the internal service on API error
  //       try {
  //         const internalHotels = await hotelService.searchHotels({
  //           location: location as string,
  //           rating: rating ? parseInt(rating as string) : undefined,
  //           priceRange: priceRange as string,
  //         });
          
  //         if (internalHotels && internalHotels.length > 0) {
  //           console.log(`Retrieved ${internalHotels.length} hotels from internal service after API error`);
  //           return res.json(internalHotels);
  //         }
          
  //         // If no hotels found with internal service either
  //         return res.json({
  //           hotels: [],
  //           message: 'No hotels found matching your criteria. Try different search parameters.'
  //         });
  //       } catch (internalError) {
  //         console.error('Internal hotel service error:', internalError);
  //         return res.status(503).json({
  //           message: 'Unable to fetch hotel data at this time. Please try again later.',
  //           error: process.env.NODE_ENV === 'development' ? apiError.message : undefined
  //         });
  //       }
  //     }
  //   } catch (error) {
  //     console.error('Hotel search error:', error);
  //     res.status(500).json({
  //       message: 'Failed to search for hotels', 
  //       hotels: []
  //     });
  //   }
  // });

  // app.get("/api/rides", async (req, res) => {
  //   try {
  //     const { from, to, type, passengers } = req.query;
      
  //     // Validate required parameters
  //     if (!from) {
  //       return res.status(400).json({ message: 'Origin location is required' });
  //     }
      
  //     console.log('Ride search params:', { from, to, type, passengers });
      
  //     // Get real-time ride data from our ride service
  //     const rides = await rideService.searchRides({
  //       from: from as string,
  //       to: to as string,
  //       type: type as string,
  //       passengers: passengers ? parseInt(passengers as string) : undefined
  //     });
      
  //     if (rides && rides.length > 0) {
  //       console.log(`Retrieved ${rides.length} rides from ride service`);
  //       return res.json(rides);
  //     }
      
  //     // If no rides were found, return empty array with message
  //     return res.json({
  //       rides: [],
  //       message: 'No rides available for this route at the moment'
  //     });
  //   } catch (error) {
  //     console.error('Ride search error:', error);
  //     res.status(500).json({ 
  //       message: 'Failed to search for rides',
  //       rides: []
  //     });
  //   }
  // });


  // Body: { pickup: string, destination: string }
app.post('/api/rides', async (req, res) => {
  let { pickup, destination } = req.body;

  if (!pickup || !destination) {
    return res.status(400).json({ error: 'Pickup and destination are required' });
  }

  // Use addresses as-is for better geocoding (no aggressive cleaning)
  const cleanedPickup: string = pickup.trim();
  const cleanedDestination: string = destination.trim(); 

  try {
    console.log('Starting route calculation for:', { pickup: cleanedPickup, destination: cleanedDestination });

    // Step 1: Get coordinates for pickup
    console.log('Step 1: Geocoding pickup location...');
    const pickupResponse = await axios.get(`https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(cleanedPickup)}&format=json&limit=1`);
    if (pickupResponse.data.length === 0) {
      console.log('Pickup location not found:', cleanedPickup);
      return res.status(404).json({ error: 'Pickup location not found' });
    }
    const pickupLat = pickupResponse.data[0].lat;
    const pickupLon = pickupResponse.data[0].lon;
    const pickupName = pickupResponse.data[0].display_name;
    console.log('Pickup geocoded successfully:', { lat: pickupLat, lon: pickupLon, name: pickupName });

    // Step 2: Get coordinates for destination
    console.log('Step 2: Geocoding destination location...');
    const destinationResponse = await axios.get(`https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(cleanedDestination)}&format=json&limit=1`);
    if (destinationResponse.data.length === 0) {
      console.log('Destination location not found:', cleanedDestination);
      return res.status(404).json({ error: 'Destination location not found' });
    }
    const destLat = destinationResponse.data[0].lat;
    const destLon = destinationResponse.data[0].lon;
    const destName = destinationResponse.data[0].display_name;
    console.log('Destination geocoded successfully:', { lat: destLat, lon: destLon, name: destName });

    // Step 3: Get distance and duration using OSRM
    console.log('Step 3: Calculating route with OSRM...');
    const osrmUrl = `http://router.project-osrm.org/route/v1/driving/${pickupLon},${pickupLat};${destLon},${destLat}?overview=false`;
    console.log('OSRM URL:', osrmUrl);
    
    const osrmResponse = await axios.get(osrmUrl);
    console.log('OSRM Response status:', osrmResponse.status);
    
    if (!osrmResponse.data || !osrmResponse.data.routes || osrmResponse.data.routes.length === 0) {
      console.error('OSRM returned no routes:', osrmResponse.data);
      return res.status(404).json({ error: 'No route found between the specified locations' });
    }
    
    const route = osrmResponse.data.routes[0];
    const distanceMeters = route.distance; // in meters
    const durationSeconds = route.duration; // in seconds
    console.log('Route calculated successfully:', { distance: distanceMeters, duration: durationSeconds });

    // Step 4: Convert distance to kilometers and duration to minutes
    const distanceKm = (distanceMeters / 1000).toFixed(2); // Convert meters to km, rounded to 2 decimal places
    const durationMin = (durationSeconds / 60).toFixed(2); // Convert seconds to minutes, rounded to 2 decimal places

    // Step 5: Generate deep links
    const deepLinks = {
      googleMapsWeb: `https://www.google.com/maps/dir/?api=1&origin=${pickupLat},${pickupLon}&destination=${destLat},${destLon}&travelmode=driving`,
      googleMapsApp: `googlemaps://?saddr=${pickupLat},${pickupLon}&daddr=${destLat},${destLon}&directionsmode=driving`,
      appleMaps: `maps://maps.apple.com/?sll=${pickupLat},${pickupLon}&daddr=${destLat},${destLon}&dirflg=d`,
      openStreetMap: `https://www.openstreetmap.org/directions?engine=graphhopper_car&route=${pickupLat}%2C${pickupLon}%3B${destLat}%2C${destLon}`
    };

    const ridingLinks = {
      
        ola: `https://book.olacabs.com/?lat=${pickupLat}&lng=${pickupLon}&drop_lat=${destLat}&drop_lng=${destLon}`,
        uber: `https://m.uber.com/ul/?action=setPickup&pickup[latitude]=${pickupLat}&pickup[longitude]=${pickupLon}&dropoff[latitude]=${destLat}&dropoff[longitude]=${destLon}`
      
    }

    // Step 6: Prepare response
    const response = {
      pickup: {
        name: pickupName,
        lat: pickupLat,
        lon: pickupLon
      },
      destination: {
        name: destName,
        lat: destLat,
        lon: destLon
      },
      distance: {
        meters: distanceMeters,
        kilometers: parseFloat(distanceKm) // Return as number for cleaner JSON
      },
      duration: {
        seconds: durationSeconds,
        minutes: parseFloat(durationMin) // Return as number for cleaner JSON
      },
      deepLinks: deepLinks,

      ridingLinks: ridingLinks
    };

    console.log('Route calculation completed successfully');
    res.json(response);
  } catch (error) {
    console.error('Route calculation failed:', error);
    
    // Provide more specific error messages
    if (error.message && error.message.includes('ENOTFOUND')) {
      console.error('Network error - service unavailable:', error.message);
      return res.status(503).json({ error: 'External routing service unavailable. Please try again later.' });
    }
    
    if (error.response) {
      console.error('External API error:', {
        status: error.response.status,
        statusText: error.response.statusText,
        url: error.config?.url,
        data: error.response.data
      });
      
      if (error.response.status === 404) {
        return res.status(404).json({ error: 'Route calculation service returned no results' });
      }
      
      return res.status(error.response.status).json({ 
        error: `External service error: ${error.response.statusText}` 
      });
    }
    
    console.error('Unknown error in route calculation:', error);
    res.status(500).json({ 
      error: 'Unable to calculate route. Please check your locations and try again.',
      details: process.env.NODE_ENV === 'development' ? error.message : undefined
    });
  }
});
  
  app.get("/api/activities", async (req, res) => {
    try {
      // Default to a popular city if no location is specified
      const { location = "New York" } = req.query;
      
      console.log('Activities search params:', { location });
      
      // Get real-time attractions data from RapidAPI
      try {
        const activities = await rapidApiService.searchAttractions(location as string);
        
        if (activities && activities.length > 0) {
          console.log(`Retrieved ${activities.length} activities from RapidAPI`);
          return res.json(activities);
        }
        
        // If no activities are found, return an empty array
        return res.json([]);
      } catch (apiError: any) {
        console.error('Activities API search error:', apiError.message || apiError);
        // Return empty array on API error to maintain consistent response format
        return res.json([]);
      }
    } catch (error: any) {
      console.error('Activities endpoint error:', error);
      res.status(500).json([]);
    }
  });

  app.get("/api/events", async (req, res) => {
    try {
      // Default to a popular city if no location is specified
      const { location = "New York" } = req.query;
      
      console.log('Events search params:', { location });
      
      // Get real-time events data from RapidAPI
      try {
        const events = await rapidApiService.searchEvents(location as string);
        
        if (events && events.length > 0) {
          console.log(`Retrieved ${events.length} events from RapidAPI`);
          return res.json(events);
        }
        
        // If no events are found, return an empty array
        return res.json([]);
      } catch (apiError: any) {
        console.error('Events API search error:', apiError.message || apiError);
        // Return empty array on API error to maintain consistent response format
        return res.json([]);
      }
    } catch (error: any) {
      console.error('Events endpoint error:', error);
      res.status(500).json([]);
    }
  });

  app.get("/api/attractions", async (req, res) => {
    try {
      const { location } = req.query;
      
      // Validate required parameters
      if (!location) {
        return res.status(400).json({ message: 'Location is required' });
      }
      
      console.log('Attractions search params:', { location });
      
      // Get real-time attractions data from RapidAPI
      try {
        const attractions = await rapidApiService.searchAttractions(location as string);
        
        if (attractions && attractions.length > 0) {
          console.log(`Retrieved ${attractions.length} attractions from RapidAPI`);
          return res.json(attractions);
        }
        
        // If no attractions are found, return an empty array with a message
        return res.json({
          attractions: [],
          message: 'No attractions found for this location'
        });
      } catch (apiError) {
        console.error('Attractions API search error:', apiError);
        // Return empty results on API error
        return res.json({
          attractions: [],
          message: 'Unable to retrieve attractions at this time'
        });
      }
    } catch (error) {
      console.error('Attractions search error:', error);
      res.status(500).json({ 
        message: 'Failed to search for attractions',
        attractions: []
      });
    }
  });

  // app.get("/api/dining", async (req, res) => {
  //   try {
  //     const { location, cuisine } = req.query;
      
  //     // Validate required parameters
  //     if (!location) {
  //       return res.status(400).json({ message: 'Location is required' });
  //     }
      
  //     console.log('Restaurant search params:', { location, cuisine });
      
  //     // Try to get real-time restaurant data from RapidAPI
  //     try {
  //       const restaurants = await rapidApiService.searchRestaurants(
  //         location as string, 
  //         cuisine as string
  //       );
        
  //       if (restaurants && restaurants.length > 0) {
  //         console.log(`Retrieved ${restaurants.length} restaurants from RapidAPI`);
  //         return res.json(restaurants);
  //       }
        
  //       // If no results are found, return empty array with a message
  //       return res.json({
  //         restaurants: [],
  //         message: 'No restaurants found for this location and cuisine'
  //       });
  //     } catch (apiError) {
  //       console.error('Restaurant API search error:', apiError);
  //       // Return an informative error
  //       return res.status(503).json({
  //         message: 'Unable to fetch restaurant data at this time. Please try again later.',
  //         error: process.env.NODE_ENV === 'development' ? apiError.message : undefined
  //       });
  //     }
  //   } catch (error) {
  //     console.error('Restaurant search error:', error);
  //     res.status(500).json({
  //       message: 'Failed to search for restaurants', 
  //       restaurants: []
  //     });
  //   }
  // });


  // Google Places API restaurant search endpoints
  
  // Main restaurant search endpoint
  app.get("/api/restaurants/search", async (req, res) => {
    try {
      const filters = req.query as any;
      
      // Validate required parameters
      if (!filters.location && !filters.coordinates) {
        return res.status(400).json({ 
          error: 'Either location or coordinates are required'
        });
      }
      
      // Parse coordinates if provided as string
      if (filters.coordinates && typeof filters.coordinates === 'string') {
        const [lat, lng] = filters.coordinates.split(',').map(Number);
        if (!isNaN(lat) && !isNaN(lng)) {
          filters.coordinates = { lat, lng };
        }
      }
      
      // Parse arrays if provided as strings
      if (filters.cuisine_types && typeof filters.cuisine_types === 'string') {
        filters.cuisine_types = filters.cuisine_types.split(',');
      }
      if (filters.price_levels && typeof filters.price_levels === 'string') {
        filters.price_levels = filters.price_levels.split(',').map(Number);
      }
      
      // Convert string booleans
      ['open_now', 'delivery', 'takeout', 'dine_in', 'serves_breakfast', 'serves_lunch', 'serves_dinner', 'serves_brunch', 'serves_vegetarian_food'].forEach(param => {
        if (filters[param] === 'true') filters[param] = true;
        if (filters[param] === 'false') filters[param] = false;
      });
      
      // Convert numeric values
      if (filters.radius) filters.radius = parseInt(filters.radius);
      if (filters.rating_min) filters.rating_min = parseFloat(filters.rating_min);
      
      console.log('Restaurant search with filters:', filters);
      
      const response = await restaurantService.searchRestaurants(filters);
      res.json(response);
      
    } catch (error) {
      console.error('Restaurant search error:', error);
      res.status(500).json({ 
        error: 'Failed to search restaurants',
        message: error instanceof Error ? error.message : 'Unknown error'
      });
    }
  });
  
  // Text-based restaurant search
  app.get("/api/restaurants/search-text", async (req, res) => {
    try {
      const { query, location } = req.query;
      
      if (!query || typeof query !== 'string') {
        return res.status(400).json({ 
          error: 'Query parameter is required'
        });
      }
      
      console.log('Text search for restaurants:', { query, location });
      
      const response = await restaurantService.searchRestaurantsByText(
        query,
        location as string
      );
      res.json(response);
      
    } catch (error) {
      console.error('Restaurant text search error:', error);
      res.status(500).json({ 
        error: 'Failed to search restaurants',
        message: error instanceof Error ? error.message : 'Unknown error'
      });
    }
  });
  
  // Get restaurant photo URL
  app.get("/api/restaurants/photo/:photoReference", async (req, res) => {
    try {
      const { photoReference } = req.params;
      const { maxWidth = 400 } = req.query;
      
      const photoUrl = restaurantService.getPhotoUrl(
        photoReference,
        parseInt(maxWidth as string)
      );
      
      // Redirect to the actual Google photo URL
      res.redirect(photoUrl);
      
    } catch (error) {
      console.error('Restaurant photo error:', error);
      res.status(500).json({ 
        error: 'Failed to get restaurant photo'
      });
    }
  });
  
  // Legacy dining endpoint for backward compatibility
  app.get("/api/dining", async (req, res) => {
    try {
      const { location, cuisine } = req.query;
      
      if (!location) {
        return res.status(400).json({ message: 'Location is required' });
      }
      
      console.log('Legacy dining search params:', { location, cuisine });
      
      // Convert to new restaurant search format
      const filters: any = {
        location: location as string
      };
      
      if (cuisine) {
        filters.cuisine_types = [cuisine as string];
      }
      
      const response = await restaurantService.searchRestaurants(filters);
      
      // Convert to legacy format for backward compatibility
      const legacyFormat = response.restaurants.map(restaurant => ({
        id: restaurant.id,
        name: restaurant.name,
        categories: restaurant.cuisine_types,
        address: restaurant.address,
        distance: restaurant.distance,
        coordinates: {
          latitude: restaurant.location.lat,
          longitude: restaurant.location.lng
        },
        rating: restaurant.rating,
        price_level: restaurant.price_level,
        open_now: restaurant.opening_hours?.open_now,
        booking_url: restaurant.website || restaurant.phone_number
      }));
      
      res.json(legacyFormat);
      
    } catch (error) {
      console.error('Legacy dining search error:', error);
      res.status(500).json({
        message: 'Failed to search for restaurants',
        restaurants: []
      });
    }
  });



  app.post("/api/payment/confirm/:paymentIntentId", async (req, res) => {
    try {
      if (!req.isAuthenticated()) {
        return res.status(401).json({ message: 'Unauthorized' });
      }

      const { paymentIntentId } = req.params;
      const { bookingDetails } = req.body;

      if (!stripe) {
        return res.status(500).json({ message: 'Stripe not initialized' });
      }

      // Retrieve the payment intent to verify its status
      const paymentIntent = await stripe.paymentIntents.retrieve(paymentIntentId);

      if (paymentIntent.status === 'succeeded') {
        // Create itinerary record
        const [itinerary] = await db
          .insert(schema.itineraries)
          .values({
            userId: (req.user as schema.User).id,
            totalAmount: bookingDetails.amount,
            paymentStatus: 'completed',
            bookingDetails: bookingDetails,
            paymentIntentId: paymentIntentId
          })
          .returning();

        res.json({
          success: true,
          paymentIntent,
          itinerary
        });
      } else {
        res.status(400).json({
          success: false,
          message: `Payment not successful. Status: ${paymentIntent.status}`
        });
      }
    } catch (error) {
      console.error('Payment confirmation failed:', error);
      res.status(500).json({ message: 'Failed to confirm payment' });
    }
  });

  app.get("/api/itineraries/:id", async (req, res) => {
    try {
      if (!req.isAuthenticated()) {
        return res.status(401).json({ message: 'Unauthorized' });
      }

      const { id } = req.params;

      const itinerary = await db.query.itineraries.findFirst({
        where: eq(schema.itineraries.id, parseInt(id)),
        with: {
          passengers: true
        }
      });

      if (!itinerary) {
        return res.status(404).json({ message: 'Itinerary not found' });
      }

      if (itinerary.userId !== (req.user as schema.User).id) {
        return res.status(403).json({ message: 'Unauthorized access to itinerary' });
      }

      res.json(itinerary);
    } catch (error) {
      console.error('Failed to retrieve itinerary:', error);
      res.status(500).json({ message: 'Failed to retrieve itinerary' });
    }
  });

  app.post("/api/ai/cultural-insights", async (req, res) => {
    try {
      if (!req.isAuthenticated()) {
        return res.status(401).json({ message: 'Unauthorized' });
      }

      const { location } = req.body;
      console.log('Cultural insights request:', {
        userId: (req.user as User)?.id,
        location
      });

      if (!location) {
        return res.status(400).json({ message: 'Location is required' });
      }

      const insights = await aiService.getCulturalInsights(location);
      console.log('Cultural insights generated:', {
        userId: (req.user as User)?.id,
        location,
        hasInsights: !!insights
      });

      res.json({ insights });
    } catch (error) {
      console.error('Cultural insights error:', error);
      res.status(500).json({
        message: error instanceof Error ? error.message : 'Failed to get cultural insights'
      });
    }
  });

  app.post("/api/ai/smart-booking", async (req, res) => {
    try {
      if (!req.isAuthenticated()) {
        return res.status(401).json({ message: 'Unauthorized' });
      }

      const { destination, dates, preferences } = req.body;

      if (!destination || !dates) {
        return res.status(400).json({ message: 'Destination and dates are required' });
      }

      console.log('Smart booking request:', {
        userId: (req.user as User)?.id,
        destination,
        dates
      });

      const recommendations = await aiService.getSmartBookingRecommendations(
        destination,
        dates,
        preferences,
        req.user as User
      );

      res.json({ recommendations });
    } catch (error) {
      console.error('Smart booking error:', error);
      res.status(500).json({
        message: error instanceof Error ? error.message : 'Failed to get booking recommendations'
      });
    }
  });

  app.post("/api/ai/travel-trends", async (req, res) => {
    try {
      if (!req.isAuthenticated()) {
        return res.status(401).json({ message: 'Unauthorized' });
      }

      const { destination } = req.body;

      if (!destination) {
        return res.status(400).json({ message: 'Destination is required' });
      }

      console.log('Travel trends request:', {
        userId: (req.user as User)?.id,
        destination
      });

      const trends = await aiService.analyzeTravelTrends(destination);
      res.json({ trends });
    } catch (error) {
      console.error('Travel trends error:', error);
      res.status(500).json({
        message: error instanceof Error ? error.message : 'Failed to analyze travel trends'
      });
    }
  });

  // Legacy trip-plan route is now disabled in favor of the new route in ai-trip-planner.ts
  /*
  app.post("/api/ai/trip-plan", async (req, res) => {
    try {
      const isDevelopment = app.get("env") === "development";

      if (!isDevelopment && !req.isAuthenticated()) {
        return res.status(401).json({ message: 'Unauthorized' });
      }

      const { destination, dates, preferences } = req.body;

      if (!destination || !dates) {
        return res.status(400).json({ message: 'Destination and dates are required' });
      }

      console.log('Trip plan request:', {
        userId: req.user?.id || 'guest',
        destination,
        dates,
        preferences
      });
      
      // Check for required API keys
      if (!process.env.RAPID_API_KEY) {
        console.warn('RAPID_API_KEY is not configured. Travel data might be limited.');
        return res.status(503).json({
          message: "Missing travel data API credentials. Please configure RAPID_API_KEY.",
          error: "missing_api_credentials"
        });
      }

      try {
        // Try to generate trip plan with real data
        const tripPlan = await aiService.generateDetailedTripPlan(
          destination,
          dates,
          preferences || {},
          req.user as User || { id: 0, username: 'guest', preferences: {} }
        );

        if (!tripPlan) {
          throw new Error('Failed to generate trip plan');
        }

        res.json({ plan: tripPlan });
      } catch (aiError: any) {
        // Handle OpenAI-specific errors
        if (aiError.message && (
            aiError.message.includes("rate limit") || 
            aiError.message.includes("exceeded your current quota") ||
            aiError.message.includes("insufficient_quota")
          )) {
          console.error('AI API limit reached:', aiError.message);
          
          // Try to continue with basic data without AI enhancement
          return res.status(429).json({
            message: "AI service temporarily unavailable. Please try again later.",
            error: "ai_service_unavailable"
          });
        }
        
        // Re-throw other errors to be caught by the outer catch block
        throw aiError;
      }
    } catch (error: any) {
      console.error('Trip planning error:', error);
      
      let statusCode = 500;
      let errorMessage = "Failed to generate trip plan. Please try again.";
      let errorCode = "server_error";
      
      // Determine specific error types
      if (error.message && error.message.includes('RAPID_API_KEY')) {
        statusCode = 503;
        errorMessage = "Missing travel data API credentials. Please contact support.";
        errorCode = "api_credentials_error";
      } else if (error.response && error.response.status === 429) {
        statusCode = 429;
        errorMessage = "External API rate limit reached. Please try again later.";
        errorCode = "rate_limit_error";
      } else if (error.code === 'ECONNREFUSED' || error.code === 'ENOTFOUND') {
        statusCode = 503;
        errorMessage = "Cannot connect to external API services. Please try again later.";
        errorCode = "api_connection_error";
      }
      
      res.status(statusCode).json({
        message: errorMessage,
        error: isDevelopment ? error.message : errorCode
      });
    }
  });
  */

  app.post("/api/ai/optimize-schedule", async (req, res) => {
    try {
      if (!req.isAuthenticated()) {
        return res.status(401).json({ message: 'Unauthorized' });
      }

      const { plan, constraints } = req.body;

      if (!plan) {
        return res.status(400).json({ message: 'Existing plan is required' });
      }

      console.log('Schedule optimization request:', {
        userId: (req.user as User)?.id,
        planId: plan.id
      });

      const optimizedPlan = await aiService.optimizeTripSchedule(plan, constraints);
      res.json({ plan: optimizedPlan });
    } catch (error) {
      console.error('Schedule optimization error:', error);
      res.status(500).json({
        message: error instanceof Error ? error.message : 'Failed to optimize schedule'
      });
    }
  });

  app.post("/api/ai/activity-alternatives", async (req, res) => {
    try {
      if (!req.isAuthenticated()) {
        return res.status(401).json({ message: 'Unauthorized' });
      }

      const { activity, context } = req.body;

      if (!activity || !context) {
        return res.status(400).json({ message: 'Activity and context are required' });
      }

      console.log('Alternative activities request:', {
        userId: (req.user as User)?.id,
        activityId: activity.id
      });

      const alternatives = await aiService.suggestDynamicAlternatives(activity, context);
      res.json({ alternatives });
    } catch (error) {
      console.error('Activity alternatives error:', error);
      res.status(500).json({
        message: error instanceof Error ? error.message : 'Failed to suggest alternatives'
      });
    }
  });

  app.post("/api/ai/analyze-behavior", async (req, res) => {
    try {
      if (!req.isAuthenticated()) {
        return res.status(401).json({ message: 'Unauthorized' });
      }

      const { searchHistory, bookingHistory } = req.body;
      console.log('Analyzing behavior for user:', (req.user as User)?.id);

      const analysis = await aiService.analyzeUserBehavior(
        req.user as User,
        searchHistory,
        bookingHistory
      );

      res.json({ analysis });
    } catch (error) {
      console.error('Behavior analysis error:', error);
      res.status(500).json({
        message: error instanceof Error ? error.message : 'Failed to analyze behavior'
      });
    }
  });

  app.post("/api/ai/itinerary-optimization", async (req, res) => {
    try {
      if (!req.isAuthenticated()) {
        return res.status(401).json({ message: 'Unauthorized' });
      }

      const { itinerary, preferences } = req.body;
      if (!itinerary) {
        return res.status(400).json({ message: 'Itinerary is required' });
      }

      console.log('Itinerary optimization request:', {
        userId: (req.user as User)?.id,
        itineraryLength: itinerary.length
      });

      const optimization = await aiService.getItineraryOptimizations(itinerary, preferences);
      res.json({ optimization });
    } catch (error) {
      console.error('Itinerary optimization error:', error);
      res.status(500).json({
        message: error instanceof Error ? error.message : 'Failed to optimize itinerary'
      });
    }
  });

  app.post("/api/ai/travel-guide", async (req, res) => {
    try {
      if (!req.isAuthenticated()) {
        return res.status(401).json({ message: 'Unauthorized' });
      }

      const { destination, duration } = req.body;
      if (!destination || !duration) {
        return res.status(400).json({ message: 'Destination and duration are required' });
      }

      console.log('Travel guide request:', {
        userId: (req.user as User)?.id,
        destination,
        duration
      });

      const guide = await aiService.getCustomizedTravelGuide(
        destination,
        (req.user as User).preferences,
        duration
      );
      res.json({ guide });
    } catch (error) {
      console.error('Travel guide error:', error);
      res.status(500).json({
        message: error instanceof Error ? error.message : 'Failed to generate travel guide'
      });
    }
  });

  // app.post("/api/chatbot", async (req, res) => {
  //   try {
  //     const { message, chatHistory, preferences } = req.body;
  
  //     console.log('Chatbot request:', {
  //       messageLength: message.length,
  //       historyLength: chatHistory?.length || 0,
  //       hasPreferences: !!preferences
  //     });
  
  //     if (!message || typeof message !== 'string') {
  //       return res.status(400).json({
  //         response: {
  //           message: "Please provide a valid message",
  //           type: "general",
  //           suggestions: ["Tell me about travel destinations", "Help plan a trip"]
  //         }
  //       });
  //     }
  
  //     // Build messages array for OpenAI
  //     const messages = [
  //       { role: "system", content: "You are a helpful travel assistant AI. Answer concisely and offer suggestions." },
  //       ...(chatHistory || []),
  //       { role: "user", content: message }
  //     ];
  
  //     const completion = await openai.chat.completions.create({
  //       model: "gpt-3.5-turbo", // use "gpt-4" if you have access
  //       messages: [
  //         { role: "system", content: "You are a helpful travel planning assistant." },
  //         { role: "user", content: message }
  //       ],
  //       temperature: 0.7
  //     });

  //     console.log('completion=>', completion);
  
  //     const botMessage = completion.choices?.[0]?.message?.content;
  
  //     // Send real response
  //     res.json({
  //       response: {
  //         message: botMessage,
  //         type: "general",
  //         suggestions: botMessage,
  //         context: {
  //           followUpQuestions: [
  //             "What’s the best time to visit?",
  //             "How much will it cost?",
  //             "Any safety tips?"
  //           ]
  //         }
  //       }
  //     });
  
  //   } catch (error) {
  //     console.error('Chatbot endpoint error:', error);
  //     res.status(500).json({
  //       response: {
  //         message: "I'm having trouble right now, but I can help you with travel planning when I'm back online.",
  //         type: "general",
  //         suggestions: ["Try again later"]
  //       }
  //     });
  //   }
  // });



// In-memory cache for image URLs (consider Redis or file-based cache for production)
const imageCache = new Map();

app.post('/api/background-image', async (req, res) => {
  try {
    const { travelStyle } = req.body;

    console.log('Background image request:', { travelStyle });

    if (!travelStyle || typeof travelStyle !== 'string') {
      return res.status(400).json({
        error: 'Invalid travel style',
        imageUrl: '/fallback-background.jpg',
      });
    }

    // Check cache
    const cacheKey = `background-${travelStyle}`;
    if (imageCache.has(cacheKey)) {
      console.log('Serving from cache:', cacheKey);
      return res.json({ imageUrl: imageCache.get(cacheKey) });
    }

    // Define image prompts for each travel style
    const prompts = {
      adventure: 'A vibrant mountain landscape with rugged peaks and a clear sky, travel adventure theme, high resolution',
      luxury: 'A luxurious beach resort with elegant decor and a sunset view, travel luxury theme, high resolution',
      budget: 'A cozy budget hostel in a bustling city market, travel budget theme, high resolution',
      family: 'A fun family-friendly theme park with colorful attractions, travel family theme, high resolution',
      cultural: 'An ancient cultural city with historic architecture and vibrant markets, travel cultural theme, high resolution',
    };

    const prompt = prompts[travelStyle.toLowerCase()] || 'A scenic travel landscape, high resolution';

    // Call OpenAI DALL·E API
    const response = await openai.images.generate({
      prompt,
      n: 1,
      size: '1024x1024',
      response_format: 'url',
    });

    const imageUrl = response.data[0].url;

    // Cache the image URL
    imageCache.set(cacheKey, imageUrl);
    console.log('Generated new image:', cacheKey);

    res.json({ imageUrl });
  } catch (error) {
    console.error('Background image endpoint error:', error);
    res.status(500).json({
      error: 'Failed to generate background image',
      imageUrl: '/fallback-background.jpg',
    });
  }
});

  // Helper function to detect OpenAI quota/rate limit errors
  const isRateLimitOrQuota = (error: any): boolean => {
    if (!error) return false;
    
    // Check for 429 status codes (rate limit/quota exceeded)
    if (error.status === 429 || error.code === 429) {
      return true;
    }
    
    // Check for specific OpenAI error messages
    const errorMessage = (error.message || '').toLowerCase();
    const quotaKeywords = [
      'quota exceeded',
      'rate limit',
      'insufficient quota',
      'billing',
      'usage limit',
      'too many requests'
    ];
    
    return quotaKeywords.some(keyword => errorMessage.includes(keyword));
  };

  // Helper function to normalize Claude/Anthropic response to match OpenAI format
  const normalizeClaude = (result: any) => {
    // If result already has the expected structure, return as-is
    if (result && typeof result === 'object' && result.message && result.suggestions) {
      return {
        message: result.message,
        suggestions: result.suggestions || [],
        followUpQuestions: result.followUpQuestions || result.context?.followUpQuestions || []
      };
    }

    // If result is a string, wrap it in expected structure
    if (typeof result === 'string') {
      return {
        message: result,
        suggestions: ["Tell me more about this destination", "What are the top attractions?"],
        followUpQuestions: ["What's the best time to visit?", "How much will it cost?"]
      };
    }

    // Default fallback structure
    return {
      message: result?.message || "I can help you with travel planning and recommendations.",
      suggestions: result?.suggestions || ["Tell me more about this destination", "What are the top attractions?"],
      followUpQuestions: result?.followUpQuestions || ["What's the best time to visit?", "How much will it cost?"]
    };
  };

  app.post("/api/chatbot", async (req, res) => {
    try {
      const { message, chatHistory, preferences, conversationContext } = req.body;
  
      console.log('Chatbot request:', {
        messageLength: message.length,
        historyLength: chatHistory?.length || 0,
        hasPreferences: !!preferences,
        hasContext: !!conversationContext
      });
  
      if (!message || typeof message !== 'string') {
        return res.status(400).json({
          response: {
            message: "Please provide a valid message",
            type: "general",
            suggestions: ["Tell me about travel destinations", "Help plan a trip"],
            context: {
              followUpQuestions: ["What’s the best time to visit?", "How much will it cost?"]
            }
          }
        });
      }
  
      // Extract entities and detect intent from the message
      const extractEntities = (text: string) => {
        const entities = {
          locations: [] as string[],
          dates: [] as string[],
          activities: [] as string[],
          preferences: [] as string[]
        };

        // Simple entity extraction (could be enhanced with NLP libraries)
        const locationKeywords = ['travel to', 'visit', 'trip to', 'vacation in', 'holiday in', 'going to', 'flight to', 'hotel in'];
        const bookingKeywords = ['book', 'booking', 'reserve', 'hotel', 'flight', 'ticket', 'accommodation', 'stay'];
        const planningKeywords = ['plan', 'itinerary', 'schedule', 'organize', 'arrange'];
        
        // Extract potential locations (simple approach)
        const words = text.toLowerCase().split(' ');
        const capitalizedWords = text.split(' ').filter(word => word.match(/^[A-Z][a-z]+$/));
        
        // Look for location patterns
        locationKeywords.forEach(keyword => {
          const index = text.toLowerCase().indexOf(keyword);
          if (index !== -1) {
            const afterKeyword = text.substring(index + keyword.length).trim();
            const possibleLocation = afterKeyword.split(' ')[0];
            if (possibleLocation && possibleLocation.length > 2) {
              entities.locations.push(possibleLocation);
            }
          }
        });

        // Add capitalized words as potential locations
        capitalizedWords.forEach(word => {
          if (word.length > 3 && !['I', 'The', 'A', 'An', 'What', 'Where', 'When', 'How'].includes(word)) {
            entities.locations.push(word);
          }
        });

        // Extract activities
        const activityWords = ['sightseeing', 'museum', 'beach', 'hiking', 'shopping', 'restaurant', 'food', 'culture', 'adventure', 'relaxing'];
        activityWords.forEach(activity => {
          if (text.toLowerCase().includes(activity)) {
            entities.activities.push(activity);
          }
        });

        return entities;
      };

      const detectMessageType = (text: string) => {
        const lowerText = text.toLowerCase();
        if (lowerText.includes('book') || lowerText.includes('reserve') || lowerText.includes('hotel') || lowerText.includes('flight')) {
          return 'booking';
        }
        if (lowerText.includes('plan') || lowerText.includes('itinerary') || lowerText.includes('schedule')) {
          return 'planning';
        }
        if (lowerText.includes('recommend') || lowerText.includes('suggest') || lowerText.includes('best')) {
          return 'recommendation';
        }
        return 'general';
      };

      const entities = extractEntities(message);
      const messageType = detectMessageType(message);
      let usedProvider = 'openai'; // Track which AI provider was used
      let botResponse;

      // Try OpenAI first, fallback to Anthropic on quota/rate limit errors
      try {
        console.log('🔄 Attempting OpenAI request...');
        
        // Build messages array for OpenAI
        const messages = [
        {
          role: "system",
          content: `
            You are a helpful travel assistant AI. Provide concise, helpful answers to user queries. 
            Along with the response, generate:
            - 3-4 relevant suggestions for what the user might ask next.
            - 3-4 follow-up questions related to the user's input.
            - If the user mentions specific destinations, include practical travel advice.
            
            User's detected entities: ${JSON.stringify(entities)}
            Message type: ${messageType}
            
            Format the response as a JSON object with the following structure:
            {
              "message": "Your response here",
              "suggestions": ["Suggestion 1", "Suggestion 2", ...],
              "followUpQuestions": ["Question 1", "Question 2", ...]
            }
          `
        },
        ...(chatHistory || []),
        { role: "user", content: message }
      ];
  
        const completion = await openai.chat.completions.create({
          model: "gpt-3.5-turbo", // Use "gpt-4" if available
          messages,
          temperature: 0.7
        });
    
        console.log('✅ OpenAI request successful');
    
        // Parse the AI response (assuming it follows the instructed JSON format)
        try {
          botResponse = JSON.parse(completion.choices[0].message.content);
        } catch (parseError) {
          console.error('Error parsing OpenAI response:', parseError);
          botResponse = {
          message: completion.choices[0].message.content,
          suggestions: ["Tell me more about this destination", "What are the top attractions?"],
          followUpQuestions: ["What’s the best time to visit?", "How much will it cost?"]
        };
        }

      } catch (openaiError) {
        console.error('OpenAI request failed:', openaiError);

        // Check if this is a quota/rate limit error that should trigger Anthropic fallback
        if (isRateLimitOrQuota(openaiError)) {
          console.log('🔄 OpenAI quota/rate limit detected, falling back to Anthropic...');
          usedProvider = 'anthropic';

          try {
            // Get user from session or create default user for Anthropic service
            const user = req.isAuthenticated() 
              ? req.user as User
              : { 
                  id: 0, 
                  username: 'guest', 
                  preferences: preferences || {}, 
                  guest: true,
                  email: null,
                  phone: null,
                  createdAt: new Date()
                };

            // Use aiService.handleChatbotMessage which has Claude capabilities
            const claudeResult = await aiService.handleChatbotMessage(
              message,
              user,
              undefined, // currentLocation
              chatHistory?.map((msg: any) => ({ role: msg.role, content: msg.content })) || []
            );

            console.log('✅ Anthropic fallback successful');
            
            // Normalize Claude response to match expected format
            botResponse = normalizeClaude(claudeResult);

          } catch (anthropicError) {
            console.error('❌ Anthropic fallback also failed:', anthropicError);
            // Use final fallback response
            botResponse = {
              message: "I'm experiencing technical difficulties with both AI services, but I'm here to help with your travel planning. Could you please try rephrasing your question?",
              suggestions: ["Tell me about travel destinations", "Help plan a trip", "Find flights", "Recommend hotels"],
              followUpQuestions: ["What destination are you interested in?", "What's your travel budget?", "When are you planning to travel?"]
            };
            usedProvider = 'fallback';
          }

        } else {
          // For non-quota errors, don't fallback - just throw the original error
          throw openaiError;
        }
      }

      // Log which provider was used
      console.log(`🤖 AI Response generated using: ${usedProvider.toUpperCase()}`);
  
      // Send response to frontend with enhanced data
      res.json({
        response: {
          message: botResponse.message,
          type: messageType,
          suggestions: botResponse.suggestions,
          entities: entities,
          context: {
            followUpQuestions: botResponse.followUpQuestions,
            conversationPhase: conversationContext?.phase || 'discovery',
            aiProvider: usedProvider // Include which provider was used
          }
        }
      });
  
    } catch (error) {
      console.error('Chatbot endpoint error:', error);
      res.status(500).json({
        response: {
          message: "I'm having trouble right now, but I can help you with travel planning when I'm back online.",
          type: "general",
          suggestions: ["Try again later"],
          context: {
            followUpQuestions: []
          }
        }
      });
    }
  });



  app.post("/api/chat", async (req, res) => {
    try {
      const { message, context, history } = req.body;
      const isDevelopment = app.get("env") === "development";

      // Basic validation
      if (!message || typeof message !== 'string') {
        return res.status(400).json({
          message: "Please provide a valid message",
          suggestions: ["Tell me about travel destinations", "Help plan a trip"]
        });
      }

      console.log('Chat request:', {
        messageLength: message.length,
        historyLength: history?.length || 0,
        context
      });

      // Get user from session or use a default user for development
      const user = req.isAuthenticated() 
        ? req.user as User
        : { 
            id: 0, 
            username: 'guest', 
            preferences: {}, 
            guest: true,
            email: null,
            phone: null,
            createdAt: new Date()
          };
      
      try {
        // Use the AIService to get a response
        const result = await aiService.handleChatbotMessage(
          message,
          user,
          undefined, // currentLocation
          history?.map(msg => ({ role: msg.role, content: msg.content })) || []
        );

        res.json(result);
      } catch (error) {
        console.error('OpenAI API error:', error);
        
        // Send a fallback response
        res.json({
          message: "I'm having trouble connecting to my knowledge base right now. I can still help with basic travel inquiries though!",
          suggestions: [
            "Popular destinations",
            "Trip planning help",
            "Travel tips"
          ],
          type: "general"
        });
      }
    } catch (error) {
      console.error('Chat endpoint error:', error);
      const isDevelopment = app.get("env") === "development";
      
      let statusCode = 500;
      let errorMessage = "Internal server error";
      let errorCode = "unknown_error";
      
      if (error instanceof Error) {
        if (error.message.includes('API key')) {
          statusCode = 401;
          errorMessage = "AI service configuration error. Please try again later.";
          errorCode = "api_key_error";
        } else if (error.message.includes('exceeded your current quota')) {
          statusCode = 429;
          errorMessage = "AI service usage limit reached. Please try again later.";
          errorCode = "quota_exceeded";
        } else if (error.message.includes('rate limit')) {
          statusCode = 429;
          errorMessage = "Too many requests. Please try again in a moment.";
          errorCode = "rate_limit_error";
        }
      }
      
      res.status(statusCode).json({
        message: errorMessage,
        error: isDevelopment ? error.message : errorCode
      });
    }
  });


  app.get("/api/ai/proactive-suggestions", async (req, res) => {
    try {
      const isDevelopment = app.get("env") === "development";

      // In development, don't require authentication
      if (!isDevelopment && !req.isAuthenticated()) {
        return res.status(401).json({ message: 'Unauthorized' });
      }

      const user = req.user || {
        id: 'guest',
        preferences: {}
      };

      console.log('Generating proactive suggestions for user:', user.id);

      try {
        // First, check if OpenAI API is available by doing a simple check
        if (process.env.API_QUOTA_EXCEEDED === 'true') {
          console.log('API quota known to be exceeded, generating data-driven suggestions without analysis');
          // Skip the analyze step and go straight to suggestions with default preferences
          const defaultPreferences = {
            interests: user.preferences?.interests || ['culture', 'food', 'nature'],
            travelStyle: user.preferences?.travelStyle || 'moderate',
            preferredDestinations: user.preferences?.preferredDestinations || [],
            budgetRange: user.preferences?.budgetRange || { min: 1000, max: 3000 },
            seasonalPreferences: user.preferences?.seasonalPreferences || []
          };
          
          // Use our data-driven suggestion generator
          const suggestions = await aiService.createPersonalizedSuggestions(
            defaultPreferences,
            new Date().toISOString()
          );
          
          return res.json({
            suggestions: suggestions,
            userAnalysis: defaultPreferences,
            note: "Generated from user preferences (API quota limit reached)"
          });
        }
        
        // First analyze user behavior with basic preferences
        const analysis = await aiService.analyzeUserBehavior(
          user,
          [], // We'll implement search history tracking later
          []  // We'll implement booking history tracking later
        );

        // Generate suggestions based on the analysis
        const suggestions = await aiService.generateProactiveSuggestions(
          analysis,
          new Date().toISOString()
        );

        // If we have suggestions, enhance them with additional data
        if (suggestions && Array.isArray(suggestions)) {
          try {
            // For each suggestion, fetch relevant local events
            const enhancedSuggestions = await Promise.all(
              suggestions.map(async (suggestion) => {
                let events = [];
                let guide = {};
                let trends = {};
                let bookingOptions = {};
                
                try {
                  // Try to get local events with a timeout
                  events = await Promise.race([
                    aiService.getLocalEvents(suggestion.destination, {
                      start: new Date().toISOString(),
                      end: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString() // Next 30 days
                    }),
                    new Promise((_, reject) => setTimeout(() => reject(new Error('Events API timeout')), 5000))
                  ]);
                } catch (eventsError) {
                  console.warn(`Could not fetch events for ${suggestion.destination}:`, eventsError.message);
                  // Continue without events data
                }
                
                try {
                  // Try to get travel guide with a timeout
                  guide = await Promise.race([
                    aiService.getCustomizedTravelGuide(suggestion.destination, user.preferences, 7), // Default to a week-long trip
                    new Promise((_, reject) => setTimeout(() => reject(new Error('Guide API timeout')), 5000))
                  ]);
                } catch (guideError) {
                  console.warn(`Could not fetch travel guide for ${suggestion.destination}:`, guideError.message);
                  // Continue without guide data
                }
                
                try {
                  // Try to get travel trends with a timeout
                  trends = await Promise.race([
                    aiService.analyzeTravelTrends(suggestion.destination),
                    new Promise((_, reject) => setTimeout(() => reject(new Error('Trends API timeout')), 5000))
                  ]);
                } catch (trendsError) {
                  console.warn(`Could not fetch trends for ${suggestion.destination}:`, trendsError.message);
                  // Continue without trends data
                }
                
                try {
                  // Try to get booking recommendations with a timeout
                  bookingOptions = await Promise.race([
                    aiService.getSmartBookingRecommendations(
                      suggestion.destination,
                      {
                        start: new Date().toISOString(),
                        end: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString()
                      },
                      user.preferences || {},
                      user
                    ),
                    new Promise((_, reject) => setTimeout(() => reject(new Error('Booking API timeout')), 5000))
                  ]);
                } catch (bookingError) {
                  console.warn(`Could not fetch booking options for ${suggestion.destination}:`, bookingError.message);
                  // Continue without booking data
                }

                return {
                  ...suggestion,
                  events: events || [],
                  guide: guide || {},
                  trends: trends || {},
                  bookingOptions: bookingOptions || {}
                };
              })
            );
            
            res.json({
              suggestions: enhancedSuggestions,
              userAnalysis: analysis
            });
          } catch (enhancementError) {
            console.error('Error enhancing suggestions:', enhancementError);
            
            // Return the base suggestions without enhancements
            res.json({
              suggestions: suggestions,
              userAnalysis: analysis,
              note: "Basic suggestions provided (enhancement failed)"
            });
          }
        } else {
          // No suggestions were generated, return empty array
          res.json({
            suggestions: [],
            userAnalysis: analysis || {},
            note: "No suggestions could be generated"
          });
        }
      } catch (innerError) {
        console.error('Error in generateProactiveSuggestions inner block:', innerError);
        
        // Fallback to direct user preferences if available
        const defaultPreferences = {
          interests: user.preferences?.interests || ['culture', 'food', 'nature'],
          travelStyle: user.preferences?.travelStyle || 'moderate',
          preferredDestinations: user.preferences?.preferredDestinations || [],
          budgetRange: user.preferences?.budgetRange || { min: 1000, max: 3000 },
          seasonalPreferences: user.preferences?.seasonalPreferences || []
        };
        
        // Use our data-driven suggestion generator as final fallback
        const fallbackSuggestions = await aiService.createPersonalizedSuggestions(
          defaultPreferences,
          new Date().toISOString()
        );
        
        res.json({
          suggestions: fallbackSuggestions,
          userAnalysis: defaultPreferences,
          note: "Generated from user preferences (fallback mechanism)"
        });
      }
    } catch (error) {
      console.error('Enhanced proactive suggestions error:', error);
      
      // Final fallback if everything else fails
      try {
        // Create basic suggestions using hardcoded season-based destinations
        const month = new Date().getMonth();
        let season = '';
        if (month >= 2 && month <= 4) season = 'spring';
        else if (month >= 5 && month <= 7) season = 'summer';
        else if (month >= 8 && month <= 10) season = 'fall';
        else season = 'winter';
        
        const emergencyFallbackSuggestions = [
          {
            destination: season === 'summer' ? 'Barcelona' : season === 'spring' ? 'Tokyo' : season === 'fall' ? 'New York' : 'Zurich',
            reason: `Perfect destination for ${season}`,
            timing: `Best in ${season}`,
            confidence: 0.75,
            estimatedBudget: 2500,
            activities: ['Cultural tours', 'Local cuisine', 'Sightseeing'],
            weatherPrediction: `Typical ${season} weather`,
            localEvents: []
          }
        ];
        
        res.status(500).json({
          suggestions: emergencyFallbackSuggestions,
          userAnalysis: {},
          error: error instanceof Error ? error.message : 'Failed to generate suggestions',
          note: "Emergency fallback suggestions provided"
        });
      } catch (finalError) {
        // Last resort - just return the error
        res.status(500).json({
          message: error instanceof Error ? error.message : 'Failed to generate suggestions',
          suggestions: []
        });
      }
    }
  });

  app.post("/api/log", (req, res) => {
    try {
      // Log client-side errors to server console
      console.error('Client-side error:', req.body);
      res.status(200).json({ success: true });
    } catch (error) {
      console.error('Error logging client error:', error);
      res.status(500).json({ success: false });
    }
  });

  app.post("/api/ai/local-events", async (req, res) => {
    try {
      if (!req.isAuthenticated()) {
        return res.status(401).json({ message: 'Unauthorized' });
      }

      const { location, dates } = req.body;

      if (!location || !dates) {
        return res.status(400).json({ message: 'Location and dates are required' });
      }

      const events = await aiService.getLocalEvents(location, dates);
      res.json({ events });
    } catch (error) {
      console.error('Local events error:', error);
      res.status(500).json({
        message: error instanceof Error ? error.message : 'Failed to fetch local events'
      });
    }
  });

  // General destinations query endpoint
  // Main destinations listing endpoint
  app.get("/api/destinations", async (req, res) => {
    try {
      const { q, type, price } = req.query;
      const { destinationService } = await import('./services/destinationService');
      
      console.log('Searching destinations with params:', { q, type, price });
      
      // Get destinations using real data source
      const destinations = await destinationService.getDestinations(
        q as string, 
        type as string, 
        price as string
      );
      
      console.log(`Fetched ${destinations.length} destinations with query:`, req.query);
      
      res.json(destinations);
    } catch (error) {
      console.error('Error fetching destinations:', error);
      res.status(500).json({
        message: 'Failed to fetch destinations',
        error: app.get("env") === "development" ? (error as Error).message : undefined
      });
    }
  });

  // Explore destinations endpoint with TravelGlobe branding
  app.get("/api/destinations/explore", async (req, res) => {
    try {
      const { destinationService } = await import('./services/destinationService');
      
      // Get featured destinations with TravelGlobe branding
      const destinations = await destinationService.getDestinations('popular attractions');
      
      console.log(`Fetched ${destinations.length} destinations for explore page`);
      
      res.json({
        name: 'explore',
        provider: 'TravelGlobe.au',
        eventCount: destinations.length,
        destinations: destinations.slice(0, 12) // Limit to 12 featured destinations
      });
    } catch (error) {
      console.error('Error getting explore destinations:', error);
      res.status(500).json({ 
        error: 'Failed to fetch explore destinations',
        message: app.get("env") === "development" ? (error as Error).message : undefined 
      });
    }
  });
  
  // Featured country endpoint - returns the current featured country
  app.get("/api/destinations/featured-country", async (req, res) => {
    try {
      const { destinationService } = await import('./services/destinationService');
      
      // Get current featured country
      const featuredCountry = destinationService.getCurrentFeaturedCountry();
      
      if (!featuredCountry) {
        return res.status(404).json({ 
          error: 'No featured country available'
        });
      }
      
      console.log(`Retrieved featured country: ${featuredCountry.name}`);
      
      res.json({
        ...featuredCountry,
        flagUrl: `/public/${featuredCountry.code.toLowerCase()}-flag.svg`,
        provider: 'TravelGlobe.au'
      });
    } catch (error) {
      console.error('Error getting featured country:', error);
      res.status(500).json({ 
        error: 'Failed to fetch featured country',
        message: app.get("env") === "development" ? (error as Error).message : undefined 
      });
    }
  });
  
  // Featured destinations endpoint - returns destinations from the featured country
  app.get("/api/destinations/featured", async (req, res) => {
    try {
      const { destinationService } = await import('./services/destinationService');
      
      // Get destinations for the featured country
      const featuredDestinations = await destinationService.getFeaturedDestinations();
      const featuredCountry = destinationService.getCurrentFeaturedCountry();
      
      console.log(`Fetched ${featuredDestinations.length} destinations for featured country: ${featuredCountry?.name || 'unknown'}`);
      
      res.json({
        name: 'featured',
        provider: 'TravelGlobe.au',
        featuredCountry: featuredCountry?.name || 'Global Destinations',
        featuredCountryCode: featuredCountry?.code || 'GLOBAL',
        eventCount: featuredDestinations.length,
        destinations: featuredDestinations.slice(0, 10) // Limit to 10 featured destinations
      });
    } catch (error) {
      console.error('Error getting featured destinations:', error);
      res.status(500).json({ 
        error: 'Failed to fetch featured destinations',
        message: app.get("env") === "development" ? (error as Error).message : undefined 
      });
    }
  });

  app.get("/api/destinations/:id", async (req, res) => {
    try {
      const isDevelopment = app.get("env") === "development";
      const { id } = req.params;
      const destination = decodeURIComponent(id);

      console.log('Fetching destination data for:', destination);

      // Get destination insights from AI service
      const insights = await aiService.generateTripInsights(
        destination,
        {
          start: new Date().toISOString(),
          end: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString()
        }
      ).catch(error => {
        console.error('Error getting trip insights:', error);
        return {
          seasonalHighlights: [],
          weatherInsights: 'Weather information unavailable',
          crowdPredictions: { default: 'Moderate' }
        };
      });

      // Get local events
      const events = await aiService.getLocalEvents(
        destination,
        {
          start: new Date().toISOString(),
          end: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString()
        }
      ).catch(error => {
        console.error('Error getting local events:', error);
        return [];
      });

      // Get weather insights - don't require authentication in development
      const userPreferences = (!isDevelopment && req.isAuthenticated())
        ? req.user?.preferences || {}
        : {};

      const weatherInfo = await aiService.getCustomizedTravelGuide(
        destination,
        userPreferences,
        7
      ).catch(error => {
        console.error('Error getting travel guide:', error);
        return { customTips: [] };
      });

      const destinationData = {
        name: destination,
        description: insights.seasonalHighlights.join(' '),
        region: destination.split(',').slice(-1)[0].trim(),
        weather: weatherInfo.customTips.find(tip => tip.includes('weather')) || insights.weatherInsights,
        crowdLevel: insights.crowdPredictions[Object.keys(insights.crowdPredictions)[0]],
        events: events.map(event => ({
          ...event,
          id: `${event.name}-${event.date}`.toLowerCase().replace(/\s+/g, '-')
        })),
        image: `https://source.unsplash.com/1600x900/?${encodeURIComponent(destination)},landmark`
      };

      console.log('Sending destination data:', {
        name: destinationData.name,
        eventCount: destinationData.events.length
      });

      res.json(destinationData);
    } catch (error) {
      console.error('Error fetching destination data:', error);
      res.status(500).json({
        message: 'Failed to fetch destination data',
        error: app.get("env") === "development" ? error.message : undefined
      });
    }
  });


  // app.get("/api/flights/search", async (req, res) => {
  //   try {
  //     // Make sure we handle both parameter naming conventions
  //     const { origin, destination, date, passengers, from, to } = req.query;
      
  //     // Use either origin/destination or from/to parameter sets
  //     const originCode = origin || from;
  //     const destinationCode = destination || to;

  //     // Validate required parameters
  //     if (!originCode || !destinationCode || !date) {
  //       return res.status(400).json({ 
  //         message: 'Origin, destination, and date are required parameters',
  //         flights: []
  //       });
  //     }

  //     console.log('Searching flights with params:', { origin: originCode, destination: destinationCode, date, passengers });

  //     // Use real-time flight data from available APIs
  //     try {
  //       // Use IATA codes for airports
  //       const fromCode = String(originCode).trim().toUpperCase();
  //       const toCode = String(destinationCode).trim().toUpperCase();
  //       const flightDate = String(date);
  //       const passengerCount = passengers ? parseInt(String(passengers)) : 1;

  //       // First try the RapidAPI service (Skyscanner)
  //       try {
  //         console.log(`Attempting RapidAPI flight search: ${fromCode} to ${toCode} on ${flightDate}`);
  //         const flights = await rapidApiService.searchFlights(
  //           fromCode, 
  //           toCode, 
  //           flightDate, 
  //           undefined, // returnDate
  //           passengerCount
  //         );

  //         console.log('RapidAPI response type:', typeof flights);
  //         console.log('RapidAPI response array?', Array.isArray(flights));
  //         console.log('RapidAPI response length:', flights ? flights.length : 'undefined');

  //         if (flights && flights.length > 0) {
  //           console.log(`Retrieved ${flights.length} flights from RapidAPI`);
  //           return res.json(flights);
  //         }
  //       } catch (rapidApiError) {
  //         console.error('RapidAPI flight search error:', rapidApiError);
  //         // Continue to next data source
  //       }

  //       // Try Aviation API if RapidAPI returns no results
  //       console.log('Trying Aviation API for flight data');
  //       try {
  //         const aviationFlights = await flightService.searchFlights({
  //           dep_iata: fromCode,
  //           arr_iata: toCode, 
  //           flight_date: flightDate
  //         });

  //         if (aviationFlights && aviationFlights.length > 0) {
  //           // Transform the data to match our application's format
  //           const formattedFlights = aviationFlights.map(flight => {
  //             // Calculate a consistent price based on route distance
  //             // This would ideally come from a pricing API in production
  //             const originCode = flight.departure.iata || '';
  //             const destCode = flight.arrival.iata || '';
              
  //             return {
  //               id: `flight-${flight.flight.iata}-${new Date(flight.departure.scheduled).toISOString().split('T')[0]}`,
  //               airline: flight.airline.name,
  //               flightNumber: flight.flight.iata,
  //               from: flight.departure.iata,
  //               to: flight.arrival.iata,
  //               departure: flight.departure.scheduled,
  //               arrival: flight.arrival.scheduled,
  //               departureAirport: flight.departure.airport,
  //               arrivalAirport: flight.arrival.airport,
  //               price: "Check at booking", // Price data would come from a separate pricing API in production
  //               class: 'Economy',
  //               availableSeats: "Limited availability", // Seat availability would come from a separate inventory API
  //               duration: calculateDuration(new Date(flight.departure.scheduled), new Date(flight.arrival.scheduled)),
  //               stops: 0,
  //               status: flight.flight_status
  //             };
  //           });
            
  //           console.log(`Retrieved ${formattedFlights.length} flights from Aviation API`);
  //           return res.json(formattedFlights);
  //         }
  //       } catch (aviationApiError) {
  //         console.error('Aviation API flight search error:', aviationApiError);
  //         // Continue to return empty results
  //       }

  //       // Fallback if all API attempts were made but no flights were found
  //       console.log('All flight data sources tried, but no flights found. Using generated sample flight data.');
        
  //       // Use generated sample flight data instead of returning empty results
  //       try {
  //         // Use the imported generateSampleFlights function
  //         const sampleFlights = generateSampleFlights(
  //           fromCode, 
  //           toCode, 
  //           flightDate,
  //           8  // Generate 8 sample flights
  //         );
          
  //         console.log(`Generated ${sampleFlights.length} sample flights for demonstration`);
  //         return res.json(sampleFlights);
  //       } catch (generateError) {
  //         console.error('Error generating sample flights:', generateError);
          
  //         // In case of generation error, return the standard empty response
  //         const rapidApiKeyAvailable = process.env.RAPID_API_KEY ? true : false;
  //         const aviationApiKeyAvailable = process.env.AVIATION_API_KEY ? true : false;
          
  //         return res.json({
  //           flights: [],
  //           error: true,
  //           message: 'No flights available for this route',
  //           apiStatus: {
  //             rapidApi: rapidApiKeyAvailable ? 'Endpoint returned no results' : 'API key not configured',
  //             aviationStack: aviationApiKeyAvailable ? 'Free tier limitations for flight search' : 'API key not configured'
  //           }
  //         });
  //       }
  //     } catch (apiError) {
  //       console.error('All flight search APIs failed:', apiError);
  //       // Return informative error
  //       return res.status(503).json({
  //         message: 'Unable to fetch flight data at this time. Please try again later.',
  //         error: process.env.NODE_ENV === 'development' ? apiError.message : undefined,
  //         flights: []
  //       });
  //     }
  //   } catch (error) {
  //     console.error('Flight search error:', error);
  //     res.status(500).json({
  //       message: error instanceof Error ? error.message : 'Failed to search flights',
  //       flights: []
  //     });
  //   }
  // });


// new implementation for flights-search
// async function getAmadeusToken() {
//   const res = await fetch("https://test.api.amadeus.com/v1/security/oauth2/token", {
//     method: "POST",
//     headers: { "Content-Type": "application/x-www-form-urlencoded" },
//     body: new URLSearchParams({
//       grant_type: "client_credentials",
//       client_id: process.env.AMADEUS_API_KEY,
//       client_secret: process.env.AMADEUS_API_SECRET,
//     }),
//   });

//   const data = await res.json();
//   return data.access_token;
// }


// Optimized getAmadeusToken with in-memory caching
async function getAmadeusToken(): Promise<string> {
  const cacheKey = "amadeus:token";
  const cachedToken = cache.get(cacheKey);
  if (cachedToken) return cachedToken;

  const start = Date.now();
  const response = await fetch("https://test.api.amadeus.com/v1/security/oauth2/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      grant_type: "client_credentials",
      client_id: process.env.AMADEUS_API_KEY!,
      client_secret: process.env.AMADEUS_API_SECRET!,
    }),
    // @ts-ignore
    timeout: 5000,
  });
  console.log(`Token fetch took ${Date.now() - start}ms`);

  if (!response.ok) {
    throw new Error(`Token fetch failed: ${response.status} ${response.statusText}`);
  }

  const { access_token, expires_in } = await response.json();
  cache.set(cacheKey, access_token, expires_in - 60); // Cache until expiry
  return access_token;
}

async function cleanAddress(address: string): Promise<string> {
  // List of Indian states, union territories, and common country names to exclude
  const statesAndCountries: string[] = [
    'Andhra Pradesh', 'Arunachal Pradesh', 'Assam', 'Bihar', 'Chhattisgarh', 'Goa', 'Gujarat',
    'Haryana', 'Himachal Pradesh', 'Jharkhand', 'Karnataka', 'Kerala', 'Madhya Pradesh',
    'Maharashtra', 'Manipur', 'Meghalaya', 'Mizoram', 'Nagaland', 'Odisha', 'Punjab',
    'Rajasthan', 'Sikkim', 'Tamil Nadu', 'Telangana', 'Tripura', 'Uttar Pradesh',
    'Uttarakhand', 'West Bengal', 'Andaman and Nicobar', 'Chandigarh', 'Dadra and Nagar Haveli',
    'Daman and Diu', 'Delhi', 'Lakshadweep', 'Puducherry', 'India', 'भारत'
  ];

  // Split the address by commas and trim each part
  const parts: string[] = address.split(',').map(part => part.trim());

  // Filter out pincodes (6-digit numbers), states, districts, and countries
  const filteredParts: string[] = parts.filter(part => {
    // Exclude pincodes (6-digit numbers)
    if (/^\d{6}$/.test(part)) return false;
    // Exclude states and countries
    if (statesAndCountries.includes(part)) return false;
    // Exclude districts (e.g., "NTR", "Penamaluru") - heuristic for short non-alphabetic names
    if (part.length <= 4 && !/^[A-Za-z\s]+$/.test(part)) return false;
    return true;
  });

  // Join parts, remove commas, replace spaces with '+', and preserve dots
  const cleaned: string = filteredParts
    .join(' ')
    .replace(/,/g, '') // Remove any remaining commas
    .replace(/\s+/g, '+') // Replace spaces with '+'
    .replace(/\++/g, '+'); // Ensure no double '+' signs

  return cleaned;
}



// Retry logic for rate limits
async function fetchWithRetry(url: string, options: any, retries = 3, backoff = 1000): Promise<any> {
  for (let i = 0; i < retries; i++) {
    const res = await fetch(url, options);
    if (res.status === 429 && i < retries - 1) {
      console.warn(`Rate limit hit, retrying in ${backoff * Math.pow(2, i)}ms`);
      await new Promise((resolve) => setTimeout(resolve, backoff * Math.pow(2, i)));
      continue;
    }
    return res;
  }
  throw new Error("Max retries reached for rate limit");
}


//hotels api
// app.get("/api/meta/hotels/search", async (req, res) => {

//   try {
//     const { cityCode, checkInDate, checkOutDate, adults = "1" } = req.query;

//       if (!cityCode || !checkInDate || !checkOutDate) {
//       return res.status(400).json({
//         message: "cityCode, checkInDate, and checkOutDate are required",
//         results: []
//       });
//     }

//     const token = await getAmadeusToken();

//     // --- Step 1: get hotels (hotelIds) for city ---
//     const listResp = await fetch(
//       `https://test.api.amadeus.com/v1/reference-data/locations/hotels/by-city?cityCode=${encodeURIComponent(
//         cityCode
//       )}`,
//       { headers: { Authorization: `Bearer ${token}` } }
//     );
//     const listJson = await listResp.json();
//     const hotelsList = Array.isArray(listJson?.data) ? listJson.data : [];

//     if (hotelsList.length === 0) {
//       return res.json({ message: "No hotels found for city", results: [] });
//     }

//     // Helper to chunk hotelIds (avoid very long URLs)
//     const chunk = (arr, size) =>
//       arr.reduce((acc, _, i) => (i % size ? acc : [...acc, arr.slice(i, i + size)]), []);

//     const hotelIds = hotelsList.map(h => h.hotelId);
//     const hotelIdBatches = chunk(hotelIds, 15); // 10–20 is safe

//     // --- Step 2: for each batch, call offers endpoint ---
//     const offersResults = [];
//     for (const batch of hotelIdBatches) {
//       const url = new URL("https://test.api.amadeus.com/v3/shopping/hotel-offers");
//       url.searchParams.append("hotelIds", batch.join(","));
//       url.searchParams.append("checkInDate", checkInDate);
//       url.searchParams.append("checkOutDate", checkOutDate);
//       url.searchParams.append("adults", String(adults));
//       url.searchParams.append("currency", "USD");

//       const offersResp = await fetch(url, { headers: { Authorization: `Bearer ${token}` } });
//       const offersJson = await offersResp.json();
//       if (Array.isArray(offersJson?.data)) offersResults.push(...offersJson.data);
//     }

//     // Index basic hotel info by id (for city/name)
//     const hotelInfoById = hotelsList.reduce((m, h) => {
//       m[h.hotelId] = {
//         name: h.name,
//         cityName: h?.address?.cityName || "",
//         iataCode: h.iataCode,
//         geoCode: h.geoCode
//       };
//       return m;
//     }, {});

//     // Helpers to build vendor deep links (redirect targets)
//     const buildBookingDeeplink = (hotelName, cityName) => {
//       const aid = process.env.BOOKING_AID || "";
//       const base = "https://www.booking.com/searchresults.html";
//       const params = new URLSearchParams({
//         aid,
//         ss: `${hotelName} ${cityName}`.trim(),
//         checkin: checkInDate,
//         checkout: checkOutDate,
//         group_adults: String(adults),
//         no_rooms: "1"
//       });
//       return `${base}?${params.toString()}`;
//     };

//     const buildAgodaDeeplink = (hotelName, cityName) => {
//       const cid = process.env.AGODA_CID || "";
//       const base = "https://www.agoda.com/search";
//       const params = new URLSearchParams({
//         cid,
//         checkIn: checkInDate,
//         checkOut: checkOutDate,
//         rooms: "1",
//         adults: String(adults),
//         text: hotelName,
//         city: cityName
//       });
//       return `${base}?${params.toString()}`;
//     };

//     const buildHotelsComDeeplink = (hotelName, cityName) => {
//       const base = "https://www.hotels.com/Search.do";
//       const params = new URLSearchParams({
//         destination: `${hotelName} ${cityName}`.trim(),
//         "q-check-in": checkInDate,
//         "q-check-out": checkOutDate,
//         "q-rooms": "1",
//         "q-room-0-adults": String(adults)
//       });
//       return `${base}?${params.toString()}`;
//     };

//     // Normalize results
//     const normalized = offersResults.map(item => {
//       const h = item.hotel || {};
//       const firstOffer = Array.isArray(item.offers) ? item.offers[0] : null;
//       const hotelId = h.hotelId;
//       const info = hotelInfoById[hotelId] || {};
//       const hotelName = h.name || info.name || "";
//       const cityName = info.cityName || h.cityCode || "";

//       const total = firstOffer?.price?.total || null;
//       const currency = firstOffer?.price?.currency || "USD";

//       return {
//         hotelId,
//         name: hotelName,
//         city: cityName,
//         coordinates: h.latitude && h.longitude ? { lat: h.latitude, lng: h.longitude } : info.geoCode,
//         source: "Amadeus",
//         // what you show in your UI
//         price: total ? { amount: total, currency } : null,
//         checkInDate: firstOffer?.checkInDate || null,
//         checkOutDate: firstOffer?.checkOutDate || null,
//         room: firstOffer?.roomInformation?.typeEstimated || firstOffer?.room?.typeEstimated || null,
//         // vendor redirects (open in new tab)
//         vendorLinks: [
//           { vendor: "Booking.com", url: buildBookingDeeplink(hotelName, cityName) },
//           { vendor: "Agoda",      url: buildAgodaDeeplink(hotelName, cityName) },
//           { vendor: "Hotels.com", url: buildHotelsComDeeplink(hotelName, cityName) }
//         ],
//         // keep the Amadeus offer id if you ever want to support in-app booking later
//         amadeus: {
//           offerId: firstOffer?.id || null,
//           offerSelf: firstOffer?.self || null
//         }
//       };
//     });

//     // You’ll often get fewer items than requested hotelIds (no availability)
//     return res.json({
//       meta: {
//         cityCode,
//         checkInDate,
//         checkOutDate,
//         adults: String(adults),
//         returned: normalized.length
//       },
//       results: normalized
//     });
//   } catch (error) {
//     console.error("Meta hotel search error:", error);
//     res.status(500).json({ message: "Server error", error: error.message, results: [] });
//   }
// });

app.get("/api/meta/hotels/search", async (req, res) => {
  try {
    const {
      cityCode,
      checkInDate,
      checkOutDate,
      adults = "1",
      pageSize = "20",
      pageNumber = "1",
      priceRange,
    } = req.query as {
      cityCode?: string;
      checkInDate?: string;
      checkOutDate?: string;
      adults?: string;
      pageSize?: string;
      pageNumber?: string;
      priceRange?: string;
    };

    // Validate query parameters
    if (!cityCode || !checkInDate || !checkOutDate) {
      return res.status(400).json({
        message: "cityCode, checkInDate, and checkOutDate are required",
        results: [],
      });
    }

    const pageSizeNum = parseInt(pageSize, 10);
    const pageNumberNum = parseInt(pageNumber, 10);
    if (isNaN(pageSizeNum) || isNaN(pageNumberNum) || pageSizeNum < 1 || pageNumberNum < 1) {
      return res.status(400).json({
        message: "Invalid pageSize or pageNumber",
        results: [],
      });
    }

    // Define price ranges
    const priceRanges = {
      budget: { min: 0, max: 150 },
      mid: { min: 151, max: 300 },
      luxury: { min: 301, max: Infinity },
    };

    // Check cache
    const cacheKey = `hotels:${cityCode}:${checkInDate}:${checkOutDate}:${adults}:${priceRange || "all"}:${pageSize}:${pageNumber}`;
    const cached = cache.get(cacheKey);
    if (cached) {
      console.log("Cache hit for", cacheKey);
      res.set("Cache-Control", "public, max-age=3600");
      return res.json(cached);
    }

    const token = await getAmadeusToken();

    // Step 1: Get hotels (hotelIds) for city
    const start = Date.now();
    const listResp = await fetch(
      `https://test.api.amadeus.com/v1/reference-data/locations/hotels/by-city?cityCode=${encodeURIComponent(cityCode)}`,
      {
        headers: { Authorization: `Bearer ${token}` },
        // @ts-ignore: node-fetch supports timeout in newer versions
        timeout: 5000, // 5-second timeout
      }
    );
    console.log(`Hotel list fetch took ${Date.now() - start}ms`);

    if (!listResp.ok) {
      throw new Error(`Hotel list API error: ${listResp.status} ${listResp.statusText}`);
    }

    const listJson = await listResp.json();
    const hotelsList = Array.isArray(listJson?.data) ? listJson.data : [];
    if (hotelsList.length === 0) {
      return res.json({ message: "No hotels found for city", results: [] });
    }

    // Paginate hotel IDs
    const startIndex = (pageNumberNum - 1) * pageSizeNum;
    const hotelIds = hotelsList.map((h: any) => h.hotelId).slice(startIndex, startIndex + pageSizeNum);
    if (hotelIds.length === 0) {
      return res.json({ message: "No more hotels available", results: [] });
    }

    // Chunk hotelIds (avoid long URLs)
    const chunk = (arr: string[], size: number) =>
      arr.reduce(
        (acc: string[][], _, i) => (i % size ? acc : [...acc, arr.slice(i, i + size)]),
        []
      );
    const hotelIdBatches = chunk(hotelIds, 10); // Reduced batch size

    // Step 2: Fetch hotel offers in parallel
    const offersPromises = hotelIdBatches.map(async (batch: string[]) => {
      const url = new URL("https://test.api.amadeus.com/v3/shopping/hotel-offers");
      url.searchParams.append("hotelIds", batch.join(","));
      url.searchParams.append("checkInDate", checkInDate);
      url.searchParams.append("checkOutDate", checkOutDate);
      url.searchParams.append("adults", String(adults));
      url.searchParams.append("currency", "USD");

      const startBatch = Date.now();
      const offersResp = await fetchWithRetry(url.toString(), {
        headers: { Authorization: `Bearer ${token}` },
        // @ts-ignore
        timeout: 5000, // 5-second timeout
      });
      console.log(`Hotel offers batch fetch took ${Date.now() - startBatch}ms`);

      if (!offersResp.ok) {
        console.error(`Offers API error: ${offersResp.status} ${offersResp.statusText}`);
        return []; // Continue with other batches
      }

      const offersJson = await offersResp.json();
      return Array.isArray(offersJson?.data) ? offersJson.data : [];
    });

    const offersResults = (await Promise.all(offersPromises)).flat();

    // Index basic hotel info by id
    const hotelInfoById = hotelsList.reduce((m: any, h: any) => {
      m[h.hotelId] = {
        name: h.name,
        cityName: h?.address?.cityName || "",
        iataCode: h.iataCode,
        geoCode: h.geoCode,
      };
      return m;
    }, {});

    // Vendor deep link helpers
    const buildBookingDeeplink = (hotelName: string, cityName: string) => {
      const aid = process.env.BOOKING_AID || "";
      const base = "https://www.booking.com/searchresults.html";
      const params = new URLSearchParams({
        aid,
        ss: `${hotelName} ${cityName}`.trim(),
        checkin: checkInDate!,
        checkout: checkOutDate!,
        group_adults: String(adults),
        no_rooms: "1",
      });
      return `${base}?${params.toString()}`;
    };

    const buildAgodaDeeplink = (hotelName: string, cityName: string) => {
      const cid = process.env.AGODA_CID || "";
      const base = "https://www.agoda.com/search";
      const params = new URLSearchParams({
        cid,
        checkIn: checkInDate!,
        checkOut: checkOutDate!,
        rooms: "1",
        adults: String(adults),
        text: hotelName,
        city: cityName,
      });
      return `${base}?${params.toString()}`;
    };

    const buildHotelsComDeeplink = (hotelName: string, cityName: string) => {
      const base = "https://www.hotels.com/Search.do";
      const params = new URLSearchParams({
        destination: `${hotelName} ${cityName}`.trim(),
        "q-check-in": checkInDate!,
        "q-check-out": checkOutDate!,
        "q-rooms": "1",
        "q-room-0-adults": String(adults),
      });
      return `${base}?${params.toString()}`;
    };

    // Normalize and filter results
    const normalized = offersResults
      .map((item: any) => {
        const h = item.hotel || {};
        const firstOffer = Array.isArray(item.offers) ? item.offers[0] : null;
        const hotelId = h.hotelId;
        const info = hotelInfoById[hotelId] || {};
        const hotelName = h.name || info.name || "";
        const cityName = info.cityName || h.cityCode || "";
        const total = firstOffer?.price?.total || null;
        const currency = firstOffer?.price?.currency || "USD";

        // Apply price range filter
        if (priceRange && total) {
          const price = parseFloat(total);
          const range = priceRanges[priceRange as keyof typeof priceRanges];
          if (!range || price < range.min || price > range.max) {
            return null;
          }
        }

        return {
          hotelId,
          name: hotelName,
          city: cityName,
          coordinates: h.latitude && h.longitude ? { lat: h.latitude, lng: h.longitude } : info.geoCode,
          source: "Amadeus",
          price: total ? { amount: total, currency } : null,
          checkInDate: firstOffer?.checkInDate || null,
          checkOutDate: firstOffer?.checkOutDate || null,
          room: firstOffer?.roomInformation?.typeEstimated || firstOffer?.room?.typeEstimated || null,
          vendorLinks: [
            { vendor: "Booking.com", url: buildBookingDeeplink(hotelName, cityName) },
            { vendor: "Agoda", url: buildAgodaDeeplink(hotelName, cityName) },
            { vendor: "Hotels.com", url: buildHotelsComDeeplink(hotelName, cityName) },
          ],
          amadeus: {
            offerId: firstOffer?.id || null,
            offerSelf: firstOffer?.self || null,
          },
        };
      })
      .filter((item: any) => item !== null);

    const response = {
      meta: {
        cityCode,
        checkInDate,
        checkOutDate,
        adults: String(adults),
        returned: normalized.length,
        totalAvailable: hotelsList.length,
      },
      results: normalized,
    };

    // Cache response
    cache.set(cacheKey, response);
    console.log("Cache set for", cacheKey);

    // Set cache headers for browser
    res.set("Cache-Control", "public, max-age=3600");
    return res.json(response);
  } catch (error: any) {
    console.error("Meta hotel search error:", error.message, error.stack);
    return res.status(500).json({
      message: "Server error",
      error: error.message,
      results: [],
    });
  }
});

app.get("/api/flights/search", async (req, res) => {
  try {
    const { origin, destination, date, passengers, return_date, from, to } = req.query;
    const originCode = origin || from;
    const destinationCode = destination || to;

    if (!originCode || !destinationCode || !date) {
      return res.status(400).json({
        message: "Origin, destination, and date are required parameters",
        flights: []
      });
    }

    console.log("Searching flights with params:", {
      origin: originCode,
      destination: destinationCode,
      date,
      return_date,
      passengers
    });

    const token = await getAmadeusToken();

    console.log(" === token from amadeus === ", token);

    const apiUrl = new URL("https://test.api.amadeus.com/v2/shopping/flight-offers");
    apiUrl.searchParams.append("originLocationCode", originCode);
    apiUrl.searchParams.append("destinationLocationCode", destinationCode);
    apiUrl.searchParams.append("departureDate", date);
    if (return_date) apiUrl.searchParams.append("returnDate", return_date);
    apiUrl.searchParams.append("adults", passengers || "1");
    apiUrl.searchParams.append("travelClass", "ECONOMY");
    apiUrl.searchParams.append("nonStop", "false");
    apiUrl.searchParams.append("currencyCode", "USD");
    apiUrl.searchParams.append("max", "20");

    const response = await fetch(apiUrl, {
      headers: { Authorization: `Bearer ${token}` }
    });

    const flights = await response.json();
    console.log("====== flights data =====", flights);
    return res.json(flights);

  } catch (error) {
    console.error("Flight search error:", error);
    res.status(500).json({ message: "Server error", error: error.message });
  }
});


app.get('/api/flights/cheapest-dates', async (req, res) => {
  const { from, to, departureDate, passengers, cabin_class } = req.query;

if (!from || !to || !departureDate || !passengers || !cabin_class) {
    return res.status(400).json({ error: 'Missing required parameters' });
  }
  
  try {
    const token = await getAmadeusToken();
    const response = await axios.get(`https://test.api.amadeus.com/v2/shopping/flight-dates`, {
      params: {
        origin: from,
        destination: to,
        departureDate: departureDate, // YYYY-MM-01 for the month
        oneWay: true,
        viewBy: 'DATE',
        adults: passengers,
        travelClass: cabin_class.toUpperCase(),
      },
      headers: {
        Authorization: `Bearer ${token}`,
      },
    });
    
    // Transform response to match frontend expectations
    const results = response.data.data.map(item => ({
      date: item.departureDate,
      price: parseFloat(item.price.total) || null,
    })).filter(result => result.price !== null);
    
    res.json({ data: results });
  } catch (error) {
    console.error('Cheapest dates error:', error.response?.data || error.message);
    res.status(500).json({ error: 'Failed to fetch cheapest dates' });
  }

});

  
  // Helper function to calculate flight duration
  function calculateDuration(departure: Date, arrival: Date): string {
    const durationMs = arrival.getTime() - departure.getTime();
    const hours = Math.floor(durationMs / (1000 * 60 * 60));
    const minutes = Math.floor((durationMs % (1000 * 60 * 60)) / (1000 * 60));
    return `${hours}h ${minutes}m`;
  }

    app.get("/api/flights/:flightNumber", async (req, res) => {
      try {
        const { flightNumber } = req.params;
        
        if (!flightNumber || flightNumber.trim() === '') {
          return res.status(400).json({ 
            message: 'Flight number is required',
            flight: null
          });
        }
        
        try {
          console.log(`Looking up flight details for flight: ${flightNumber}`);
          const flight = await flightService.getFlightByNumber(flightNumber);

          if (!flight) {
            return res.status(404).json({ 
              message: 'Flight not found or no data available for this flight',
              flight: null
            });
          }

          res.json(flight);
        } catch (apiError) {
          console.error('Flight API lookup error:', apiError);
          return res.status(503).json({
            message: 'Unable to fetch flight details at this time. Please try again later.',
            error: process.env.NODE_ENV === 'development' ? apiError instanceof Error ? apiError.message : 'Unknown error' : undefined,
            flight: null
          });
        }
      } catch (error) {
        console.error('Flight lookup error:', error);
        res.status(500).json({
          message: error instanceof Error ? error.message : 'Failed to get flight details',
          flight: null
        });
      }
    });

    app.post("/api/log", (req, res) => {
      try {
        // Log client-side errors to server console
        console.error('Client-side error:', req.body);
        res.status(200).json({ success: true });
      } catch (error) {
        console.error('Error logging client error:', error);
        res.status(500).json({ success: false });
      }
    });

    app.get("/api/rides/history", async (req, res) => {
      try {
        if (!req.isAuthenticated()) {
          return res.status(401).json({ message: 'Unauthorized' });
        }

        const history = await db.query.rideHistory.findMany({
          where: eq(rideHistory.userId, (req.user).id),
          orderBy: (rideHistory, { desc }) => [desc(rideHistory.createdAt)]
        });

        res.json(history);
      } catch (error) {
        console.error('Failed to fetch ride history:', error);
        res.status(500).json({ message: 'Failed to fetch ride history' });
      }
    });

    app.get("/api/rides/:rideId/tracking", async (req, res) => {
      try {
        if (!req.isAuthenticated()) {
          return res.status(401).json({ message: 'Unauthorized' });
        }

        const { rideId } = req.params;

        // Get ride history to verify ownership
        const ride = await db.query.rideHistory.findFirst({
          where: eq(rideHistory.rideId, rideId)
        });

        if (!ride) {
          return res.status(404).json({ message: 'Ride not found' });
        }

        if (ride.userId !== (req.user as User).id) {
          return res.status(403).json({ message: 'Unauthorized access to ride tracking' });
        }

        const tracking = await db.query.rideTracking.findFirst({
          where: eq(rideTracking.rideId, rideId)
        });

        res.json(tracking || { message: 'No tracking information available' });
      } catch (error) {
        console.error('Failed to fetch ride tracking:', error);
        res.status(500).json({ message: 'Failed to fetch ride tracking' });
      }
    });

    function gracefulShutdown() {
      console.log('Starting graceful shutdown...');
      httpServer.close(() => {
        console.log('HTTP server closed');
        process.exit(0);
      });
    }

    process.on('SIGTERM', gracefulShutdown);
    process.on('SIGINT', gracefulShutdown);

    app.post("/api/ai/analyze-preferences", async (req, res) => {
      try {
        if (!req.isAuthenticated()) {
          return res.status(401).json({ message: 'Unauthorized' });
        }

        const { currentPreferences, userProfile } = req.body;
        const user = req.user as User;

        console.log('AI preferences analysis request:', {
          userId: user.id,
          hasPreferences: !!currentPreferences,
          hasProfile: !!userProfile
        });

        // Check if Anthropic API is available
        if (!process.env.ANTHROPIC_API_KEY) {
          console.log('Anthropic API key not configured, using fallback analysis');
          const fallbackAnalysis = await anthropicService.createFallbackTravelSuggestions(
            currentPreferences || {},
            {
              username: user.username,
              displayName: user.display_name || userProfile?.displayName
            }
          );
          return res.json({
            ...fallbackAnalysis,
            note: 'AI service temporarily unavailable - showing basic recommendations based on your preferences'
          });
        }

        const analysis = await anthropicService.generateTravelSuggestions(
          currentPreferences || {},
          {
            username: user.username,
            displayName: user.display_name || userProfile?.displayName
          }
        );

        res.json(analysis);
      } catch (error) {
        console.error('AI preferences analysis error:', error);
        
        // Provide graceful fallback instead of error
        try {
          const fallbackAnalysis = await anthropicService.createFallbackTravelSuggestions(
            req.body.currentPreferences || {},
            {
              username: (req.user as User).username,
              displayName: (req.user as User).display_name || req.body.userProfile?.displayName
            }
          );
          res.json({
            ...fallbackAnalysis,
            note: 'AI service temporarily unavailable - showing basic recommendations based on your preferences'
          });
        } catch (fallbackError) {
          console.error('Fallback analysis also failed:', fallbackError);
          res.status(500).json({
            message: 'Unable to analyze preferences at this time. Please try again later.'
          });
        }
      }
    });

    // Enhanced trip planning endpoint with timeout handling
    app.post("/api/ai/generate-trip-plan", async (req, res) => {
      try {
        if (!req.isAuthenticated()) {
          return res.status(401).json({ message: 'Unauthorized' });
        }

        const { 
          destination, 
          duration, 
          startDate, 
          travelerCount, 
          preferences, 
          customInputs,
          appliedRecommendations 
        } = req.body;
        const user = req.user as User;

        console.log('AI trip plan generation request:', {
          userId: user.id,
          destination,
          duration,
          startDate,
          travelerCount,
          hasPreferences: !!preferences,
          hasCustomInputs: !!customInputs,
          appliedRecommendationsCount: appliedRecommendations?.length || 0
        });

        // Validate required parameters
        if (!destination || !duration || !startDate || !travelerCount) {
          return res.status(400).json({ 
            message: 'Missing required parameters: destination, duration, startDate, and travelerCount are required' 
          });
        }

        // Validate parameters
        if (duration < 1 || duration > 30) {
          return res.status(400).json({ 
            message: 'Duration must be between 1 and 30 days' 
          });
        }

        if (travelerCount < 1 || travelerCount > 20) {
          return res.status(400).json({ 
            message: 'Traveler count must be between 1 and 20' 
          });
        }

        // Validate date format
        const dateRegex = /^\d{4}-\d{2}-\d{2}$/;
        if (!dateRegex.test(startDate)) {
          return res.status(400).json({ 
            message: 'Start date must be in YYYY-MM-DD format' 
          });
        }

        // Check if Anthropic API is available
        if (!process.env.ANTHROPIC_API_KEY) {
          return res.status(503).json({ 
            message: 'AI service not available. Please configure Anthropic API key.' 
          });
        }

        // Get user preferences if not provided
        const userPreferences = preferences || user.preferences || {};
        
        // Set a 30-second timeout for the AI generation to match frontend expectation
        const timeoutPromise = new Promise((_, reject) => {
          setTimeout(() => reject(new Error('Trip plan generation timed out. Please try with fewer days or simpler preferences.')), 30000);
        });

        const tripPlanPromise = anthropicService.generateComprehensiveTripPlan(
          destination,
          parseInt(duration),
          startDate,
          parseInt(travelerCount),
          userPreferences,
          {
            username: user.username,
            displayName: user.display_name
          },
          {
            ...customInputs,
            appliedRecommendations: appliedRecommendations || []
          }
        );

        try {
          const tripPlan = await Promise.race([tripPlanPromise, timeoutPromise]);

          console.log('Generated trip plan:', {
            tripId: tripPlan.tripId,
            destination: tripPlan.destination,
            duration: tripPlan.duration,
            itineraryDays: tripPlan.itinerary.length
          });

          res.json(tripPlan);
        } catch (timeoutError) {
          console.log('Trip plan generation timed out, returning fallback plan');
          
          // Add a small delay to match user expectations for processing time
          // This prevents the jarring instant response when APIs fail immediately
          await new Promise(resolve => setTimeout(resolve, 2000));
          
          // Generate a proper fallback TripPlan that matches the schema
          const durationNum = parseInt(duration);
          const startDateObj = new Date(startDate);
          const endDate = new Date(startDateObj.getTime() + (durationNum - 1) * 24 * 60 * 60 * 1000).toISOString().split('T')[0];
          
          // Create days array with basic activities matching TripPlan schema
          const days = [];
          for (let i = 0; i < durationNum; i++) {
            const dayDate = new Date(startDateObj.getTime() + i * 24 * 60 * 60 * 1000);
            days.push({
              day: i + 1,
              date: dayDate.toISOString().split('T')[0],
              activities: [
                {
                  id: `fallback-activity-${i}-1`,
                  title: `Top Tourist Attraction in ${destination}`,
                  attractionName: `Top Tourist Attraction in ${destination}`,
                  type: 'sightseeing',
                  startTime: '9:00 AM',
                  endTime: '12:00 PM',
                  location: destination,
                  description: `Discover the highlights of ${destination}`,
                  cost: 0
                },
                {
                  id: `fallback-activity-${i}-2`,
                  title: `Popular Restaurant in ${destination}`,
                  attractionName: `Popular Restaurant in ${destination}`,
                  type: 'dining',
                  startTime: '1:00 PM',
                  endTime: '3:00 PM',
                  location: destination,
                  description: 'Enjoy local cuisine and culture',
                  cost: 50
                },
                {
                  id: `fallback-activity-${i}-3`,
                  title: `Local Market in ${destination}`,
                  attractionName: `Local Market in ${destination}`,
                  type: 'shopping',
                  startTime: '4:00 PM',
                  endTime: '6:00 PM',
                  location: destination,
                  description: 'Explore local markets and shops',
                  cost: 25
                }
              ]
            });
          }
          
          const fallbackPlan = {
            destination: destination,
            startDate: startDate,
            endDate: endDate,
            days: days,
            totalEstimatedCost: durationNum * 150,
            notes: ['This is a basic trip plan. For more detailed recommendations, please try again.'],
            currencyCode: 'USD'
          };

          // Enrich the fallback plan with hybrid place data sources
          try {
            console.log('Enriching timeout fallback plan with hybrid place data sources...');
            
            // Import the hybrid place service and enrichment function
            const { hybridPlaceService } = await import('./services/hybridPlaceService');
            const { enrichTripPlanWithHybridPlaces } = await import('./routes/ai-trip-planner');
            
            // Create default preferences for timeout fallback
            const timeoutFallbackPreferences = {
              interests: [],
              pace: 'moderate',
              type: 'leisure'
            };
            
            // Use the hybrid enrichment function
            await enrichTripPlanWithHybridPlaces(fallbackPlan, destination, timeoutFallbackPreferences);
            
            console.log('Successfully enriched timeout fallback plan with hybrid place data');
          } catch (enrichmentError) {
            console.log('Hybrid place enrichment failed for timeout fallback plan:', enrichmentError);
            // Continue with the basic plan even if enrichment fails
          }

          res.json({ plan: fallbackPlan });
        }
      } catch (error) {
        console.error('AI trip plan generation error:', error);
        res.status(500).json({
          message: error instanceof Error ? error.message : 'Failed to generate trip plan'
        });
      }
    });

    // Trip plan customization endpoint
    app.post("/api/ai/customize-trip-plan", async (req, res) => {
      try {
        if (!req.isAuthenticated()) {
          return res.status(401).json({ message: 'Unauthorized' });
        }

        const { 
          tripId, 
          customizations, 
          originalPlan 
        } = req.body;
        const user = req.user as User;

        console.log('AI trip plan customization request:', {
          userId: user.id,
          tripId,
          hasCustomizations: !!customizations,
          hasOriginalPlan: !!originalPlan
        });

        // Validate required parameters
        if (!tripId || !customizations || !originalPlan) {
          return res.status(400).json({ 
            message: 'Missing required parameters: tripId, customizations, and originalPlan are required' 
          });
        }

        // Check if Anthropic API is available
        if (!process.env.ANTHROPIC_API_KEY) {
          return res.status(503).json({ 
            message: 'AI service not available. Please configure Anthropic API key.' 
          });
        }

        // Generate customized trip plan
        const customizedPlan = await anthropicService.generateComprehensiveTripPlan(
          originalPlan.destination,
          originalPlan.duration,
          originalPlan.startDate,
          originalPlan.travelerCount,
          user.preferences || {},
          {
            username: user.username,
            displayName: user.display_name
          },
          {
            ...customizations,
            originalPlan: originalPlan,
            customizationRequest: true
          }
        );

        // Update trip ID to maintain consistency
        customizedPlan.tripId = tripId;

        console.log('Generated customized trip plan:', {
          tripId: customizedPlan.tripId,
          destination: customizedPlan.destination,
          customizationCount: Object.keys(customizations).length
        });

        res.json(customizedPlan);
      } catch (error) {
        console.error('AI trip plan customization error:', error);
        res.status(500).json({
          message: error instanceof Error ? error.message : 'Failed to customize trip plan'
        });
      }
    });

    app.post("/api/ai/safety-recommendations", async (req, res) => {
      try {
        const { location, preferences, weather } = req.body;

        if (!location) {
          return res.status(400).json({ message: 'Location is required' });
        }

        console.log('Safety recommendations request:', {
          location,
          hasPreferences: !!preferences,
          hasWeather: !!weather
        });

        const recommendations = await aiService.generateSafetyRecommendations(
          location,
          preferences,
          weather
        );

        res.json(recommendations);
      } catch (error) {
        console.error('Safety recommendations error:', error);
        res.status(500).json({
          message: error instanceof Error ? error.message : 'Failed to generate safety recommendations'
        });
      }
    });

    // AI Trip Plan Recommendations endpoint
    app.post("/api/ai/trip-recommendations", async (req, res) => {
      try {
        if (!req.isAuthenticated()) {
          return res.status(401).json({ message: 'Unauthorized' });
        }

        const { tripPlan, userPreferences, weather } = req.body;

        // Validate required fields
        if (!tripPlan) {
          return res.status(400).json({ message: 'Trip plan is required' });
        }

        console.log('Trip recommendations request:', {
          destination: tripPlan.destination,
          duration: tripPlan.duration,
          hasUserPreferences: !!userPreferences,
          hasWeather: !!weather
        });

        // Generate AI recommendations for the trip plan
        const recommendations = await anthropicService.generateTripPlanRecommendations(
          tripPlan,
          userPreferences,
          weather
        );

        res.json({
          success: true,
          recommendations,
          generatedAt: new Date().toISOString(),
          totalRecommendations: recommendations.length
        });

      } catch (error) {
        console.error('Trip recommendations error:', error);
        const errorMessage = error instanceof Error ? error.message : 'Unknown error';
        res.status(500).json({ 
          message: 'Failed to generate trip recommendations',
          error: errorMessage
        });
      }
    });

    // AI Packing Recommendations endpoint
    app.post("/api/ai/packing-recommendations", async (req, res) => {
      try {
        if (!req.isAuthenticated()) {
          return res.status(401).json({ message: 'Unauthorized' });
        }

        const { destination, duration, season, activities, weatherForecast } = req.body;

        if (!destination || !duration) {
          return res.status(400).json({ message: 'Destination and duration are required' });
        }

        console.log('Packing recommendations request:', {
          userId: (req.user as User)?.id,
          destination,
          duration,
          season,
          hasActivities: !!activities,
          hasWeather: !!weatherForecast
        });

        const recommendations = await aiService.generatePackingRecommendations({
          destination,
          duration,
          season,
          activities: activities || [],
          weatherForecast
        });

        res.json(recommendations);
      } catch (error) {
        console.error('Packing recommendations error:', error);
        res.status(500).json({
          message: error instanceof Error ? error.message : 'Failed to generate packing recommendations'
        });
      }
    });

    // AI Local Experiences endpoint
    app.post("/api/ai/local-experiences", async (req, res) => {
      try {
        if (!req.isAuthenticated()) {
          return res.status(401).json({ message: 'Unauthorized' });
        }

        const { location } = req.body;

        if (!location) {
          return res.status(400).json({ message: 'Location is required' });
        }

        console.log('Local experiences request:', {
          userId: (req.user as User)?.id,
          location
        });

        const experiences = await aiService.generateLocalExperiences(location, req.user as User);

        res.json(experiences);
      } catch (error) {
        console.error('Local experiences error:', error);
        res.status(500).json({
          message: error instanceof Error ? error.message : 'Failed to generate local experiences'
        });
      }
    });

    // AI Business Trip Planning endpoint
    app.post("/api/ai/business-trip-plan", async (req, res) => {
      try {
        if (!req.isAuthenticated()) {
          return res.status(401).json({ message: 'Unauthorized' });
        }

        const { destination, duration, startDate, budget, businessPurpose, meetingTypes } = req.body;

        if (!destination || !duration || !businessPurpose) {
          return res.status(400).json({ 
            message: 'Destination, duration, and business purpose are required' 
          });
        }

        console.log('Business trip plan request:', {
          userId: (req.user as User)?.id,
          destination,
          duration,
          businessPurpose,
          hasBudget: !!budget
        });

        const businessPlan = await aiService.generateBusinessTripPlan({
          destination,
          duration,
          startDate,
          budget,
          businessPurpose,
          meetingTypes: meetingTypes || [],
          user: req.user as User
        });

        res.json(businessPlan);
      } catch (error) {
        console.error('Business trip plan error:', error);
        res.status(500).json({
          message: error instanceof Error ? error.message : 'Failed to generate business trip plan'
        });
      }
    });

    app.post("/api/validate-emergency-numbers", async (req, res) => {
      try {
        const { countryCode, numbers } = req.body;

        if (!countryCode) {
          return res.status(400).json({ message: 'Country code is required' });
        }

        console.log('Emergency number validation request:', {
          countryCode,
          hasNumbers: !!numbers
        });

        // Remove authentication check to allow pre-login access
        const results = await emergencyValidationService.validateAllEmergencyNumbers(countryCode);

        res.json(results);
      } catch (error) {
        console.error('Emergency number validation error:', error);
        res.status(500).json({
          message: error instanceof Error ? error.message : 'Failed to validate emergency numbers'
        });
      }
    });

    app.post("/api/validate-emergency-number", async (req, res) => {
      try {
        const { number, type, countryCode } = req.body;

        if (!number || !type || !countryCode) {
          return res.status(400).json({
            message: 'Number, type, and country code are required'
          });
        }

        console.log('Single emergency number validation request:', {
          type,
          countryCode
        });

        // Remove authentication check to allow pre-login access
        const result = await emergencyValidationService.validateEmergencyNumber(
          number,
          type,
          countryCode
        );

        res.json(result);
      } catch (error) {
        console.error('Emergency number validation error:', error);
        res.status(500).json({
          message: error instanceof Error ? error.message : 'Failed to validate emergency number'
        });
      }
    });

    app.post("/api/games/treasure-hunt/start", async (req, res) => {
      try {
        const { currentLocation } = req.body;

        if (!currentLocation) {
          return res.status(400).json({ message: 'Current location is required' });
        }

        const clue = await treasureHuntService.startGame(currentLocation);
        res.json({ clue });
      } catch (error) {
        console.error('Treasure hunt start error:', error);
        res.status(500).json({
          message: error instanceof Error ? error.message : 'Failed to start treasure hunt'
        });
      }
    });

    app.post("/api/games/treasure-hunt/next-clue", async (req, res) => {
      try {
        const { currentClueId } = req.body;

        if (!currentClueId) {
          return res.status(400).json({ message: 'Current clue ID is required' });
        }

        const result = await treasureHuntService.getNextClue(currentClueId);
        res.json(result);
      } catch (error) {
        console.error('Next clue error:', error);
        res.status(500).json({
          message: error instanceof Error ? error.message : 'Failed to get next clue'
        });
      }
    });

    console.log('API routes registered');

    // Add this endpoint after existing chat-related endpoints
    app.post("/api/chat-recommendations", async (req, res) => {
      try {
        if (!req.isAuthenticated()) {
          return res.status(401).json({ message: 'Unauthorized' });
        }

        const { location } = req.body;

        if (!location || !location.latitude || !location.longitude) {
          return res.status(400).json({ message: 'Location coordinates are required' });
        }

        console.log('Chat recommendations request:', {
          userId: (req.user as User)?.id,
          location
        });

        const recommendations = await aiService.getChatRecommendations(
          location,
          (req.user as User)?.preferences
        );

        res.json(recommendations);
      } catch (error) {
        console.error('Chat recommendations error:', error);
        res.status(500).json({
          message: error instanceof Error ? error.message : 'Failed to get chat recommendations'
        });
      }
    });

    // Set up WebSocket connection handling


    // API diagnostic endpoint to check all external services
    app.get("/api/diagnostics", async (req, res) => {
      try {
        console.log('Running API diagnostics...');
        const results = await diagnosticService.testAllConnections();
        res.json(results);
      } catch (error) {
        console.error('API diagnostics error:', error);
        res.status(500).json({
          message: 'Failed to run API diagnostics',
          error: error instanceof Error ? error.message : 'Unknown error'
        });
      }
    });

    // Detailed API endpoint for a specific service
    app.get("/api/diagnostics/:service", async (req, res) => {
      try {
        const { service } = req.params;
        
        if (!service) {
          return res.status(400).json({ message: 'Service name is required' });
        }
        
        console.log(`Running diagnostics for service: ${service}`);
        const results = await diagnosticService.testAllConnections();
        
        if (service in results) {
          res.json({ 
            [service]: results[service],
            environment: results.environment
          });
        } else {
          res.status(404).json({ message: 'Service not found' });
        }
      } catch (error) {
        console.error(`API diagnostics error for service ${req.params.service}:`, error);
        res.status(500).json({
          message: 'Failed to run API diagnostics',
          error: error instanceof Error ? error.message : 'Unknown error'
        });
      }
    });

app.post("/api/preferences", async (req: any, res: any) => {
  try {
    const {
      preferredClass,
      budget,
      cuisinePreferences,
      travelStyle,
      favoriteDestinations,
      accommodationPreferences,
      interests,
      transportPreferences,
      climatePreference,
      tripDurationPreference,
      userId,
    } = req.body;

    // Validate userId
    if (!userId || isNaN(userId) || userId <= 0) {
      return res.status(400).json({ message: "Valid userId is required" });
    }

    // Check if user exists
    const userExists = await db
      .select({ id: schema.users.id })
      .from(schema.users)
      .where(eq(schema.users.id, Number(userId)))
      .limit(1);
    if (!userExists.length) {
      return res.status(400).json({ message: "User does not exist" });
    }

    // Validation (commented to match your code)
    /*
    if (budget && (isNaN(budget) || budget < 0)) {
      return res.status(400).json({ message: "Budget must be a positive number" });
    }
    if (preferredClass && !["economy", "premium_economy", "business", "first"].includes(preferredClass)) {
      return res.status(400).json({ message: "Invalid flight class" });
    }
    if (climatePreference && !["warm", "cold", "moderate", "tropical"].includes(climatePreference)) {
      return res.status(400).json({ message: "Invalid climate preference" });
    }
    if (tripDurationPreference && !["weekend", "week", "twoWeeks", "longTerm"].includes(tripDurationPreference)) {
      return res.status(400).json({ message: "Invalid trip duration" });
    }
    const arrayFields = {
      cuisinePreferences,
      travelStyle,
      favoriteDestinations,
      accommodationPreferences,
      interests,
      transportPreferences,
    };
    for (const [field, value] of Object.entries(arrayFields)) {
      if (value && (!Array.isArray(value) || value.some((item: any) => typeof item !== "string"))) {
        return res.status(400).json({ message: `${field} must be an array of strings` });
      }
    }
    */

    // Upsert preferences
    const query = db
      .insert(schema.userPreferences)
      .values({
        user_id: Number(userId),
        phone_number: null,
        preferred_class: preferredClass || null,
        budget: budget ? Number(budget) : null,
        cuisine_preferences: cuisinePreferences || null,
        travel_style: travelStyle || null,
        favorite_destinations: favoriteDestinations || null,
        accommodation_preferences: accommodationPreferences || null,
        interests: interests || null,
        transport_preferences: transportPreferences || null,
        climate_preference: climatePreference || null,
        trip_duration_preference: tripDurationPreference || null,
      })
      .onConflictDoUpdate({
        target: schema.userPreferences.user_id,
        set: {
          phone_number: null,
          preferred_class: preferredClass || null,
          budget: budget ? Number(budget) : null,
          cuisine_preferences: cuisinePreferences || null,
          travel_style: travelStyle || null,
          favorite_destinations: favoriteDestinations || null,
          accommodation_preferences: accommodationPreferences || null,
          interests: interests || null,
          transport_preferences: transportPreferences || null,
          climate_preference: climatePreference || null,
          trip_duration_preference: tripDurationPreference || null,
        },
      });

       // Log SQL query
    console.log("Generated SQL:", query.toSQL());

    // Execute query
    await query;

    res.status(200).json({ message: "Preferences saved successfully" });
  } catch (error) {
    console.error("Error saving preferences:", error);
    res.status(500).json({ message: "Failed to save preferences" });
  }
});



app.get("/api/list/airports", async (req, res) => {

  console.log("=== calling airports api ====");
  try {
    // Query the airports table
    const allAirports = await db.select().from(airports).execute();

    // console.log("=== airports data ===", allAirports);
    
    // Return the results as JSON
    res.status(200).json(allAirports);

  } catch (error) {
    console.error("Error fetching airports:", error);
    res.status(500).json({ error: "Internal server error" });
  }
});

// GET /api/preferences
app.get("/api/preferences", async (req: any, res: any) => {
  try {
    // Security: Use authenticated user instead of client-provided userId
    if (!req.user) {
      return res.status(401).json({ message: "Authentication required" });
    }

    const userId = req.user.id;

    // Fetch preferences for authenticated user
    const preferences = await db
      .select({
        preferredClass: schema.userPreferences.preferred_class,
        budget: schema.userPreferences.budget,
        cuisinePreferences: schema.userPreferences.cuisine_preferences,
        travelStyle: schema.userPreferences.travel_style,
        favoriteDestinations: schema.userPreferences.favorite_destinations,
        accommodationPreferences: schema.userPreferences.accommodation_preferences,
        interests: schema.userPreferences.interests,
        transportPreferences: schema.userPreferences.transport_preferences,
        climatePreference: schema.userPreferences.climate_preference,
        tripDurationPreference: schema.userPreferences.trip_duration_preference,
      })
      .from(schema.userPreferences)
      .where(eq(schema.userPreferences.user_id, userId))
      .limit(1);

    console.log("Fetched preferences for user", userId, ":", preferences);

    // Return preferences or defaults for trip inspiration compatibility  
    if (preferences.length) {
      return res.status(200).json(preferences[0]);
    } else {
      // Return default preferences that trip inspiration expects
      return res.status(200).json({
        budget: 1000,
        travelStyle: 'comfort',
        interests: ['culture', 'food'],
        preferredClass: 'economy',
        climatePreference: 'temperate',
        tripDurationPreference: '1-week'
      });
    }
  } catch (error) {
    console.error("Error fetching preferences:", error);
    res.status(500).json({ message: "Failed to fetch preferences" });
  }
});


    // Add user preferences endpoints that the frontend expects
    // POST /api/user/preferences - Save user preferences
    app.post("/api/user/preferences", async (req: any, res: any) => {
      try {
        if (!req.user) {
          return res.status(401).json({ error: 'Authentication required' });
        }

        const { preferences } = req.body;
        if (!preferences) {
          return res.status(400).json({ error: 'Preferences data is required' });
        }

        // Update user preferences in database
        await storage.updateUser(req.user.id, { preferences: preferences });

        res.status(200).json({ 
          success: true,
          message: "Preferences saved successfully" 
        });
      } catch (error) {
        console.error("Error saving user preferences:", error);
        res.status(500).json({ 
          error: "Failed to save preferences",
          message: error.message || "Internal server error"
        });
      }
    });

    // GET /api/user/preferences - Get user preferences 
    app.get("/api/user/preferences", async (req: any, res: any) => {
      try {
        if (!req.user) {
          return res.status(401).json({ error: 'Authentication required' });
        }

        const user = await storage.getUser(req.user.id);
        
        if (!user) {
          return res.status(404).json({ error: 'User not found' });
        }

        // Return user preferences in expected format
        res.status(200).json({ preferences: user.preferences || {} });
      } catch (error) {
        console.error("Error fetching user preferences:", error);
        res.status(500).json({ 
          error: "Failed to fetch preferences",
          message: error.message || "Internal server error"
        });
      }
    });

    // GET /api/user/profile - Get user profile data (name, age, gender)
    app.get("/api/user/profile", async (req: any, res: any) => {
      try {
        if (!req.user) {
          return res.status(401).json({ error: 'Authentication required' });
        }

        const user = await storage.getUser(req.user.id);
        
        if (!user) {
          return res.status(404).json({ error: 'User not found' });
        }

        // Return user profile data
        res.status(200).json({
          name: user.name || '',
          age: user.age || null,
          gender: user.gender || ''
        });
      } catch (error) {
        console.error("Error fetching user profile:", error);
        res.status(500).json({ 
          error: "Failed to fetch profile",
          message: error.message || "Internal server error"
        });
      }
    });

    // POST /api/user/profile - Save user profile data (name, age, gender)
    app.post("/api/user/profile", async (req: any, res: any) => {
      try {
        if (!req.user) {
          return res.status(401).json({ error: 'Authentication required' });
        }

        const { name, age, gender } = req.body;

        // Validate age if provided
        if (age !== null && age !== undefined && (age < 1 || age > 120)) {
          return res.status(400).json({ error: 'Age must be between 1 and 120' });
        }

        // Validate gender if provided
        const validGenders = ['male', 'female', 'non-binary', 'prefer-not-to-say', 'other'];
        if (gender && !validGenders.includes(gender)) {
          return res.status(400).json({ error: 'Invalid gender value' });
        }

        // Update user profile in database
        const updateData: any = {};
        if (name !== undefined) updateData.name = name;
        if (age !== undefined) updateData.age = age;
        if (gender !== undefined) updateData.gender = gender;

        await storage.updateUser(req.user.id, updateData);

        res.status(200).json({ 
          success: true,
          message: "Profile saved successfully" 
        });
      } catch (error) {
        console.error("Error saving user profile:", error);
        res.status(500).json({ 
          error: "Failed to save profile",
          message: error.message || "Internal server error"
        });
      }
    });

    // Register trip inspiration routes
    registerTripInspirationRoutes(app);
    
    // Mount AI Trip Planner routes
    app.use('/api/ai-trip-planner', aiTripPlannerRoutes);
    console.log('AI Trip Planner routes mounted successfully');

    // Mount AI Orchestrator routes
    app.use('/api/ai', aiOrchestratorRoutes);
    console.log('AI Orchestrator routes mounted successfully');
    
    // Mount notification routes
    app.use('/api/notifications', notificationRoutes);
    console.log('Notification routes mounted successfully');
    
    console.log('Trip inspiration routes registered successfully');

    return httpServer;
  }