// Comprehensive storage compression to get under Supabase free tier (1GB)
// This script compresses ALL images in Supabase storage, not just product images

import { createClient } from "@supabase/supabase-js";
import sharp from "sharp";
import { readFileSync, mkdirSync, writeFileSync, existsSync } from "node:fs";
import { join, dirname } from "node:path";

const BUCKETS = ["product-images"]; // Add other buckets if you have them
const MAX_WIDTH = 1200; // Reduced from 1400 for more compression
const QUALITY = 75; // Reduced from 82 for more compression
const SKIP_BELOW = 100 * 1024; // Compress files over 100KB (was 250KB)
const BACKUP_DIR = process.env.IMAGE_BACKUP_DIR || join(process.cwd(), "..", "DV-eWeb-storage-backup");

const apply = process.argv.includes("--apply");

const env = Object.fromEntries(
  readFileSync(join(process.cwd(), ".env.local"), "utf8")
    .split(/\r?\n/)
    .filter((l) => /^\s*[A-Za-z_]+\s*=/.test(l))
    .map((l) => {
      const [k, v] = l.split(/=(.*)/s);
      return [k.trim(), v.trim()];
    })
);

const supabase = createClient(env.NEXT_PUBLIC_SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, {
  auth: { persistSession: false, autoRefreshToken: false },
});

const IMAGE = /\.(jpe?g|png|webp)$/i;
const kb = (n) => `${Math.round(n / 1024)} KB`;
const mb = (n) => `${(n / 1048576).toFixed(2)} MB`;

async function listAll(bucket, prefix = "") {
  const out = [];
  let offset = 0;
  for (;;) {
    const { data, error } = await supabase.storage.from(bucket).list(prefix, {
      limit: 100,
      offset,
      sortBy: { column: "name", order: "asc" },
    });
    if (error) throw new Error(`list ${prefix || "/"}: ${error.message}`);
    if (!data || data.length === 0) break;

    for (const entry of data) {
      const path = prefix ? `${prefix}/${entry.name}` : entry.name;
      if (entry.id === null) {
        out.push(...(await listAll(bucket, path)));
      } else {
        out.push({ 
          bucket,
          path, 
          size: Number(entry.metadata?.size ?? 0), 
          type: entry.metadata?.mimetype 
        });
      }
    }
    if (data.length < 100) break;
    offset += data.length;
  }
  return out;
}

async function reencode(buf, path) {
  const img = () =>
    sharp(buf, { failOn: "none" })
      .rotate()
      .resize({ width: MAX_WIDTH, withoutEnlargement: true });

  const candidates = [];
  
  // Try WebP for everything - it's usually the smallest
  candidates.push({ 
    buf: await img().webp({ quality: QUALITY, effort: 6 }).toBuffer(), 
    contentType: "image/webp" 
  });
  
  if (/\.png$/i.test(path)) {
    candidates.push({ 
      buf: await img().png({ compressionLevel: 9, quality: QUALITY }).toBuffer(), 
      contentType: "image/png" 
    });
  } else if (!/\.webp$/i.test(path)) {
    candidates.push({ 
      buf: await img().jpeg({ quality: QUALITY, mozjpeg: true }).toBuffer(), 
      contentType: "image/jpeg" 
    });
  }
  
  return candidates.sort((a, b) => a.buf.length - b.buf.length)[0];
}

console.log("🔍 Scanning all storage buckets...\n");

let allFiles = [];
for (const bucket of BUCKETS) {
  try {
    const files = await listAll(bucket);
    allFiles.push(...files);
    console.log(`✓ ${bucket}: ${files.length} files, ${mb(files.reduce((n, f) => n + f.size, 0))}`);
  } catch (err) {
    console.log(`✗ ${bucket}: ${err.message}`);
  }
}

const images = allFiles.filter((f) => IMAGE.test(f.path));
const targets = images.filter((f) => f.size >= SKIP_BELOW);
const totalBefore = allFiles.reduce((n, f) => n + f.size, 0);
const targetBytes = targets.reduce((n, f) => n + f.size, 0);

console.log(`\n📊 Storage Summary:`);
console.log(`   Total files: ${allFiles.length} (${mb(totalBefore)})`);
console.log(`   Total images: ${images.length} (${mb(images.reduce((n, f) => n + f.size, 0))})`);
console.log(`   Images to compress (>${kb(SKIP_BELOW)}): ${targets.length} (${mb(targetBytes)})`);
console.log(`   Supabase Free Tier Limit: 1 GB (1024 MB)`);

const overLimit = totalBefore > 1024 * 1024 * 1024;
if (overLimit) {
  console.log(`   ⚠️  You are ${mb(totalBefore - 1024 * 1024 * 1024)} OVER the free tier limit!`);
} else {
  console.log(`   ✓ You are ${mb(1024 * 1024 * 1024 - totalBefore)} under the limit`);
}

if (process.argv.includes("--report")) {
  const big = targets.sort((a, b) => b.size - a.size).slice(0, 20);
  console.log("\n📈 Top 20 largest files:");
  for (const f of big) {
    console.log(`   ${kb(f.size).padStart(10)}  ${f.bucket}/${f.path}`);
  }
  process.exit(0);
}

if (!apply) {
  console.log(`\n🔍 DRY RUN - No changes will be made`);
  console.log(`   Run with --apply to compress images`);
  console.log(`   Run with --report to see largest files\n`);
} else {
  console.log(`\n🚀 APPLYING COMPRESSION`);
  console.log(`   Backups will be saved to: ${BACKUP_DIR}\n`);
}

let done = 0, failed = 0, after = 0, skipped = 0, saved = 0;

for (const file of targets) {
  try {
    const backupPath = join(BACKUP_DIR, file.bucket, file.path);
    
    if (apply && existsSync(backupPath)) {
      console.log(`⏭️  ${file.bucket}/${file.path} (already processed)`);
      after += file.size;
      continue;
    }

    let original;
    for (let attempt = 1; ; attempt++) {
      try {
        const { data, error } = await supabase.storage.from(file.bucket).download(file.path);
        if (error) throw new Error(error.message);
        original = Buffer.from(await data.arrayBuffer());
        break;
      } catch (err) {
        if (attempt === 3) throw err;
        await new Promise((resolve) => setTimeout(resolve, attempt * 2000));
      }
    }
    
    const { buf: shrunk, contentType } = await reencode(original, file.path);

    if (shrunk.length >= original.length * 0.95) {
      console.log(`⏭️  ${file.bucket}/${file.path}: ${kb(original.length)} -> ${kb(shrunk.length)} (minimal gain)`);
      skipped++;
      after += original.length;
      continue;
    }

    if (apply) {
      if (!existsSync(dirname(backupPath))) {
        mkdirSync(dirname(backupPath), { recursive: true });
      }
      writeFileSync(backupPath, original);

      const { error: upErr } = await supabase.storage
        .from(file.bucket)
        .upload(file.path, shrunk, {
          upsert: true,
          contentType,
          cacheControl: "31536000",
        });
      if (upErr) throw new Error(upErr.message);
    }

    after += shrunk.length;
    saved += (original.length - shrunk.length);
    done++;
    
    const percent = Math.round((1 - shrunk.length / original.length) * 100);
    console.log(`✓ ${file.bucket}/${file.path}: ${kb(original.length)} -> ${kb(shrunk.length)} (-${percent}%)`);
    
  } catch (err) {
    failed++;
    after += file.size;
    console.log(`❌ ${file.bucket}/${file.path}: ${err.message}`);
  }
}

const otherFiles = allFiles.filter(f => !targets.includes(f));
after += otherFiles.reduce((n, f) => n + f.size, 0);

console.log(`\n📊 Results:`);
console.log(`   ${apply ? "Compressed" : "Would compress"}: ${done} images`);
console.log(`   Skipped (minimal gain): ${skipped}`);
console.log(`   Failed: ${failed}`);
console.log(`   Space saved: ${mb(saved)}`);
console.log(`   Before: ${mb(totalBefore)}`);
console.log(`   After: ${mb(after)} (-${Math.round((1 - after / totalBefore) * 100)}%)`);

if (after <= 1024 * 1024 * 1024) {
  console.log(`   ✅ SUCCESS! You are now under the 1GB free tier limit!`);
} else {
  console.log(`   ⚠️  Still ${mb(after - 1024 * 1024 * 1024)} over the limit`);
  console.log(`   💡 Consider deleting unused images or upgrading your plan`);
}
