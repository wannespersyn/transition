import "./globals.css";
import { Metadata } from "next";
import AppShell from "./components/layout/AppShell";

export const metadata: Metadata = {
  title: "Transition",
  description: "Transition app",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body>
        <AppShell>
          {children}
        </AppShell>
      </body>
    </html>
  );
}