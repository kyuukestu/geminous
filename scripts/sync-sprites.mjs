import { access, mkdir, readFile, writeFile } from "node:fs/promises";

const DEX = new URL("../src/map/data/pokedex/pokedex.json", import.meta.url);
const MANIFEST = new URL("../src/map/data/pokedex/sprites.json", import.meta.url);
const DIR = new URL("../public/sprites/pokemon/", import.meta.url);
const API = "https://pokeapi.co/api/v2";
const RAW = "https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon";
const REGIONAL = { alolan: "alola", galarian: "galar", hisuian: "hisui", paldean: "paldea" };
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
  let i = 0;
  await Promise.all(Array.from({ length: n }, async () => {
    while (i < items.length) await fn(items[i++]);
  }));
}

const exists = (f) => access(f).then(() => true, () => false);

async function download(id) {
  const file = new URL(`${id}.png`, DIR);
  if (await exists(file)) return true;
  const r = await fetch(`${RAW}/${id}.png`);
  if (!r.ok) return false;
  await writeFile(file, Buffer.from(await r.arrayBuffer()));
  return true;
}

const dex = JSON.parse(await readFile(DEX, "utf8"));
const manifest = JSON.parse(await readFile(MANIFEST, "utf8").catch(() => "{}"));
await mkdir(DIR, { recursive: true });

const todo = dex.filter((s) => !manifest[s.key]);
console.log(`${dex.length - todo.length} done, ${todo.length} to fetch`);
const missing = [];

await pool(todo, 6, async (rec) => {
  const species = await get(`${API}/pokemon-species/${rec.id}`);
  for (const v of species.varieties) {
    let key = null;
    if (v.is_default) key = rec.key;
    else {for (const [tag, suffix] of Object.entries(REGIONAL)) {
        if (v.pokemon.name.includes(`-${suffix}`)) key = `${rec.key}:${tag}`;
      }}
    if (!key || manifest[key]) continue;
    const id = num(v.pokemon.url);
    if (await download(id)) manifest[key] = id;
    else missing.push(key);
  }
});

const sorted = Object.fromEntries(Object.entries(manifest).sort(([a], [b]) => a.localeCompare(b)));
await writeFile(MANIFEST, JSON.stringify(sorted, null, 1));
console.log(`Manifest has ${Object.keys(sorted).length} sprites`);
if (missing.length) console.warn("No sprite available for:", missing);
