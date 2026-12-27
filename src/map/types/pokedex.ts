export type RangeClass = "widespread" | "regional" | "local" | "unique";

export interface SpeciesRecord {
  id: number; // national dex number
  key: string; // lowercase, letters and digits only: "mrmime", "nidoranf"
  name: string;
  gen: number;
  family: number; // evolution chain id
  evolvesFrom: string | null; // key of the previous stage
  stage: number; // 1, 2 or 3 (baby forms don't count as a stage)
  captureRate: number; // 255 = easy ... 3 = legendary
  baby: boolean;
  legendary: boolean;
  mythical: boolean;
}
