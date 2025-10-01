import React, { useEffect, useState } from 'react';
import { Loader2 } from 'lucide-react';

export const LoadingIndicator = () => {
  // Using a simpler loading indicator that doesn't have the "preparing for takeoff" message
  return (
    <div className="flex items-center justify-center min-h-screen bg-background/50">
      <div className="bg-white/80 backdrop-blur-sm p-6 rounded-lg shadow-md flex flex-col items-center">
        <Loader2 className="h-10 w-10 animate-spin text-primary mb-4" />
        <p className="text-lg font-medium">Loading content...</p>
      </div>
    </div>
  );
};