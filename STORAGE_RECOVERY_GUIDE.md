# 🆘 Supabase Storage Recovery Guide

Your Supabase storage exceeded the free tier limit (1 GB), causing your account to be restricted. This guide will help you compress images and get back under the limit.

## ⚡ Quick Recovery Steps

### Step 1: Check Current Storage Usage

```cmd
cd C:\Users\TFC\Desktop\DV eWeb(The Website)
node scripts\compress-all-storage.mjs --report
```

This shows:
- Total storage used
- How much you're over the limit
- Top 20 largest files

### Step 2: Test Compression (Dry Run)

```cmd
node scripts\compress-all-storage.mjs
```

This previews what will be compressed without making changes.

### Step 3: Apply Compression

```cmd
node scripts\compress-all-storage.mjs --apply
```

This will:
- ✅ Backup all original images to `../DV-eWeb-storage-backup`
- ✅ Compress images to WebP format (75% quality)
- ✅ Reduce max width to 1200px
- ✅ Re-upload optimized images to Supabase
- ✅ Keep the same file paths (database URLs still work!)

### Step 4: Verify Your Storage

After compression, run the report again:

```cmd
node scripts\compress-all-storage.mjs --report
```

---

## 🎯 What This Script Does

### Compression Settings
- **Max Width**: 1200px (down from original camera resolution)
- **Quality**: 75% (good balance of quality vs size)
- **Format**: Converts to WebP when it saves space
- **Minimum file size**: Only compresses files over 100KB

### Expected Results
- **Typical compression**: 60-80% size reduction
- **Average product image**: 1 MB → 150-250 KB
- **Time**: ~5-10 seconds per image

---

## 🔧 Alternative: Manual Cleanup

If compression isn't enough, you can delete unused images:

### Find Old/Unused Products

```sql
-- Run this in your Supabase SQL Editor
SELECT id, name, image, created_at 
FROM products 
ORDER BY created_at ASC 
LIMIT 50;
```

Delete products that are no longer selling or test products.

### Check for Duplicate Images

Look for multiple uploads of the same product image in your storage buckets.

---

## 📦 Supabase Free Tier Limits

| Resource | Free Tier Limit |
|----------|----------------|
| Database | 500 MB |
| Storage | 1 GB |
| Bandwidth | 5 GB/month |
| File Uploads | 50 MB per file |

---

## 🚨 Troubleshooting

### Error: "SUPABASE_SERVICE_ROLE_KEY not found"

Make sure your `.env.local` file contains:
```env
NEXT_PUBLIC_SUPABASE_URL=your_url
NEXT_PUBLIC_SUPABASE_ANON_KEY=your_anon_key
SUPABASE_SERVICE_ROLE_KEY=your_service_role_key
```

Get the service role key from: Supabase Dashboard → Settings → API

### Error: "sharp" module not found

Install dependencies:
```cmd
npm install
```

### Still Over Limit After Compression

1. **Delete test/demo products**: Remove any test data
2. **Check other buckets**: You might have other storage buckets
3. **Consider upgrading**: Supabase Pro starts at $25/month with 100GB storage

---

## 💡 Prevent Future Issues

### 1. Add Client-Side Image Compression

Before uploading images, compress them in the browser:

```javascript
// Add this to your image upload component
async function compressImage(file) {
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  const img = new Image();
  
  img.src = URL.createObjectURL(file);
  await img.decode();
  
  // Resize to max 1200px width
  const maxWidth = 1200;
  const scale = maxWidth / img.width;
  canvas.width = img.width > maxWidth ? maxWidth : img.width;
  canvas.height = img.height * (img.width > maxWidth ? scale : 1);
  
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
  
  return new Promise((resolve) => {
    canvas.toBlob((blob) => resolve(blob), 'image/webp', 0.8);
  });
}
```

### 2. Set File Size Limits

In your upload forms:
```javascript
if (file.size > 500 * 1024) { // 500KB limit
  alert('Image must be under 500KB. Please compress it first.');
  return;
}
```

### 3. Monitor Storage Usage

Add a dashboard widget to track storage:
```javascript
const { data } = await supabase.storage.getBucket('product-images');
console.log('Storage used:', data.file_size_limit);
```

---

## 📞 Need Help?

- Supabase Support: https://supabase.com/support
- Check storage usage: Supabase Dashboard → Storage → Usage

---

## ✅ Success Checklist

- [ ] Ran `--report` to see current usage
- [ ] Ran dry run to preview compression
- [ ] Ran `--apply` to compress images
- [ ] Verified storage is now under 1 GB
- [ ] Checked website to ensure images still load
- [ ] Deleted any unnecessary test products
- [ ] Added client-side compression to prevent future issues

---

**Note**: Original images are backed up to `../DV-eWeb-storage-backup`. Keep these safe in case you need to restore anything!
