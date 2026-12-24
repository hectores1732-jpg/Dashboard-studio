import "@/styles/globals.css"
import "leaflet/dist/leaflet.css"
import type { Metadata, Viewport } from "next"
import Providers from "./providers"
import { STORAGE_KEY } from "@/lib/demo/constants"

export const metadata: Metadata = {
  title: {
    default: "Dashboard Studio",
    template: "%s · Dashboard Studio",
  },
  description: "Dashboard Studio — Interactive Management Platform. Demostración con datos sintéticos.",
  robots: { index: false, follow: false },
}

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f6f7fb" },
    { media: "(prefers-color-scheme: dark)", color: "#0a0c13" },
  ],
}

// Aplica tema y acento antes del primer pintado para evitar parpadeos.
const themeScript = `(function(){try{var s=JSON.parse(localStorage.getItem(${JSON.stringify(STORAGE_KEY)})||"null");var st=s&&s.settings||{};var t=st.theme||"system";var d=t==="dark"||(t==="system"&&matchMedia("(prefers-color-scheme: dark)").matches);var r=document.documentElement;if(d)r.classList.add("dark");if(st.accent)r.dataset.accent=st.accent;r.style.colorScheme=d?"dark":"light"}catch(e){}})()`

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body>
        <Providers>{children}</Providers>
      </body>
    </html>
  )
}
