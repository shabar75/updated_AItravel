import { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';

interface SlideshowBackgroundProps {
  travelType: string; // e.g., 'adventure', 'relaxation'
}

const SlideshowBackground: React.FC<SlideshowBackgroundProps> = ({ travelType }) => {
  const [currentImageIndex, setCurrentImageIndex] = useState(0);

  // Define images for each travel type (5 images per type)
  const imageBasePath = '/public/images';
  const images = Array.from({ length: 5 }, (_, i) => `${imageBasePath}/${travelType}-${i + 1}.jpg`);

  // Slideshow transition logic
  useEffect(() => {
    const interval = setInterval(() => {
      setCurrentImageIndex((prevIndex) => (prevIndex + 1) % images.length);
    }, 5000); // Change image every 5 seconds

    return () => clearInterval(interval);
  }, [images.length]);

  return (
    <div className="fixed inset-0 z-[-1] overflow-hidden">
      <AnimatePresence>
        <motion.img
          key={currentImageIndex}
          src={images[currentImageIndex]}
          alt={`${travelType} background`}
          className="absolute inset-0 w-full h-full object-cover"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 1 }}
        />
      </AnimatePresence>
      {/* Overlay to ensure content is readable */}
      <div className="absolute inset-0 bg-black/30" />
    </div>
  );
};

export default SlideshowBackground;