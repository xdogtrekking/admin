import type { Metadata } from "next";
import { AuthProvider } from "@/components/AuthProvider";
import { PortalChrome } from "@/components/PortalChrome";
import { StaffSessionProvider } from "@/components/StaffSession";
import { AUTH_HINT_SCRIPT } from "@/lib/authHint";
import "./globals.css";

/** Matches next.config.ts basePath when the Pages build sets GITHUB_PAGES. */
const iconBase = process.env.GITHUB_PAGES === "true" ? "/admin" : "";

export const metadata: Metadata = {
  title: {
    default: "OG Admin",
    template: "%s · OG Admin",
  },
  description: "XDog Trekking admin",
  // Explicit tel: CTAs own dialing — stop iOS from auto-detecting numbers as selectable text.
  formatDetection: {
    telephone: false,
  },
  icons: {
    icon: [
      { url: `${iconBase}/favicon.svg`, type: "image/svg+xml" },
      { url: `${iconBase}/favicon.ico`, sizes: "any" },
    ],
    apple: [
      { url: `${iconBase}/apple-touch-icon-120x120.png`, sizes: "120x120" },
      { url: `${iconBase}/apple-touch-icon-152x152.png`, sizes: "152x152" },
      { url: `${iconBase}/apple-touch-icon-167x167.png`, sizes: "167x167" },
      { url: `${iconBase}/apple-touch-icon-180x180.png`, sizes: "180x180" },
    ],
  },
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: AUTH_HINT_SCRIPT }} />
      </head>
      <body>
        <AuthProvider>
          <StaffSessionProvider>
            <PortalChrome>{children}</PortalChrome>
          </StaffSessionProvider>
        </AuthProvider>
      </body>
    </html>
  );
}
