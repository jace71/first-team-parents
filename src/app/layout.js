import localFont from "next/font/local";
import { GoogleAnalytics } from "@next/third-parties/google";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import GoogleAnalyticsPageView from "@/components/GoogleAnalyticsPageView";
import JsonLd from "@/components/JsonLd";
import { gaMeasurementId } from "@/lib/analytics";
import { hasPublishedReviews } from "@/lib/content";
import { defaultDescription, defaultTitle, siteUrl, titleSuffix } from "@/lib/seo";
import { siteGraphJsonLd } from "@/lib/schema";
import "./globals.css";

// Instrument Sans is the display face (titles). Inter is the body face.
// Both are Latin-subset WOFF2. Instrument Sans is the normal width only;
// the pages never set a condensed stretch. Inter still varies by weight
// and optical size.
const instrument = localFont({
  src: [
    {
      path: "../fonts/instrument-sans.woff2",
      weight: "400 700",
      style: "normal",
    },
  ],
  display: "swap",
  variable: "--font-instrument",
  adjustFontFallback: "Arial",
  fallback: ["ui-sans-serif", "system-ui", "sans-serif"],
});

const inter = localFont({
  src: [
    {
      path: "../fonts/inter-variable.woff2",
      weight: "100 900",
      style: "normal",
    },
  ],
  display: "swap",
  variable: "--font-inter",
  adjustFontFallback: "Arial",
  fallback: ["ui-sans-serif", "system-ui", "sans-serif"],
});

export const metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: defaultTitle,
    template: `%s${titleSuffix}`,
  },
  description: defaultDescription,
};

export default function RootLayout({ children }) {
  // Gear stays out of the nav until a non-draft review exists. This runs
  // while the static pages are built, so the header matches the files.
  const showGear = hasPublishedReviews();

  return (
    <html lang="en" className={`${instrument.variable} ${inter.variable}`}>
      <body>
        <JsonLd data={siteGraphJsonLd()} />
        <a className="skip-link" href="#main">
          Skip to content
        </a>
        <Header showGear={showGear} />
        {children}
        <Footer showGear={showGear} />
      </body>
      <GoogleAnalytics gaId={gaMeasurementId} />
      <GoogleAnalyticsPageView />
    </html>
  );
}
