import './globals.css'

export const metadata = {
  title: 'Fanka 28 — Walk. Sculpt. Actually Finish.',
  description: '28-day home workout challenge',
}

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  )
}
