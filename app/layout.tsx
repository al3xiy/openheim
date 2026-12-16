import type { Metadata } from "next"
import { Cormorant_Garamond, Geist, Geist_Mono } from "next/font/google"

import "./globals.css"
import { BRAND } from "@/lib/brand"
import { cn } from "@/lib/utils"
import { Toaster } from "@/components/ui/sonner"
import { getSettings } from "@/lib/settings"
import { DEFAULT_THEME, isThemeId } from "@/lib/theme"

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

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  const settings = await getSettings()
  const theme = isThemeId(settings.theme) ? settings.theme : DEFAULT_THEME
  return (
    <html
      lang="en"
      data-theme={theme}
      suppressHydrationWarning
      className={cn(display.variable, sans.variable, mono.variable)}
    >
      <body>
        {children}
        <Toaster />
      </body>
    </html>
  )
}
