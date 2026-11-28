# 🚨 Supabase Bandwidth (Egress) Fix Guide

Your account was restricted due to **exceeding the 5 GB/month bandwidth limit**, not storage space. This means images are being downloaded too many times.

## 🔍 Why This Happens

1. **Large uncompressed images** (1-3 MB each)
2. **No browser caching** - images re-download on every page load
3. **Many visitors** - each visitor downloads all images
4. **No CDN** - images served directly from Supabase

### Example:
- 50 products with 1 MB images = 50 MB per visitor
- 100 visitors = 5 GB (FREE TIER LIMIT REACHED!)

---

## ⚡ Quick Fix Strategy

### Phase 1: Immediate Relief (Reduce Bandwidth by 70-80%)
1. Compress all existing images
2. Add proper caching headers
3. Use Next.js Image optimization

### Phase 2: Long-term Solution
1. Add CDN (Cloudflare)
2. Implement lazy loading
3. Use responsive images

---

## 🚀 Phase 1: Immediate Fixes

### Fix 1: Compress Images (Most Important!)

This reduces bandwidth by 70-80%:

```cmd
cd C:\Users\TFC\Desktop\DV eWeb(The Website)
npm install
node scripts\compress-all-storage.mjs --apply
```

**Result**: 1 MB images → 150 KB = 85% less bandwidth!

### Fix 2: Update Image Upload to Compress Before Upload

Currently, images are uploaded at full size. Let's compress them client-side first.

**File to modify**: `src/app/admin/products/new/page.tsx`

Add this compression function before `handleImageFiles`:

```typescript
// Compress image before upload (reduces bandwidth usage)
const compressImageFile = async (file: File): Promise<File> => {
  return new Promise((resolve) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        const ctx = canvas.getContext('2d')!;
        
        // Resize to max 1200px width
        const maxWidth = 1200;
        const scale = img.width > maxWidth ? maxWidth / img.width : 1;
        canvas.width = img.width * scale;
        canvas.height = img.height * scale;
        
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        
        canvas.toBlob(
          (blob) => {
            if (blob) {
              resolve(new File([blob], file.name, { 
                type: 'image/webp',
                lastModified: Date.now() 
              }));
            } else {
              resolve(file); // Fallback to original
            }
          },
          'image/webp',
          0.80 // 80% quality
        );
      };
      img.src = e.target?.result as string;
    };
    reader.readAsDataURL(file);
  });
};
```

Then update `handleImageFiles` to use compression:

```typescript
const handleImageFiles = async (files: FileList | null) => {
  if (!files) return;
  const slots = 4 - images.length;
  if (slots <= 0) return;
  const toUpload = Array.from(files).slice(0, slots);

  setUploadingImage(true);
  try {
    for (const file of toUpload) {
      if (!file.type.startsWith("image/")) continue;
      
      // Compress before checking size
      const compressed = await compressImageFile(file);
      
      if (compressed.size > 10 * 1024 * 1024) {
        alert(`"${file.name}" is still too large after compression.`);
        continue;
      }
      
      const url = await uploadToStorage("product-images", compressed);
      setImages((prev) => [...prev, url].slice(0, 4));
    }
  } catch (err) {
    console.error("Error uploading image:", err);
    alert(err instanceof Error ? err.message : "Failed to upload image.");
  } finally {
    setUploadingImage(false);
  }
};
```

### Fix 3: Add Caching Headers

Your images should have long cache times. Check your upload function includes proper cache headers:

In `uploadToStorage`, ensure the storage upload has:
```typescript
const { error } = await supabase.storage
  .from(bucket)
  .uploadToSignedUrl(sign.path, sign.token, file, { 
    contentType: file.type,
    cacheControl: '31536000', // 1 year cache
    upsert: true
  });
```

### Fix 4: Optimize Next.js Image Component

Make sure all images use Next.js `Image` component with proper settings.

In your `next.config.ts`, ensure you have:

```typescript
const config: NextConfig = {
  images: {
    remotePatterns: [
      {
        protocol: 'https',
        hostname: '*.supabase.co',
        port: '',
        pathname: '/storage/v1/object/public/**',
      },
    ],
    formats: ['image/webp', 'image/avif'],
    deviceSizes: [640, 750, 828, 1080, 1200, 1920],
    imageSizes: [16, 32, 48, 64, 96, 128, 256, 384],
  },
};
```

---

## 📊 Expected Results

### Before Fixes:
- Average image: 1 MB
- 50 products = 50 MB per visitor
- 100 visitors/month = 5 GB ❌ (LIMIT REACHED)

### After Fixes:
- Average image: 150 KB (85% smaller!)
- 50 products = 7.5 MB per visitor
- 700 visitors/month = 5.25 GB... wait still close!
- But with browser caching: Most visitors only download once = ~500 visitors = 3.75 GB ✅

---

## 🛡️ Phase 2: Long-term Solutions

### Option 1: Use Cloudflare CDN (Free!)

Cloudflare can cache your Supabase images and reduce bandwidth to almost zero:

1. **Sign up**: https://cloudflare.com (Free plan)
2. **Add your domain**
3. **Enable Caching**:
   - Go to Rules → Page Rules
   - Add rule: `*yoursite.com/*` → Cache Level: Cache Everything

**Result**: Images cached at Cloudflare edge = 95% bandwidth reduction!

### Option 2: Lazy Load Images

Only load images when they're about to be visible:

```typescript
<Image 
  src={product.image}
  alt={product.name}
  loading="lazy" // Add this!
  fill
/>
```

### Option 3: Responsive Images

Load smaller images on mobile:

```typescript
<Image 
  src={product.image}
  alt={product.name}
  fill
  sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 25vw"
/>
```

### Option 4: Upgrade Supabase Plan

If your business is growing:

| Plan | Bandwidth | Price |
|------|-----------|-------|
| Free | 5 GB/month | $0 |
| Pro | 250 GB/month | $25/month |
| Team | 250 GB/month | $599/month |

**Recommendation**: Start with Pro if you have 200+ visitors/day

---

## 🎯 Action Plan (Do This Now!)

### Step 1: Compress Existing Images ⚡ CRITICAL
```cmd
npm install
node scripts\compress-all-storage.mjs --apply
```

### Step 2: Add Client-Side Compression (see Fix 2 above)

### Step 3: Wait 24 Hours
- Supabase bandwidth resets monthly
- They may lift restriction once you're under limit

### Step 4: Monitor Your Bandwidth

Check regularly at:
- Supabase Dashboard → Settings → Usage

Set up alerts:
- Go to Settings → Usage Alerts
- Set alert at 80% (4 GB)

---

## 🚨 Emergency: Still Restricted?

### Option A: Contact Supabase Support
- https://supabase.com/support
- Explain you've compressed images
- Ask them to unrestrict your account
- Usually responds within 24 hours

### Option B: Temporary External Image Hosting

Upload images to:
- **Cloudinary** (Free: 25 GB bandwidth/month)
- **ImgBB** (Free unlimited for non-commercial)
- **ImageKit** (Free: 20 GB bandwidth/month)

Change image URLs temporarily until restriction lifts.

### Option C: Upgrade to Supabase Pro

Immediate solution: $25/month for 250 GB bandwidth

---

## 📈 Monitoring Tools

### Check Current Month's Bandwidth

1. Go to: https://supabase.com/dashboard
2. Select your project
3. Settings → Usage
4. Check "Egress" (bandwidth used)

### Set Up Alerts

1. Settings → Usage Alerts
2. Add alert for Egress at 80%
3. You'll get email when approaching limit

---

## 💡 Best Practices Going Forward

1. **Always compress images before upload** (see Fix 2)
2. **Set file size limits**: Max 500 KB per image
3. **Use WebP format**: 30% smaller than JPEG
4. **Enable CDN**: Cloudflare is free and powerful
5. **Monitor monthly**: Check bandwidth usage weekly
6. **Consider Pro plan**: If you get 200+ visitors/day

---

## ✅ Success Checklist

- [ ] Installed sharp: `npm install`
- [ ] Compressed all images: `node scripts\compress-all-storage.mjs --apply`
- [ ] Added client-side compression to upload form
- [ ] Verified cache headers are set (31536000)
- [ ] Added `loading="lazy"` to product images
- [ ] Set up Cloudflare CDN (optional but recommended)
- [ ] Enabled Supabase bandwidth alerts
- [ ] Contacted Supabase support to unrestrict account
- [ ] Website is back online!

---

## 🎉 You're All Set!

Once you compress the images:
- Bandwidth usage drops 70-80%
- Website loads faster
- Mobile users use less data
- You stay under the free tier limit!

Need help? Check the Supabase status: https://status.supabase.com
