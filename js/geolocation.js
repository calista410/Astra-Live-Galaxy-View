// Wraps navigator.geolocation with a promise and a sane fallback so the page
// still shows *a* sky even if location access is denied or unavailable.
const FALLBACK_LOCATION = { lat: 40.7128, lon: -74.006, label: "New York City (default)" };

export function getLocation() {
  return new Promise((resolve) => {
    if (!("geolocation" in navigator)) {
      resolve({ ...FALLBACK_LOCATION, denied: true });
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        resolve({
          lat: pos.coords.latitude,
          lon: pos.coords.longitude,
          label: null,
          denied: false,
        });
      },
      () => resolve({ ...FALLBACK_LOCATION, denied: true }),
      { enableHighAccuracy: false, timeout: 8000, maximumAge: 300000 }
    );
  });
}
