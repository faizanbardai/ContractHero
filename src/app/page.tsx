export default function Home() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-slate-50 px-6">
      <section className="mx-auto max-w-2xl text-center">
        <p className="mb-4 text-sm font-semibold tracking-widest text-blue-600 uppercase">
          ContractHero
        </p>

        <h1 className="text-4xl font-bold tracking-tight text-slate-900 sm:text-5xl">
          Extract text from PDFs.
          <span className="block text-blue-600">Simply and privately.</span>
        </h1>

        <p className="mx-auto mt-6 max-w-lg text-lg leading-8 text-slate-600">
          A privacy-first PDF text extractor that processes your documents
          directly in your browser. No uploads. No unnecessary complexity.
        </p>

        <div className="mt-10 rounded-xl border-2 border-dashed border-slate-300 bg-white px-8 py-12">
          <p className="font-medium text-slate-700">
            Your PDF upload experience starts here.
          </p>
          <p className="mt-2 text-sm text-slate-500">
            PDF upload functionality coming soon.
          </p>
        </div>

        <p className="mt-8 text-xs text-slate-400">
          Your documents stay on your device.
        </p>
      </section>
    </main>
  )
}
