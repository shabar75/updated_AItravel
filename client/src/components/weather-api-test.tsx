import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsTrigger, TabsList } from "@/components/ui/tabs";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";

interface WeatherApiStatus {
  apiKeyConfigured: boolean;
  useFallbackEnabled: boolean;
  serviceName: string;
  serviceStatus: string;
  message: string;
}

interface Coordinates {
  lat: number;
  lon: number;
}

interface CurrentWeather {
  location: string;
  coordinates: Coordinates;
  temperature: number;
  feelsLike: number;
  humidity: number;
  pressure: number;
  windSpeed: number;
  windDirection: number;
  description: string;
  icon: string;
  timestamp: string;
  main: string;
  sunrise: number;
  sunset: number;
  timezone: number;
}

interface DailyForecast {
  date: string;
  temperature: {
    min: number;
    max: number;
    day: number;
    night: number;
  };
  feelsLike: {
    day: number;
    night: number;
  };
  pressure: number;
  humidity: number;
  windSpeed: number;
  windDirection: number;
  weather: {
    main: string;
    description: string;
    icon: string;
  };
  pop: number;
  rain?: number;
  snow?: number;
  uvi: number;
}

interface WeatherForecast {
  location: string;
  daily: DailyForecast[];
  timezone: number;
}

const WeatherApiTest: React.FC = () => {
  const [apiStatus, setApiStatus] = useState<WeatherApiStatus | null>(null);
  const [currentWeather, setCurrentWeather] = useState<CurrentWeather | null>(null);
  const [forecast, setForecast] = useState<WeatherForecast | null>(null);
  const [fallbackWeather, setFallbackWeather] = useState<CurrentWeather | null>(null);
  const [fallbackForecast, setFallbackForecast] = useState<WeatherForecast | null>(null);
  const [city, setCity] = useState("London");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    checkApiStatus();
  }, []);

  const checkApiStatus = async () => {
    try {
      setLoading(true);
      const response = await axios.get('/api/weather/status');
      setApiStatus(response.data.data);
      setError(null);
    } catch (err) {
      setError('Failed to check API status');
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const fetchCurrentWeather = async () => {
    try {
      setLoading(true);
      const response = await axios.get(`/api/weather/current/city/${city}`);
      setCurrentWeather(response.data.data);
      setError(null);
    } catch (err) {
      setError('Failed to fetch current weather');
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const fetchForecast = async () => {
    try {
      setLoading(true);
      const response = await axios.get(`/api/weather/forecast/city/${city}`);
      setForecast(response.data.data);
      setError(null);
    } catch (err) {
      setError('Failed to fetch weather forecast');
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const fetchFallbackWeather = async () => {
    try {
      setLoading(true);
      const response = await axios.get(`/api/weather/test/fallback/current/${city}`);
      setFallbackWeather(response.data.data);
      setError(null);
    } catch (err) {
      setError('Failed to fetch fallback weather');
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const fetchFallbackForecast = async () => {
    try {
      setLoading(true);
      const response = await axios.get(`/api/weather/test/fallback/forecast/${city}`);
      setFallbackForecast(response.data.data);
      setError(null);
    } catch (err) {
      setError('Failed to fetch fallback forecast');
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const getFormattedDate = (isoString: string) => {
    const date = new Date(isoString);
    return date.toLocaleDateString('en-US', {
      weekday: 'short',
      month: 'short',
      day: 'numeric',
      year: 'numeric'
    });
  };

  const getWeatherIcon = (icon: string) => {
    return `https://openweathermap.org/img/wn/${icon}@2x.png`;
  };

  return (
    <div className="container mx-auto p-4">
      <h1 className="text-2xl font-bold mb-4">Weather API Test Page</h1>
      
      {error && (
        <div className="bg-red-100 border border-red-400 text-red-700 px-4 py-3 rounded mb-4">
          {error}
        </div>
      )}
      
      <Card className="mb-6">
        <CardHeader>
          <CardTitle>API Status</CardTitle>
          <CardDescription>Check if the weather API is configured properly</CardDescription>
        </CardHeader>
        <CardContent>
          {apiStatus ? (
            <div>
              <p><strong>Service:</strong> {apiStatus.serviceName}</p>
              <p><strong>Status:</strong> {apiStatus.serviceStatus}</p>
              <p><strong>API Key:</strong> {apiStatus.apiKeyConfigured ? 'Configured' : 'Missing'}</p>
              <p><strong>Fallback:</strong> {apiStatus.useFallbackEnabled ? 'Enabled' : 'Disabled'}</p>
              <p><strong>Message:</strong> {apiStatus.message}</p>
            </div>
          ) : (
            <p>No status data available</p>
          )}
        </CardContent>
        <CardFooter>
          <Button onClick={checkApiStatus} disabled={loading}>
            {loading ? 'Checking...' : 'Refresh Status'}
          </Button>
        </CardFooter>
      </Card>
      
      <div className="mb-6">
        <Label htmlFor="city">City</Label>
        <div className="flex gap-2 mt-1">
          <Input
            id="city"
            value={city}
            onChange={(e) => setCity(e.target.value)}
            placeholder="Enter city name"
          />
        </div>
      </div>
      
      <Tabs defaultValue="live">
        <TabsList className="mb-4">
          <TabsTrigger value="live">Live Weather</TabsTrigger>
          <TabsTrigger value="fallback">Fallback Data</TabsTrigger>
        </TabsList>
        
        <TabsContent value="live">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <Card>
              <CardHeader>
                <CardTitle>Current Weather</CardTitle>
                <CardDescription>Real-time weather data from OpenWeatherMap API</CardDescription>
              </CardHeader>
              <CardContent>
                {currentWeather ? (
                  <div>
                    <div className="flex items-center mb-4">
                      <img 
                        src={getWeatherIcon(currentWeather.icon)} 
                        alt={currentWeather.description}
                        className="w-16 h-16 mr-4" 
                      />
                      <div>
                        <h3 className="text-xl font-semibold">{currentWeather.location}</h3>
                        <p className="text-gray-600">{getFormattedDate(currentWeather.timestamp)}</p>
                      </div>
                    </div>
                    
                    <div className="grid grid-cols-2 gap-4">
                      <div>
                        <p className="text-3xl font-bold">{Math.round(currentWeather.temperature)}°C</p>
                        <p className="text-gray-600">Feels like: {Math.round(currentWeather.feelsLike)}°C</p>
                        <p className="capitalize">{currentWeather.description}</p>
                      </div>
                      
                      <div className="space-y-1">
                        <p><strong>Humidity:</strong> {currentWeather.humidity}%</p>
                        <p><strong>Pressure:</strong> {currentWeather.pressure} hPa</p>
                        <p><strong>Wind:</strong> {currentWeather.windSpeed} m/s</p>
                      </div>
                    </div>
                  </div>
                ) : (
                  <p>No weather data available</p>
                )}
              </CardContent>
              <CardFooter>
                <Button onClick={fetchCurrentWeather} disabled={loading || !city}>
                  {loading ? 'Loading...' : 'Get Current Weather'}
                </Button>
              </CardFooter>
            </Card>
            
            <Card>
              <CardHeader>
                <CardTitle>Weather Forecast</CardTitle>
                <CardDescription>5-day forecast from OpenWeatherMap API</CardDescription>
              </CardHeader>
              <CardContent>
                {forecast ? (
                  <div>
                    <h3 className="text-xl font-semibold mb-4">{forecast.location}</h3>
                    <div className="space-y-4">
                      {forecast.daily.slice(0, 5).map((day, index) => (
                        <div key={index} className="flex items-center p-2 border-b last:border-0">
                          <div className="w-24">
                            <p className="font-medium">{getFormattedDate(day.date).split(',')[0]}</p>
                          </div>
                          <div className="w-16 flex justify-center">
                            <img 
                              src={getWeatherIcon(day.weather.icon)} 
                              alt={day.weather.description}
                              className="w-10 h-10" 
                            />
                          </div>
                          <div className="w-32 text-center">
                            <p className="capitalize text-sm">{day.weather.description}</p>
                          </div>
                          <div className="flex-1 text-right">
                            <p>
                              <span className="font-semibold">{Math.round(day.temperature.max)}°</span>
                              <span className="text-gray-500 ml-2">{Math.round(day.temperature.min)}°</span>
                            </p>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                ) : (
                  <p>No forecast data available</p>
                )}
              </CardContent>
              <CardFooter>
                <Button onClick={fetchForecast} disabled={loading || !city}>
                  {loading ? 'Loading...' : 'Get Weather Forecast'}
                </Button>
              </CardFooter>
            </Card>
          </div>
        </TabsContent>
        
        <TabsContent value="fallback">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <Card>
              <CardHeader>
                <CardTitle>Fallback Current Weather</CardTitle>
                <CardDescription>Synthetic weather data for demonstration</CardDescription>
              </CardHeader>
              <CardContent>
                {fallbackWeather ? (
                  <div>
                    <div className="flex items-center mb-4">
                      <img 
                        src={getWeatherIcon(fallbackWeather.icon)} 
                        alt={fallbackWeather.description}
                        className="w-16 h-16 mr-4" 
                      />
                      <div>
                        <h3 className="text-xl font-semibold">{fallbackWeather.location}</h3>
                        <p className="text-gray-600">{getFormattedDate(fallbackWeather.timestamp)}</p>
                      </div>
                    </div>
                    
                    <div className="grid grid-cols-2 gap-4">
                      <div>
                        <p className="text-3xl font-bold">{Math.round(fallbackWeather.temperature)}°C</p>
                        <p className="text-gray-600">Feels like: {Math.round(fallbackWeather.feelsLike)}°C</p>
                        <p className="capitalize">{fallbackWeather.description}</p>
                      </div>
                      
                      <div className="space-y-1">
                        <p><strong>Humidity:</strong> {fallbackWeather.humidity}%</p>
                        <p><strong>Pressure:</strong> {fallbackWeather.pressure} hPa</p>
                        <p><strong>Wind:</strong> {fallbackWeather.windSpeed} m/s</p>
                      </div>
                    </div>
                    
                    <div className="mt-4 bg-yellow-50 p-2 rounded">
                      <p className="text-sm text-yellow-700">
                        <strong>Note:</strong> This is synthetic data generated for demonstration purposes when the real API is unavailable.
                      </p>
                    </div>
                  </div>
                ) : (
                  <p>No fallback weather data available</p>
                )}
              </CardContent>
              <CardFooter>
                <Button onClick={fetchFallbackWeather} disabled={loading || !city}>
                  {loading ? 'Loading...' : 'Get Fallback Weather'}
                </Button>
              </CardFooter>
            </Card>
            
            <Card>
              <CardHeader>
                <CardTitle>Fallback Weather Forecast</CardTitle>
                <CardDescription>Synthetic forecast data for demonstration</CardDescription>
              </CardHeader>
              <CardContent>
                {fallbackForecast ? (
                  <div>
                    <h3 className="text-xl font-semibold mb-4">{fallbackForecast.location}</h3>
                    <div className="space-y-4">
                      {fallbackForecast.daily.slice(0, 5).map((day, index) => (
                        <div key={index} className="flex items-center p-2 border-b last:border-0">
                          <div className="w-24">
                            <p className="font-medium">{getFormattedDate(day.date).split(',')[0]}</p>
                          </div>
                          <div className="w-16 flex justify-center">
                            <img 
                              src={getWeatherIcon(day.weather.icon)} 
                              alt={day.weather.description}
                              className="w-10 h-10" 
                            />
                          </div>
                          <div className="w-32 text-center">
                            <p className="capitalize text-sm">{day.weather.description}</p>
                          </div>
                          <div className="flex-1 text-right">
                            <p>
                              <span className="font-semibold">{Math.round(day.temperature.max)}°</span>
                              <span className="text-gray-500 ml-2">{Math.round(day.temperature.min)}°</span>
                            </p>
                          </div>
                        </div>
                      ))}
                    </div>
                    
                    <div className="mt-4 bg-yellow-50 p-2 rounded">
                      <p className="text-sm text-yellow-700">
                        <strong>Note:</strong> This is synthetic data generated for demonstration purposes when the real API is unavailable.
                      </p>
                    </div>
                  </div>
                ) : (
                  <p>No fallback forecast data available</p>
                )}
              </CardContent>
              <CardFooter>
                <Button onClick={fetchFallbackForecast} disabled={loading || !city}>
                  {loading ? 'Loading...' : 'Get Fallback Forecast'}
                </Button>
              </CardFooter>
            </Card>
          </div>
        </TabsContent>
      </Tabs>
      
      <div className="mt-8 text-sm text-gray-500">
        <p>
          <strong>Note:</strong> This page demonstrates the Weather API with both real-time data from OpenWeatherMap 
          and the fallback system that provides synthetic data when the API is unavailable.
        </p>
      </div>
    </div>
  );
};

export default WeatherApiTest;