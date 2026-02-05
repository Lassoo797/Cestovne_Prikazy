export interface Vehicle {
  id: string;
  name: string; // e.g. "Škoda Octavia"
  spz: string; // License Plate
  consumption: number; // l/100km
  fuelType: 'diesel' | 'benzin' | 'lpg' | 'electric';
  ownershipType: 'private' | 'company';
  isActive: boolean; // New: Soft delete/archive
}

export interface Employee {
  id: string;
  name: string;
  address: string;
  role?: string; // e.g. "Manažér"
  isActive: boolean; // New
}

export interface Waypoint {
  location: string;
  country: string;
}

export interface SavedLocation {
  id: string;
  name: string; // e.g. "Sídlo firmy", "Klient A"
  address: string; // e.g. "Mlynské Nivy 1, Bratislava"
}

export interface Project {
  id: string;
  code: string; // e.g. "2024-001"
  name: string; // e.g. "Vývoj Web Aplikácie"
  isActive: boolean; // New
}

export interface Settlement {
  id: string;
  dateCreated: string;
  name: string; // e.g. "Vyúčtovanie Február 2026"
  status: 'draft' | 'approved'; // draft = editable, approved = closed/paid
  totalAmount: number;
  tripIds: string[];
}

export interface Trip {
  id: string;
  vehicleId: string;
  employeeId: string;
  projectId?: string; // Linked Project
  
  dateStart: string; // ISO string
  dateEnd: string; // ISO string
  
  // Route details
  origin: string; // Start point
  originCountry: string;
  
  waypoints: Waypoint[]; // Intermediate stops
  
  destination: string; // End point
  destinationCountry: string;

  // Odometer details
  odometerStart?: number;
  odometerEnd?: number;
  distanceKm: number;
  
  purpose: string;
  notes?: string;

  // Settlement status
  isSettled: boolean; // If true, belongs to an approved settlement
  settlementId?: string;
}

export interface Settings {
  // Meal allowances (Stravné)
  mealRateLow: number; // 5-12h
  mealRateMid: number; // 12-18h
  mealRateHigh: number; // 18h+
  
  // Fuel prices (default fallback)
  fuelPriceDiesel: number;
  fuelPriceBenzin: number;
  fuelPriceLpg: number;
  fuelPriceElectric: number;

  // Amortization (Basic compensation for using private car)
  amortizationRate: number; // EUR/km
}

export interface TripCalculation {
  durationHours: number;
  mealAllowance: number;
  fuelCost: number;
  amortizationCost: number;
  totalCost: number;
}
