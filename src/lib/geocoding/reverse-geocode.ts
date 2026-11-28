export type AddressComponents = {
  street?: string;
  neighbourhood?: string;
  locality?: string;
  upazila?: string;
  district?: string;
  division?: string;
  county?: string;
  postcode?: string;
  country?: string;
};

export type ReverseGeocodeResult = {
  formattedAddress: string;
  components: AddressComponents;
};

export interface ReverseGeocoderProvider {
  name: string;
  lookup(latitude: number, longitude: number): Promise<ReverseGeocodeResult | null>;
}

type NominatimResult = {
  address?: Record<string, unknown>;
  display_name?: unknown;
  country_code?: unknown;
};

type CacheEntry = {
  expiresAt: number;
  result: ReverseGeocodeResult;
};

type NominatimState = {
  cache: Map<string, CacheEntry>;
  nextRequestAt: number;
  requestQueue: Promise<void>;
};

const cacheDurationMs = 24 * 60 * 60 * 1000;
const minimumRequestIntervalMs = 1000;
const maxCacheEntries = 5000;
const globalState = globalThis as typeof globalThis & {
  wardWatchNominatimState?: NominatimState;
};

const state: NominatimState =
  globalState.wardWatchNominatimState ??
  (globalState.wardWatchNominatimState = {
    cache: new Map(),
    nextRequestAt: 0,
    requestQueue: Promise.resolve(),
  });

function readString(address: Record<string, unknown>, ...keys: string[]) {
  for (const key of keys) {
    const value = address[key];
    if (typeof value === "string" && value.trim()) return value.trim();
  }
}

function uniqueParts(parts: Array<string | undefined>) {
  const seen = new Set<string>();
  return parts.filter((part): part is string => {
    if (!part) return false;
    const normalized = part.toLocaleLowerCase();
    if (seen.has(normalized)) return false;
    seen.add(normalized);
    return true;
  });
}

function formatAddressParts(
  parts: Array<{ value?: string; label?: string }>,
) {
  const seen = new Set<string>();
  const formatted: string[] = [];
  for (const part of parts) {
    const value = part.value?.trim();
    if (!value) continue;
    const key = value.toLocaleLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    formatted.push(part.label ? `${part.label}: ${value}` : value);
  }
  return formatted.join(", ");
}

export function normalizeNominatimAddress(
  result: NominatimResult,
): ReverseGeocodeResult | null {
  const source = result.address ?? {};
  const countryCode = (readString(source, "country_code") ??
    (typeof result.country_code === "string" ? result.country_code : undefined))?.toLowerCase();
  const countryName = readString(source, "country");
  const isBangladesh = countryCode === "bd" || countryName?.toLowerCase() === "bangladesh";
  const road = readString(source, "road", "pedestrian", "residential", "footway", "path");
  const houseNumber = readString(source, "house_number");
  const upazila = isBangladesh ? readString(source, "county") : undefined;
  const district = readString(source, "district", "state_district");
  const division = isBangladesh
    ? readString(source, "state")
    : readString(source, "state", "province", "region");
  const rawLocality = readString(
    source,
    "city_district",
    "suburb",
    "town",
    "city",
    "village",
    "hamlet",
    "municipality",
    "borough",
    "locality",
  );
  const higherLevelNames = new Set(
    [upazila, district, division].filter((value): value is string => Boolean(value))
      .map((value) => value.toLocaleLowerCase()),
  );
  const components: AddressComponents = {
    street: uniqueParts([houseNumber, road]).join(" ") || undefined,
    neighbourhood: readString(source, "neighbourhood", "quarter", "city_block"),
    locality: rawLocality && !higherLevelNames.has(rawLocality.toLocaleLowerCase())
      ? rawLocality
      : undefined,
    upazila,
    district,
    division,
    county: isBangladesh ? undefined : readString(source, "county"),
    postcode: readString(source, "postcode"),
    country: countryName,
  };
  const formattedAddress = formatAddressParts([
    { value: components.street },
    { value: components.neighbourhood },
    { value: components.locality },
    { value: components.upazila, label: "Upazila" },
    { value: components.district, label: "District" },
    { value: components.county, label: "County" },
    {
      value: components.division,
      label: isBangladesh ? "Division" : "State / region",
    },
    { value: components.postcode },
    { value: components.country },
  ]);
  const fallback =
    typeof result.display_name === "string" ? result.display_name.trim() : "";
  const address = formattedAddress || fallback;

  return address ? { formattedAddress: address, components } : null;
}

function cacheKey(latitude: number, longitude: number) {
  return `${latitude.toFixed(5)},${longitude.toFixed(5)}`;
}

async function fetchNominatim(url: URL) {
  const previous = state.requestQueue;
  let releaseQueue!: () => void;
  state.requestQueue = new Promise<void>((resolve) => {
    releaseQueue = resolve;
  });
  await previous;

  try {
    const delay = state.nextRequestAt - Date.now();
    if (delay > 0) {
      await new Promise((resolve) => setTimeout(resolve, delay));
    }
    state.nextRequestAt = Date.now() + minimumRequestIntervalMs;

    const configuredAppUrl = process.env.NEXT_PUBLIC_APP_URL;
    const appOrigin = configuredAppUrl
      ? new URL(configuredAppUrl).origin
      : "http://localhost:3000";
    return await fetch(url, {
      headers: {
        Accept: "application/json",
        "User-Agent": `WardWatch/0.1.0 (${appOrigin})`,
      },
      signal: AbortSignal.timeout(8000),
    });
  } finally {
    releaseQueue();
  }
}

const nominatimProvider: ReverseGeocoderProvider = {
  name: "nominatim",
  async lookup(latitude, longitude) {
    const url = new URL("https://nominatim.openstreetmap.org/reverse");
    url.searchParams.set("format", "jsonv2");
    url.searchParams.set("addressdetails", "1");
    url.searchParams.set("lat", String(latitude));
    url.searchParams.set("lon", String(longitude));
    url.searchParams.set("zoom", "18");

    const response = await fetchNominatim(url);
    if (!response.ok) {
      throw new Error(`Reverse geocoder returned HTTP ${response.status}.`);
    }
    const result = (await response.json()) as NominatimResult;
    return normalizeNominatimAddress(result);
  },
};

export async function reverseGeocode(
  latitude: number,
  longitude: number,
  provider: ReverseGeocoderProvider = nominatimProvider,
) {
  const key = `${provider.name}:${cacheKey(latitude, longitude)}`;
  const now = Date.now();

  for (const [cachedKey, entry] of state.cache) {
    if (entry.expiresAt <= now) state.cache.delete(cachedKey);
  }

  const cached = state.cache.get(key);
  if (cached) return cached.result;

  const result = await provider.lookup(latitude, longitude);
  if (!result) return null;

  if (state.cache.size >= maxCacheEntries) {
    const oldestKey = state.cache.keys().next().value;
    if (oldestKey) state.cache.delete(oldestKey);
  }
  state.cache.set(key, { expiresAt: now + cacheDurationMs, result });
  return result;
}
