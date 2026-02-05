import { Trip, Vehicle, Settings, TripCalculation } from '../types';

export const calculateTripCosts = (
  trip: Trip,
  vehicle: Vehicle | undefined,
  settings: Settings
): TripCalculation => {
  const start = new Date(trip.dateStart);
  const end = new Date(trip.dateEnd);
  
  // Calculate duration in hours
  const diffMs = end.getTime() - start.getTime();
  const durationHours = diffMs / (1000 * 60 * 60);

  // 1. Meal Allowance (Stravné)
  let mealAllowance = 0;
  if (durationHours >= 5 && durationHours < 12) {
    mealAllowance = settings.mealRateLow;
  } else if (durationHours >= 12 && durationHours <= 18) {
    mealAllowance = settings.mealRateMid;
  } else if (durationHours > 18) {
    mealAllowance = settings.mealRateHigh;
  }

  // 2. Travel Expenses
  let fuelCost = 0;
  let amortizationCost = 0;

  if (vehicle) {
    // Fuel Cost = (Distance / 100) * Consumption * Price
    let price = 0;
    switch (vehicle.fuelType) {
      case 'diesel': price = settings.fuelPriceDiesel; break;
      case 'benzin': price = settings.fuelPriceBenzin; break;
      case 'lpg': price = settings.fuelPriceLpg; break;
      case 'electric': price = settings.fuelPriceElectric; break;
    }
    fuelCost = (trip.distanceKm / 100) * vehicle.consumption * price;

    // Amortization = Distance * Rate
    // ONLY for private vehicles. Company vehicles get 0 amortization.
    if (vehicle.ownershipType === 'private') {
      amortizationCost = trip.distanceKm * settings.amortizationRate;
    } else {
      amortizationCost = 0;
    }
  }

  return {
    durationHours,
    mealAllowance,
    fuelCost,
    amortizationCost,
    totalCost: mealAllowance + fuelCost + amortizationCost,
  };
};

export const formatCurrency = (amount: number) => {
  return new Intl.NumberFormat('sk-SK', { style: 'currency', currency: 'EUR' }).format(amount);
};

export const formatDate = (dateString: string) => {
  return new Date(dateString).toLocaleString('sk-SK', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  });
};

export const formatRoute = (trip: Trip) => {
  const parts = [trip.origin];
  if (trip.waypoints && trip.waypoints.length > 0) {
    trip.waypoints.forEach(wp => parts.push(wp.location));
  }
  parts.push(trip.destination);
  return parts.join(' ➝ ');
};

export const getCountriesString = (trip: Trip) => {
  const set = new Set<string>();
  set.add(trip.originCountry || 'Slovensko');
  if (trip.waypoints) trip.waypoints.forEach(wp => set.add(wp.country));
  set.add(trip.destinationCountry || 'Slovensko');
  return Array.from(set).join(', ');
};
