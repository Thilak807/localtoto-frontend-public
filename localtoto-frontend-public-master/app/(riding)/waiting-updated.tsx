import * as Notifications from 'expo-notifications';
import * as Location from "expo-location";
import { LinearGradient } from "expo-linear-gradient";
import Animated, {
  useAnimatedStyle,
  withRepeat,
  withTiming,
  interpolate,
  useSharedValue
} from "react-native-reanimated";
import AnimatedBackground from "@/components/animatedBackground";
import api from "@/services/api";
import { useRideStore } from "@/stores/bookingConfirmStore";
import { useBookingStateStore } from "@/stores/rideStore";
import { useRouter } from "expo-router";
import { useEffect, useMemo, useState } from "react";
import { 
  Platform, 
  StyleSheet, 
  Text, 
  View, 
  ActivityIndicator, 
  Dimensions,
  TouchableOpacity 
} from "react-native";
import LoadingOverlay from '@/components/loadingOverlay';
import MyButton from '@/components/button';
import OlaMaps from 'react-native-ola-maps';

type LocationState = Location.LocationObject | null;

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldPlaySound: false,
    shouldSetBadge: true,
    shouldShowBanner: true,
    shouldShowList: true,
  })
});

const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get('window');

const WaitingUpdated = () => {
  // State management
  const [expoPushToken, setExpoPushToken] = useState('');
  const [channels, setChannels] = useState<Notifications.NotificationChannel[]>([]);
  const [notification, setNotification] = useState<Notifications.Notification | undefined>(undefined);
  const [mapReady, setMapReady] = useState(false);
  const [location, setLocation] = useState<LocationState>(null);
  const [onlineDrivers, setOnlineDrivers] = useState<{ lat: number; lng: number }[]>([]);
  const [onlineCount, setOnlineCount] = useState<number>(0);
  const [expired, setExpired] = useState<boolean>(false);
  const [waitingTime, setWaitingTime] = useState<number>(0);
  const [currentStep, setCurrentStep] = useState<number>(0);
  const [searchStatus, setSearchStatus] = useState<string>('Finding drivers...');
  const [scanProgress, setScanProgress] = useState<number>(0);
  const [pageLoading, setPageLoading] = useState<boolean>(false);
  const [driverAssigned, setDriverAssigned] = useState<boolean>(false);
  const [driverInfo, setDriverInfo] = useState<any>(null);
  
  const progressAnim = useSharedValue(0);
  const progress = useSharedValue<number>(0);
  const router = useRouter();
  const rideData = useRideStore((state) => state.confirmationData);
  const bookingId = useBookingStateStore((s: any) => s.bookingId);
  const setBookingId = useBookingStateStore((s: any) => s.setBookingId);
  const showBookingAnimation = useBookingStateStore((s: any) => s.showBookingAnimation);
  const setShowBookingAnimation = useBookingStateStore((s: any) => s.setShowBookingAnimation);
  const amountDue = useMemo(() => rideData?.fare || 0, [rideData?.rideType, rideData?.fare]);

  // Map styles
  const mapStyles = StyleSheet.create({
    mapContainer: {
      height: SCREEN_HEIGHT * 0.4,
      width: '100%',
      borderRadius: 15,
      overflow: 'hidden',
      marginBottom: 20,
      backgroundColor: '#f5f5f5',
    },
    map: {
      ...StyleSheet.absoluteFillObject,
    },
    loadingContainer: {
      ...StyleSheet.absoluteFillObject,
      justifyContent: 'center',
      alignItems: 'center',
      backgroundColor: 'rgba(255, 255, 255, 0.9)',
    },
    loadingText: {
      marginTop: 10,
      color: '#333',
      fontSize: 16,
    },
    driverMarker: {
      width: 32,
      height: 32,
      borderRadius: 16,
      backgroundColor: '#00B14F',
      justifyContent: 'center',
      alignItems: 'center',
      borderWidth: 2,
      borderColor: 'white',
    },
    driverPulse: {
      ...StyleSheet.absoluteFillObject,
      borderRadius: 20,
      backgroundColor: 'rgba(0, 177, 79, 0.3)',
    },
  });

  const progressStyle = useAnimatedStyle(() => ({
    width: `${progressAnim.value * 100}%`,
  }));

  const AnimatedGradient = Animated.createAnimatedComponent(LinearGradient);

  // Simulate driver locations
  useEffect(() => {
    if (location?.coords) {
      const drivers = Array.from({ length: 5 }).map((_, i) => ({
        lat: location.coords.latitude + (Math.random() * 0.02 - 0.01),
        lng: location.coords.longitude + (Math.random() * 0.02 - 0.01),
      }));
      setOnlineDrivers(drivers);
      setOnlineCount(drivers.length);
    }
  }, [location]);

  // Request location permission and get current location
  useEffect(() => {
    (async () => {
      try {
        let { status } = await Location.requestForegroundPermissionsAsync();
        if (status !== 'granted') {
          console.error('Permission to access location was denied');
          return;
        }

        let location = await Location.getCurrentPositionAsync({});
        setLocation(location);
      } catch (error) {
        console.error('Error getting location', error);
      }
    })();
  }, []);

  // Simulate search progress
  useEffect(() => {
    const timer = setInterval(() => {
      setWaitingTime(prev => {
        const newTime = prev + 1;
        
        // Update progress every 5 seconds
        if (newTime % 5 === 0) {
          const newProgress = Math.min(0.9, newTime / 60); // Cap at 90% until driver is found
          progressAnim.value = withTiming(newProgress, { duration: 1000 });
          
          // Update search status based on time
          if (newTime > 30) {
            setSearchStatus('Still searching for drivers...');
          } else if (newTime > 15) {
            setSearchStatus('Searching for available drivers...');
          }
        }
        
        return newTime;
      });
    }, 1000);

    return () => clearInterval(timer);
  }, []);

  const formatTime = (sec: number) => {
    const m = Math.floor(sec / 60).toString().padStart(2, "0");
    const s = (sec % 60).toString().padStart(2, "0");
    return `${m}:${s}`;
  };

  const retrySearch = async () => {
    setExpired(false);
    setWaitingTime(0);
    setCurrentStep(0);
    setScanProgress(0);
    setSearchStatus('Finding drivers...');
    setShowBookingAnimation(true);
    
    if (!bookingId) {
      // Handle retry booking logic here
    }
  };

  const cancelBooking = () => {
    // Handle cancel booking logic here
    router.back();
  };

  return (
    <View style={[styles.container, { padding: 0 }]}>
      <AnimatedBackground />
      {pageLoading && <LoadingOverlay message='Preparing your ride details...' />}
      
      {/* Map Section */}
      <View style={mapStyles.mapContainer}>
        {location?.coords ? (
          <OlaMaps
            style={mapStyles.map}
            initialRegion={{
              latitude: location.coords.latitude,
              longitude: location.coords.longitude,
              latitudeDelta: 0.01,
              longitudeDelta: 0.01,
            }}
            showsUserLocation={true}
            showsMyLocationButton={true}
            showsCompass={true}
            zoomControlEnabled={true}
            zoomEnabled={true}
            rotateEnabled={true}
            scrollEnabled={true}
            loadingEnabled={true}
            loadingIndicatorColor="#00B14F"
            onMapReady={() => setMapReady(true)}
          >
            {/* Driver Markers */}
            {onlineDrivers.map((driver, index) => (
              <OlaMaps.Marker
                key={`driver-${index}`}
                coordinate={{
                  latitude: driver.lat,
                  longitude: driver.lng,
                }}
              >
                <View style={mapStyles.driverMarker}>
                  <Animated.View 
                    style={[
                      mapStyles.driverPulse,
                      {
                        transform: [{ 
                          scale: withRepeat(
                            withTiming(2, { duration: 1500 }),
                            -1,
                            true
                          )
                        }],
                        opacity: withRepeat(
                          withTiming(0, { duration: 1500 }),
                          -1,
                          true
                        )
                      }
                    ]} 
                  />
                  <Text style={{ color: 'white', fontWeight: 'bold', fontSize: 12 }}>
                    {index + 1}
                  </Text>
                </View>
              </OlaMaps.Marker>
            ))}
          </OlaMaps>
        ) : (
          <View style={mapStyles.loadingContainer}>
            <ActivityIndicator size="large" color="#00B14F" />
            <Text style={mapStyles.loadingText}>Loading map...</Text>
          </View>
        )}
      </View>

      {/* Status Card */}
      <View style={styles.statusCard}>
        <Text style={styles.statusTitle}>{searchStatus}</Text>
        <Text style={styles.timer}>Waiting <Text style={styles.timeText}>{formatTime(waitingTime)}</Text></Text>
        
        <View style={styles.progressDots}>
          {[1, 2, 3, 4].map((_, index) => (
            <PulsingDot 
              key={index} 
              active={index < currentStep} 
              expired={expired} 
            />
          ))}
        </View>

        <View style={styles.progressContainer}>
          <View style={styles.progressBar}>
            <AnimatedGradient
              style={[styles.progressFill, progressStyle]}
              colors={["#2ecc71", "#3498db"]}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 0 }}
            />
          </View>
        </View>

        {!expired && (
          <Text style={styles.statusSubtitle}>
            We're connecting you with the nearest driver
            {onlineCount > 0 && ` (${onlineCount} drivers nearby)`}
          </Text>
        )}
      </View>

      <MyButton 
        onPress={expired ? retrySearch : cancelBooking} 
        title={expired ? 'Try Again' : 'Cancel Booking'} 
        backgroundColor={expired ? '#00B14F' : '#e74c3c'}
        style={styles.actionButton}
      />
    </View>
  );
};

const PulsingDot = ({ active, expired }: { active: boolean; expired: boolean }) => {
  const pulse = useSharedValue(1);

  useEffect(() => {
    if (active && !expired) {
      pulse.value = withRepeat(
        withTiming(1.5, { duration: 1000 }),
        -1,
        true
      );
    } else {
      pulse.value = 1;
    }
  }, [active, expired]);

  const animStyle = useAnimatedStyle(() => {
    return {
      transform: [{ scale: pulse.value }],
      shadowOpacity: active ? interpolate(pulse.value, [1, 1.5], [0.3, 0.8]) : 0,
    };
  });

  return (
    <Animated.View
      style={[
        styles.dot,
        {
          backgroundColor: expired ? '#e74c3c' : active ? '#2ecc71' : '#bdbdbd',
          shadowColor: active ? '#2ecc71' : 'transparent',
        },
        animStyle,
      ]}
    />
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f8f9fa',
    paddingTop: 10,
  },
  statusCard: {
    backgroundColor: 'white',
    borderRadius: 15,
    padding: 20,
    marginHorizontal: 20,
    marginBottom: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  statusTitle: {
    fontSize: 20,
    fontWeight: '600',
    color: '#2c3e50',
    textAlign: 'center',
    marginBottom: 5,
  },
  timer: {
    fontSize: 18,
    color: '#7f8c8d',
    textAlign: 'center',
    marginBottom: 15,
  },
  timeText: {
    color: '#2c3e50',
    fontWeight: 'bold',
  },
  progressDots: {
    flexDirection: 'row',
    justifyContent: 'center',
    marginBottom: 20,
  },
  dot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    marginHorizontal: 5,
    shadowOffset: { width: 0, height: 0 },
    shadowRadius: 8,
  },
  progressContainer: {
    width: '100%',
    marginBottom: 15,
  },
  progressBar: {
    height: 8,
    backgroundColor: '#ecf0f1',
    borderRadius: 4,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    width: '0%',
  },
  statusSubtitle: {
    color: '#7f8c8d',
    textAlign: 'center',
    fontSize: 14,
  },
  actionButton: {
    position: 'absolute',
    bottom: 30,
    left: 20,
    right: 20,
  },
});

export default WaitingUpdated;
