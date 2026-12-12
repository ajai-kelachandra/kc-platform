import Link from "next/link"

export type LegalSection = { title: string; points: string[] }

export function LegalPage({ title, sections }: { title: string; sections: LegalSection[] }) {
  return (
    <div className="min-h-screen w-full bg-[#F6F5F2] text-[#111113]">
      <div className="mx-auto max-w-2xl px-5 py-8">
        <Link href="/" aria-label="KC and CO home">
          <img src="/kc-and-co-logo.png" alt="KC and CO" width={800} height={204} className="h-auto w-28" />
        </Link>
        <h1 className="mt-10 text-3xl font-medium tracking-tight">{title}</h1>
        <p className="mt-2 text-sm text-[#111113]/55">Last updated 11 December 2026</p>
        {sections.map((s) => (
          <section key={s.title} className="mt-8">
            <h2 className="text-lg font-medium">{s.title}</h2>
            <ul className="mt-2 list-disc space-y-1.5 pl-5 text-sm leading-relaxed text-[#111113]/70">
              {s.points.map((p) => (
                <li key={p}>{p}</li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </div>
  )
}
