import type { Coordinate } from "@/map/types/landmass.ts";

type WeatherFeatureType =
  | "thunderlands"
  | "high-rainfall"
  | "persistent-fog"
  | "extreme-heat";

export interface WeatherFeature {
  id: string;
  name: string;
  type: WeatherFeatureType;
  coordinates: Coordinate[];
}
