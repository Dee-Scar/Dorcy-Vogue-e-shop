import type { Metadata, Viewport } from "next";
import { Playfair_Display, Plus_Jakarta_Sans } from "next/font/google";
import Script from "next/script";
import { CartProvider } from "@/context/CartContext";
import { AuthProvider } from "@/context/AuthContext";
import { WhatsAppButton } from "@/components/WhatsAppButton";
import { ScrollToTop } from "@/components/ScrollToTop";
import { PerfBeacon } from "@/components/PerfBeacon";
import { MobileAdPopup } from "@/components/MobileAdPopup";
import { Analytics } from "@vercel/analytics/next";
import "./globals.css";

const playfair = Playfair_Display({
  variable: "--font-playfair",
  subsets: ["latin"],
  display: "swap",
});

const jakarta = Plus_Jakarta_Sans({
  variable: "--font-jakarta",
  subsets: ["latin"],
  display: "swap",
});

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
};

export const metadata: Metadata = {
  metadataBase: new URL("https://dorcyvogue.com"),
  title: {
    default: "Dorcy Vogue | Premium Nigerian Fashion Brand",
    template: "%s | Dorcy Vogue",
  },
  description: "Shop premium Nigerian fashion at Dorcy Vogue. Discover elegant dresses, baggy jeans, joggers, basic tops, casual wear and accessories — delivered within Kaduna.",
  keywords: ["Dorcy Vogue", "Nigerian fashion", "Kaduna fashion store", "online clothing store Nigeria", "buy clothes Nigeria", "dresses Nigeria", "baggy jeans Nigeria", "affordable fashion Nigeria"],
  authors: [{ name: "Dorcy Vogue", url: "https://dorcyvogue.com" }],
  creator: "Dorcy Vogue",
  publisher: "Dorcy Vogue",
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-image-preview": "large",
      "max-snippet": -1,
    },
  },
  alternates: {
    canonical: "https://dorcyvogue.com",
  },
  openGraph: {
    type: "website",
    locale: "en_NG",
    url: "https://dorcyvogue.com",
    siteName: "Dorcy Vogue",
    title: "Dorcy Vogue | Premium Nigerian Fashion Brand",
    description: "Shop premium Nigerian fashion at Dorcy Vogue. Elegant dresses, baggy jeans, joggers and accessories — delivered within Kaduna.",
    images: [
      {
        url: "/og-image.png",
        width: 500,
        height: 500,
        alt: "Dorcy Vogue — Premium Nigerian Fashion",
      },
    ],
  },
  twitter: {
    card: "summary",
    title: "Dorcy Vogue | Premium Nigerian Fashion Brand",
    description: "Shop premium Nigerian fashion at Dorcy Vogue. Elegant dresses, baggy jeans, joggers and accessories — delivered within Kaduna.",
    images: ["/og-image.png"],
  },
  verification: {
    google: "Ga8C1wpY9MBbRCxGTNRXeFIvp92W7BjGLmk12R3Zj8s",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${playfair.variable} ${jakarta.variable} h-full antialiased`}
    >
      <head>
        {/* Product photos come from Supabase Storage: open that connection early. */}
        {process.env.NEXT_PUBLIC_SUPABASE_URL && (
          <link rel="preconnect" href={process.env.NEXT_PUBLIC_SUPABASE_URL} />
        )}
      </head>
      <body className="min-h-full flex flex-col bg-[#FAF7F2] text-[#1C1512] font-sans selection:bg-[#B78A62] selection:text-white">
        {/* TikTok Pixel Code — loaded once the page is idle so it never
            competes with product images or the first tap. Page views are
            still recorded. */}
        <Script
          id="tiktok-pixel"
          strategy="lazyOnload"
          dangerouslySetInnerHTML={{
            __html: `
!function (w, d, t) {
  w.TiktokAnalyticsObject=t;var ttq=w[t]=w[t]||[];ttq.methods=["page","track","identify","instances","debug","on","off","once","ready","alias","group","enableCookie","disableCookie","holdConsent","revokeConsent","grantConsent"],ttq.setAndDefer=function(t,e){t[e]=function(){t.push([e].concat(Array.prototype.slice.call(arguments,0)))}};for(var i=0;i<ttq.methods.length;i++)ttq.setAndDefer(ttq,ttq.methods[i]);ttq.instance=function(t){for(
var e=ttq._i[t]||[],n=0;n<ttq.methods.length;n++)ttq.setAndDefer(e,ttq.methods[n]);return e},ttq.load=function(e,n){var r="https://analytics.tiktok.com/i18n/pixel/events.js",o=n&&n.partner;ttq._i=ttq._i||{},ttq._i[e]=[],ttq._i[e]._u=r,ttq._t=ttq._t||{},ttq._t[e]=+new Date,ttq._o=ttq._o||{},ttq._o[e]=n||{};n=document.createElement("script")
;n.type="text/javascript",n.async=!0,n.src=r+"?sdkid="+e+"&lib="+t;e=document.getElementsByTagName("script")[0];e.parentNode.insertBefore(n,e)};
  ttq.load('DC5CK8BC77U0FTGMP340');
  ttq.page();
}(window, document, 'ttq');
            `,
          }}
        />
        
        <AuthProvider>
          <CartProvider>
            {children}
            <WhatsAppButton />
            <ScrollToTop />
            <MobileAdPopup />
          </CartProvider>
        </AuthProvider>
        <Analytics />
        <PerfBeacon />
      </body>
    </html>
  );
}
