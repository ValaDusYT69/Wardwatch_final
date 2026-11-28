"use client";
import { MapContainer, Marker, TileLayer } from "react-leaflet";
import "leaflet/dist/leaflet.css";
import { reportMarkerIcon } from "./leaflet-marker-icon";

export function ReportLocationViewer({ latitude, longitude }: { latitude: number; longitude: number }) {
  const point = { lat: latitude, lng: longitude };
  return (
    <div className="space-y-2">
      <div className="h-72 overflow-hidden rounded border">
        <MapContainer center={point} zoom={15} attributionControl={false} className="h-full w-full">
          <TileLayer
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap contributors</a>'
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          />
          <Marker position={point} icon={reportMarkerIcon} />
        </MapContainer>
      </div>
      <p className="text-xs text-slate-500">
        Map data © <a className="underline" href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap contributors</a>
      </p>
    </div>
  );
}

export const AdminReportMap=ReportLocationViewer; export const AuthorityTaskMap=ReportLocationViewer;
