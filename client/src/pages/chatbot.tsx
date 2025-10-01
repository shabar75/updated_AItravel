import { useState } from "react";
import { TravelChatbot } from "@/components/ui/travel-chatbot";
import { MessageSquare, Maximize2, Minimize2 } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { Button } from "@/components/ui/button";
import { TopNav } from "@/components/layout/top-nav";

export default function ChatbotPage() {
  const [isMaximized, setIsMaximized] = useState(false);

  return (
    <div className="min-h-screen bg-gradient-to-br from-background via-primary/5 to-secondary/10">
      <TopNav />
      
      <div className="container mx-auto px-4 py-8">
        <motion.div
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.5, ease: "easeOut" }}
          className={`mx-auto bg-card/95 backdrop-blur supports-[backdrop-filter]:bg-background/90 shadow-2xl border rounded-3xl overflow-hidden ${
            isMaximized ? 'w-full h-[90vh]' : 'w-full max-w-4xl h-[80vh]'
          } transition-all duration-300`}
        >
          {/* Enhanced Header */}
          <div className="p-6 border-b bg-gradient-to-r from-primary/5 via-secondary/5 to-primary/5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-4">
                <motion.div 
                  className="p-3 rounded-2xl bg-gradient-to-br from-primary/20 to-secondary/20 backdrop-blur"
                  whileHover={{ scale: 1.05 }}
                  whileTap={{ scale: 0.95 }}
                >
                  <MessageSquare className="w-8 h-8 text-primary" />
                </motion.div>
                <div>
                  <h1 className="text-3xl font-bold bg-gradient-to-r from-primary via-purple-500 to-secondary bg-clip-text text-transparent">
                    AI Travel Assistant
                  </h1>
                  <p className="text-base text-muted-foreground mt-1">
                    Your intelligent travel companion powered by advanced AI
                  </p>
                </div>
              </div>
              <Button
                variant="ghost"
                size="icon"
                onClick={() => setIsMaximized(!isMaximized)}
                className="hover:bg-primary/10 transition-colors"
              >
                {isMaximized ? <Minimize2 className="h-5 w-5" /> : <Maximize2 className="h-5 w-5" />}
              </Button>
            </div>
          </div>

          {/* Chat Interface */}
          <div className="flex-1 h-full overflow-hidden relative">
            <TravelChatbot isOpen={true} />
          </div>
        </motion.div>

        {/* Features Section */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.3, duration: 0.5 }}
          className="mt-8 grid grid-cols-1 md:grid-cols-3 gap-6 max-w-4xl mx-auto"
        >
          <div className="text-center p-6 bg-card/50 backdrop-blur rounded-2xl border">
            <div className="w-12 h-12 mx-auto mb-4 bg-gradient-to-br from-blue-500/20 to-cyan-500/20 rounded-xl flex items-center justify-center">
              🗺️
            </div>
            <h3 className="font-semibold mb-2">Smart Planning</h3>
            <p className="text-sm text-muted-foreground">Get personalized itineraries based on your preferences</p>
          </div>
          <div className="text-center p-6 bg-card/50 backdrop-blur rounded-2xl border">
            <div className="w-12 h-12 mx-auto mb-4 bg-gradient-to-br from-green-500/20 to-emerald-500/20 rounded-xl flex items-center justify-center">
              💡
            </div>
            <h3 className="font-semibold mb-2">Local Insights</h3>
            <p className="text-sm text-muted-foreground">Discover hidden gems and cultural experiences</p>
          </div>
          <div className="text-center p-6 bg-card/50 backdrop-blur rounded-2xl border">
            <div className="w-12 h-12 mx-auto mb-4 bg-gradient-to-br from-purple-500/20 to-pink-500/20 rounded-xl flex items-center justify-center">
              🎯
            </div>
            <h3 className="font-semibold mb-2">Real-time Help</h3>
            <p className="text-sm text-muted-foreground">Get instant answers and recommendations 24/7</p>
          </div>
        </motion.div>
      </div>
    </div>
  );
}