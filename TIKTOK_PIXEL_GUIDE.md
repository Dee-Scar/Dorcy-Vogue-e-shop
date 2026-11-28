# 🎯 TikTok Pixel Implementation Guide

## ✅ What's Been Added

Your TikTok Pixel is now installed on your website!

**Pixel ID**: `DC5CK8BC77U0FTGMP340`

### Files Modified/Created:
1. ✅ `src/app/layout.tsx` - Pixel base code added to header
2. ✅ `src/lib/tiktok-pixel.ts` - Event tracking functions created

---

## 🔍 Verify Installation

### Method 1: TikTok Pixel Helper (Chrome Extension)
1. Install: [TikTok Pixel Helper](https://chrome.google.com/webstore/detail/tiktok-pixel-helper)
2. Visit your website
3. Check that pixel fires (green checkmark)

### Method 2: TikTok Events Manager
1. Go to: https://ads.tiktok.com/i18n/eventmanager
2. Find your pixel: `DC5CK8BC77U0FTGMP340`
3. Check "Recent Events" section
4. You should see "PageView" events

### Method 3: Browser Console
1. Open your website
2. Press F12 → Console tab
3. Type: `window.ttq`
4. If it shows an object, pixel is loaded ✅

---

## 📊 Events Currently Tracking

### Automatic Events:
- ✅ **PageView** - Tracks every page view automatically

### Events You Can Add (see examples below):
- 🛍️ **ViewContent** - Product detail page views
- 🛒 **AddToCart** - When items added to cart
- 💳 **InitiateCheckout** - Checkout page visits
- ✅ **CompletePayment** - Successful purchases
- 🔍 **Search** - Search queries
- 📞 **Contact** - Contact form submissions
- 👆 **ClickButton** - Important button clicks (WhatsApp, etc.)

---

## 🚀 How to Add Event Tracking

### 1. Track Product Views

**Where**: Product detail page (`src/app/product/[id]/page.tsx`)

**Add this code** when product loads:

```typescript
import { trackViewContent } from '@/lib/tiktok-pixel';

// Inside your component, after product data loads:
useEffect(() => {
  if (product) {
    trackViewContent({
      content_id: product.id,
      content_name: product.name,
      content_category: product.category,
      price: parseFloat(product.price),
      currency: 'NGN',
    });
  }
}, [product]);
```

---

### 2. Track Add to Cart

**Where**: Product card or detail page when "Add to Cart" is clicked

**Example**:

```typescript
import { trackAddToCart } from '@/lib/tiktok-pixel';

const handleAddToCart = () => {
  // Your existing add to cart logic
  addToCart(product);
  
  // Track event for TikTok
  trackAddToCart({
    content_id: product.id,
    content_name: product.name,
    content_category: product.category,
    price: parseFloat(product.price),
    quantity: 1,
    currency: 'NGN',
  });
};
```

---

### 3. Track Checkout Initiation

**Where**: Checkout page (`src/app/checkout/page.tsx`)

```typescript
import { trackInitiateCheckout } from '@/lib/tiktok-pixel';

useEffect(() => {
  if (cartItems.length > 0) {
    trackInitiateCheckout({
      content_ids: cartItems.map(item => item.id),
      content_names: cartItems.map(item => item.name),
      value: calculateTotal(),
      currency: 'NGN',
      quantity: cartItems.reduce((sum, item) => sum + item.quantity, 0),
    });
  }
}, []);
```

---

### 4. Track Purchase Completion

**Where**: Order success page or after payment confirmation

```typescript
import { trackCompletePayment } from '@/lib/tiktok-pixel';

// After successful order
trackCompletePayment({
  content_ids: order.items.map(item => item.id),
  content_names: order.items.map(item => item.name),
  value: order.total,
  currency: 'NGN',
  quantity: order.items.reduce((sum, item) => sum + item.quantity, 0),
  order_id: order.id,
});
```

**⚠️ IMPORTANT**: Only track this once per order! Check if order was already tracked.

---

### 5. Track Search

**Where**: Shop page or search component

```typescript
import { trackSearch } from '@/lib/tiktok-pixel';

const handleSearch = (searchTerm: string) => {
  // Your search logic
  performSearch(searchTerm);
  
  // Track search
  trackSearch({
    search_string: searchTerm,
  });
};
```

---

### 6. Track Contact Form

**Where**: Contact page form submission

```typescript
import { trackContact } from '@/lib/tiktok-pixel';

const handleSubmit = async (e) => {
  e.preventDefault();
  
  // Your form submission logic
  await submitForm(formData);
  
  // Track contact event
  trackContact();
};
```

---

### 7. Track WhatsApp Button Clicks

**Where**: WhatsApp button component

```typescript
import { trackClickButton } from '@/lib/tiktok-pixel';

const handleWhatsAppClick = () => {
  trackClickButton({
    button_name: 'WhatsApp',
  });
  
  // Your existing WhatsApp link logic
  window.open(whatsappUrl, '_blank');
};
```

---

## 🎯 Recommended Implementation Priority

### Phase 1: Critical Events (Do This Week)
1. ✅ **PageView** - Already tracking automatically!
2. 🛍️ **ViewContent** - Product detail pages (5 min)
3. 🛒 **AddToCart** - Add to cart buttons (5 min)
4. ✅ **CompletePayment** - Order success (10 min)

**Impact**: Track full customer journey for ad optimization

### Phase 2: Additional Events (Do Next Week)
5. 💳 **InitiateCheckout** - Checkout page (5 min)
6. 🔍 **Search** - Search functionality (5 min)
7. 📞 **Contact** - Contact form (5 min)
8. 👆 **ClickButton** - WhatsApp & important CTAs (5 min)

**Impact**: Better audience insights & retargeting

---

## 📈 TikTok Ads Manager Setup

Once events are tracking, set up in TikTok Ads Manager:

### 1. Create Custom Audiences
Based on pixel events:
- **Hot Leads**: People who added to cart but didn't purchase
- **Past Customers**: People who completed payment
- **Product Viewers**: People who viewed specific products

### 2. Create Conversion Campaigns
Optimize for:
- **CompletePayment** (purchases)
- **AddToCart** (consideration)
- **ViewContent** (awareness)

### 3. Set Up Dynamic Product Ads (DPA)
Use your product catalog + pixel events to show personalized ads

---

## 🧪 Testing Your Events

### Test Each Event:
1. Open Browser DevTools (F12)
2. Go to Network tab
3. Filter by "analytics.tiktok.com"
4. Perform action (add to cart, etc.)
5. Check request shows up

### Or Use TikTok Pixel Helper:
- Shows all events firing in real-time
- Displays event parameters
- Validates data format

---

## 🔥 Pro Tips

### 1. Test in Incognito Mode
Test pixel without your browsing history interfering

### 2. Don't Over-Track
Only track meaningful actions. Too many events = confusing data

### 3. Use Consistent Currency
Always use 'NGN' for Nigerian Naira

### 4. Track Value in Numbers
```typescript
// Good
price: 15000

// Bad
price: "₦15,000"
```

### 5. Wait for TikTok Library
Events only work after `ttq` is loaded (happens automatically with our setup)

### 6. Privacy Compliance
Add a cookie consent banner if required in your region

---

## 🚨 Troubleshooting

### Events Not Showing in TikTok?

**Check**:
1. Pixel ID is correct: `DC5CK8BC77U0FTGMP340`
2. Wait 10-20 minutes for data to appear
3. Use Test Events in TikTok Events Manager
4. Check browser console for errors

### "ttq is not defined" Error?

**Solution**: 
Our setup uses `window.ttq` with optional chaining, so this shouldn't happen. But if it does, make sure:
1. Script loads before tracking functions are called
2. No ad blockers interfering
3. Script strategy is "afterInteractive"

### No Events in Network Tab?

**Check**:
1. Ad blocker disabled
2. Privacy settings not blocking trackers
3. Script loaded successfully

---

## 📊 Conversion Tracking Example

Here's a complete purchase flow tracking:

```typescript
// 1. Product Page View
trackViewContent({
  content_id: 'product-123',
  content_name: 'Baggy Jeans',
  content_category: 'Jeans',
  price: 15000,
  currency: 'NGN',
});

// 2. Add to Cart
trackAddToCart({
  content_id: 'product-123',
  content_name: 'Baggy Jeans',
  content_category: 'Jeans',
  price: 15000,
  quantity: 1,
  currency: 'NGN',
});

// 3. Checkout Started
trackInitiateCheckout({
  content_ids: ['product-123'],
  content_names: ['Baggy Jeans'],
  value: 15000,
  currency: 'NGN',
  quantity: 1,
});

// 4. Purchase Complete
trackCompletePayment({
  content_ids: ['product-123'],
  content_names: ['Baggy Jeans'],
  value: 15000,
  currency: 'NGN',
  quantity: 1,
  order_id: 'ORDER-789',
});
```

---

## 💰 Why This Matters

### Better Ad Performance:
- **TikTok learns** what actions lead to sales
- **Optimizes** ad delivery to buyers
- **Reduces** cost per purchase

### Audience Insights:
- See which products get most views
- Track drop-off points (view → cart → purchase)
- Build lookalike audiences

### Retargeting:
- Show ads to cart abandoners
- Re-engage product viewers
- Upsell to past customers

---

## ✅ Implementation Checklist

### Setup (Already Done!)
- [x] Pixel code added to website
- [x] Event tracking functions created
- [x] Documentation completed

### Phase 1: Critical Events (Do This Week)
- [ ] Add ViewContent to product pages
- [ ] Add AddToCart to cart buttons
- [ ] Add CompletePayment to order success
- [ ] Test all three events
- [ ] Verify in TikTok Events Manager

### Phase 2: Additional Events (Do Next Week)
- [ ] Add InitiateCheckout to checkout page
- [ ] Add Search tracking
- [ ] Add Contact tracking
- [ ] Add WhatsApp button tracking
- [ ] Test all events

### Phase 3: Optimization (This Month)
- [ ] Create custom audiences in TikTok
- [ ] Set up conversion campaigns
- [ ] Enable dynamic product ads
- [ ] Monitor performance weekly

---

## 📞 Resources

- **TikTok Events Manager**: https://ads.tiktok.com/i18n/eventmanager
- **TikTok Pixel Helper**: [Chrome Extension](https://chrome.google.com/webstore/detail/tiktok-pixel-helper)
- **TikTok Ads Help**: https://ads.tiktok.com/help
- **Event Tracking Docs**: https://ads.tiktok.com/marketing_api/docs?id=1701890973258754

---

## 🎉 You're All Set!

Your TikTok Pixel is now installed and ready to track conversions!

**Next Steps**:
1. Test pixel is firing (use Pixel Helper)
2. Add event tracking to key pages (see examples above)
3. Wait 24 hours for data to populate
4. Create your first TikTok ad campaign!

Good luck with your TikTok ads! 🚀
