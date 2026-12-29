import type { ReactNode } from "react";

export const metadata = {
  title: "Waypoint",
  description: "Curated, photo-forward map guides",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
