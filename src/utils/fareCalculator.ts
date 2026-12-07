export type EstimatorTripType = 'oneway' | 'roundtrip';

export type EstimatorVehicleKey = 'sedan' | 'suv' | 'crysta';

export interface VehicleTariff {
  key: EstimatorVehicleKey;
  label: string;
  oneWayRate: number;
  roundTripRate: number;
  driverBata: number;
  minKmOneWay: number;
  minKmRoundTrip: number;
}

export const VEHICLE_TARIFFS: Record<EstimatorVehicleKey, VehicleTariff> = {
  sedan: {
    key: 'sedan',
    label: 'Sedan (4+1)',
    oneWayRate: 14,
    roundTripRate: 14,
    driverBata: 400,
    minKmOneWay: 130,
    minKmRoundTrip: 250,
  },
  suv: {
    key: 'suv',
    label: 'SUV Ertiga (6+1)',
    oneWayRate: 18,
    roundTripRate: 18,
    driverBata: 500,
    minKmOneWay: 130,
    minKmRoundTrip: 250,
  },
  crysta: {
    key: 'crysta',
    label: 'Innova Crysta (7+1)',
    oneWayRate: 20,
    roundTripRate: 20,
    driverBata: 500,
    minKmOneWay: 130,
    minKmRoundTrip: 250,
  },
};

export interface FareEstimateResult {
  valid: boolean;
  error?: string;
  tripType: EstimatorTripType;
  vehicleLabel: string;
  enteredKm: number;
  billableKm: number;
  minKmApplied: boolean;
  ratePerKm: number;
  distanceCharge: number;
  driverBata: number;
  totalEstimate: number;
}

export function calculateFareEstimate(
  tripType: EstimatorTripType,
  vehicleKey: EstimatorVehicleKey,
  distanceKm: number,
): FareEstimateResult {
  const tariff = VEHICLE_TARIFFS[vehicleKey];
  if (!tariff) {
    return {
      valid: false,
      error: 'Please select a valid vehicle.',
      tripType,
      vehicleLabel: '',
      enteredKm: 0,
      billableKm: 0,
      minKmApplied: false,
      ratePerKm: 0,
      distanceCharge: 0,
      driverBata: 0,
      totalEstimate: 0,
    };
  }

  if (!Number.isFinite(distanceKm) || distanceKm < 10 || distanceKm > 5000) {
    return {
      valid: false,
      error: 'Enter an approximate distance between 10 km and 5,000 km.',
      tripType,
      vehicleLabel: tariff.label,
      enteredKm: Number.isFinite(distanceKm) ? distanceKm : 0,
      billableKm: 0,
      minKmApplied: false,
      ratePerKm: tripType === 'oneway' ? tariff.oneWayRate : tariff.roundTripRate,
      distanceCharge: 0,
      driverBata: tariff.driverBata,
      totalEstimate: 0,
    };
  }

  const cleanKm = Math.round(distanceKm);
  const ratePerKm = tripType === 'oneway' ? tariff.oneWayRate : tariff.roundTripRate;
  const minKm = tripType === 'oneway' ? tariff.minKmOneWay : tariff.minKmRoundTrip;
  const effectiveTripKm = tripType === 'roundtrip' ? cleanKm * 2 : cleanKm;
  const billableKm = Math.max(effectiveTripKm, minKm);
  const minKmApplied = effectiveTripKm < minKm;
  const distanceCharge = billableKm * ratePerKm;
  const driverBata = tariff.driverBata;
  const totalEstimate = distanceCharge + driverBata;

  return {
    valid: true,
    tripType,
    vehicleLabel: tariff.label,
    enteredKm: cleanKm,
    billableKm,
    minKmApplied,
    ratePerKm,
    distanceCharge,
    driverBata,
    totalEstimate,
  };
}

export interface BookingFormInput {
  tripType: string;
  pickup: string;
  drop: string;
  dateTime: string;
  vehicle: string;
}

export interface BookingValidationResult {
  valid: boolean;
  errors: Partial<Record<keyof BookingFormInput, string>>;
}

export function validateBookingForm(input: BookingFormInput): BookingValidationResult {
  const errors: Partial<Record<keyof BookingFormInput, string>> = {};
  const pickup = input.pickup.trim();
  const drop = input.drop.trim();
  const isHourly = input.tripType === 'Hourly Rental';

  if (pickup.length < 2) {
    errors.pickup = 'Please enter a pickup location (e.g., Sulur, Airport, Gandhipuram).';
  }
  if (!isHourly && drop.length < 2) {
    errors.drop = 'Please enter a drop location (e.g., Ooty, Chennai, Tiruppur).';
  }
  if (!input.dateTime || input.dateTime.trim().length < 5) {
    errors.dateTime = 'Please select your pickup date and time.';
  }
  if (!input.vehicle || input.vehicle.trim().length < 2) {
    errors.vehicle = 'Please choose a cab category.';
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
  };
}

export const WHATSAPP_BASE = 'https://wa.me/919092670182';

export function buildBookingWhatsAppUrl(input: BookingFormInput): string {
  const dropValue = input.drop.trim() || (input.tripType === 'Hourly Rental' ? 'Local Hourly Usage' : 'Not specified');
  const lines = [
    'Hello Surya Cabs, I would like to book a taxi:',
    `Trip Type: ${input.tripType}`,
    `Pickup: ${input.pickup.trim()}`,
    `Drop: ${dropValue}`,
    `Date & Time: ${input.dateTime}`,
    `Vehicle: ${input.vehicle}`,
    'Please share fare & availability.',
  ];
  return `${WHATSAPP_BASE}?text=${encodeURIComponent(lines.join('\n'))}`;
}
