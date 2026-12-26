import type { Metadata } from "next";
import { IBM_Plex_Sans } from "next/font/google";
import "./globals.css";

const ibmPlexSans = IBM_Plex_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-ibm-plex",
});

export const metadata: Metadata = {
  title: "Inventaris UKM",
  description: "Form peminjaman inventaris dan dashboard Admin UKM.",
  icons: { icon: "data:," },
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="id">
      <body className={ibmPlexSans.variable}>
        <a className="skip-link" href="#main-content">Lewati ke konten</a>
        {children}
      </body>
    </html>
  );
}
