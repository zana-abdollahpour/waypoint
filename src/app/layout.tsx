import type { ReactNode } from "react";
import "./index.css";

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
