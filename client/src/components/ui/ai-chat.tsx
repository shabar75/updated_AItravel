import { useState, useRef, useEffect } from 'react';
import { Button } from "./button";
import { Input } from "./input";
import { ScrollArea } from "./scroll-area";
import { useToast } from "@/hooks/use-toast";
import { Bot, User, Loader2, Send } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { useLocation } from 'wouter';
import { useAIChat } from '@/hooks/use-ai-chat';
import { InAppBookingModal } from './in-app-booking-modal';

interface AIChatProps {
  onError?: () => void;
}

export function AIChat({ onError }: AIChatProps) {
  const { messages, isLoading, sendMessage, handleSuggestion } = useAIChat();
  const [input, setInput] = useState('');
  const [bookingModal, setBookingModal] = useState<{
    open: boolean;
    type: 'flights' | 'hotels';
    data?: any;
  }>({ open: false, type: 'flights' });
  const scrollAreaRef = useRef<HTMLDivElement>(null);
  const { toast } = useToast();
  const [, setLocation] = useLocation();

  useEffect(() => {
    if (scrollAreaRef.current) {
      scrollAreaRef.current.scrollTop = scrollAreaRef.current.scrollHeight;
    }
  }, [messages]);

  const handleSend = () => {
    if (!input.trim() || isLoading) return;
    
    const userMessage = input.trim();
    setInput('');
    sendMessage(userMessage);
  };

  const handleAction = (action: { type: string; label: string; payload: any }) => {
    switch (action.type) {
      case 'navigate':
        setLocation(action.payload.path);
        break;
      case 'search_flights':
        setBookingModal({ open: true, type: 'flights', data: action.payload });
        break;
      case 'search_hotels':
        setBookingModal({ open: true, type: 'hotels', data: action.payload });
        break;
      case 'plan_trip':
        setLocation('/trip-planner');
        break;
      case 'quick_plan':
        setLocation('/quick-planner');
        break;
      default:
        console.log('Unknown action type:', action.type, action.payload);
        toast({
          title: "Action",
          description: `${action.label} clicked`,
          variant: "default"
        });
    }
  };

  return (
    <div className="flex flex-col h-full">
      <ScrollArea ref={scrollAreaRef} className="flex-1 p-4">
        <div className="space-y-4">
          <AnimatePresence initial={false}>
            {messages.map((message, index) => (
              <motion.div
                key={index}
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -20 }}
                className={`flex gap-3 ${
                  message.role === 'user' ? 'justify-end' : 'justify-start'
                }`}
              >
                <div
                  className={`flex gap-2 max-w-[80%] ${
                    message.role === 'user' ? 'flex-row-reverse' : 'flex-row'
                  }`}
                >
                  <div
                    className={`w-8 h-8 rounded-full flex items-center justify-center ${
                      message.role === 'user' ? 'bg-primary' : 'bg-muted'
                    }`}
                  >
                    {message.role === 'user' ? (
                      <User className="w-5 h-5 text-primary-foreground" />
                    ) : (
                      <Bot className="w-5 h-5 text-foreground" />
                    )}
                  </div>
                  <div
                    className={`rounded-lg p-3 ${
                      message.role === 'user'
                        ? 'bg-primary text-primary-foreground'
                        : 'bg-muted'
                    }`}
                  >
                    <p className="text-sm whitespace-pre-wrap">{message.content}</p>
                    
                    {/* Display suggestions */}
                    {message.role === 'assistant' && message.suggestions && message.suggestions.length > 0 && (
                      <div className="mt-3 flex flex-wrap gap-2">
                        {message.suggestions.map((suggestion, idx) => (
                          <Button
                            key={idx}
                            variant="outline"
                            size="sm"
                            onClick={() => handleSuggestion(suggestion)}
                            className="text-xs"
                          >
                            {suggestion}
                          </Button>
                        ))}
                      </div>
                    )}
                    
                    {/* Display action buttons */}
                    {message.role === 'assistant' && message.actions && message.actions.length > 0 && (
                      <div className="mt-3 flex flex-wrap gap-2">
                        {message.actions.map((action, idx) => (
                          <Button
                            key={idx}
                            variant="default"
                            size="sm"
                            onClick={() => handleAction(action)}
                            className="text-xs"
                          >
                            {action.label}
                          </Button>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              </motion.div>
            ))}
            {isLoading && (
              <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                className="flex gap-3"
              >
                <div className="w-8 h-8 rounded-full bg-muted flex items-center justify-center">
                  <Loader2 className="w-5 h-5 animate-spin" />
                </div>
                <div className="rounded-lg p-3 bg-muted">
                  <div className="flex gap-1">
                    <span className="animate-bounce">•</span>
                    <span className="animate-bounce" style={{ animationDelay: '0.2s' }}>•</span>
                    <span className="animate-bounce" style={{ animationDelay: '0.4s' }}>•</span>
                  </div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </ScrollArea>

      <div className="p-4 border-t">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            handleSend();
          }}
          className="flex gap-2"
        >
          <Input
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Ask me anything about travel..."
            className="flex-1"
          />
          <Button
            type="submit"
            size="icon"
            disabled={isLoading || !input.trim()}
          >
            {isLoading ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Send className="w-4 h-4" />
            )}
          </Button>
        </form>
      </div>
      
      {/* In-app booking modal */}
      <InAppBookingModal
        open={bookingModal.open}
        onOpenChange={(open) => setBookingModal(prev => ({ ...prev, open }))}
        type={bookingModal.type}
        initialData={bookingModal.data}
      />
    </div>
  );
}