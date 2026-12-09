// Generate small WebP copies of every image in the product-images bucket.
//
// The storefront asks for variants/w{320,640,1080,1600}/<original path>.webp
// instead of the full photo (see src/lib/images.ts). New uploads from the admin
// panel create these automatically; this script creates them for photos that
// were uploaded before that.
//
// It ONLY ADDS files under variants/. Originals are never modified, moved or
// deleted, and no database rows change.
//
//   node scripts/generate-image-variants.mjs              dry run: lists work, changes nothing
//   node scripts/generate-image-variants.mjs --apply      create missing variants
//   node scripts/generate-image-variants.mjs --apply --force   regenerate all variants
//   add --limit 10 to process only the first N originals (good for a trial run)
//   add --all to include files no product, category or slide uses
//
// Cost: each original is downloaded once (~0.9 MB average → ~150–200 MB of
// egress for the current catalogue) and ~0.4 MB of variants is stored per
// original.

import { createClient } from "@supabase/supabase-js";
import sharp from "sharp";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const BUCKET = "product-images";
const WIDTHS = [320, 640, 1080, 1600]; // keep in sync with src/lib/images.ts
const QUALITY = 74;
const PREFIX = "variants";
const CACHE = "31536000"; // variant names are unique → cache for a year

const args = process.argv.slice(2);
const apply = args.includes("--apply");
const force = args.includes("--force");
const limitIdx = args.indexOf("--limit");
const limit = limitIdx >= 0 ? Number(args[limitIdx + 1]) : Infinity;

const env = Object.fromEntries(
  readFileSync(join(process.cwd(), ".env.local"), "utf8")
    .split(/\r?\n/)
    .filter((l) => /^\s*[A-Za-z_]+\s*=/.test(l))
    .map((l) => {
      const [k, v] = l.split(/=(.*)/s);
      return [k.trim(), v.trim().replace(/^"|"$/g, "")];
    })
);

const supabase = createClient(env.NEXT_PUBLIC_SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, {
  auth: { persistSession: false, autoRefreshToken: false },
});

const IMAGE = /\.(jpe?g|png|webp|avif)$/i;
const kb = (n) => `${Math.round(n / 1024)} KB`;
const variantPath = (p, w) => `${PREFIX}/w${w}/${p.replace(/\.[^./]+$/, "")}.webp`;

async function listAll(prefix = "") {
  const out = [];
  let offset = 0;
  for (;;) {
    const { data, error } = await supabase.storage.from(BUCKET).list(prefix, {
      limit: 100,
      offset,
      sortBy: { column: "name", order: "asc" },
    });
    if (error) throw new Error(`list ${prefix || "/"}: ${error.message}`);
    if (!data || data.length === 0) break;
    for (const entry of data) {
      const path = prefix ? `${prefix}/${entry.name}` : entry.name;
      if (entry.id === null) out.push(...(await listAll(path)));
      else out.push({ path, size: Number(entry.metadata?.size ?? 0) });
    }
    if (data.length < 100) break;
    offset += data.length;
  }
  return out;
}

// Only images the site actually shows (products, categories, hero slides),
// unless --all is passed. Unreferenced files are left alone.
async function referencedPaths() {
  const marker = `/storage/v1/object/public/${BUCKET}/`;
  const urls = [];
  const { data: products, error } = await supabase.from("products").select("image,images");
  if (error) throw new Error(`products: ${error.message}`);
  for (const p of products || []) urls.push(p.image, ...(p.images || []));
  const { data: cats } = await supabase.from("categories").select("*");
  for (const c of cats || []) urls.push(c.image);
  const { data: cms } = await supabase.from("cms_settings").select("hero_slides").eq("id", 1).maybeSingle();
  for (const s of cms?.hero_slides || []) urls.push(s.image);
  return new Set(
    urls
      .filter((u) => typeof u === "string" && u.includes(marker))
      .map((u) => decodeURIComponent(u.split(marker)[1].split("?")[0]))
  );
}

const all = await listAll();
const existing = new Set(all.filter((f) => f.path.startsWith(PREFIX + "/")).map((f) => f.path));
const referenced = args.includes("--all") ? null : await referencedPaths();
const originals = all.filter(
  (f) => !f.path.startsWith(PREFIX + "/") && IMAGE.test(f.path) && (!referenced || referenced.has(f.path))
);

const todo = originals
  .map((o) => ({ ...o, missing: WIDTHS.filter((w) => force || !existing.has(variantPath(o.path, w))) }))
  .filter((o) => o.missing.length > 0)
  .slice(0, limit);

const origBytes = todo.reduce((a, o) => a + o.size, 0);
console.log(`Bucket ${BUCKET}: ${originals.length} originals, ${existing.size} variant files already present.`);
console.log(`${todo.length} originals need variants (${todo.reduce((a, o) => a + o.missing.length, 0)} files). Download needed: ${kb(origBytes)}.`);

if (!apply) {
  for (const o of todo.slice(0, 15)) console.log(`  ${o.path} (${kb(o.size)}) → w${o.missing.join(", w")}`);
  if (todo.length > 15) console.log(`  … and ${todo.length - 15} more`);
  console.log("\nDry run only. Re-run with --apply to create them.");
  process.exit(0);
}

let made = 0;
let stored = 0;
let failed = 0;
for (const [i, o] of todo.entries()) {
  try {
    const { data, error } = await supabase.storage.from(BUCKET).download(o.path);
    if (error || !data) throw new Error(error?.message || "download failed");
    const buf = Buffer.from(await data.arrayBuffer());
    const sizes = [];
    for (const w of o.missing) {
      const out = await sharp(buf, { failOn: "none" })
        .rotate()
        .resize({ width: w, withoutEnlargement: true })
        .webp({ quality: QUALITY, effort: 5 })
        .toBuffer();
      const { error: upErr } = await supabase.storage
        .from(BUCKET)
        .upload(variantPath(o.path, w), out, { contentType: "image/webp", cacheControl: CACHE, upsert: force });
      if (upErr && !/exists/i.test(upErr.message)) throw new Error(`upload w${w}: ${upErr.message}`);
      made++;
      stored += out.length;
      sizes.push(`w${w}=${kb(out.length)}`);
    }
    console.log(`[${i + 1}/${todo.length}] ${o.path} (${kb(o.size)}) → ${sizes.join(" ")}`);
  } catch (e) {
    failed++;
    console.error(`[${i + 1}/${todo.length}] FAILED ${o.path}: ${e.message}`);
  }
}
console.log(`\nDone. Created ${made} variant files (${kb(stored)} stored). Failures: ${failed}.`);
if (failed) process.exitCode = 1;
