import { mkdir, readFile, writeFile } from "node:fs/promises";

const OUT = new URL("../src/map/data/pokedex/pokedex.json", import.meta.url);
const API = "https://pokeapi.co/api/v2";
const clean = (s) => s.toLowerCase().replace(/[^a-z0-9]/g, "");
const num = (url) => Number(url.match(/(\d+)\/?$/)[1]);

async function get(url) {
  for (let i = 0; i < 4; i++) {
    const r = await fetch(url);
    if (r.ok) return r.json();
    await new Promise((res) => setTimeout(res, 500 * (i + 1)));
  }
  throw new Error(`Failed: ${url}`);
}

async function pool(items, n, fn) {
  const out = [];
  let i = 0;
  await Promise.all(Array.from({ length: n }, async () => {
    while (i < items.length) {
      const k = i++;
      out[k] = await fn(items[k]);
    }
  }));
  return out;
}

const existing = JSON.parse(await readFile(OUT, "utf8").catch(() => "[]"));
const have = new Set(existing.map((s) => s.key));
const list = (await get(`${API}/pokemon-species?limit=3000`)).results;
const todo = list.filter((s) => !have.has(clean(s.name)));
console.log(`${existing.length} known, ${todo.length} new`);

const fresh = await pool(todo, 8, async ({ url }) => {
  const s = await get(url);
  return {
    id: s.id,
    key: clean(s.name),
    name: s.names.find((n) => n.language.name === "en")?.name ?? s.name,
    gen: num(s.generation.url),
    family: num(s.evolution_chain.url),
    evolvesFrom: s.evolves_from_species ? clean(s.evolves_from_species.name) : null,
    stage: 1,
    captureRate: s.capture_rate,
    baby: s.is_baby,
    legendary: s.is_legendary,
    mythical: s.is_mythical,
  };
});

const all = [...existing, ...fresh].sort((a, b) => a.id - b.id);

// Stages: follow evolvesFrom upward, skipping baby forms.
const byKey = new Map(all.map((s) => [s.key, s]));
const stageOf = (s) => {
  const parent = s.evolvesFrom && byKey.get(s.evolvesFrom);
  return parent ? stageOf(parent) + (parent.baby ? 0 : 1) : 1;
};
for (const s of fresh) s.stage = stageOf(s);

await mkdir(new URL("./", OUT), { recursive: true });
await writeFile(OUT, JSON.stringify(all, null, 1));
console.log(`Wrote ${all.length} species`);
