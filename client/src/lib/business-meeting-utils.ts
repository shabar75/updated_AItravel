/**
 * Centralized utility for detecting business meetings across all activity data structures
 * Checks all possible fields where meeting information might be stored
 */

export const isBusinessMeeting = (activity: any): boolean => {
  if (!activity) return false;

  // Fields to check for business/meeting keywords
  const fieldsToCheck = [
    // Top-level fields
    activity.type,
    activity.title,
    activity.name,
    activity.activity,
    activity.description,
    activity.category,
    
    // Nested activity fields (common in planner payloads)
    activity.activity?.name,
    activity.activity?.title,
    activity.activity?.type,
    activity.activity?.description,
    
    // Additional nested structures
    activity.details?.type,
    activity.details?.category,
    activity.event?.type,
    activity.event?.category
  ];

  // Keywords that indicate business meetings
  const businessKeywords = [
    'business',
    'meeting',
    'conference',
    'networking',
    'corporate',
    'client',
    'presentation',
    'workshop',
    'seminar',
    'board meeting',
    'team meeting',
    'sales meeting',
    'project meeting'
  ];

  return fieldsToCheck.some(field => {
    if (!field) return false;
    const fieldLower = String(field).toLowerCase().trim();
    return businessKeywords.some(keyword => fieldLower.includes(keyword));
  });
};

/**
 * Helper to detect if a trip contains any business activities
 */
export const isBusinessTrip = (daysList: any[]): boolean => {
  if (!Array.isArray(daysList)) return false;
  
  return daysList.some((day: any) => 
    Array.isArray(day.activities) && day.activities.some((activity: any) => isBusinessMeeting(activity))
  );
};