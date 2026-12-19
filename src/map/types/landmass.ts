export type Coordinate = [x: number, y: number];

export interface Landmass {
  id: string;
  name: string;
  coordinates: Coordinate[];
}
