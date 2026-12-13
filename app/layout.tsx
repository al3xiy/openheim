import type { Metadata } from "next"
import { Cormorant_Garamond, Geist, Geist_Mono } from "next/font/google"

import "./globals.css"
import { BRAND } from "@/lib/brand"
import { cn } from "@/lib/utils"
import { Toaster } from "@/components/ui/sonner"

const display = Cormorant_Garamond({
  subsets: ["latin"],
  weight: ["300", "400", "500"],
  variable: "--font-display",
})

const sans = Geist({
  subsets: ["latin"],
  variable: "--font-sans",
})

const mono = Geist_Mono({
  subsets: ["latin"],
  variable: "--font-mono",
})

export const metadata: Metadata = {
  title: {
    default: `${BRAND.name} — research desk`,
    template: `%s · ${BRAND.name}`,
  },
  description: BRAND.tagline,
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <html lang="en" className={cn(display.variable, sans.variable, mono.variable)}>
      <body>
        {children}
        <Toaster />
      </body>
    </html>
  )
}
