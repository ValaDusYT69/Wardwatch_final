"use client";

import { MapContainer, Marker, TileLayer, useMapEvents } from "react-leaflet";
import "leaflet/dist/leaflet.css";
import { reportMarkerIcon } from "./leaflet-marker-icon";

function Clicker({
  value,
  onChange,
}: {
  value: { lat: number; lng: number };
  onChange: (value: { lat: number; lng: number }) => void;
}) {
  useMapEvents({
    click(event) {
      onChange({ lat: event.latlng.lat, lng: event.latlng.lng });
    },
  });

  return (
    <Marker
      position={value}
      icon={reportMarkerIcon}
      draggable
      eventHandlers={{
        dragend(event) {
          const marker = event.target;
          const position = marker.getLatLng();
          onChange({ lat: position.lat, lng: position.lng });
        },
      }}
    />
  );
}

export function ReportLocationPicker({
  value,
  onChange,
}: {
  value: { lat: number; lng: number };
  onChange: (value: { lat: number; lng: number }) => void;
}) {
  return (
    <div>
      <div className="h-72 overflow-hidden rounded-2xl border border-slate-200 shadow-sm sm:h-96">
        <MapContainer
          center={value}
          zoom={14}
          attributionControl={false}
          className="h-full w-full"
        >
          <TileLayer
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap contributors</a>'
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          />
          <Clicker value={value} onChange={onChange} />
        </MapContainer>
      </div>
    </div>
  );
}
