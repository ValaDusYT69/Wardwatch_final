"use client";
/* eslint-disable @next/next/no-img-element */
import dynamic from "next/dynamic";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { AlertCircle, CheckCircle2, ImagePlus, LoaderCircle, MapPin, Upload, X } from "lucide-react";
import { z } from "zod";
import { createClient } from "@/lib/supabase/client";
import {
  MAX_INITIAL_IMAGES,
  MEDIA_BUCKET,
  safeImageName,
  validateImage,
  validateInitialImages,
} from "@/lib/media";
import type { AddressComponents } from "@/lib/geocoding/reverse-geocode";

const LocationPicker = dynamic(
  () => import("@/components/maps/report-location-picker").then((module) => module.ReportLocationPicker),
  { ssr: false, loading: () => <div className="h-72 animate-pulse rounded bg-slate-100" /> },
);

type Item = { id: string; name: string };
type LocationPoint = { lat: number; lng: number };
type LocationStatus = "idle" | "resolving" | "resolved" | "error";

const reportResponseSchema = z.object({ data: z.object({ id: z.string().uuid() }) });
const errorResponseSchema = z.object({ error: z.string() });
const reverseGeocodeResponseSchema = z.object({
  data: z.object({
    formattedAddress: z.string().min(1),
    components: z.object({
      street: z.string().optional(),
      neighbourhood: z.string().optional(),
      locality: z.string().optional(),
      upazila: z.string().optional(),
      district: z.string().optional(),
      division: z.string().optional(),
      county: z.string().optional(),
      postcode: z.string().optional(),
      country: z.string().optional(),
    }),
  }),
});

async function readJson(response: Response): Promise<unknown> {
  return response.json().catch(() => null);
}

function responseError(payload: unknown, fallback: string) {
  const parsed = errorResponseSchema.safeParse(payload);
  return parsed.success ? parsed.data.error : fallback;
}

export function ReportForm() {
  const [categories, setCategories] = useState<Item[]>([]);
  const [wards, setWards] = useState<Item[]>([]);
  const [lookupError, setLookupError] = useState<string>();
  const [error, setError] = useState<string>();
  const [point, setPoint] = useState<LocationPoint>({ lat: 23.8103, lng: 90.4125 });
  const [locationSelected, setLocationSelected] = useState(false);
  const [address, setAddress] = useState("");
  const [addressComponents, setAddressComponents] = useState<AddressComponents>();
  const [suggestedAddress, setSuggestedAddress] = useState<string>();
  const [addressManuallyEdited, setAddressManuallyEdited] = useState(false);
  const addressManuallyEditedRef = useRef(false);
  const [locationStatus, setLocationStatus] = useState<LocationStatus>("idle");
  const [locationError, setLocationError] = useState<string>();
  const [photoError, setPhotoError] = useState<string>();
  const [isDraggingPhotos, setIsDraggingPhotos] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [uploadProgress, setUploadProgress] = useState("");
  const [savedReportId, setSavedReportId] = useState<string | null>(null);
  const [selectedFiles, setSelectedFiles] = useState<File[]>([]);
  const [previews, setPreviews] = useState<Record<string, string>>({});
  const previewUrls = useRef<Map<File, string>>(new Map());
  const uploadedFiles = useRef<Set<File>>(new Set());
  const reportIdRef = useRef<string | null>(null);
  const submittingRef = useRef(false);
  const geocodeSequence = useRef(0);
  const geocodeController = useRef<AbortController | null>(null);
  const router = useRouter();

  useEffect(() => {
    let active = true;
    const db = createClient();
    void Promise.all([
      db.from("categories").select("id,name").order("name"),
      db.from("wards").select("id,name").order("name"),
    ]).then(([categoryResult, wardResult]) => {
      if (!active) return;
      if (categoryResult.error || wardResult.error) {
        console.error("Could not load report form lookup data", {
          categories: categoryResult.error?.message,
          wards: wardResult.error?.message,
        });
        setLookupError("Categories or wards could not be loaded. Refresh and try again.");
        return;
      }
      setCategories(categoryResult.data ?? []);
      setWards(wardResult.data ?? []);
    }).catch((loadError: unknown) => {
      if (!active) return;
      console.error("Could not load report form lookup data", {
        message: loadError instanceof Error ? loadError.message : "Unknown lookup error",
      });
      setLookupError("Categories or wards could not be loaded. Refresh and try again.");
    });

    return () => {
      active = false;
      geocodeController.current?.abort();
    };
  }, []);

  useEffect(() => () => {
    previewUrls.current.forEach((url) => URL.revokeObjectURL(url));
    previewUrls.current.clear();
  }, []);

  async function resolveAddress(location: LocationPoint) {
    const requestId = ++geocodeSequence.current;
    geocodeController.current?.abort();
    const controller = new AbortController();
    geocodeController.current = controller;
    setLocationStatus("resolving");
    setLocationError(undefined);
    setSuggestedAddress(undefined);
    setAddressComponents(undefined);

    try {
      const response = await fetch("/api/geocode/reverse", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ latitude: location.lat, longitude: location.lng }),
        signal: controller.signal,
      });
      const payload = await readJson(response);
      if (!response.ok) {
        throw new Error(responseError(payload, "Address lookup is unavailable."));
      }
      const parsed = reverseGeocodeResponseSchema.safeParse(payload);
      if (!parsed.success) throw new Error("Address lookup returned an invalid response.");
      if (requestId !== geocodeSequence.current) return;

      setSuggestedAddress(parsed.data.data.formattedAddress);
      if (!addressManuallyEditedRef.current) {
        setAddress(parsed.data.data.formattedAddress);
      }
      setAddressComponents(parsed.data.data.components);
      setLocationStatus("resolved");
    } catch (lookupError) {
      if (controller.signal.aborted || requestId !== geocodeSequence.current) return;
      setLocationStatus("error");
      setLocationError(
        lookupError instanceof Error
          ? lookupError.message
          : "Address lookup is unavailable. Enter the address manually.",
      );
    } finally {
      if (requestId === geocodeSequence.current && geocodeController.current === controller) {
        geocodeController.current = null;
      }
    }
  }

  function selectLocation(location: LocationPoint) {
    if (reportIdRef.current || submittingRef.current) return;
    setPoint(location);
    setLocationSelected(true);
    void resolveAddress(location);
  }

  function editAddress(value: string) {
    geocodeSequence.current += 1;
    geocodeController.current?.abort();
    geocodeController.current = null;
    setLocationStatus("idle");
    setLocationError(undefined);
    addressManuallyEditedRef.current = true;
    setAddressManuallyEdited(true);
    setAddress(value);
  }

  function useSuggestedAddress() {
    if (!suggestedAddress) return;
    addressManuallyEditedRef.current = false;
    setAddressManuallyEdited(false);
    setAddress(suggestedAddress);
  }

  function addFiles(files: File[]) {
    setPhotoError(undefined);
    const additions = files.filter((file) =>
      !selectedFiles.some((selected) =>
        selected.name === file.name &&
        selected.size === file.size &&
        selected.lastModified === file.lastModified,
      ),
    );
    const combined = [...selectedFiles, ...additions];
    try {
      if (combined.length > MAX_INITIAL_IMAGES) {
        throw new Error(`Select up to ${MAX_INITIAL_IMAGES} photographs.`);
      }
      additions.forEach(validateImage);
      additions.forEach((file) => {
        if (!previewUrls.current.has(file)) {
          previewUrls.current.set(file, URL.createObjectURL(file));
        }
      });
      const nextPreviews: Record<string, string> = {};
      combined.forEach((file, index) => {
        const url = previewUrls.current.get(file);
        if (url) nextPreviews[`${file.name}-${file.size}-${index}`] = url;
      });
      setPreviews(nextPreviews);
      setSelectedFiles(combined);
    } catch (validationError) {
      setPhotoError(validationError instanceof Error ? validationError.message : "The selected images are invalid.");
    }
  }

  function removeFile(index: number) {
    setPhotoError(undefined);
    const removed = selectedFiles[index];
    if (removed) {
      const url = previewUrls.current.get(removed);
      if (url) URL.revokeObjectURL(url);
      previewUrls.current.delete(removed);
    }
    const remaining = selectedFiles.filter((_, fileIndex) => fileIndex !== index);
    const nextPreviews: Record<string, string> = {};
    remaining.forEach((file, remainingIndex) => {
      const url = previewUrls.current.get(file);
      if (url) nextPreviews[`${file.name}-${file.size}-${remainingIndex}`] = url;
    });
    setPreviews(nextPreviews);
    setSelectedFiles(remaining);
  }

  async function createOrReuseReport(form: FormData) {
    if (reportIdRef.current) return reportIdRef.current;

    const fields = Object.fromEntries(
      [...form.entries()].filter((entry): entry is [string, string] => typeof entry[1] === "string"),
    );
    const response = await fetch("/api/reports", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        ...fields,
        latitude: Number(point.lat.toFixed(6)),
        longitude: Number(point.lng.toFixed(6)),
      }),
    });
    const payload = await readJson(response);
    if (!response.ok) throw new Error(responseError(payload, "The report could not be saved."));

    const parsed = reportResponseSchema.safeParse(payload);
    if (!parsed.success) {
      throw new Error("The report service returned an invalid report ID.");
    }

    const id = parsed.data.data.id;
    reportIdRef.current = id;
    setSavedReportId(id);
    return id;
  }

  async function verifyReportExists(reportId: string) {
    const response = await fetch(`/api/reports/${reportId}`, { cache: "no-store" });
    const payload = await readJson(response);
    if (!response.ok) {
      throw new Error(responseError(payload, "The saved report could not be verified. Retry to continue."));
    }
    const parsed = reportResponseSchema.safeParse(payload);
    if (!parsed.success || parsed.data.data.id !== reportId) {
      throw new Error("The saved report could not be verified. Retry to continue.");
    }
  }

  async function submit(form: FormData) {
    if (submittingRef.current) return;
    setError(undefined);

    try {
      if (!locationSelected) {
        throw new Error("Select the incident location on the map before submitting.");
      }
      if (locationStatus === "resolving") {
        throw new Error("Wait for address lookup to finish or enter the address manually.");
      }
      validateInitialImages(selectedFiles);
    } catch (validationError) {
      setError(validationError instanceof Error ? validationError.message : "Check the report details and photographs.");
      return;
    }

    submittingRef.current = true;
    setSubmitting(true);
    try {
      const reportId = await createOrReuseReport(form);
      const db = createClient();
      const { data: { user }, error: userError } = await db.auth.getUser();
      if (userError) throw new Error("Your session could not be verified. Sign in again and retry.");
      if (!user) throw new Error("Your session expired. Sign in again and retry the image upload.");

      const failed: string[] = [];
      for (let index = 0; index < selectedFiles.length; index += 1) {
        const file = selectedFiles[index];
        if (uploadedFiles.current.has(file)) continue;

        try {
          setUploadProgress(`Uploading image ${index + 1} of ${selectedFiles.length}`);
          const path = `${reportId}/${user.id}/${safeImageName(file)}`;
          const { error: uploadError } = await db.storage
            .from(MEDIA_BUCKET)
            .upload(path, file, { contentType: file.type, upsert: false });
          if (uploadError) throw uploadError;

          const { error: metadataError } = await db.from("report_media").insert({
            report_id: reportId,
            storage_path: path,
            kind: "INITIAL",
            uploaded_by: user.id,
          });
          if (metadataError) {
            const { error: cleanupError } = await db.storage.from(MEDIA_BUCKET).remove([path]);
            if (cleanupError) {
              console.error("Could not remove an unregistered report image", {
                reportId,
                message: cleanupError.message,
              });
            }
            throw metadataError;
          }
          uploadedFiles.current.add(file);
        } catch (uploadError) {
          failed.push(
            `${file.name}: ${uploadError instanceof Error ? uploadError.message : "upload failed"}`,
          );
        }
      }

      if (failed.length) {
        setUploadProgress("");
        throw new Error(`Some photographs were not saved. Retry to upload only the remaining files. ${failed.join("; ")}`);
      }
      if (!selectedFiles.every((file) => uploadedFiles.current.has(file))) {
        setUploadProgress("");
        throw new Error("Not every photograph was saved. Retry the upload before opening the report.");
      }

      setUploadProgress("Verifying report and image records");
      await verifyReportExists(reportId);
      setUploadProgress("");
      router.push(`/citizen/reports/${reportId}?submitted=1`);
    } catch (submitError) {
      setUploadProgress("");
      setError(submitError instanceof Error ? submitError.message : "Report submission could not be completed.");
    } finally {
      submittingRef.current = false;
      setSubmitting(false);
    }
  }

  const frozen = savedReportId !== null;

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        void submit(new FormData(event.currentTarget));
      }}
      className="grid max-w-4xl gap-6"
    >
      {lookupError && (
        <p role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {lookupError}
        </p>
      )}
      <fieldset disabled={frozen || submitting} className="grid gap-6">
        <section className="grid gap-5 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
          <p className="text-xs font-bold uppercase tracking-wider text-slate-400">Issue details</p>
          <label className="grid gap-2 text-sm font-bold text-slate-700">
            Problem title
            <input required name="title" minLength={5} maxLength={140} placeholder="Briefly describe the issue" className="h-12 rounded-xl border border-slate-200 px-4 font-normal" />
          </label>
          <label className="grid gap-2 text-sm font-bold text-slate-700">
            Description
            <textarea required name="description" minLength={20} maxLength={4000} placeholder="Describe the problem, impact and useful context" className="min-h-32 rounded-xl border border-slate-200 p-4 font-normal" />
          </label>
          <div className="grid gap-4 md:grid-cols-2">
            <label className="grid gap-2 text-sm font-bold text-slate-700">
              Category
              <select required name="categoryId" className="h-12 rounded-xl border border-slate-200 px-4 font-normal">
                <option value="">Select category</option>
                {categories.map((category) => <option key={category.id} value={category.id}>{category.name}</option>)}
              </select>
            </label>
            <label className="grid gap-2 text-sm font-bold text-slate-700">
              Ward
              <select required name="wardId" className="h-12 rounded-xl border border-slate-200 px-4 font-normal">
                <option value="">Select ward</option>
                {wards.map((ward) => <option key={ward.id} value={ward.id}>{ward.name}</option>)}
              </select>
              <span className="text-xs font-normal leading-5 text-slate-500">
                Select your ward manually. Automatic detection will be available after verified ward boundary data is configured.
              </span>
            </label>
          </div>
          <div className="grid gap-4 md:grid-cols-[1fr_180px]">
            <label className="grid gap-2 text-sm font-bold text-slate-700">
              Priority
              <select name="severity" className="h-12 rounded-xl border border-slate-200 px-4 font-normal">
                <option value="NORMAL">Normal</option>
                <option value="LOW">Low</option>
                <option value="HIGH">High</option>
                <option value="CRITICAL">Critical</option>
              </select>
            </label>
          </div>
        </section>

        <section className="grid gap-5 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-slate-400">Incident location</p>
            <h2 className="mt-1 text-lg font-bold text-slate-950">Pin the issue on the map</h2>
            <p className="mt-1 text-sm text-slate-600">
              Click the map or drag the marker to select the incident location.
            </p>
          </div>
          <div
            aria-disabled={frozen || submitting}
            className={frozen || submitting ? "pointer-events-none opacity-60" : undefined}
          >
            <LocationPicker value={point} onChange={selectLocation} />
          </div>
          <p className="-mt-3 text-xs leading-5 text-slate-500">
            Map data ©{" "}
            <a className="underline underline-offset-2" href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">
              OpenStreetMap contributors
            </a>
            {" · Address lookup by "}
            <a className="underline underline-offset-2" href="https://nominatim.org/" target="_blank" rel="noreferrer">
              Nominatim
            </a>
          </p>

          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-xl border border-slate-100 bg-slate-50 px-3 py-2.5 text-xs">
            <span className="inline-flex items-center gap-1.5 font-semibold text-slate-600">
              <MapPin aria-hidden="true" className="size-3.5 text-indigo-600" />
              Selected coordinates
            </span>
            <span className="font-mono tabular-nums text-slate-800">
              {locationSelected ? `${point.lat.toFixed(6)}, ${point.lng.toFixed(6)}` : "Select a map point"}
            </span>
          </div>

          <div className="grid gap-3 rounded-xl border border-slate-200 p-4 sm:p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="font-semibold text-slate-900">Selected location</h3>
                <p className="mt-0.5 text-xs text-slate-500">The address is approximate and can be corrected.</p>
              </div>
              {locationStatus === "resolving" && (
                <span role="status" className="inline-flex items-center gap-1.5 text-xs font-medium text-indigo-700">
                  <LoaderCircle aria-hidden="true" className="size-3.5 animate-spin" />
                  Resolving address
                </span>
              )}
              {locationStatus === "resolved" && (
                <span role="status" className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700">
                  <CheckCircle2 aria-hidden="true" className="size-3.5" />
                  {addressManuallyEdited ? "Your corrected address" : "Approximate address from OpenStreetMap"}
                </span>
              )}
              {locationStatus === "error" && (
                <span className="inline-flex items-center gap-1.5 text-xs font-medium text-red-700">
                  <AlertCircle aria-hidden="true" className="size-3.5" />
                  Address lookup unavailable
                </span>
              )}
            </div>

            <label htmlFor="report-address" className="grid gap-1.5 text-sm font-semibold text-slate-700">
              Address to include in your report
              <input
                id="report-address"
                required
                name="address"
                minLength={5}
                maxLength={500}
                value={address}
                onChange={(event) => editAddress(event.target.value)}
                placeholder={locationSelected ? "Review or correct the suggested address" : "Choose a map point or enter an address"}
                className="h-11 rounded-lg border border-slate-300 bg-white px-3 font-normal text-slate-900 outline-none transition focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
              />
            </label>

            {addressManuallyEdited && suggestedAddress && address !== suggestedAddress && (
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <p className="text-slate-500">Your correction will be saved as entered.</p>
                <button
                  type="button"
                  onClick={useSuggestedAddress}
                  className="font-semibold text-indigo-700 underline underline-offset-2"
                >
                  Use suggested address
                </button>
              </div>
            )}
            {locationStatus === "resolved" && !addressComponents?.street && (
              <p className="text-xs leading-5 text-slate-600">
                No road-level address was found. Confirm the locality or enter the best address you know.
              </p>
            )}
            {addressManuallyEdited && (
              <p className="text-xs text-slate-500">Manual address correction is enabled; new map lookups will not overwrite it.</p>
            )}
            {locationStatus === "error" && (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-red-50 px-3 py-2 text-xs text-red-800">
                <p role="status">
                  {locationError} The selected coordinates and current address are preserved.
                </p>
                {locationSelected && (
                  <button
                    type="button"
                    onClick={() => void resolveAddress(point)}
                    className="shrink-0 rounded-md border border-red-200 bg-white px-2.5 py-1.5 font-semibold text-red-800 transition hover:bg-red-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-300"
                  >
                    Retry lookup
                  </button>
                )}
              </div>
            )}
          </div>

          <div className="border-t border-slate-100 pt-5">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="font-semibold text-slate-900">Incident photos</h3>
                <p className="mt-0.5 text-xs text-slate-500">Add clear images that help explain the issue.</p>
              </div>
              <span className="text-xs font-medium text-slate-500" aria-live="polite">
                {selectedFiles.length} of {MAX_INITIAL_IMAGES} selected
              </span>
            </div>
            <input
              id="report-photos"
              type="file"
              multiple
              accept="image/jpeg,image/png,image/webp"
              onChange={(event) => {
                addFiles(Array.from(event.currentTarget.files ?? []));
                event.currentTarget.value = "";
              }}
              className="peer sr-only"
              aria-describedby="photo-guidance"
            />
            <label
              htmlFor="report-photos"
              onDragEnter={(event) => {
                event.preventDefault();
                setIsDraggingPhotos(true);
              }}
              onDragOver={(event) => event.preventDefault()}
              onDragLeave={(event) => {
                event.preventDefault();
                setIsDraggingPhotos(false);
              }}
              onDrop={(event) => {
                event.preventDefault();
                setIsDraggingPhotos(false);
                addFiles(Array.from(event.dataTransfer.files));
              }}
              className={`flex cursor-pointer flex-col items-center justify-center rounded-xl border border-dashed px-5 py-7 text-center transition focus-within:ring-2 focus-within:ring-indigo-200 peer-focus-visible:ring-2 peer-focus-visible:ring-indigo-300 ${
                isDraggingPhotos
                  ? "border-indigo-400 bg-indigo-50"
                  : "border-slate-300 bg-slate-50/70 hover:border-indigo-300 hover:bg-slate-50"
              }`}
            >
              <span className="mb-3 grid size-10 place-items-center rounded-xl bg-white text-indigo-700 shadow-sm ring-1 ring-slate-200">
                <Upload aria-hidden="true" className="size-5" />
              </span>
              <span className="text-sm font-semibold text-slate-900">Upload incident photos</span>
              <span className="mt-1 text-xs text-slate-500">Drag and drop images here, or browse files</span>
              <span id="photo-guidance" className="mt-2 text-xs text-slate-500">
                JPG, PNG or WebP · Up to 5 MB per file
              </span>
            </label>
            {photoError && (
              <p role="alert" className="mt-2 flex items-center gap-2 text-xs text-red-700">
                <AlertCircle aria-hidden="true" className="size-4 shrink-0" />
                {photoError}
              </p>
            )}
          </div>
          {selectedFiles.length > 0 && (
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3" aria-label="Selected incident photos">
              {selectedFiles.map((file, index) => {
                const key = `${file.name}-${file.size}-${index}`;
                return (
                  <article className="group relative overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm" key={key}>
                    <img src={previews[key]} alt={`Selected incident photograph ${index + 1}`} className="aspect-[4/3] w-full object-cover" />
                    <div className="flex items-center justify-between gap-3 p-3">
                      <div className="flex min-w-0 items-center gap-2">
                        <ImagePlus aria-hidden="true" className="size-4 shrink-0 text-slate-400" />
                        <p className="truncate text-xs font-medium text-slate-700">{file.name}</p>
                      </div>
                      <button
                        type="button"
                        aria-label={`Remove ${file.name}`}
                        onClick={() => removeFile(index)}
                        className="grid size-8 shrink-0 place-items-center rounded-lg border border-slate-200 bg-white text-slate-600 transition hover:border-red-200 hover:bg-red-50 hover:text-red-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-300"
                      >
                        <X aria-hidden="true" className="size-4" />
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>
      </fieldset>

      {uploadProgress && (
        <p role="status" className="flex items-center gap-2 rounded-xl border border-indigo-100 bg-indigo-50 px-4 py-3 text-sm text-indigo-800">
          <LoaderCircle aria-hidden="true" className="size-4 animate-spin" />
          {uploadProgress}
        </p>
      )}
      {error && (
        <p role="alert" className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          <AlertCircle aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
          {error}
        </p>
      )}
      <button disabled={submitting || !!lookupError} className="primary-button w-fit disabled:cursor-not-allowed disabled:opacity-60">
        {submitting ? "Submitting..." : savedReportId ? "Retry incomplete submission" : "Submit report"}
      </button>
    </form>
  );
}
