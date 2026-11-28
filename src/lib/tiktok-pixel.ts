/**
 * TikTok Pixel Event Tracking
 * Use these functions to track user actions for TikTok Ads optimization
 */

// Extend the Window interface to include TikTok's ttq
declare global {
  interface Window {
    ttq?: {
      track: (event: string, data?: Record<string, any>) => void;
      page: () => void;
      identify: (data: Record<string, any>) => void;
    };
  }
}

/**
 * Track a page view
 */
export const trackPageView = () => {
  if (typeof window !== 'undefined' && window.ttq) {
    window.ttq.page();
  }
};

/**
 * Track when a user views content (product details page)
 */
export const trackViewContent = (data: {
  content_id?: string;
  content_name?: string;
  content_category?: string;
  price?: number;
  currency?: string;
}) => {
  if (typeof window !== 'undefined' && window.ttq) {
    window.ttq.track('ViewContent', {
      content_id: data.content_id,
      content_name: data.content_name,
      content_category: data.content_category,
      price: data.price,
      currency: data.currency || 'NGN',
    });
  }
};

/**
 * Track when a user adds item to cart
 */
export const trackAddToCart = (data: {
  content_id?: string;
  content_name?: string;
  content_category?: string;
  price?: number;
  quantity?: number;
  currency?: string;
}) => {
  if (typeof window !== 'undefined' && window.ttq) {
    window.ttq.track('AddToCart', {
      content_id: data.content_id,
      content_name: data.content_name,
      content_category: data.content_category,
      price: data.price,
      quantity: data.quantity || 1,
      currency: data.currency || 'NGN',
    });
  }
};

/**
 * Track when a user initiates checkout
 */
export const trackInitiateCheckout = (data: {
  content_ids?: string[];
  content_names?: string[];
  value?: number;
  currency?: string;
  quantity?: number;
}) => {
  if (typeof window !== 'undefined' && window.ttq) {
    window.ttq.track('InitiateCheckout', {
      content_ids: data.content_ids,
      content_names: data.content_names,
      value: data.value,
      currency: data.currency || 'NGN',
      quantity: data.quantity,
    });
  }
};

/**
 * Track when a user completes a purchase
 */
export const trackCompletePayment = (data: {
  content_ids?: string[];
  content_names?: string[];
  value: number;
  currency?: string;
  quantity?: number;
  order_id?: string;
}) => {
  if (typeof window !== 'undefined' && window.ttq) {
    window.ttq.track('CompletePayment', {
      content_ids: data.content_ids,
      content_names: data.content_names,
      value: data.value,
      currency: data.currency || 'NGN',
      quantity: data.quantity,
      order_id: data.order_id,
    });
  }
};

/**
 * Track when a user searches
 */
export const trackSearch = (data: {
  search_string: string;
}) => {
  if (typeof window !== 'undefined' && window.ttq) {
    window.ttq.track('Search', {
      search_string: data.search_string,
    });
  }
};

/**
 * Track contact (when user submits contact form)
 */
export const trackContact = () => {
  if (typeof window !== 'undefined' && window.ttq) {
    window.ttq.track('Contact');
  }
};

/**
 * Track when user clicks WhatsApp button
 */
export const trackClickButton = (data: {
  button_name: string;
}) => {
  if (typeof window !== 'undefined' && window.ttq) {
    window.ttq.track('ClickButton', {
      button_name: data.button_name,
    });
  }
};

/**
 * Identify a user (optional - for logged in users)
 */
export const identifyUser = (data: {
  email?: string;
  phone_number?: string;
  external_id?: string;
}) => {
  if (typeof window !== 'undefined' && window.ttq) {
    window.ttq.identify(data);
  }
};
