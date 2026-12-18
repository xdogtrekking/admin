import type { Metadata } from "next";
import { AuthProvider } from "@/components/AuthProvider";
import { StaffSessionProvider } from "@/components/StaffSession";
import "./globals.css";

export const metadata: Metadata = {
  title: {
    default: "XDog Admin",
    template: "%s · XDog Admin",
  },
  description: "XDog Trekking admin",
  // Explicit tel: CTAs own dialing — stop iOS from auto-detecting numbers as selectable text.
  formatDetection: {
    telephone: false,
  },
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>
        <AuthProvider>
          <StaffSessionProvider>{children}</StaffSessionProvider>
        </AuthProvider>
      </body>
    </html>
  );
}
