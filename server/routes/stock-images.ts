import express from 'express';
import axios from 'axios';

const router = express.Router();

// Interface for stock image response
interface StockImageResponse {
  images: Array<{
    id: string;
    urls: {
      regular: string;
      full: string;
      small: string;
    };
    alt_description: string;
    description: string;
  }>;
}

// GET/POST /api/stock-images - Fetch stock images for destinations
router.post('/', async (req, res) => {
  try {
    const { description, limit = 1, orientation = 'horizontal' } = req.body;

    if (!description) {
      return res.status(400).json({ error: 'Description is required' });
    }

    // Use Unsplash API for high-quality travel images
    const unsplashUrl = 'https://api.unsplash.com/search/photos';
    const accessKey = process.env.UNSPLASH_ACCESS_KEY;

    if (!accessKey) {
      // Fallback to curated destination images if no API key
      const fallbackImages = getFallbackImages(description);
      return res.json({ images: fallbackImages });
    }

    const response = await axios.get(unsplashUrl, {
      params: {
        query: description,
        per_page: limit,
        orientation: orientation,
        client_id: accessKey
      },
      timeout: 10000
    });

    const images = response.data.results.map((photo: any) => ({
      id: photo.id,
      urls: {
        regular: photo.urls.regular,
        full: photo.urls.full,
        small: photo.urls.small
      },
      alt_description: photo.alt_description || description,
      description: photo.description || description
    }));

    res.json({ images });

  } catch (error: any) {
    console.error('Error fetching stock images:', error.message);
    
    // Fallback to curated images on error
    const fallbackImages = getFallbackImages(req.body.description || 'travel destination');
    res.json({ images: fallbackImages });
  }
});

// Enhanced fallback function with specific place images
function getFallbackImages(description: string): StockImageResponse['images'] {
  const lowerDesc = description.toLowerCase();
  
  // Specific places and activities with unique curated images
  const specificPlaceImages: { [key: string]: string } = {
    // Dubai specific places - Each location has unique image
    'burj khalifa': 'https://images.unsplash.com/photo-1512453979798-5ea266f8880c?w=800&h=600&fit=crop',
    'palm jumeirah': 'https://images.unsplash.com/photo-1582672060674-bc2bd808a8b5?w=800&h=600&fit=crop',
    'dubai mall': 'https://images.unsplash.com/photo-1590736969955-71cc94901144?w=800&h=600&fit=crop',
    'burj al arab': 'https://images.unsplash.com/photo-1569562211093-4ed0d0758f12?w=800&h=600&fit=crop',
    'dubai marina': 'https://images.unsplash.com/photo-1588619524551-986de8d5ad61?w=800&h=600&fit=crop',
    'gold souk': 'https://images.unsplash.com/photo-1578497563958-1e6e6dda6fba?w=800&h=600&fit=crop',
    'spice souk': 'https://images.unsplash.com/photo-1610296669228-602fa827fc1f?w=800&h=600&fit=crop',
    'dubai fountain': 'https://images.unsplash.com/photo-1580836472043-6fa094e13e6b?w=800&h=600&fit=crop',
    'jumeirah beach': 'https://images.unsplash.com/photo-1544551763-46a013bb70d5?w=800&h=600&fit=crop',
    'desert safari': 'https://images.unsplash.com/photo-1578906787477-80d4eb1c2b14?w=800&h=600&fit=crop',
    'dubai creek': 'https://images.unsplash.com/photo-1578497491319-f0de8cc2e6bd?w=800&h=600&fit=crop',
    'atlantis': 'https://images.unsplash.com/photo-1584464491033-06628f3a6b7b?w=800&h=600&fit=crop',
    
    // Paris specific places - Each landmark has unique image
    'eiffel tower': 'https://images.unsplash.com/photo-1502602898536-47ad22581b52?w=800&h=600&fit=crop',
    'louvre museum': 'https://images.unsplash.com/photo-1499856871958-5b9627545d1a?w=800&h=600&fit=crop',
    'notre dame': 'https://images.unsplash.com/photo-1549144511-f099e773c147?w=800&h=600&fit=crop',
    'champs elysees': 'https://images.unsplash.com/photo-1431274172761-fca41d930114?w=800&h=600&fit=crop',
    'montmartre': 'https://images.unsplash.com/photo-1539816328501-9a29bb5e5490?w=800&h=600&fit=crop',
    'arc de triomphe': 'https://images.unsplash.com/photo-1548947455-3c5c8c3e5e33?w=800&h=600&fit=crop',
    'sacre coeur': 'https://images.unsplash.com/photo-1583422409516-2895a77efded?w=800&h=600&fit=crop',
    'versailles': 'https://images.unsplash.com/photo-1528825871115-3581a5387919?w=800&h=600&fit=crop',
    
    // Tokyo specific places - Each location has unique image
    'tokyo tower': 'https://images.unsplash.com/photo-1540959733332-eab4deabeeaf?w=800&h=600&fit=crop',
    'senso-ji temple': 'https://images.unsplash.com/photo-1503899036084-c55cdd92da26?w=800&h=600&fit=crop',
    'shibuya crossing': 'https://images.unsplash.com/photo-1542051841857-5f90071e7989?w=800&h=600&fit=crop',
    'meiji shrine': 'https://images.unsplash.com/photo-1528164344705-47542687000d?w=800&h=600&fit=crop',
    'tsukiji fish market': 'https://images.unsplash.com/photo-1553964166-9a45c45e8a47?w=800&h=600&fit=crop',
    'harajuku': 'https://images.unsplash.com/photo-1548630826-2ec01a5c7cd1?w=800&h=600&fit=crop',
    'skytree': 'https://images.unsplash.com/photo-1532236204992-f5e85c0413f0?w=800&h=600&fit=crop',
    'imperial palace': 'https://images.unsplash.com/photo-1415604934674-561df9abf539?w=800&h=600&fit=crop',
    
    // London specific places - Each landmark has unique image
    'big ben': 'https://images.unsplash.com/photo-1513635269975-59663e0ac1ad?w=800&h=600&fit=crop',
    'tower bridge': 'https://images.unsplash.com/photo-1520986606214-8b456906c813?w=800&h=600&fit=crop',
    'buckingham palace': 'https://images.unsplash.com/photo-1529655683826-aba9b3e77383?w=800&h=600&fit=crop',
    'british museum': 'https://images.unsplash.com/photo-1582555172866-f73bb12a2ab3?w=800&h=600&fit=crop',
    'london eye': 'https://images.unsplash.com/photo-1529424499764-8d19ad2353ae?w=800&h=600&fit=crop',
    'westminster abbey': 'https://images.unsplash.com/photo-1571645763948-3bbc4fea55cf?w=800&h=600&fit=crop',
    'tower of london': 'https://images.unsplash.com/photo-1617469767053-d3b523a0b982?w=800&h=600&fit=crop',
    'st pauls cathedral': 'https://images.unsplash.com/photo-1548729714-c5b5e6b821b9?w=800&h=600&fit=crop',
    
    // New York specific places - Each landmark has unique image
    'statue of liberty': 'https://images.unsplash.com/photo-1496442226666-8d4d0e62e6e9?w=800&h=600&fit=crop',
    'times square': 'https://images.unsplash.com/photo-1485738422979-f5c462d49f74?w=800&h=600&fit=crop',
    'central park': 'https://images.unsplash.com/photo-1559827260-dc66d52bef19?w=800&h=600&fit=crop',
    'brooklyn bridge': 'https://images.unsplash.com/photo-1486299267070-83823f5448dd?w=800&h=600&fit=crop',
    'empire state building': 'https://images.unsplash.com/photo-1581833971358-2c8b550f87b3?w=800&h=600&fit=crop',
    'high line': 'https://images.unsplash.com/photo-1552832230-c0197040d963?w=800&h=600&fit=crop',
    'one world trade': 'https://images.unsplash.com/photo-1508018086451-baeea8048874?w=800&h=600&fit=crop',
    'rockefeller center': 'https://images.unsplash.com/photo-1518811689717-de9b6e7bb632?w=800&h=600&fit=crop',
    
    // Activity-specific images - Each type has unique image
    'restaurant': 'https://images.unsplash.com/photo-1517248135467-4c7edcad34c4?w=800&h=600&fit=crop',
    'dining': 'https://images.unsplash.com/photo-1551632811-561732d1e306?w=800&h=600&fit=crop',
    'food': 'https://images.unsplash.com/photo-1414235077428-338989a2e8c0?w=800&h=600&fit=crop',
    'cafe': 'https://images.unsplash.com/photo-1501339847302-ac426a4a7cbb?w=800&h=600&fit=crop',
    'hotel': 'https://images.unsplash.com/photo-1551882547-ff40c63fe5fa?w=800&h=600&fit=crop',
    'museum': 'https://images.unsplash.com/photo-1594736797933-d0d7c1b5bc23?w=800&h=600&fit=crop',
    'art gallery': 'https://images.unsplash.com/photo-1547036967-23d11aacaee0?w=800&h=600&fit=crop',
    'beach': 'https://images.unsplash.com/photo-1507525428034-b723cf961d3e?w=800&h=600&fit=crop',
    'park': 'https://images.unsplash.com/photo-1441974231531-c6227db76b6e?w=800&h=600&fit=crop',
    'garden': 'https://images.unsplash.com/photo-1416879595882-3373a0480b5b?w=800&h=600&fit=crop',
    'shopping': 'https://images.unsplash.com/photo-1542838132-92c53300491e?w=800&h=600&fit=crop',
    'market': 'https://images.unsplash.com/photo-1555529669-e69e7aa0ba9a?w=800&h=600&fit=crop',
    'temple': 'https://images.unsplash.com/photo-1539650116574-75c0c6d0e4ed?w=800&h=600&fit=crop',
    'mosque': 'https://images.unsplash.com/photo-1564769625392-651b0ac2aa1b?w=800&h=600&fit=crop',
    'church': 'https://images.unsplash.com/photo-1528143358888-6d3c7f67bd5d?w=800&h=600&fit=crop',
    'palace': 'https://images.unsplash.com/photo-1548625361-720b59b5ba93?w=800&h=600&fit=crop',
    'castle': 'https://images.unsplash.com/photo-1520637836862-4d197d17c0a4?w=800&h=600&fit=crop',
    'bridge': 'https://images.unsplash.com/photo-1511593358241-7eea1f3c84e5?w=800&h=600&fit=crop',
    'tower': 'https://images.unsplash.com/photo-1549180030-48bf079fb38a?w=800&h=600&fit=crop',
    'skyline': 'https://images.unsplash.com/photo-1449824913935-59a10b8d2000?w=800&h=600&fit=crop',
    'mountain': 'https://images.unsplash.com/photo-1506905925346-21bda4d32df4?w=800&h=600&fit=crop',
    'desert': 'https://images.unsplash.com/photo-1451337516015-6b6e9a44a8a3?w=800&h=600&fit=crop',
    'observatory': 'https://images.unsplash.com/photo-1446776877081-d282a0f896e2?w=800&h=600&fit=crop',
    'aquarium': 'https://images.unsplash.com/photo-1566734550807-a817d91fd5f8?w=800&h=600&fit=crop',
    'zoo': 'https://images.unsplash.com/photo-1598301257982-0cf014dabbcd?w=800&h=600&fit=crop',
    'spa': 'https://images.unsplash.com/photo-1571019613454-1cb2f99b2d8b?w=800&h=600&fit=crop',
    'golf': 'https://images.unsplash.com/photo-1535131749006-b7f58c99034b?w=800&h=600&fit=crop',
    'marina': 'https://images.unsplash.com/photo-1566649935058-8de02dcd7ad0?w=800&h=600&fit=crop',
    'waterpark': 'https://images.unsplash.com/photo-1544198365-f5d60b6d8190?w=800&h=600&fit=crop'
  };

  // City fallback images
  const destinationImages: { [key: string]: string } = {
    'dubai': 'https://images.unsplash.com/photo-1512453979798-5ea266f8880c?w=800&h=600&fit=crop',
    'paris': 'https://images.unsplash.com/photo-1502602898536-47ad22581b52?w=800&h=600&fit=crop',
    'tokyo': 'https://images.unsplash.com/photo-1540959733332-eab4deabeeaf?w=800&h=600&fit=crop',
    'new york': 'https://images.unsplash.com/photo-1496442226666-8d4d0e62e6e9?w=800&h=600&fit=crop',
    'london': 'https://images.unsplash.com/photo-1520637836862-4d197d17c0a4?w=800&h=600&fit=crop',
    'rome': 'https://images.unsplash.com/photo-1552832230-c0197040d963?w=800&h=600&fit=crop',
    'bangkok': 'https://images.unsplash.com/photo-1508009603885-50cf7c579365?w=800&h=600&fit=crop',
    'sydney': 'https://images.unsplash.com/photo-1506905925346-21bda4d32df4?w=800&h=600&fit=crop',
    'barcelona': 'https://images.unsplash.com/photo-1558642452-9d2a7deb7f62?w=800&h=600&fit=crop',
    'amsterdam': 'https://images.unsplash.com/photo-1534351590666-13e3e96b5017?w=800&h=600&fit=crop',
    'singapore': 'https://images.unsplash.com/photo-1525625293386-3f8f99389edd?w=800&h=600&fit=crop',
    'istanbul': 'https://images.unsplash.com/photo-1541432901042-2d8bd64b4a9b?w=800&h=600&fit=crop',
    'seoul': 'https://images.unsplash.com/photo-1549693578-d683be217e58?w=800&h=600&fit=crop',
    'hong kong': 'https://images.unsplash.com/photo-1536431311719-398b6704d4cc?w=800&h=600&fit=crop',
    'mumbai': 'https://images.unsplash.com/photo-1570168007204-dfb528c6958f?w=800&h=600&fit=crop',
    'cairo': 'https://images.unsplash.com/photo-1593876862270-4e4ec5ebc160?w=800&h=600&fit=crop',
    'rio de janeiro': 'https://images.unsplash.com/photo-1483729558449-99ef09a8c325?w=800&h=600&fit=crop',
    'los angeles': 'https://images.unsplash.com/photo-1581833971358-2c8b550f87b3?w=800&h=600&fit=crop',
    'miami': 'https://images.unsplash.com/photo-1506905925346-21bda4d32df4?w=800&h=600&fit=crop',
    'san francisco': 'https://images.unsplash.com/photo-1506905925346-21bda4d32df4?w=800&h=600&fit=crop'
  };

  // First, try to find specific place/activity match for more precise images
  for (const [place, imageUrl] of Object.entries(specificPlaceImages)) {
    if (lowerDesc.includes(place)) {
      return [{
        id: `fallback-${place}`,
        urls: {
          regular: imageUrl,
          full: imageUrl,
          small: imageUrl
        },
        alt_description: `Beautiful view of ${place}`,
        description: `Travel destination: ${place}`
      }];
    }
  }

  // Then try to find a matching destination
  for (const [dest, imageUrl] of Object.entries(destinationImages)) {
    if (lowerDesc.includes(dest)) {
      return [{
        id: `fallback-${dest}`,
        urls: {
          regular: imageUrl,
          full: imageUrl,
          small: imageUrl
        },
        alt_description: `Beautiful view of ${dest}`,
        description: `Travel destination: ${dest}`
      }];
    }
  }

  // Generic travel images as final fallback
  const genericImages = [
    'https://images.unsplash.com/photo-1488646953014-85cb44e25828?w=800&h=600&fit=crop',
    'https://images.unsplash.com/photo-1539650116574-75c0c6d73aeb?w=800&h=600&fit=crop',
    'https://images.unsplash.com/photo-1502920917128-1aa500764cbd?w=800&h=600&fit=crop',
    'https://images.unsplash.com/photo-1469474968028-56623f02e42e?w=800&h=600&fit=crop',
    'https://images.unsplash.com/photo-1506905925346-21bda4d32df4?w=800&h=600&fit=crop'
  ];

  const randomImage = genericImages[Math.floor(Math.random() * genericImages.length)];
  
  return [{
    id: 'fallback-generic',
    urls: {
      regular: randomImage,
      full: randomImage,
      small: randomImage
    },
    alt_description: 'Beautiful travel destination',
    description: 'Travel destination'
  }];
}

export default router;