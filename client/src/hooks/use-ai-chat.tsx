import { useState, useCallback } from 'react';
import { useMutation } from '@tanstack/react-query';
import { apiRequest } from '@/lib/api';
import { useToast } from '@/hooks/use-toast';
import { useAuth } from '@/hooks/use-auth';

export interface ChatMessage {
  role: 'user' | 'assistant';
  content: string;
  timestamp: Date;
  suggestions?: string[];
  actions?: Array<{
    type: string;
    label: string;
    payload: any;
  }>;
}

export interface ChatSession {
  sessionId: string;
  messages: ChatMessage[];
}

export function useAIChat() {
  const { user } = useAuth();
  const { toast } = useToast();
  const [sessionId] = useState(() => `chat_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`);
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      role: 'assistant',
      content: "Hello! I'm your AI travel assistant. How can I help you plan your perfect trip?",
      timestamp: new Date(),
      suggestions: [
        "Find flights to Paris",
        "Search for hotels in Tokyo", 
        "Plan a weekend trip",
        "Help me book a business trip"
      ],
      actions: [
        { type: "search_flights", label: "Find Flights", payload: {} },
        { type: "search_hotels", label: "Find Hotels", payload: {} },
        { type: "plan_trip", label: "Plan Trip", payload: {} }
      ]
    }
  ]);

  const { isPending, mutate: sendMessage } = useMutation({
    mutationFn: async (message: string) => {
      if (!message.trim()) {
        throw new Error("Message cannot be empty");
      }

      const response = await apiRequest('POST', '/api/ai-orchestrator/chat', {
        message,
        sessionId,
        context: {
          userId: user?.id,
          userPreferences: user?.preferences || {},
          timestamp: new Date().toISOString()
        }
      });

      if (!response.ok) {
        const errorData = await response.json();
        if (errorData.response) {
          // If there's a fallback response, use it
          return errorData;
        }
        throw new Error('Failed to get response from AI assistant');
      }

      return response.json();
    },
    onSuccess: (data) => {
      // Handle both successful AI responses and fallback responses
      const responseData = data.response || data;
      
      setMessages(prev => [...prev, {
        role: 'assistant',
        content: responseData.message || "I'm here to help with your travel needs!",
        timestamp: new Date(),
        suggestions: responseData.suggestions || [],
        actions: responseData.actions || []
      }]);
    },
    onError: (error: Error) => {
      console.error('AI Chat error:', error);
      toast({
        title: "Chat Error",
        description: error.message,
        variant: "destructive"
      });
      
      // Add error fallback message
      setMessages(prev => [...prev, {
        role: 'assistant',
        content: "I apologize, but I encountered an error. Please try again or use the booking options directly.",
        timestamp: new Date(),
        actions: [
          { type: "search_flights", label: "Find Flights", payload: {} },
          { type: "search_hotels", label: "Find Hotels", payload: {} },
          { type: "plan_trip", label: "Plan Trip", payload: {} }
        ]
      }]);
    }
  });

  const handleSendMessage = useCallback((content: string) => {
    if (!content.trim()) return;

    // Add user message immediately
    setMessages(prev => [...prev, {
      role: 'user',
      content,
      timestamp: new Date()
    }]);

    // Send to AI
    sendMessage(content);
  }, [sendMessage]);

  const handleSuggestion = useCallback((suggestion: string) => {
    handleSendMessage(suggestion);
  }, [handleSendMessage]);

  return {
    messages,
    isLoading: isPending,
    sendMessage: handleSendMessage,
    handleSuggestion,
    sessionId
  };
}