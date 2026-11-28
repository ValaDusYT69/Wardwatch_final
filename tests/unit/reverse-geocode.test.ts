import { describe, expect, it } from "vitest";
import {
  normalizeNominatimAddress,
  reverseGeocode,
  type ReverseGeocoderProvider,
} from "../../src/lib/geocoding/reverse-geocode";

describe("normalizeNominatimAddress", () => {
  it("maps Bangladesh county to Upazila and state_district to District", () => {
    const result = normalizeNominatimAddress({
      address: {
        country_code: "bd",
        house_number: "12",
        road: "Mirpur Road",
        neighbourhood: "Dhanmondi",
        city_district: "Dhaka",
        county: "Savar",
        state_district: "Dhaka",
        state: "Dhaka Division",
        postcode: "1209",
        country: "Bangladesh",
      },
    });

    expect(result).toEqual({
      formattedAddress: "12 Mirpur Road, Dhanmondi, Upazila: Savar, District: Dhaka, Division: Dhaka Division, 1209, Bangladesh",
      components: {
        street: "12 Mirpur Road",
        neighbourhood: "Dhanmondi",
        upazila: "Savar",
        district: "Dhaka",
        division: "Dhaka Division",
        postcode: "1209",
        country: "Bangladesh",
      },
    });
  });

  it("uses the available locality when there is no road and does not invent an address", () => {
    const result = normalizeNominatimAddress({
      address: {
        country_code: "bd",
        village: "Kashimpur",
        county: "Gazipur Sadar",
        state_district: "Gazipur",
        state: "Dhaka",
        country: "Bangladesh",
      },
    });

    expect(result?.formattedAddress).toBe(
      "Kashimpur, Upazila: Gazipur Sadar, District: Gazipur, Division: Dhaka, Bangladesh",
    );
    expect(result?.components.street).toBeUndefined();
    expect(result?.components.upazila).toBe("Gazipur Sadar");
    expect(result?.components.district).toBe("Gazipur");
  });

  it("keeps a non-Bangladesh county distinct from a district", () => {
    const result = normalizeNominatimAddress({
      address: { country_code: "us", county: "Orange County", country: "United States" },
    });

    expect(result?.components.county).toBe("Orange County");
    expect(result?.components.district).toBeUndefined();
  });

  it("uses the provider display name if structured address fields are missing", () => {
    expect(normalizeNominatimAddress({ display_name: "Unmapped place" })).toEqual({
      formattedAddress: "Unmapped place",
      components: {},
    });
    expect(normalizeNominatimAddress({})).toBeNull();
  });

  it("propagates provider failures rather than fabricating an address", async () => {
    const unavailableProvider: ReverseGeocoderProvider = {
      name: "unavailable-test-provider",
      async lookup() {
        throw new Error("Provider unavailable");
      },
    };

    await expect(reverseGeocode(10.12345, 70.54321, unavailableProvider))
      .rejects.toThrow("Provider unavailable");
  });
});
