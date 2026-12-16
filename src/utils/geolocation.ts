export interface AcquiredGpsLocation {
  latitude: number;
  longitude: number;
  accuracy: number;
  source: 'high_accuracy_gps' | 'network_fallback';
}

export interface GpsAcquisitionError {
  code: 'UNSUPPORTED' | 'PERMISSION_DENIED' | 'TIMEOUT' | 'POSITION_UNAVAILABLE' | 'UNKNOWN';
  message: string;
}

function requestPosition(options: PositionOptions): Promise<GeolocationPosition> {
  return new Promise((resolve, reject) => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      reject({
        code: 'UNSUPPORTED',
        message: 'Geolocation is not supported by your browser. Please use a mobile or desktop browser with location services enabled.'
      } satisfies GpsAcquisitionError);
      return;
    }

    navigator.geolocation.getCurrentPosition(resolve, reject, options);
  });
}

export function formatGeolocationError(err: unknown): GpsAcquisitionError {
  if (err && typeof err === 'object' && 'code' in err && typeof (err as any).code === 'string') {
    return err as GpsAcquisitionError;
  }

  const geoErr = err as GeolocationPositionError | undefined;
  if (geoErr && typeof geoErr.code === 'number') {
    if (geoErr.code === 1) {
      return {
        code: 'PERMISSION_DENIED',
        message:
          'Location permission was denied. Tap the lock/location icon in your browser address bar, allow Location access, and try again.'
      };
    }
    if (geoErr.code === 2) {
      return {
        code: 'POSITION_UNAVAILABLE',
        message:
          'Your device could not obtain a GPS/Wi-Fi location fix. Turn on Location Services / Wi-Fi, step near a window, and retry.'
      };
    }
    if (geoErr.code === 3) {
      return {
        code: 'TIMEOUT',
        message:
          'Location request timed out. Please ensure device Location Services are enabled and tap Retry.'
      };
    }
  }

  return {
    code: 'UNKNOWN',
    message: 'Unable to read your location. Please check device Location settings and retry.'
  };
}

/**
 * Acquires the device's real geographic location with automatic indoor resilience:
 * 1. First requests high-accuracy satellite/GPS positioning.
 * 2. If indoor satellite lock times out or is unavailable (NOT permission denied),
 *    automatically falls back to Wi-Fi/cellular network geolocation so classroom check-in succeeds reliably.
 */
export async function acquireDeviceGpsLocation(): Promise<AcquiredGpsLocation> {
  if (typeof navigator === 'undefined' || !navigator.geolocation) {
    throw {
      code: 'UNSUPPORTED',
      message: 'Geolocation is not supported by your browser. Please use a device with location services.'
    } satisfies GpsAcquisitionError;
  }

  try {
    const highAccPos = await requestPosition({
      enableHighAccuracy: true,
      timeout: 9000,
      maximumAge: 5000
    });
    return {
      latitude: highAccPos.coords.latitude,
      longitude: highAccPos.coords.longitude,
      accuracy: highAccPos.coords.accuracy,
      source: 'high_accuracy_gps'
    };
  } catch (primaryErr) {
    const formattedPrimary = formatGeolocationError(primaryErr);
    // Do not retry if the user explicitly blocked permission or browser has no geolocation
    if (
      formattedPrimary.code === 'PERMISSION_DENIED' ||
      formattedPrimary.code === 'UNSUPPORTED'
    ) {
      throw formattedPrimary;
    }

    // Automatic fallback for indoor classrooms / desktop Wi-Fi location
    try {
      const fallbackPos = await requestPosition({
        enableHighAccuracy: false,
        timeout: 12000,
        maximumAge: 30000
      });
      return {
        latitude: fallbackPos.coords.latitude,
        longitude: fallbackPos.coords.longitude,
        accuracy: fallbackPos.coords.accuracy,
        source: 'network_fallback'
      };
    } catch (fallbackErr) {
      throw formatGeolocationError(fallbackErr);
    }
  }
}
