import { Header } from '../../components/layout/Header.jsx'
import { Footer } from '../../components/layout/Footer.jsx'

export function LegalPageLayout({ title, children }) {
  return (
    <div className="min-h-screen flex flex-col">
      <Header />
      <main className="flex-1 px-4 sm:px-6 py-12">
        <div className="max-w-2xl mx-auto flex flex-col gap-5">
          <h1 className="font-headline text-headline-md text-light-on-surface">{title}</h1>
          <div className="px-4 py-3 rounded bg-light-error-container border border-light-error text-light-on-error-container font-body text-body-sm">
            Draft policy — for development purposes only. This has not been reviewed by legal
            counsel and must not be relied on before a real launch.
          </div>
          <div className="flex flex-col gap-4 font-body text-body-md text-light-on-surface-variant">
            {children}
          </div>
        </div>
      </main>
      <Footer />
    </div>
  )
}
