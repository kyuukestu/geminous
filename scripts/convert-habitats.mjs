import { readFile, writeFile } from "node:fs/promises";

const SRC = new URL("../src/map/data/legacy/habitats.txt", import.meta.url);
const OUT = new URL("../src/map/data/pokedex/species-habitats.ts", import.meta.url);
const DEX = new URL("../src/map/data/pokedex/pokedex.json", import.meta.url);

if (!process.argv.includes("--force")) {
  const exists = await readFile(OUT).then(() => true, () => false);
  if (exists) {
    console.error("species-habitats.ts already exists. Use --force to overwrite it.");
    process.exit(1);
  }
}

const HEADINGS = {
  "forest-biomes": "forests",
  "deathly-hallows-decaying-forest": "decaying-forest",
  jungles: "jungles",
  "sub-alpine-forest": "sub-alpine-forest",
  grasslands: "grasslands",
  steppes: "steppes",
  savannas: "savannas",
  hills: "hills",
  "thunder-lands": "thunder-lands",
  mountains: "mountains",
  "arctic-mountains": "arctic-mountains",
  valleys: "valleys",
  caves: "caves",
  "ice-caves": "ice-caves",
  "heated-cave": "heated-cave",
  "magnetic-cave": "magnetic-cave",
  volcanos: "volcanos",
  rivers: "rivers",
  lakes: "lakes",
  ponds: "ponds",
  swamps: "swamps",
  oceans: "oceans",
  "glacial-water": "glacial-water",
  "sea-shore": "sea-shore",
  desert: "desert",
  ruins: "ruins",
  tundra: "tundra",
  "urban-city": "urban-city",
  "sub-urban-town": "sub-urban-town",
  "rural-village": "rural-village",
};
const IGNORED = new Set(["habitat-list"]);

// Biomes with no list of their own become explicit entries, so you can edit them directly afterwards.
const ALIASES = { "rain-forests": ["jungles"], wetland: ["swamps", "ponds"] };

const NAME_FIXES = {
  Venasaur: "Venusaur",
  Marshtop: "Marshtomp",
  Cleffable: "Clefable",
  Foretress: "Forretress",
  Duskul: "Duskull",
  Miloti: "Milotic",
  Burmey: "Burmy",
  Vuplix: "Vulpix",
  Anorinth: "Anorith",
  Pontya: "Ponyta",
  Incinroar: "Incineroar",
  Volcaron: "Volcarona",
  Aromatisee: "Aromatisse",
  Garbador: "Garbodor",
  Timbur: "Timburr",
  Kababra: "Kadabra",
  Orocorio: "Oricorio",
  Scafty: "Scrafty",
  Pinchurchin: "Pincurchin",
  Drilbu: "Drilbur",
  Glossifleur: "Gossifleur",
  Bayleaf: "Bayleef",
};

const slug = (s) => s.toLowerCase().replace(/[^a-z]+/g, "-").replace(/^-|-$/g, "");
const HEADER = /^\s*\[header\]\s*(.+?)\s*\[\/?header\]\s*$/i;

// name -> habitats. A habitat is { biome, condition?, region?, note?, requires?, fossil? }.
const species = new Map();
const unmapped = new Set();
let biome = null;
let fossilSection = false;

function add(name, h) {
  const list = species.get(name) ?? [];
  const same = (x) =>
    ["biome", "condition", "region", "note", "requires", "fossil"].every((k) => x[k] === h[k]);
  if (!list.some(same)) list.push(h);
  species.set(name, list);
}

for (const raw of (await readFile(SRC, "utf8")).split(/\r?\n/)) {
  const line = raw.trim();
  if (!line) continue;

  const head = HEADER.exec(line);
  if (head) {
    const key = slug(head[1]);
    if (key === "fossil" || key === "fossils") {
      fossilSection = true;
      continue;
    }
    fossilSection = false;
    if (IGNORED.has(key)) {
      biome = null;
      continue;
    }
    biome = HEADINGS[key] ?? null;
    if (!biome) unmapped.add(head[1]);
    continue;
  }
  if (!biome || line.startsWith("[") || line.length > 60) continue;

  const [nameText, ...noteParts] = line.split(/\s+[—–]\s+/);
  const m = /^(.*?)\s*(\([^)]*\))?$/.exec(nameText.replace(/\[(.*?)\]/, "($1)").trim());
  let base = m[1];
  let form = m[2] ?? "";
  const h = { biome };

  const isFossil = fossilSection || /^\(fossil\)$/i.test(form) || /^fossilized/i.test(base);
  if (/^\(fossil\)$/i.test(form)) form = "";
  if (/dependent/i.test(form)) {
    h.note = form.slice(1, -1);
    form = "";
  }
  if (isFossil) {
    h.fossil = true;
    h.requires = "Mining kit";
  }

  for (const n of noteParts.map((x) => x.trim())) {
    const l = n.toLowerCase();
    if (l === "at night") h.condition = "night";
    else if (l === "at day") h.condition = "day";
    else if (l === "southern only") h.region = "south";
    else if (l.startsWith("only in north")) h.region = "north";
    else if (l.startsWith("requires")) h.requires = n.replace(/^requires\s+/i, "");
    else h.note = l === "artic" ? "Arctic" : n;
  }
  if (/^\(artic\)$/i.test(form)) form = "";

  base = NAME_FIXES[base] ?? base;
  add(form ? `${base} ${form}` : base, h);
}

// Expand aliases into real entries.
for (const [target, sources] of Object.entries(ALIASES)) {
  for (const [name, list] of [...species]) {
    for (const h of list.filter((x) => sources.includes(x.biome))) {
      add(name, { ...h, biome: target });
    }
  }
}

// Order by dex number when pokedex.json exists; otherwise by first appearance.
const dex = await readFile(DEX, "utf8").then(JSON.parse, () => []);
const idOf = new Map(dex.map((s) => [s.key, s.id]));
const baseKey = (n) => n.replace(/\s*[([].*$/, "").toLowerCase().replace(/[^a-z0-9]/g, "");
const names = [...species.keys()];
const order = new Map(names.map((n, i) => [n, i]));
names.sort((a, b) =>
  (idOf.get(baseKey(a)) ?? 99999) - (idOf.get(baseKey(b)) ?? 99999) || order.get(a) - order.get(b)
);

// ---------- Output ----------
const q = (s) => JSON.stringify(s);
const isPlain = (n) => /^[A-Za-z_$][\w$]*$/.test(n);
const FLAGS = ["condition", "region", "note", "requires"];

function entry(h) {
  const extra = FLAGS.filter((k) => h[k]).map((k) => `${k}: ${q(h[k])}`);
  return extra.length ? `{ biome: ${q(h.biome)}, ${extra.join(", ")} }` : q(h.biome);
}

const lines = names.map((name) => {
  const list = species.get(name);
  const parts = list.filter((h) => !h.fossil).map(entry);
  const byReq = new Map();
  list.filter((h) => h.fossil).forEach((h) =>
    byReq.set(h.requires, [...(byReq.get(h.requires) ?? []), h.biome])
  );
  for (const [req, biomes] of byReq) {
    parts.push(`...fossil(${q(req)}, ${biomes.map(q).join(", ")})`);
  }
  const key = isPlain(name) ? name : q(name);
  const body = parts.join(", ");
  return body.length > 84
    ? `  ${key}: [\n${parts.map((p) => `    ${p},`).join("\n")}\n  ],`
    : `  ${key}: [${body}],`;
});

const file = `import type { BiomeId } from "../../types/biomes.ts";
import type { Encounter } from "../../types/encounter.ts";

export type Habitat =
  | BiomeId
  | ({ biome: BiomeId } & Partial<Pick<Encounter, "condition" | "region" | "method" | "note" | "requires">>);

// Fossils are dug up rather than encountered: fossil("Mining kit", "desert", "ruins").
export const fossil = (requires: string, ...biomes: BiomeId[]): Habitat[] =>
  biomes.map((biome) => ({ biome, method: "fossil", requires }));

// One line per species. A plain string is a biome; use an object to add a condition,
// region lock, note or requirement. Keep one entry per name, since duplicate keys overwrite each other.
export const SPECIES_HABITATS: Record<string, Habitat[]> = {
${lines.join("\n")}
};
`;

await writeFile(OUT, file);
console.log(`Wrote ${names.length} species`);
if (unmapped.size) console.warn("Headings with no biome:", [...unmapped]);
