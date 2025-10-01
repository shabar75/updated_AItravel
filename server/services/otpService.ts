import { scrypt, randomBytes, randomInt } from "crypto";
import { promisify } from "util";
import axios from 'axios';
import { storage } from '../storage';
import twilio from 'twilio';
import nodemailer from 'nodemailer';


const scryptAsync = promisify(scrypt);

// Production OTP configuration with security controls
const OTP_CONFIG = {
  ONSCREEN_ENABLED: process.env.OTP_ONSCREEN_ENABLED === 'true',
  ONSCREEN_SCOPE: process.env.OTP_ONSCREEN_SCOPE || 'signup',
  EXPIRY_MINUTES: process.env.NODE_ENV === 'production' && process.env.OTP_ONSCREEN_ENABLED === 'true' ? 2 : 10,
  MAX_ATTEMPTS_PER_RECIPIENT: 5,
  MAX_SENDS_PER_HOUR: 3
};

// Rate limiting storage (in-memory for now - in production should use Redis)
const rateLimitStorage = new Map<string, { attempts: number; lastReset: number; sends: number }>();

// Session-bound OTP storage for security
const sessionOtpStorage = new Map<string, {
  otp: string;
  recipient: string;
  expiresAt: Date;
  sessionId: string;
  scope: string;
  attempts: number;
}>();

// Check required environment variables
const REQUIRED_ENV_VARS = [
  'GETOTP_API_KEY'
];

function validateEnvVars() {
  // Check if GetOTP API is configured
  if (!process.env.GETOTP_API_KEY) {
    console.warn('GetOTP API key missing - OTP features will be disabled');
    return false;
  }

  return true;
}

function checkRateLimit(identifier: string, type: 'send' | 'verify'): boolean {
  const now = Date.now();
  const hour = 60 * 60 * 1000;
  
  if (!rateLimitStorage.has(identifier)) {
    rateLimitStorage.set(identifier, { attempts: 0, lastReset: now, sends: 0 });
  }
  
  const limits = rateLimitStorage.get(identifier)!;
  
  // Reset counters if an hour has passed
  if (now - limits.lastReset > hour) {
    limits.attempts = 0;
    limits.sends = 0;
    limits.lastReset = now;
  }
  
  if (type === 'send') {
    return limits.sends < OTP_CONFIG.MAX_SENDS_PER_HOUR;
  } else {
    return limits.attempts < OTP_CONFIG.MAX_ATTEMPTS_PER_RECIPIENT;
  }
}

function incrementRateLimit(identifier: string, type: 'send' | 'verify'): void {
  const limits = rateLimitStorage.get(identifier);
  if (limits) {
    if (type === 'send') {
      limits.sends++;
    } else {
      limits.attempts++;
    }
  }
}

function getSessionOtpKey(sessionId: string, recipient: string): string {
  return `${sessionId}:${recipient}`;
}

function storeSessionOtp(sessionId: string, recipient: string, otp: string, expiresAt: Date, scope: string = 'signup'): void {
  const key = getSessionOtpKey(sessionId, recipient);
  sessionOtpStorage.set(key, {
    otp,
    recipient,
    expiresAt,
    sessionId,
    scope,
    attempts: 0
  });
  
  // Clean up expired entries periodically
  setTimeout(() => {
    const entry = sessionOtpStorage.get(key);
    if (entry && entry.expiresAt < new Date()) {
      sessionOtpStorage.delete(key);
    }
  }, OTP_CONFIG.EXPIRY_MINUTES * 60 * 1000 + 60000); // Extra minute buffer
}

function verifySessionOtp(sessionId: string, recipient: string, otp: string, scope?: string): { valid: boolean; reason?: string } {
  const key = getSessionOtpKey(sessionId, recipient);
  const entry = sessionOtpStorage.get(key);
  
  if (!entry) {
    return { valid: false, reason: 'No OTP found for this session' };
  }
  
  // Enforce scope validation when configured
  if (OTP_CONFIG.ONSCREEN_SCOPE && scope && entry.scope !== scope) {
    return { valid: false, reason: 'OTP scope mismatch' };
  }
  
  if (entry.expiresAt < new Date()) {
    sessionOtpStorage.delete(key);
    return { valid: false, reason: 'OTP has expired' };
  }
  
  entry.attempts++;
  if (entry.attempts > OTP_CONFIG.MAX_ATTEMPTS_PER_RECIPIENT) {
    sessionOtpStorage.delete(key);
    return { valid: false, reason: 'Too many verification attempts' };
  }
  
  if (entry.otp !== otp) {
    return { valid: false, reason: 'Invalid OTP code' };
  }
  
  // OTP is valid - clean up and return success
  sessionOtpStorage.delete(key);
  return { valid: true };
}
 
 // Initialize Twilio client with your credentials
const twilioClient = twilio(
    process.env.TWILIO_ACCOUNT_SID,
    process.env.TWILIO_AUTH_TOKEN
);

// Validate GetOTP API configuration
const isGetOTPConfigured = validateEnvVars();
if (isGetOTPConfigured) {
  console.log('GetOTP API configuration validated successfully');
} else {
  console.log('GetOTP API not configured properly.');
}

// Regex for email validation
const EMAIL_REGEX = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;

export class OTPService {
  private emailTransporter: nodemailer.Transporter;

  constructor() {
    // Initialize email transporter for production
    this.emailTransporter = nodemailer.createTransport({
      service: 'gmail',
      auth: {
        user: process.env.EMAIL_USER,
        pass: process.env.EMAIL_PASS
      }
    });
  }
  private generateOTP(): string {
    return randomInt(100000, 999999).toString();
  }

  private getExpiryTime(): Date {
    const date = new Date();
    date.setMinutes(date.getMinutes() + OTP_CONFIG.EXPIRY_MINUTES);
    return date;
  }

  private shouldUseOnscreenOTP(): boolean {
    const isProduction = process.env.NODE_ENV === 'production';
    const hasExternalCredentials = process.env.TWILIO_ACCOUNT_SID && process.env.EMAIL_USER;
    
    // Use on-screen OTP if:
    // 1. In development mode, OR
    // 2. In production with on-screen enabled AND missing external credentials
    return !isProduction || (OTP_CONFIG.ONSCREEN_ENABLED && !hasExternalCredentials);
  }

  private validatePhoneNumber(phoneNumber: string): string {
    // Remove any non-digit characters except +
    const cleaned = phoneNumber.replace(/[^\d+]/g, '');

    // Check basic E.164 format
    if (!cleaned.startsWith('+')) {
      throw new Error('Phone number must start with + and include country code (e.g., +1234567890)');
    }

    if (cleaned.length < 10 || cleaned.length > 15) {
      throw new Error('Invalid phone number length. Must be between 10 and 15 digits including country code.');
    }

    return cleaned;
  }

  private validateEmail(email: string): string {
    if (!EMAIL_REGEX.test(email)) {
      throw new Error('Invalid email format');
    }
    return email.toLowerCase().trim();
  }

  private isEmail(recipient: string): boolean {
    return EMAIL_REGEX.test(recipient);
  }

  // async sendOTP(recipient: string): Promise<{ success: boolean; message?: string }> {
  //   try {
  //     console.log('Attempting to send OTP to:', recipient);
      
  //     let formattedRecipient: string;
  //     let channel: 'email' | 'sms';
      
  //     // Determine if recipient is email or phone
  //     if (this.isEmail(recipient)) {
  //       formattedRecipient = this.validateEmail(recipient);
  //       channel = 'email';
  //     } else {
  //       formattedRecipient = this.validatePhoneNumber(recipient);
  //       channel = 'sms';
  //     }

  //     // Generate and store OTP
  //     const otp = this.generateOTP();
  //     const expiryTime = this.getExpiryTime();

  //     // Test mode for development
  //     const isTestMode = true; // Always use test mode for easier debugging
  //     if (isTestMode) {
  //       console.log('=========================================');
  //       console.log('DEVELOPMENT MODE: REAL MESSAGE NOT SENT');
  //       console.log(`Recipient: ${formattedRecipient}`);
  //       console.log(`Channel: ${channel}`);
  //       console.log(`TEST OTP CODE: ${otp}`);
  //       console.log('Use this code for verification');
  //       console.log('=========================================');
        
  //       if (channel === 'email') {
  //         await storage.updateUserEmailOTP(formattedRecipient, otp, expiryTime);
  //       } else {
  //         await storage.updateUserOTP(formattedRecipient, otp, expiryTime);
  //       }
        
  //       // Log clearly visible test code to console
  //       console.log('\x1b[33m%s\x1b[0m', `📱 TEST VERIFICATION CODE: ${otp} 📱`);
  //       console.log('\x1b[33m%s\x1b[0m', `Recipients: ${formattedRecipient} via ${channel}`);
        
  //       return { 
  //         success: true, 
  //         message: 'Test mode active: Check server logs for OTP code. Code is: ' + otp
  //       };
  //     }

  //     // Update user OTP in storage first
  //     if (channel === 'email') {
  //       await storage.updateUserEmailOTP(formattedRecipient, otp, expiryTime);
  //     } else {
  //       await storage.updateUserOTP(formattedRecipient, otp, expiryTime);
  //     }

  //     // Then attempt to send OTP via GetOTP API
  //     if (isGetOTPConfigured) {
  //       try {
  //         const getOtpApiUrl = 'https://api.getotp.dev/v1/send';
  //         const response = await axios.post(getOtpApiUrl, {
  //           recipient: formattedRecipient,
  //           message: `Your AItravelGlobe verification code is: ${otp}. Valid for 10 minutes.`,
  //           channel: channel,
  //           template: 'verification',
  //           code: otp,  // Send OTP code separately if API supports structured data
  //           expires_in: 600  // 10 minutes in seconds
  //         }, {
  //           headers: {
  //             'Authorization': `Bearer ${process.env.GETOTP_API_KEY}`,
  //             'Content-Type': 'application/json'
  //           }
  //         });

  //         if (response.status === 200 || response.status === 201) {
  //           console.log(`OTP sent successfully via GetOTP API (${channel}):`, response.data);
  //           return { 
  //             success: true, 
  //             message: `Verification code sent successfully to your ${channel === 'email' ? 'email' : 'phone'}`
  //           };
  //         } else {
  //           throw new Error(`GetOTP API returned status ${response.status}: ${JSON.stringify(response.data)}`);
  //         }
  //       } catch (apiError: any) {
  //         console.error('GetOTP API error:', apiError.message);
  //         console.error('Response:', apiError.response?.data);
          
  //         // Rethrow for the outer catch block to handle
  //         throw apiError;
  //       }
  //     } else {
  //       console.warn('GetOTP API not configured. Skipping message.');
  //       return { 
  //         success: true, 
  //         message: `OTP stored successfully (${channel} service disabled)` 
  //       };
  //     }

  //   } catch (error: any) {
  //     console.error('Error in sendOTP:', error);

  //     // API specific error handling
  //     if (error.response) {
  //       // The request was made and the server responded with a status code outside the 2xx range
  //       console.error('GetOTP API error response:', error.response.data);
        
  //       if (error.response.status === 400) {
  //         return {
  //           success: false,
  //           message: 'Invalid recipient format. Please check and try again.'
  //         };
  //       } else if (error.response.status === 401 || error.response.status === 403) {
  //         return {
  //           success: false,
  //           message: 'Authentication error with verification service. Please contact support.'
  //         };
  //       } else if (error.response.status === 429) {
  //         return {
  //           success: false,
  //           message: 'Too many requests. Please try again later.'
  //         };
  //       }
  //     } else if (error.request) {
  //       // The request was made but no response was received
  //       console.error('GetOTP API no response received:', error.request);
  //       return {
  //         success: false,
  //         message: 'Unable to connect to verification service. Please try again later.'
  //       };
  //     }

  //     // Generic error message
  //     return {
  //       success: false,
  //       message: 'Failed to send verification code. Please try again later.'
  //     };
  //   }
  // }

 async sendOTP(email?: string, phone_number?: string, sessionId?: string): Promise<{ success: boolean; message?: string; channels?: string[]; isTestMode?: boolean; testOtp?: string; onscreen?: boolean; otp?: string }> {
    try {
      if (!email && !phone_number) {
        return {
          success: false,
          message: 'At least one of email or phone number is required'
        };
      }

      // Rate limiting will be handled per channel with consistent formatted identifiers
      
      const otp = this.generateOTP();
      const expiryTime = this.getExpiryTime();
      const channels: string[] = [];
      let useOnscreenOTP = this.shouldUseOnscreenOTP();
      
      // Enforce session requirement for on-screen OTP
      if (useOnscreenOTP && !sessionId) {
        return {
          success: false,
          message: 'Session required for secure verification. Please try again.'
        };
      }
      
      // Enforce scope restrictions for on-screen OTP
      if (useOnscreenOTP && OTP_CONFIG.ONSCREEN_SCOPE === 'signup') {
        // This should be called from signup context only
        // Additional scope validation can be added here
      }
      
      // Rate limiting will be handled per channel below with consistent formatting

      // Handle email OTP
      if (email) {
        const formattedEmail = this.validateEmail(email);
        channels.push('email');
        
        // Rate limiting with consistent formatted email
        const emailRateIdentifier = `email:${formattedEmail}`;
        if (!checkRateLimit(emailRateIdentifier, 'send')) {
          return {
            success: false,
            message: 'Too many verification attempts. Please try again later.'
          };
        }
        incrementRateLimit(emailRateIdentifier, 'send');

        if (useOnscreenOTP) {
          console.log('ON-SCREEN OTP MODE: EMAIL MESSAGE NOT SENT');
          console.log(`Recipient: ${formattedEmail}`);
          console.log(`Channel: email`);
          
          // Store session-bound OTP
          if (sessionId) {
            storeSessionOtp(sessionId, formattedEmail, otp, expiryTime, 'signup');
          }
        } else if (process.env.EMAIL_USER && process.env.EMAIL_PASS) {
          try {
            await this.emailTransporter.sendMail({
              from: process.env.EMAIL_USER,
              to: formattedEmail,
              subject: 'AItravelGlobe Verification Code',
              text: `Your AItravelGlobe verification code is: ${otp}. Valid for ${OTP_CONFIG.EXPIRY_MINUTES} minutes.`
            });
            console.log(`OTP sent successfully via email: ${formattedEmail}`);
          } catch (emailError) {
            console.error('Email sending failed:', emailError);
            // Fallback to on-screen if enabled and email fails
            if (OTP_CONFIG.ONSCREEN_ENABLED) {
              console.log('Falling back to on-screen OTP due to email failure');
              if (sessionId) {
                storeSessionOtp(sessionId, formattedEmail, otp, expiryTime, 'signup');
              }
              // Update response to indicate fallback to on-screen
              useOnscreenOTP = true;
            } else {
              throw emailError;
            }
          }
        } else {
          throw new Error('Email service not configured');
        }

        // Only store in database if NOT using on-screen OTP (session-bound security)
        if (!useOnscreenOTP) {
          await storage.updateUserEmailOTP(formattedEmail, otp, expiryTime);
        }
      }

      // Handle phone OTP
      if (phone_number) {
        const formattedPhone = this.validatePhoneNumber(phone_number);
        channels.push('sms');
        
        // Rate limiting with consistent formatted phone
        const phoneRateIdentifier = `phone:${formattedPhone}`;
        if (!checkRateLimit(phoneRateIdentifier, 'send')) {
          return {
            success: false,
            message: 'Too many verification attempts. Please try again later.'
          };
        }
        incrementRateLimit(phoneRateIdentifier, 'send');

        if (useOnscreenOTP) {
          console.log('ON-SCREEN OTP MODE: SMS MESSAGE NOT SENT');
          console.log(`Recipient: ${formattedPhone}`);
          console.log(`Channel: sms`);
          
          // Store session-bound OTP
          if (sessionId) {
            storeSessionOtp(sessionId, formattedPhone, otp, expiryTime, 'signup');
          }
        } else if (process.env.TWILIO_ACCOUNT_SID && process.env.TWILIO_AUTH_TOKEN && process.env.TWILIO_PHONE_NUMBER) {
          try {
            await twilioClient.messages.create({
              body: `Your AItravelGlobe verification code is: ${otp}. Valid for ${OTP_CONFIG.EXPIRY_MINUTES} minutes.`,
              from: process.env.TWILIO_PHONE_NUMBER,
              to: formattedPhone
            });
            console.log(`OTP sent successfully via Twilio (sms): ${formattedPhone}`);
          } catch (smsError) {
            console.error('SMS sending failed:', smsError);
            // Fallback to on-screen if enabled and SMS fails
            if (OTP_CONFIG.ONSCREEN_ENABLED) {
              console.log('Falling back to on-screen OTP due to SMS failure');
              if (sessionId) {
                storeSessionOtp(sessionId, formattedPhone, otp, expiryTime, 'signup');
              }
              // Update response to indicate fallback to on-screen
              useOnscreenOTP = true;
            } else {
              throw smsError;
            }
          }
        } else {
          throw new Error('SMS service not configured');
        }

        // Only store in database if NOT using on-screen OTP (session-bound security)
        // Use consistent formatted phone for storage
        if (!useOnscreenOTP) {
          await storage.updateUserOTP(formattedPhone, otp, expiryTime);
        }
      }

      const response: any = {
        success: true,
        channels
      };
      
      if (useOnscreenOTP) {
        response.onscreen = true;
        response.otp = otp;
        response.message = 'Verification code generated successfully';
        response.sessionBound = !!sessionId;
        
        // Legacy compatibility for existing frontend (remove in production)
        if (process.env.NODE_ENV !== 'production') {
          response.isTestMode = true;
          response.testOtp = otp;
        }
      } else {
        response.message = `Verification code sent successfully to ${channels.join(' and ')}`;
      }
      
      return response;
    } catch (error: any) {
      console.error('Error in sendOTP:', error);

      // Handle Twilio-specific errors
      if (error.code === 21211) {
        return {
          success: false,
          message: 'Invalid phone number. Please check and try again.'
        };
      } else if (error.code === 21610) {
        return {
          success: false,
          message: 'Phone number is blocked or has opted out. Please contact support.'
        };
      } else if (error.code === 30003 || error.code === 30005) {
        return {
          success: false,
          message: 'Phone number is unreachable. Please verify the number and try again.'
        };
      }

      // Handle email-specific errors
      if (error.message.includes('Invalid email format')) {
        return {
          success: false,
          message: 'Invalid email format. Please check and try again.'
        };
      }

      return {
        success: false,
        message: 'Failed to send verification code. Please try again later.'
      };
    }
  }

  async verifyOTP(recipient: string, otp: string, sessionId?: string): Promise<{ success: boolean; message?: string }> {
    try {
      // Normalize recipient for consistent rate limiting
      let normalizedRecipient: string;
      if (this.isEmail(recipient)) {
        normalizedRecipient = this.validateEmail(recipient);
      } else {
        normalizedRecipient = this.validatePhoneNumber(recipient);
      }
      
      // Rate limiting for verification attempts with normalized recipient
      const identifier = `verify:${normalizedRecipient}`;
      if (!checkRateLimit(identifier, 'verify')) {
        return {
          success: false,
          message: 'Too many verification attempts. Please request a new code.'
        };
      }
      
      incrementRateLimit(identifier, 'verify');
      
      // Determine channel and get user data
      let user;
      let channel: 'email' | 'sms';
      
      if (this.isEmail(recipient)) {
        user = await storage.getUserByEmail(normalizedRecipient);
        channel = 'email';
      } else {
        user = await storage.getUserByPhone(normalizedRecipient);
        channel = 'sms';
      }

      if (!user) {
        console.log(`User not found for ${channel === 'email' ? 'email' : 'phone'}: ${recipient}`);
        return {
          success: false,
          message: 'Invalid verification attempt. Please request a new code.'
        };
      }

      // Check for OTP in the proper field based on channel
      const storedOtp = channel === 'email' ? user.email_otp : user.otp;
      const otpExpires = channel === 'email' ? user.email_otp_expires : user.otp_expires;
      
      console.log(`Verifying ${channel} OTP for ${normalizedRecipient}. User data:`, { 
        email: user.email,
        hasEmailOtp: !!user.email_otp,
        hasOtp: !!user.otp,
        otpExpires,
        now: new Date()
      });

      if (!storedOtp || !otpExpires) {
        return {
          success: false,
          message: 'No verification code found. Please request a new code.'
        };
      }

      if (new Date(otpExpires) < new Date()) {
        return {
          success: false,
          message: 'Verification code has expired. Please request a new code.'
        };
      }

      // First check session-bound OTP if sessionId is provided
      if (sessionId) {
        const sessionVerification = verifySessionOtp(sessionId, normalizedRecipient, otp, 'signup');
        if (sessionVerification.valid) {
          // Session OTP is valid, proceed with verification
          if (channel === 'email') {
            await storage.verifyUserEmail(normalizedRecipient);
            console.log('Email verification successful via session OTP for:', normalizedRecipient);
          } else {
            await storage.verifyUserPhone(normalizedRecipient);
            console.log('Phone verification successful via session OTP for:', normalizedRecipient);
          }
          
          return {
            success: true,
            message: `${channel === 'email' ? 'Email' : 'Phone'} verified successfully`
          };
        } else {
          console.log('Session OTP verification failed:', sessionVerification.reason);
          // Fall through to database OTP check
        }
      }
      
      // Check database stored OTP
      if (storedOtp !== otp) {
        // If the local OTP doesn't match and GetOTP API is configured, attempt to verify with the API
        if (isGetOTPConfigured) {
          try {
            // Verify code via GetOTP API
            const getOtpVerifyUrl = 'https://api.getotp.dev/v1/verify';
            const response = await axios.post(getOtpVerifyUrl, {
              recipient: normalizedRecipient,
              code: otp,
              channel: channel
            }, {
              headers: {
                'Authorization': `Bearer ${process.env.GETOTP_API_KEY}`,
                'Content-Type': 'application/json'
              }
            });

            if (response.status === 200 && response.data.valid === true) {
              // If API validates the OTP, proceed with verification
              if (channel === 'email') {
                await storage.verifyUserEmail(normalizedRecipient);
                console.log('Email verification successful for:', normalizedRecipient);
              } else {
                await storage.verifyUserPhone(normalizedRecipient);
                console.log('Phone verification successful for:', normalizedRecipient);
              }
              
              return {
                success: true,
                message: `${channel === 'email' ? 'Email' : 'Phone'} verified successfully via API`
              };
            } else {
              return {
                success: false,
                message: 'Invalid verification code. Please try again.'
              };
            }
          } catch (apiError: any) {
            console.error('GetOTP API verification error:', apiError.message);
            console.error('Response:', apiError.response?.data);
            
            return {
              success: false,
              message: 'Verification service error. Please try again.'
            };
          }
        } else {
          return {
            success: false,
            message: 'Invalid verification code. Please try again.'
          };
        }
      }

      // If local OTP matched, verify the recipient
      if (channel === 'email') {
        await storage.verifyUserEmail(normalizedRecipient);
        console.log('Email verification successful for:', normalizedRecipient);
        return {
          success: true,
          message: 'Email verified successfully'
        };
      } else {
        await storage.verifyUserPhone(normalizedRecipient);
        console.log('Phone verification successful for:', normalizedRecipient);
        return {
          success: true,
          message: 'Phone number verified successfully'
        };
      }

    } catch (error: any) {
      console.error('Error in verifyOTP:', error);
      return {
        success: false,
        message: error.message || 'Failed to verify code. Please try again.'
      };
    }
  }
}

export const otpService = new OTPService();