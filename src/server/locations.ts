export interface ReferenceLocation {
  state: string;
  district: string;
  city: string;
  area: string;
  latitude: number;
  longitude: number;
}

/**
 * Geographic reference coordinates for Indian states, districts, cities, and neighborhoods
 * to power accurate Haversine distance & automatic radius expansion (5 km -> 10 km -> 20 km).
 * These are public geographic coordinates, not user/donor records.
 */
export const REFERENCE_LOCATIONS: ReferenceLocation[] = [
  // Karnataka - Bengaluru Urban
  { state: 'Karnataka', district: 'Bengaluru Urban', city: 'Bengaluru', area: 'Marathahalli', latitude: 12.9592, longitude: 77.6974 },
  { state: 'Karnataka', district: 'Bengaluru Urban', city: 'Bengaluru', area: 'Whitefield', latitude: 12.9698, longitude: 77.7500 },
  { state: 'Karnataka', district: 'Bengaluru Urban', city: 'Bengaluru', area: 'HAL / Old Airport Road', latitude: 12.9581, longitude: 77.6650 },
  { state: 'Karnataka', district: 'Bengaluru Urban', city: 'Bengaluru', area: 'Bellandur', latitude: 12.9260, longitude: 77.6762 },
  { state: 'Karnataka', district: 'Bengaluru Urban', city: 'Bengaluru', area: 'Indiranagar', latitude: 12.9784, longitude: 77.6408 },
  { state: 'Karnataka', district: 'Bengaluru Urban', city: 'Bengaluru', area: 'Koramangala', latitude: 12.9352, longitude: 77.6245 },
  { state: 'Karnataka', district: 'Bengaluru Urban', city: 'Bengaluru', area: 'HSR Layout', latitude: 12.9121, longitude: 77.6446 },
  { state: 'Karnataka', district: 'Bengaluru Urban', city: 'Bengaluru', area: 'BTM Layout', latitude: 12.9166, longitude: 77.6101 },
  { state: 'Karnataka', district: 'Bengaluru Urban', city: 'Bengaluru', area: 'Jayanagar', latitude: 12.9308, longitude: 77.5838 },
  { state: 'Karnataka', district: 'Bengaluru Urban', city: 'Bengaluru', area: 'JP Nagar', latitude: 12.9063, longitude: 77.5857 },
  { state: 'Karnataka', district: 'Bengaluru Urban', city: 'Bengaluru', area: 'Banashankari', latitude: 12.9255, longitude: 77.5468 },
  { state: 'Karnataka', district: 'Bengaluru Urban', city: 'Bengaluru', area: 'Malleswaram', latitude: 13.0055, longitude: 77.5692 },
  { state: 'Karnataka', district: 'Bengaluru Urban', city: 'Bengaluru', area: 'Rajajinagar', latitude: 12.9982, longitude: 77.5530 },
  { state: 'Karnataka', district: 'Bengaluru Urban', city: 'Bengaluru', area: 'Hebbal', latitude: 13.0354, longitude: 77.5988 },
  { state: 'Karnataka', district: 'Bengaluru Urban', city: 'Bengaluru', area: 'Yelahanka', latitude: 13.1007, longitude: 77.5963 },
  { state: 'Karnataka', district: 'Bengaluru Urban', city: 'Bengaluru', area: 'Electronic City', latitude: 12.8452, longitude: 77.6602 },
  { state: 'Karnataka', district: 'Bengaluru Urban', city: 'Bengaluru', area: 'KR Puram', latitude: 13.0120, longitude: 77.6955 },
  { state: 'Karnataka', district: 'Bengaluru Urban', city: 'Bengaluru', area: 'Majestic / City Center', latitude: 12.9767, longitude: 77.5713 },
  { state: 'Karnataka', district: 'Bengaluru Urban', city: 'Bengaluru', area: 'Vijayanagar', latitude: 12.9719, longitude: 77.5327 },
  { state: 'Karnataka', district: 'Bengaluru Urban', city: 'Bengaluru', area: 'Kengeri', latitude: 12.9077, longitude: 77.4820 },

  // Karnataka - Mysuru
  { state: 'Karnataka', district: 'Mysuru', city: 'Mysuru', area: 'Vijayanagar', latitude: 12.3266, longitude: 76.6121 },
  { state: 'Karnataka', district: 'Mysuru', city: 'Mysuru', area: 'Gokulam', latitude: 12.3237, longitude: 76.6258 },
  { state: 'Karnataka', district: 'Mysuru', city: 'Mysuru', area: 'Kuvempunagar', latitude: 12.2889, longitude: 76.6275 },
  { state: 'Karnataka', district: 'Mysuru', city: 'Mysuru', area: 'KR Hospital / City Center', latitude: 12.3118, longitude: 76.6529 },

  // Karnataka - Dakshina Kannada (Mangaluru)
  { state: 'Karnataka', district: 'Dakshina Kannada', city: 'Mangaluru', area: 'Hampankatta', latitude: 12.8698, longitude: 74.8430 },
  { state: 'Karnataka', district: 'Dakshina Kannada', city: 'Mangaluru', area: 'Kadri', latitude: 12.8857, longitude: 74.8551 },
  { state: 'Karnataka', district: 'Dakshina Kannada', city: 'Mangaluru', area: 'Bejai', latitude: 12.8891, longitude: 74.8434 },
  { state: 'Karnataka', district: 'Dakshina Kannada', city: 'Mangaluru', area: 'Surathkal', latitude: 13.0108, longitude: 74.7943 },

  // Karnataka - Other Districts
  { state: 'Karnataka', district: 'Dharwad', city: 'Hubballi', area: 'Vidyanagar', latitude: 15.3647, longitude: 75.1240 },
  { state: 'Karnataka', district: 'Dharwad', city: 'Dharwad', area: 'Saptapur', latitude: 15.4589, longitude: 75.0078 },
  { state: 'Karnataka', district: 'Belagavi', city: 'Belagavi', area: 'Tilakwadi', latitude: 15.8397, longitude: 74.5048 },
  { state: 'Karnataka', district: 'Shivamogga', city: 'Shivamogga', area: 'Kuvempu Nagar', latitude: 13.9299, longitude: 75.5681 },
  { state: 'Karnataka', district: 'Tumakuru', city: 'Tumakuru', area: 'SS Puram', latitude: 13.3379, longitude: 77.1173 },
  { state: 'Karnataka', district: 'Udupi', city: 'Udupi', area: 'Manipal', latitude: 13.3525, longitude: 74.7868 },
  { state: 'Karnataka', district: 'Kalaburagi', city: 'Kalaburagi', area: 'Sedam Road', latitude: 17.3297, longitude: 76.8343 },
  { state: 'Karnataka', district: 'Davanagere', city: 'Davanagere', area: 'MCC B Block', latitude: 14.4644, longitude: 75.9218 },

  // Tamil Nadu
  { state: 'Tamil Nadu', district: 'Chennai', city: 'Chennai', area: 'T. Nagar', latitude: 13.0418, longitude: 80.2341 },
  { state: 'Tamil Nadu', district: 'Chennai', city: 'Chennai', area: 'Adyar', latitude: 13.0012, longitude: 80.2565 },
  { state: 'Tamil Nadu', district: 'Chennai', city: 'Chennai', area: 'Velachery', latitude: 12.9815, longitude: 80.2180 },
  { state: 'Tamil Nadu', district: 'Coimbatore', city: 'Coimbatore', area: 'RS Puram', latitude: 11.0082, longitude: 76.9510 },

  // Telangana
  { state: 'Telangana', district: 'Hyderabad', city: 'Hyderabad', area: 'Madhapur', latitude: 17.4483, longitude: 78.3915 },
  { state: 'Telangana', district: 'Hyderabad', city: 'Hyderabad', area: 'Banjara Hills', latitude: 17.4156, longitude: 78.4347 },
  { state: 'Telangana', district: 'Hyderabad', city: 'Hyderabad', area: 'Secunderabad', latitude: 17.4399, longitude: 78.4983 },

  // Maharashtra
  { state: 'Maharashtra', district: 'Mumbai Suburban', city: 'Mumbai', area: 'Andheri West', latitude: 19.1363, longitude: 72.8277 },
  { state: 'Maharashtra', district: 'Mumbai City', city: 'Mumbai', area: 'Dadar', latitude: 19.0178, longitude: 72.8478 },
  { state: 'Maharashtra', district: 'Pune', city: 'Pune', area: 'Kothrud', latitude: 18.5074, longitude: 73.8077 },
  { state: 'Maharashtra', district: 'Pune', city: 'Pune', area: 'Hinjewadi', latitude: 18.5913, longitude: 73.7389 },

  // Delhi
  { state: 'Delhi', district: 'New Delhi', city: 'New Delhi', area: 'AIIMS / Ansari Nagar', latitude: 28.5672, longitude: 77.2100 },
  { state: 'Delhi', district: 'South Delhi', city: 'New Delhi', area: 'Saket', latitude: 28.5245, longitude: 77.2066 },

  // Kerala
  { state: 'Kerala', district: 'Ernakulam', city: 'Kochi', area: 'Edappally', latitude: 10.0261, longitude: 76.3125 },
  { state: 'Kerala', district: 'Thiruvananthapuram', city: 'Thiruvananthapuram', area: 'Medical College', latitude: 8.5241, longitude: 76.9288 },
];
