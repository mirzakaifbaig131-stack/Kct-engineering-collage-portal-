import test from 'node:test';
import assert from 'node:assert/strict';
import { acquireDeviceGpsLocation, formatGeolocationError } from './geolocation.ts';

test('formatGeolocationError maps standard GeolocationPositionError codes cleanly', () => {
  const denied = formatGeolocationError({ code: 1 });
  assert.equal(denied.code, 'PERMISSION_DENIED');
  assert.ok(denied.message.toLowerCase().includes('permission'));

  const unavailable = formatGeolocationError({ code: 2 });
  assert.equal(unavailable.code, 'POSITION_UNAVAILABLE');

  const timeout = formatGeolocationError({ code: 3 });
  assert.equal(timeout.code, 'TIMEOUT');
});

test('acquireDeviceGpsLocation falls back to network location when high-accuracy GPS times out indoors', async () => {
  const originalNavigator = globalThis.navigator;
  let callCount = 0;

  Object.defineProperty(globalThis, 'navigator', {
    configurable: true,
    value: {
      geolocation: {
        getCurrentPosition(
          success: PositionCallback,
          error: PositionErrorCallback,
          options?: PositionOptions
        ) {
          callCount += 1;
          if (options?.enableHighAccuracy) {
            error({ code: 3, message: 'Timeout expired' } as GeolocationPositionError);
          } else {
            success({
              coords: {
                latitude: 17.3486,
                longitude: 76.8415,
                accuracy: 42
              }
            } as GeolocationPosition);
          }
        }
      }
    }
  });

  try {
    const loc = await acquireDeviceGpsLocation();
    assert.equal(callCount, 2);
    assert.equal(loc.source, 'network_fallback');
    assert.equal(loc.latitude, 17.3486);
    assert.equal(loc.longitude, 76.8415);
    assert.equal(loc.accuracy, 42);
  } finally {
    Object.defineProperty(globalThis, 'navigator', {
      configurable: true,
      value: originalNavigator
    });
  }
});

test('acquireDeviceGpsLocation stops immediately when permission is denied', async () => {
  const originalNavigator = globalThis.navigator;
  let callCount = 0;

  Object.defineProperty(globalThis, 'navigator', {
    configurable: true,
    value: {
      geolocation: {
        getCurrentPosition(_success: PositionCallback, error: PositionErrorCallback) {
          callCount += 1;
          error({ code: 1, message: 'User denied geolocation' } as GeolocationPositionError);
        }
      }
    }
  });

  try {
    await assert.rejects(
      () => acquireDeviceGpsLocation(),
      (err: any) => err?.code === 'PERMISSION_DENIED'
    );
    assert.equal(callCount, 1);
  } finally {
    Object.defineProperty(globalThis, 'navigator', {
      configurable: true,
      value: originalNavigator
    });
  }
});
