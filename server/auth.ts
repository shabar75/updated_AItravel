import { Express } from "express";
import session from "express-session";
import passport from "passport";
import { Strategy as LocalStrategy } from "passport-local";
import { Strategy as GoogleStrategy } from "passport-google-oauth20";
import { scrypt, randomBytes, timingSafeEqual } from "crypto";
import { promisify } from "util";
import { generateSampleVendors } from "../shared/mockData";

import { storage } from "./storage";
import { User as SelectUser, User } from "@shared/schema";
import { google } from 'googleapis';

const scryptAsync = promisify(scrypt);

 // Initialize OAuth2 client
const getOAuth2Client = (user: User) => {
  const oauth2Client = new google.auth.OAuth2(
    process.env.GOOGLE_CLIENT_ID,
    process.env.GOOGLE_CLIENT_SECRET,
    `${process.env.HOST}/auth/google/callback`
  );
  oauth2Client.setCredentials({
    access_token: user.access_token,
    refresh_token: user.refresh_token || undefined,
  });
  return oauth2Client;
};

// Authentication middleware
export function requireAuth(req: any, res: any, next: any) {
  if (!req.user) {
    return res.status(401).json({
      success: false,
      message: 'Authentication required'
    });
  }
  next();
}

export async function hashPassword(password: string) {
  // Generate a random salt
  const salt = randomBytes(16).toString("hex");
  
  // Hash the password
  const buf = (await scryptAsync(password, salt, 64)) as Buffer;
  const hashStr = buf.toString("hex");
  
  // Create a storable hash format
  const result = `${hashStr}.${salt}`;
  
  return result;
}

export async function comparePasswords(supplied: string, stored: string) {
  try {
    // Make sure we have a proper format
    if (!stored || !stored.includes('.')) {
      return false;
    }
    
    const [hashed, salt] = stored.split(".");
    if (!hashed || !salt) {
      return false;
    }
    
    const hashedBuf = Buffer.from(hashed, "hex");
    const suppliedBuf = (await scryptAsync(supplied, salt, 64)) as Buffer;
    
    return timingSafeEqual(hashedBuf, suppliedBuf);
  } catch (error) {
    console.error('Password comparison failed');
    return false;
  }
}

export async function setupAuth(app: Express) {
  const isDevelopment = app.get("env") === "development";
  const sessionSecret = process.env.SESSION_SECRET || randomBytes(32).toString('hex');

  console.log('Setting up auth with development mode:', isDevelopment);

  try {
    // Create or update test users
    // const testUsers = [
    //   { username: 'test123', password: 'test123', display_name: 'Test User 1', email: 'test@example.com' },
    //   { username: 'test456', password: 'test456', display_name: 'Test User 2', email: 'test456@example.com' }
    // ];

    // for (const testUser of testUsers) {
    //   let user = await storage.getUserByUsername(testUser.username);

    //   if (!user) {
    //     console.log('Creating test user account:', testUser.username);
    //     const hashedPassword = await hashPassword(testUser.password);
    //     user = await storage.createUser({
    //       username: testUser.username,
    //       password: hashedPassword,
    //       display_name: testUser.display_name,
    //       email: testUser.email,
    //       phone_verified: true,
    //       preferences: {
    //         theme: 'light',
    //         currency: 'USD',
    //         language: 'en'
    //       }
    //     });
    //     console.log('Test user created successfully:', user.id);
    //   } else {
    //     console.log('Updating existing test user password');
    //     const hashedPassword = await hashPassword(testUser.password);
    //     console.log('Generated hash for password update:', hashedPassword.substring(0, 15) + '...');
    //     await storage.updateUserPassword(user.id, hashedPassword);
        
    //     // Verify the password update was successful
    //     const updatedUser = await storage.getUser(user.id);
    //     if (updatedUser) {
    //       console.log('Updated user password format check:', 
    //         updatedUser.password.includes('.') ? 'valid format' : 'invalid format',
    //         'length:', updatedUser.password.length);
            
    //       // Test if the password works with our compare function
    //       const passwordWorks = await comparePasswords(testUser.password, updatedUser.password);
    //       console.log('Password verify test after update:', passwordWorks ? 'SUCCESS' : 'FAILED');
    //     }
        
    //     console.log('Test user password updated successfully');
    //   }
    // }

    // Basic session configuration first
    app.use(session({
      secret: sessionSecret,
      resave: false,
      saveUninitialized: false,
      store: storage.sessionStore,
      name: 'travel.sid',
      cookie: {
        httpOnly: true,
        secure: app.get('env') === 'production' || !!process.env.REPL_SLUG,
        sameSite: 'lax',
        maxAge: 7 * 24 * 60 * 60 * 1000, // 7 days
        path: '/'
      }
    }));

    app.use(passport.initialize());
    app.use(passport.session());

    // Passport configuration
    passport.serializeUser((user: any, done) => {
      console.log('Serializing user session');
      done(null, user.id);
    });

    passport.deserializeUser(async (id: number, done) => {
      try {
        console.log('Deserializing user session');
        const user = await storage.getUser(id);
        if (!user) {
          console.log('User session not found');
          return done(null, false);
        }
        done(null, user);
      } catch (error) {
        console.error('Error deserializing user:', error);
        done(error, null);
      }
    });

    // Local strategy setup
    passport.use(new LocalStrategy(async (username, password, done) => {
      try {
        const user = await storage.getUserByUsername(username);
        if (!user) {
          return done(null, false, { message: "Invalid credentials" });
        }

        const validPassword = await comparePasswords(password, user.password);
        if (!validPassword) {
          return done(null, false, { message: "Invalid credentials" });
        }

        console.log('User login successful');
        return done(null, user);
      } catch (error) {
        console.error('Login error:', error);
        return done(error);
      }
    }));

    // Google OAuth strategy
    const GOOGLE_CLIENT_ID = process.env.GOOGLE_CLIENT_ID;
    const GOOGLE_CLIENT_SECRET = process.env.GOOGLE_CLIENT_SECRET;
    const HOST = process.env.REPLIT_DEV_DOMAIN ? `https://${process.env.REPLIT_DEV_DOMAIN}` : 'http://localhost:5000';
    
    if (GOOGLE_CLIENT_ID && GOOGLE_CLIENT_SECRET) {
      console.log('Setting up Google OAuth strategy');
      passport.use(new GoogleStrategy({
        clientID: GOOGLE_CLIENT_ID,
        clientSecret: GOOGLE_CLIENT_SECRET,
        callbackURL: `${HOST}/auth/google/callback`,
        scope: ['profile', 'email', 'https://www.googleapis.com/auth/contacts.readonly']
      }, async (accessToken, refreshToken, profile, done) => {
        // Store tokens for later access to Google services
        (profile as any)._accessToken = accessToken;
        (profile as any)._refreshToken = refreshToken;
        try {
          console.log('Google authentication callback for:', profile.displayName);
          
          // Check if user exists with this Google ID
          const googleId = profile.id;
          let user = await storage.getUserByGoogleId(googleId);
          
          if (user) {
          console.log('Found existing user with Google ID:', user.id);
            // Update tokens
            user = await storage.updateUser(user.id, {
              access_token: accessToken,
              refresh_token: refreshToken || user.refresh_token,
            });
            console.log('Updated user tokens:', user.id);
            return done(null, user);
          }
          
          // If we have an email from Google, check if a user exists with this email
          if (profile.emails && profile.emails.length > 0) {
            const email = profile.emails[0].value;
            user = await storage.getUserByEmail(email);
            
            if (user) {
              // User exists with this email but no Google ID yet
              console.log('Updating existing user with Google ID:', user.id);
              user = await storage.updateUser(user.id, { 
                google_id: googleId, 
                access_token: accessToken,
                refresh_token: refreshToken || user.refresh_token,
              });
              return done(null, user);
            }
          }
          
          // Create a new user with Google profile data
          console.log('Creating new user from Google profile');
          
          // Generate a random secure password for this user
          const randomPassword = randomBytes(16).toString('hex');
          const hashedPassword = await hashPassword(randomPassword);
          
          // Extract email and name from the profile
          const email = profile.emails && profile.emails.length > 0 
            ? profile.emails[0].value 
            : `${googleId}@google.user`;
            
          const displayName = profile.displayName || email.split('@')[0];
          
          // Create a new user
          const newUser = await storage.createUser({
            username: email,
            email: email,
            display_name: displayName,
            password: hashedPassword,
            google_id: googleId,
            access_token: accessToken,
            refresh_token: refreshToken,
            email_verified: true,
            preferences: {
              preferredClass: 'economy',
              budget: 5000,
              climatePreference: 'temperate'
            }
          });
          
          console.log('Created new user from Google profile:', newUser.id);
          return done(null, newUser);
        } catch (error) {
          console.error('Google authentication error:', error);
          return done(error);
        }
      }));
    } else {
      console.log('Google OAuth is not configured. GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET environment variables are required.');
    }

    // Auth routes
    app.post("/api/login", (req, res, next) => {
      console.log('Login attempt received');
      passport.authenticate("local", (err: Error | null, user: SelectUser | false, info: { message: string } | undefined) => {
        if (err) {
          console.error('Login error:', err);
          return res.status(500).json({ message: 'Internal server error' });
        }
        if (!user) {
          console.log('Authentication failed:', info?.message);
          return res.status(401).json({ message: info?.message || "Invalid credentials" });
        }

        req.login(user, (err) => {
          if (err) {
            console.error('Session establishment error:', err);
            return res.status(500).json({ message: 'Failed to establish session' });
          }
          console.log('User logged in successfully:', user.id);
          res.json(user);
        });
      })(req, res, next);
    });

    app.post("/api/logout", (req, res) => {
      const userId = (req.user as any)?.id;
      console.log('Logout request for user:', userId);

      if (!req.isAuthenticated()) {
        console.log('No authenticated session to logout');
        res.clearCookie('travel.sid', {
          path: '/',
          httpOnly: true
        });
        return res.sendStatus(200);
      }

      req.logout((err) => {
        if (err) {
          console.error('Logout error:', err);
          return res.status(500).json({ message: 'Failed to logout' });
        }
        req.session.destroy((err) => {
          if (err) {
            console.error('Session destruction error:', err);
            return res.status(500).json({ message: 'Failed to clear session' });
          }
          console.log('User logged out successfully:', userId);
          res.clearCookie('travel.sid', {
            path: '/',
            httpOnly: true
          });
          res.sendStatus(200);
        });
      });
    });

    app.get("/api/user", (req, res) => {
      if (!req.isAuthenticated()) {
        return res.status(401).json({ message: "Not authenticated" });
      }
      res.json(req.user);
    });
    
    // Google OAuth routes
    if (GOOGLE_CLIENT_ID && GOOGLE_CLIENT_SECRET) {
      // Route to initiate Google OAuth flow
      app.get("/auth/google", passport.authenticate("google", { 
        scope: ["profile", "email", "https://www.googleapis.com/auth/contacts.readonly"]
      }));
      
      // Google OAuth callback route
      app.get("/auth/google/callback", 
        passport.authenticate("google", { 
          failureRedirect: "/login?error=google-auth-failed" 
        }),
        (req, res) => {
          // Successful authentication
          console.log("Google authentication successful");
          // Redirect to the client-side callback handler
          res.redirect("/google-callback");
        }
      );
    }

    // Registration endpoint
    app.post("/api/register", async (req, res) => {
      try {
        console.log('Registration request received');

        // Validation
        if (!req.body.username || !req.body.password) {
          return res.status(400).json({ message: "Username and password are required" });
        }

        // Check if phone verification is required and was done
        if (req.body.phone_number) {
          // Phone verification logic should be handled before this endpoint is called
          // This is currently done on the frontend before calling this endpoint
        }

        // Check if username already exists
        const existingUser = await storage.getUserByUsername(req.body.username);
        if (existingUser) {
          return res.status(400).json({ message: "Username already exists" });
        }
        
        // Check if phone number already exists
        if (req.body.phone_number) {
          const existingPhone = await storage.getUserByPhone(req.body.phone_number);
          if (existingPhone) {
            return res.status(400).json({ message: "Phone number already registered with another account" });
          }
        }

        // Hash password
        const hashedPassword = await hashPassword(req.body.password);
        
        // Create user with hashed password
        const userData = {
          ...req.body,
          password: hashedPassword,
          phone_verified: false,
          email_verified: false,
          email: req.body.username
        };

        const newUser = await storage.createUser(userData);
        console.log('User registered successfully:', newUser.id);

        // Auto-login after registration
        req.login(newUser, (err) => {
          if (err) {
            console.error('Session establishment error after registration:', err);
            return res.status(500).json({ message: 'Registration successful, but failed to establish session' });
          }
          
          res.status(201).json(newUser);
        });
      } catch (error: any) {
        console.error('Registration error:', error);
        res.status(500).json({ message: "Registration failed", error: error.message });
      }
    });

    // Guest login endpoint
    app.post("/api/guest-login", async (req, res) => {
      try {
        console.log('Guest login attempt');
        
        // Generate unique guest credentials
        const guestId = Date.now().toString(36) + Math.random().toString(36).substr(2);
        const guestUsername = `guest_${guestId}`;
        const guestPassword = `guest_pass_${Date.now()}`;
        
        // Create guest user with default preferences
        const guestUser = await storage.createUser({
          username: guestUsername,
          password: await hashPassword(guestPassword),
          display_name: 'Guest User',
          preferences: {
            preferredClass: 'economy',
            budget: 1000,
            cuisinePreferences: [],
            travelStyle: ['budget'],
            favoriteDestinations: [],
            accommodationPreferences: ['hotel'],
            interests: [],
            transportPreferences: ['flight', 'train'],
            climatePreference: 'moderate',
            tripDurationPreference: 'short'
          },
          is_guest: true,
          subscription_tier: 'free'
        });

        console.log('Guest user created:', guestUser.id);

        // Auto-login the guest user
        req.login(guestUser, (err) => {
          if (err) {
            console.error('Guest login error:', err);
            return res.status(500).json({ error: 'Login failed' });
          }
          
          console.log('Guest login successful:', guestUser.id);
          res.json({
            ...guestUser,
            isGuest: true,
            message: 'Guest login successful'
          });
        });
      } catch (error) {
        console.error('Guest login error:', error);
        res.status(500).json({ error: 'Guest login failed' });
      }
    });

  } catch (error) {
    console.error('Failed to setup authentication:', error);
    throw error;
  }


  // Middleware to verify user
const authenticateUser = async (req: any, res: any, next: any) => {
  try {
    if (!req.body.userId) {
      return res.status(400).json({ message: 'User ID required' });
    }
    const user = await storage.getUser(req.body.userId);
    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }
    req.user = user; 
    next();
  } catch (error) {
    console.error('Authentication error:', error);
    res.status(500).json({ message: 'Server error' });
  }
};
 

  // POST /api/sync-contacts
app.post('/api/sync-contacts', authenticateUser, async (req: any, res: any) => {
  try {
    const { user } = req;
    console.log('Syncing contacts for user:', user.id);

    const oauth2Client = getOAuth2Client(user);

    // Handle token refresh
    oauth2Client.on('tokens', async (tokens) => {
      if (tokens.access_token) {
        await storage.updateUser(user.id, {
          access_token: tokens.access_token,
          refresh_token: tokens.refresh_token || user.refreshToken,
        });
      }
    });

    // Initialize Google People API client
    const people = google.people({ version: 'v1', auth: oauth2Client });

    let contacts: { googleId: string; name: string; email: string | null; phone: string | null }[] = [];
    let nextPageToken: string | null = null;

    // Paginated fetching of contacts
    do {
      const response: any = await people.people.connections.list({
        resourceName: 'people/me',
        personFields: 'names,emailAddresses,phoneNumbers',
        pageSize: 1000,
        pageToken: nextPageToken || undefined,
      });

      const batch = response.data.connections
        ?.filter(
          (person: any) =>
            person.emailAddresses?.[0]?.value || person.names?.[0]?.displayName
        )
        .map((person: any) => ({
          googleId: person.resourceName.split('/')[1], // Use googleId instead of id
          name: person.names?.[0]?.displayName || 'Unknown',
          email: person.emailAddresses?.[0]?.value || null,
          phone: person.phoneNumbers?.[0]?.value || null,
        })) || [];

      contacts = [...contacts, ...batch];
      nextPageToken = response.data.nextPageToken;
    } while (nextPageToken);

    // Save contacts with batch processing
    await storage.saveContacts(user.id, contacts);

    res.json({ contacts, count: contacts.length });
  } catch (error: any) {
    console.error('Error syncing contacts:', error.message, error.stack);
    if (error.code === 401 || error.code === 403) {
      res.status(401).json({ message: 'Google authentication failed' });
    } else {
      res.status(500).json({ message: 'Failed to sync contacts', error: error.message });
    }
  }
});

// GET /api/contacts
app.get('/api/contacts', async (req: any, res: any) => {
  try {
    const { user } = req;
    const contacts = await storage.getContactsByUserId(user?.id);
    res.json({ contacts });
  } catch (error) {
    console.error('Error fetching contacts:', error);
    res.status(500).json({ message: 'Failed to fetch contacts' });
  }
});

//to list down vendors for the selected flight id
   app.get('/api/vendors/:id', (req, res) => {
      //todo: integrate with api's to list out the vendors

      //generating list of vendors from sample data
    const flightVendors = generateSampleVendors(req.params.id);
    if (flightVendors) {
      console.log(`Generated ${flightVendors.length} sample flight vendors for demonstration`);
      res.json({ flightVendors });
    } else {
      res.status(404).json({ error: 'Flight vendors not found' });
    }

  });

//to list down vendors for the selected flight id
   app.get('/api/airports', (req: any, res: any) => {

      //generating list of vendors from sample data
    const flightVendors = generateSampleVendors('airports');
    if (flightVendors) {
      console.log(`Generated ${flightVendors.length} sample flight vendors for demonstration`);
      res.json({ flightVendors });
    } else {
      res.status(404).json({ error: 'Flight vendors not found' });
    }

  });

// // DELETE /api/contacts/:id
// router.delete('/contacts/:id', verifyUser, async (req, res) => {
//   try {
//     const { user, params } = req;
//     const contactId = params.id;
//     await storage.deleteContact(user.id, contactId);
//     res.status(204).send();
//   } catch (error) {
//     console.error('Error deleting contact:', error);
//     res.status(500).json({ message: 'Failed to delete contact' });
//   }
// });

}




async function resetTestUserPassword() {
  try {
    console.log('Resetting test user password...');
    const testUser = await storage.getUserByUsername('test@example.com');
    if (!testUser) {
      console.log('Test user not found');
      return;
    }

    const hashedPassword = await hashPassword('test123');
    await storage.updateUserPassword(testUser.id, hashedPassword);
    console.log('Test user password reset successfully');
  } catch (error) {
    console.error('Failed to reset test user password:', error);
    throw error;
  }
}