import React, { useState, useRef, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Separator } from '@/components/ui/separator';
import { ScrollArea } from '@/components/ui/scroll-area';
import { 
  MessageCircle, 
  Send, 
  Plane, 
  Hotel, 
  MapPin, 
  Calendar,
  DollarSign,
  Sparkles,
  Mic,
  MicOff,
  Bot,
  User,
  Loader2,
  X,
  Minimize2,
  Maximize2
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { useToast } from '@/hooks/use-toast';
import { aiService } from '@/lib/ai-service';

interface Message {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: Date;
  type?: 'text' | 'suggestions' | 'actions' | 'data';
  data?: any;
  actions?: Array<{
    type: string;
    label: string;
    payload: any;
  }>;
  suggestions?: string[];
}

interface UniversalAIChatProps {
  context?: 'flights' | 'hotels' | 'restaurants' | 'trip-planning' | 'general';
  onActionClick?: (action: { type: string; payload: any }) => void;
  className?: string;
  minimized?: boolean;
  onToggleMinimized?: () => void;
}

export default function UniversalAIChat({
  context = 'general',
  onActionClick,
  className,
  minimized = false,
  onToggleMinimized
}: UniversalAIChatProps) {
  const [messages, setMessages] = useState<Message[]>([
    {
      id: '1',
      role: 'assistant',
      content: `🌟 **AI Travel Assistant Ready!**\n\nI'm your intelligent travel companion, powered by advanced AI to help you:\n\n✈️ **Smart Flight Search** - Find and compare flights with AI insights\n🏨 **Hotel Recommendations** - Get personalized accommodation matches\n🍽️ **Restaurant Discovery** - Find dining that matches your taste\n🗺️ **Trip Planning** - Create optimized itineraries with AI\n🌍 **Cultural Insights** - Get local knowledge and travel tips\n\n**Context**: ${context === 'general' ? 'Universal Assistant' : context.charAt(0).toUpperCase() + context.slice(1)}\n\nWhat can I help you with today?`,
      timestamp: new Date(),
      type: 'suggestions',
      suggestions: [
        '✈️ Find flights to Paris',
        '🏨 Recommend hotels in Tokyo', 
        '🍕 Italian restaurants nearby',
        '🗺️ Plan a 5-day trip to Rome',
        '💰 Budget travel tips'
      ]
    }
  ]);
  
  const [currentMessage, setCurrentMessage] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const [sessionId] = useState(() => `session_${Date.now()}_${Math.random().toString(36).substring(7)}`);
  
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const { toast } = useToast();

  // Speech recognition setup
  const [recognition, setRecognition] = useState<any>(null);

  useEffect(() => {
    if ('webkitSpeechRecognition' in window || 'SpeechRecognition' in window) {
      const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
      const recognitionInstance = new SpeechRecognition();
      recognitionInstance.continuous = false;
      recognitionInstance.interimResults = false;
      recognitionInstance.lang = 'en-US';

      recognitionInstance.onresult = (event) => {
        const transcript = event.results[0][0].transcript;
        setCurrentMessage(transcript);
        setIsListening(false);
      };

      recognitionInstance.onerror = () => {
        setIsListening(false);
        toast({
          title: "Voice Recognition Error",
          description: "Could not process voice input. Please try again.",
          variant: "destructive",
        });
      };

      recognitionInstance.onend = () => {
        setIsListening(false);
      };

      setRecognition(recognitionInstance);
    }
  }, [toast]);

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  const handleSendMessage = async () => {
    if (!currentMessage.trim() || isLoading) return;

    const userMessage: Message = {
      id: `msg_${Date.now()}`,
      role: 'user',
      content: currentMessage.trim(),
      timestamp: new Date()
    };

    setMessages(prev => [...prev, userMessage]);
    setCurrentMessage('');
    setIsLoading(true);

    try {
      // Call the AI orchestration endpoint
      const response = await fetch('/api/ai/chat', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          message: userMessage.content,
          sessionId: sessionId,
          context: {
            currentContext: context,
            timestamp: new Date().toISOString()
          }
        })
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || 'Failed to get AI response');
      }

      const data = await response.json();
      const aiResponse = data.response || data.fallback;

      const assistantMessage: Message = {
        id: `msg_${Date.now()}`,
        role: 'assistant',
        content: aiResponse.message,
        timestamp: new Date(),
        type: aiResponse.type || 'text',
        data: aiResponse.data,
        actions: aiResponse.actions,
        suggestions: aiResponse.suggestions
      };

      setMessages(prev => [...prev, assistantMessage]);

      // Handle any proactive actions if needed
      if (aiResponse.actions && onActionClick) {
        // Don't auto-execute, just show the actions
      }

    } catch (error) {
      console.error('AI Chat error:', error);
      
      // Fallback to client-side AI service
      try {
        const fallbackResponse = await aiService.getChatbotResponse(
          userMessage.content,
          'Unknown',
          messages.slice(-3).map(m => ({ role: m.role, content: m.content }))
        );

        const assistantMessage: Message = {
          id: `msg_${Date.now()}`,
          role: 'assistant',
          content: fallbackResponse.message,
          timestamp: new Date(),
          type: fallbackResponse.type as any,
          suggestions: fallbackResponse.suggestions
        };

        setMessages(prev => [...prev, assistantMessage]);
      } catch (fallbackError) {
        console.error('Fallback AI error:', fallbackError);
        
        const errorMessage: Message = {
          id: `msg_${Date.now()}`,
          role: 'assistant',
          content: "I'm experiencing some technical difficulties, but I'm still here to help! Please try rephrasing your question or use one of the suggestions below.",
          timestamp: new Date(),
          type: 'suggestions',
          suggestions: [
            '✈️ Search flights',
            '🏨 Find hotels',
            '🍽️ Restaurant recommendations',
            '🗺️ Plan a trip',
            '❓ Travel tips'
          ]
        };

        setMessages(prev => [...prev, errorMessage]);
      }
    } finally {
      setIsLoading(false);
    }
  };

  const handleKeyPress = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSendMessage();
    }
  };

  const handleVoiceToggle = () => {
    if (!recognition) {
      toast({
        title: "Voice Not Supported",
        description: "Voice recognition is not supported in this browser.",
        variant: "destructive",
      });
      return;
    }

    if (isListening) {
      recognition.stop();
      setIsListening(false);
    } else {
      recognition.start();
      setIsListening(true);
    }
  };

  const handleSuggestionClick = (suggestion: string) => {
    setCurrentMessage(suggestion);
    inputRef.current?.focus();
  };

  const handleActionClick = (action: { type: string; label: string; payload: any }) => {
    if (onActionClick) {
      onActionClick({ type: action.type, payload: action.payload });
    } else {
      toast({
        title: "Action Available",
        description: `${action.label} - Feature integration needed`,
      });
    }
  };

  const formatTime = (date: Date) => {
    return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  };

  const getContextIcon = () => {
    switch (context) {
      case 'flights': return <Plane className="h-4 w-4" />;
      case 'hotels': return <Hotel className="h-4 w-4" />;
      case 'restaurants': return <MapPin className="h-4 w-4" />;
      case 'trip-planning': return <Calendar className="h-4 w-4" />;
      default: return <Sparkles className="h-4 w-4" />;
    }
  };

  if (minimized) {
    return (
      <div className={cn("fixed bottom-4 right-4 z-50", className)}>
        <Button
          onClick={onToggleMinimized}
          className="rounded-full h-14 w-14 bg-gradient-to-r from-blue-500 to-purple-600 hover:from-blue-600 hover:to-purple-700 shadow-lg"
        >
          {getContextIcon()}
        </Button>
      </div>
    );
  }

  return (
    <Card className={cn("flex flex-col h-[600px] w-96 shadow-2xl border-2 border-gradient-to-r from-blue-500 to-purple-600", className)}>
      <CardHeader className="pb-2 bg-gradient-to-r from-blue-50 to-purple-50 dark:from-gray-800 dark:to-gray-900">
        <div className="flex items-center justify-between">
          <CardTitle className="flex items-center gap-2 text-lg">
            <Bot className="h-5 w-5 text-blue-600" />
            AI Travel Assistant
          </CardTitle>
          <div className="flex items-center gap-2">
            <Badge variant="secondary" className="flex items-center gap-1">
              {getContextIcon()}
              {context}
            </Badge>
            {onToggleMinimized && (
              <Button variant="ghost" size="sm" onClick={onToggleMinimized}>
                <Minimize2 className="h-4 w-4" />
              </Button>
            )}
          </div>
        </div>
      </CardHeader>

      <CardContent className="flex-1 flex flex-col p-4 space-y-4">
        <ScrollArea className="flex-1 pr-4">
          <div className="space-y-4">
            {messages.map((message) => (
              <div
                key={message.id}
                className={cn(
                  "flex items-start gap-3 p-3 rounded-lg",
                  message.role === 'user' 
                    ? "bg-blue-100 dark:bg-blue-900/30 ml-4" 
                    : "bg-gray-100 dark:bg-gray-800 mr-4"
                )}
              >
                <div className={cn(
                  "flex-shrink-0 w-8 h-8 rounded-full flex items-center justify-center text-white",
                  message.role === 'user'
                    ? "bg-blue-600"
                    : "bg-gradient-to-r from-purple-500 to-blue-500"
                )}>
                  {message.role === 'user' ? (
                    <User className="h-4 w-4" />
                  ) : (
                    <Bot className="h-4 w-4" />
                  )}
                </div>
                
                <div className="flex-1 space-y-2">
                  <div className="text-sm whitespace-pre-wrap leading-relaxed">
                    {message.content}
                  </div>
                  
                  {message.suggestions && message.suggestions.length > 0 && (
                    <div className="flex flex-wrap gap-2 mt-3">
                      {message.suggestions.map((suggestion, index) => (
                        <Button
                          key={index}
                          variant="outline"
                          size="sm"
                          onClick={() => handleSuggestionClick(suggestion)}
                          className="text-xs h-7 hover:bg-blue-50 dark:hover:bg-blue-900/30"
                        >
                          {suggestion}
                        </Button>
                      ))}
                    </div>
                  )}
                  
                  {message.actions && message.actions.length > 0 && (
                    <div className="flex flex-wrap gap-2 mt-3">
                      {message.actions.map((action, index) => (
                        <Button
                          key={index}
                          size="sm"
                          onClick={() => handleActionClick(action)}
                          className="text-xs h-8 bg-gradient-to-r from-blue-500 to-purple-600 hover:from-blue-600 hover:to-purple-700"
                        >
                          {action.label}
                        </Button>
                      ))}
                    </div>
                  )}
                  
                  <div className="text-xs text-gray-500 mt-2">
                    {formatTime(message.timestamp)}
                  </div>
                </div>
              </div>
            ))}
            
            {isLoading && (
              <div className="flex items-center gap-3 p-3 rounded-lg bg-gray-100 dark:bg-gray-800 mr-4">
                <div className="w-8 h-8 rounded-full bg-gradient-to-r from-purple-500 to-blue-500 flex items-center justify-center text-white">
                  <Bot className="h-4 w-4" />
                </div>
                <div className="flex items-center gap-2">
                  <Loader2 className="h-4 w-4 animate-spin text-blue-600" />
                  <span className="text-sm text-gray-600 dark:text-gray-300">AI is thinking...</span>
                </div>
              </div>
            )}
            
            <div ref={messagesEndRef} />
          </div>
        </ScrollArea>

        <Separator />

        <div className="flex gap-2">
          <div className="flex-1 relative">
            <Input
              ref={inputRef}
              value={currentMessage}
              onChange={(e) => setCurrentMessage(e.target.value)}
              onKeyPress={handleKeyPress}
              placeholder={`Ask your AI travel assistant about ${context}...`}
              disabled={isLoading}
              className="pr-12"
            />
            {recognition && (
              <Button
                variant="ghost"
                size="sm"
                onClick={handleVoiceToggle}
                disabled={isLoading}
                className={cn(
                  "absolute right-2 top-1/2 transform -translate-y-1/2 h-8 w-8 p-0",
                  isListening && "text-red-500 animate-pulse"
                )}
              >
                {isListening ? (
                  <MicOff className="h-4 w-4" />
                ) : (
                  <Mic className="h-4 w-4" />
                )}
              </Button>
            )}
          </div>
          
          <Button
            onClick={handleSendMessage}
            disabled={!currentMessage.trim() || isLoading}
            className="h-10 w-10 p-0 bg-gradient-to-r from-blue-500 to-purple-600 hover:from-blue-600 hover:to-purple-700"
          >
            {isLoading ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Send className="h-4 w-4" />
            )}
          </Button>
        </div>

        <div className="text-xs text-center text-gray-500 dark:text-gray-400">
          🤖 Powered by AI • Context-aware • Voice-enabled
        </div>
      </CardContent>
    </Card>
  );
}