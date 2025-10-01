// import axios from 'axios';
// import { storage } from '../storage';

// // Types for Google Contacts
// interface GoogleContact {
//   resourceName: string;
//   etag: string;
//   names?: [{ displayName: string }];
//   emailAddresses?: [{ value: string }];
//   phoneNumbers?: [{ value: string }];
//   photos?: [{ url: string }];
// }

// interface GoogleContactsResponse {
//   connections: GoogleContact[];
//   nextPageToken?: string;
//   totalPeople?: number;
//   nextSyncToken?: string;
// }

// interface ContactEntry {
//   id: string;
//   name: string;
//   email: string;
//   phoneNumber?: string;
//   photoUrl?: string;
// }

// // Store Google tokens for each user
// interface UserGoogleTokens {
//   accessToken: string;
//   refreshToken: string;
//   expiresAt: Date;
// }

// // In-memory token cache
// const userTokensCache = new Map<number, UserGoogleTokens>();

// // Store the contact list for each user
// const userContactsCache = new Map<number, Map<string, ContactEntry>>();

// // Check if a user is in another user's contacts
// export async function isInGmailContacts(
//   userId: number, 
//   targetUserId: number
// ): Promise<boolean> {
//   try {
//     // Get the target user's email
//     const targetUser = await storage.getUser(targetUserId);
//     if (!targetUser || !targetUser.email) {
//       console.log(`isInGmailContacts: Target user ${targetUserId} not found or has no email`);
//       return false;
//     }

//     // Get user's contacts
//     const userContacts = await getUserContacts(userId);
//     if (!userContacts) {
//       console.log(`isInGmailContacts: No contacts available for user ${userId}`);
//       return false;
//     }

//     // Check if target user's email is in contacts
//     const targetEmail = targetUser.email.toLowerCase();
//     for (const contact of userContacts.values()) {
//       if (contact.email && contact.email.toLowerCase() === targetEmail) {
//         return true;
//       }
//     }

//     return false;
//   } catch (error) {
//     console.error('Error checking Gmail contacts:', error);
//     return false;
//   }
// }

// // Get Google Contacts for a user
// export async function getUserContacts(userId: number): Promise<Map<string, ContactEntry> | null> {
//   try {
//     // Check cache first
//     if (userContactsCache.has(userId)) {
//       return userContactsCache.get(userId)!;
//     }

//     // Get user tokens
//     const tokens = await getUserTokens(userId);
//     if (!tokens) {
//       console.log(`No Google tokens available for user ${userId}`);
//       return null;
//     }

//     // Fetch contacts from People API
//     const contacts = await fetchGoogleContacts(tokens.accessToken);
//     if (!contacts || contacts.length === 0) {
//       console.log(`No contacts found for user ${userId}`);
//       return null;
//     }

//     // Process and cache contacts
//     const contactsMap = new Map<string, ContactEntry>();
//     for (const contact of contacts) {
//       if (contact.emailAddresses && contact.emailAddresses.length > 0) {
//         const email = contact.emailAddresses[0].value;
//         const name = contact.names && contact.names.length > 0 
//           ? contact.names[0].displayName 
//           : email.split('@')[0];
        
//         const phoneNumber = contact.phoneNumbers && contact.phoneNumbers.length > 0
//           ? contact.phoneNumbers[0].value
//           : undefined;
          
//         const photoUrl = contact.photos && contact.photos.length > 0
//           ? contact.photos[0].url
//           : undefined;
          
//         contactsMap.set(email, {
//           id: contact.resourceName,
//           name,
//           email,
//           phoneNumber,
//           photoUrl
//         });
//       }
//     }

//     // Cache the contacts
//     userContactsCache.set(userId, contactsMap);
    
//     return contactsMap;
//   } catch (error) {
//     console.error('Error getting user contacts:', error);
//     return null;
//   }
// }

// // Fetch contacts from Google People API
// async function fetchGoogleContacts(accessToken: string): Promise<GoogleContact[]> {
//   try {
//     const response = await axios.get(
//       'https://people.googleapis.com/v1/people/me/connections',
//       {
//         params: {
//           personFields: 'names,emailAddresses,phoneNumbers,photos',
//           pageSize: 1000
//         },
//         headers: {
//           Authorization: `Bearer ${accessToken}`
//         }
//       }
//     );

//     const data = response.data as GoogleContactsResponse;
//     return data.connections || [];
//   } catch (error) {
//     console.error('Error fetching Google contacts:', error);
//     return [];
//   }
// }

// // Get user's tokens (either from cache or session)
// async function getUserTokens(userId: number): Promise<UserGoogleTokens | null> {
//   // Check cache first
//   if (userTokensCache.has(userId)) {
//     const tokens = userTokensCache.get(userId)!;
    
//     // If tokens are expired, we'd need to refresh them
//     // This is simplified - in a real app you'd use refresh token to get new access token
//     if (tokens.expiresAt > new Date()) {
//       return tokens;
//     }
//   }

//   // Tokens not in cache or expired - we'd need to get them from storage
//   // This is where we'd normally use the refresh token to get a new access token
//   // For this implementation, we'll just return null
//   // In a real implementation, you would integrate with your session/user management
  
//   return null;
// }

// // Store user's Google tokens
// export function storeUserTokens(
//   userId: number,
//   accessToken: string,
//   refreshToken: string,
//   expiresIn: number = 3600
// ): void {
//   // Calculate expiration date
//   const expiresAt = new Date();
//   expiresAt.setSeconds(expiresAt.getSeconds() + expiresIn);
  
//   // Store in cache
//   userTokensCache.set(userId, {
//     accessToken,
//     refreshToken,
//     expiresAt
//   });
// }

// // Clear cached contacts for a user
// export function clearUserContactsCache(userId: number): void {
//   userContactsCache.delete(userId);
// }

// // Get emails of all contacts for a user
// export async function getContactEmails(userId: number): Promise<string[]> {
//   const contacts = await getUserContacts(userId);
//   if (!contacts) return [];
  
//   // Convert Map to Array first to avoid TypeScript iteration issues
//   const contactArray = Array.from(contacts.values());
//   return contactArray.map(contact => contact.email);
// }

// server/services/googleContactsService.ts
import axios from 'axios';
import { google } from 'googleapis';
import { storage } from '../storage';

// Types for Google Contacts
interface GoogleContact {
  resourceName: string;
  etag: string;
  names?: [{ displayName: string }];
  emailAddresses?: [{ value: string }];
  phoneNumbers?: [{ value: string }];
  photos?: [{ url: string }];
}

interface GoogleContactsResponse {
  connections: GoogleContact[];
  nextPageToken?: string;
  totalPeople?: number;
  nextSyncToken?: string;
}

interface ContactEntry {
  id: string;
  name: string;
  email: string;
  phoneNumber?: string;
  photoUrl?: string;
}

// Store contact user IDs for each user
const contactsCache = new Map<number, Set<number>>();

// Refresh Google access token
async function refreshGoogleToken(userId: number): Promise<string | null> {
  const user = await storage.getUser(userId);
  if (!user?.google_refresh_token) {
    console.log(`No refresh token for user ${userId}`);
    return null;
  }

  const oauth2Client = new google.auth.OAuth2(
    process.env.GOOGLE_CLIENT_ID,
    process.env.GOOGLE_CLIENT_SECRET,
    process.env.GOOGLE_REDIRECT_URI
  );
  oauth2Client.setCredentials({ refresh_token: user.google_refresh_token });

  try {
    const { credentials } = await oauth2Client.refreshAccessToken();
    await storage.updateUser(userId, {
      google_access_token: credentials.access_token,
      google_refresh_token: credentials.refresh_token || user.google_refresh_token,
      google_token_expires_at: new Date(Date.now() + (credentials.expiry_date || 3600000)),
    });
    console.log(`Refreshed token for user ${userId}`);
    return credentials.access_token;
  } catch (error) {
    console.error(`Error refreshing token for user ${userId}:`, error);
    return null;
  }
}

// Check if a user is in another user's contacts
export async function isInGmailContacts(userId: number, targetUserId: number): Promise<boolean> {
  // Check cache first
  if (contactsCache.has(userId)) {
    return contactsCache.get(userId)!.has(targetUserId);
  }

  const user = await storage.getUser(userId);
  if (!user?.google_id) {
    console.log(`User ${userId} is not a Google user`);
    return false;
  }

  let accessToken = user.google_access_token;
  if (!accessToken || (user.google_token_expires_at && new Date(user.google_token_expires_at) <= new Date())) {
    accessToken = await refreshGoogleToken(userId);
    if (!accessToken) {
      console.log(`No valid Google tokens for user ${userId}`);
      return false;
    }
  }

  try {
    const contacts = await fetchGoogleContacts(accessToken);
    if (!contacts || contacts.length === 0) {
      console.log(`No contacts found for user ${userId}`);
      contactsCache.set(userId, new Set());
      return false;
    }

    const contactSet = new Set<number>();
    for (const contact of contacts) {
      const email = contact.emailAddresses?.[0]?.value;
      if (email) {
        const contactUser = await storage.getUserByEmail(email.toLowerCase());
        if (contactUser) {
          contactSet.add(contactUser.id);
        }
      }
    }

    contactsCache.set(userId, contactSet);
    console.log(`Cached ${contactSet.size} contacts for user ${userId}`);
    return contactSet.has(targetUserId);
  } catch (error) {
    console.error(`Error checking Gmail contacts for user ${userId}:`, error);
    contactsCache.set(userId, new Set()); // Cache empty set to avoid repeated failures
    return false;
  }
}

// Fetch contacts from Google People API
async function fetchGoogleContacts(accessToken: string): Promise<GoogleContact[]> {
  try {
    const response = await axios.get('https://people.googleapis.com/v1/people/me/connections', {
      params: {
        personFields: 'names,emailAddresses,phoneNumbers,photos',
        pageSize: 1000,
      },
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
    });

    const data = response.data as GoogleContactsResponse;
    return data.connections || [];
  } catch (error) {
    console.error('Error fetching Google contacts:', error);
    return [];
  }
}

// Clear cached contacts for a user
export function clearUserContactsCache(userId: number): void {
  contactsCache.delete(userId);
}

// Get emails of all contacts for a user (for compatibility)
export async function getContactEmails(userId: number): Promise<string[]> {
  try {
    const user = await storage.getUser(userId);
    if (!user?.google_id) return [];

    const contacts = await fetchGoogleContacts(user.google_access_token || (await refreshGoogleToken(userId)));
    return contacts
      .filter(contact => contact.emailAddresses && contact.emailAddresses.length > 0)
      .map(contact => contact.emailAddresses![0].value.toLowerCase());
  } catch (error) {
    console.error(`Error getting contact emails for user ${userId}:`, error);
    return [];
  }
}