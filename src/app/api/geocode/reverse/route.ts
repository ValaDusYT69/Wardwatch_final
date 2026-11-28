import { getCurrentProfile } from "@/lib/auth/require-user";
import { reverseGeocode } from "@/lib/geocoding/reverse-geocode";
import { z } from "zod";

const coordinatesSchema = z.object({
  latitude: z.number().finite().min(-90).max(90),
  longitude: z.number().finite().min(-180).max(180),
});

export async function POST(request: Request) {
  try {
    const profile = await getCurrentProfile();
    if (!profile) {
      return Response.json({ error: "Authentication required" }, { status: 401 });
    }
    if (profile.role !== "CITIZEN") {
      return Response.json({ error: "Only citizens can resolve report locations" }, { status: 403 });
    }

    const parsed = coordinatesSchema.safeParse(await request.json());
    if (!parsed.success) {
      return Response.json({ error: "Valid latitude and longitude are required" }, { status: 400 });
    }

    const location = await reverseGeocode(parsed.data.latitude, parsed.data.longitude);
    if (!location) {
      return Response.json({ error: "No address could be found for this location" }, { status: 404 });
    }

    return Response.json({ data: location });
  } catch (error) {
    console.error("Citizen reverse geocoding failed", {
      message: error instanceof Error ? error.message : "Unknown provider error",
    });
    return Response.json(
      { error: "Address lookup is temporarily unavailable. Enter the address manually." },
      { status: 503 },
    );
  }
}
