import express from 'express';
import { notificationService, UserNotificationPreferences } from '../services/notificationService';
import { User } from '@shared/schema';

const router = express.Router();

/**
 * Get user notifications
 * GET /api/notifications
 */
router.get('/', async (req, res) => {
  try {
    const user = req.user as User | undefined;
    if (!user?.id) {
      return res.status(401).json({ 
        success: false, 
        error: 'User not authenticated' 
      });
    }

    const notifications = notificationService.getUserNotifications(user.id.toString());
    
    res.json({
      success: true,
      notifications: notifications.map(notif => ({
        id: notif.id,
        type: notif.type,
        title: notif.title,
        message: notif.message,
        priority: notif.priority,
        timestamp: notif.timestamp,
        expiresAt: notif.expiresAt,
        destination: notif.destination,
        category: notif.category,
        actionUrl: notif.actionUrl,
        read: notif.data?.read || false,
        data: notif.data
      })),
      count: notifications.length
    });

  } catch (error) {
    console.error('Error getting notifications:', error);
    res.status(500).json({ 
      success: false, 
      error: 'Failed to get notifications' 
    });
  }
});

/**
 * Get notification preferences
 * GET /api/notifications/preferences
 */
router.get('/preferences', async (req, res) => {
  try {
    const user = req.user as User | undefined;
    if (!user?.id) {
      return res.status(401).json({ 
        success: false, 
        error: 'User not authenticated' 
      });
    }

    // Get user preferences from database or use defaults
    const preferences = await getUserNotificationPreferences(user.id.toString());
    
    res.json({
      success: true,
      preferences
    });

  } catch (error) {
    console.error('Error getting notification preferences:', error);
    res.status(500).json({ 
      success: false, 
      error: 'Failed to get notification preferences' 
    });
  }
});

/**
 * Update notification preferences
 * PUT /api/notifications/preferences
 */
router.put('/preferences', async (req, res) => {
  try {
    const user = req.user as User | undefined;
    if (!user?.id) {
      return res.status(401).json({ 
        success: false, 
        error: 'User not authenticated' 
      });
    }

    const preferences: UserNotificationPreferences = req.body.preferences;
    
    // Validate preferences
    if (!preferences || typeof preferences.enabled !== 'boolean') {
      return res.status(400).json({ 
        success: false, 
        error: 'Invalid preferences provided' 
      });
    }

    // Update preferences in notification service
    notificationService.updateUserPreferences(user.id.toString(), preferences);
    
    // Save preferences to database
    await saveUserNotificationPreferences(user.id.toString(), preferences);
    
    res.json({
      success: true,
      message: 'Notification preferences updated successfully',
      preferences
    });

  } catch (error) {
    console.error('Error updating notification preferences:', error);
    res.status(500).json({ 
      success: false, 
      error: 'Failed to update notification preferences' 
    });
  }
});

/**
 * Mark notification as read
 * POST /api/notifications/:id/read
 */
router.post('/:id/read', async (req, res) => {
  try {
    const user = req.user as User | undefined;
    if (!user?.id) {
      return res.status(401).json({ 
        success: false, 
        error: 'User not authenticated' 
      });
    }

    const notificationId = req.params.id;
    
    notificationService.markNotificationRead(user.id.toString(), notificationId);
    
    res.json({
      success: true,
      message: 'Notification marked as read'
    });

  } catch (error) {
    console.error('Error marking notification as read:', error);
    res.status(500).json({ 
      success: false, 
      error: 'Failed to mark notification as read' 
    });
  }
});

/**
 * Clear all notifications
 * DELETE /api/notifications
 */
router.delete('/', async (req, res) => {
  try {
    const user = req.user as User | undefined;
    if (!user?.id) {
      return res.status(401).json({ 
        success: false, 
        error: 'User not authenticated' 
      });
    }

    notificationService.clearUserNotifications(user.id.toString());
    
    res.json({
      success: true,
      message: 'All notifications cleared'
    });

  } catch (error) {
    console.error('Error clearing notifications:', error);
    res.status(500).json({ 
      success: false, 
      error: 'Failed to clear notifications' 
    });
  }
});

/**
 * Get available event categories
 * GET /api/notifications/categories
 */
router.get('/categories', async (req, res) => {
  try {
    const categories = [
      { id: 'cultural', name: 'Cultural Events', description: 'Museums, art galleries, historical sites' },
      { id: 'food', name: 'Food & Dining', description: 'Restaurants, food festivals, cooking classes' },
      { id: 'music', name: 'Music & Entertainment', description: 'Concerts, shows, performances' },
      { id: 'sport', name: 'Sports & Adventure', description: 'Sports events, outdoor activities' },
      { id: 'festival', name: 'Festivals & Celebrations', description: 'Local festivals, celebrations' },
      { id: 'shopping', name: 'Shopping', description: 'Markets, shopping districts' },
      { id: 'nature', name: 'Nature & Outdoors', description: 'Parks, nature reserves, outdoor activities' },
      { id: 'nightlife', name: 'Nightlife', description: 'Bars, clubs, evening entertainment' }
    ];

    res.json({
      success: true,
      categories
    });

  } catch (error) {
    console.error('Error getting categories:', error);
    res.status(500).json({ 
      success: false, 
      error: 'Failed to get categories' 
    });
  }
});

/**
 * Test notification (for development)
 * POST /api/notifications/test
 */
router.post('/test', async (req, res) => {
  try {
    const user = req.user as User | undefined;
    if (!user?.id) {
      return res.status(401).json({ 
        success: false, 
        error: 'User not authenticated' 
      });
    }

    // Only allow in development
    if (process.env.NODE_ENV === 'production') {
      return res.status(403).json({ 
        success: false, 
        error: 'Test notifications not available in production' 
      });
    }

    const { title, message, type = 'event', priority = 'medium' } = req.body;

    // Create test notification with all required fields
    const testNotification = {
      id: `test-${Date.now()}`,
      type: type as any,
      title: title || 'Test Notification',
      message: message || 'This is a test notification',
      priority: priority as any,
      timestamp: new Date(),
      userId: user.id.toString(),
      destination: 'Test Location',
      category: type,
      data: { read: false, test: true }
    };

    // Manually trigger notification
    notificationService.sendNotificationToUser(user.id.toString(), testNotification);
    
    res.json({
      success: true,
      message: 'Test notification sent'
    });

  } catch (error) {
    console.error('Error sending test notification:', error);
    res.status(500).json({ 
      success: false, 
      error: 'Failed to send test notification' 
    });
  }
});

/**
 * Get notification statistics
 * GET /api/notifications/stats
 */
router.get('/stats', async (req, res) => {
  try {
    const user = req.user as User | undefined;
    if (!user?.id) {
      return res.status(401).json({ 
        success: false, 
        error: 'User not authenticated' 
      });
    }

    const notifications = notificationService.getUserNotifications(user.id.toString());
    
    const stats = {
      total: notifications.length,
      unread: notifications.filter(n => !n.data?.read).length,
      byType: notifications.reduce((acc, notif) => {
        acc[notif.type] = (acc[notif.type] || 0) + 1;
        return acc;
      }, {} as Record<string, number>),
      byPriority: notifications.reduce((acc, notif) => {
        acc[notif.priority] = (acc[notif.priority] || 0) + 1;
        return acc;
      }, {} as Record<string, number>)
    };

    res.json({
      success: true,
      stats
    });

  } catch (error) {
    console.error('Error getting notification stats:', error);
    res.status(500).json({ 
      success: false, 
      error: 'Failed to get notification statistics' 
    });
  }
});

/**
 * Helper function to get user notification preferences from database
 */
async function getUserNotificationPreferences(userId: string): Promise<UserNotificationPreferences> {
  // This would typically query your database
  // For now, return default preferences
  return {
    enabled: true,
    categories: ['cultural', 'food', 'music', 'festival'],
    destinations: [],
    minPriority: 'medium',
    maxFrequency: 'hourly'
  };
}

/**
 * Helper function to save user notification preferences to database
 */
async function saveUserNotificationPreferences(userId: string, preferences: UserNotificationPreferences): Promise<void> {
  // This would typically save to your database
  // For now, just log the save operation
  console.log(`Saving notification preferences for user ${userId}:`, preferences);
}

export default router;