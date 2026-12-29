import type { Metadata } from "next"
import Link from "next/link"
import { StepsList } from "@/components/landing/steps-list"
import { BarChart3, BellRing, BookOpen, ChefHat, ShieldCheck, Users } from "lucide-react"

export const metadata: Metadata = {
  title: "KC and CO | QR table ordering for restaurants",
  description: "Guests scan the code on their table and order from their phone. The order reaches your kitchen within seconds.",
}

const STEPS = [
  { title: "Scan", text: "The guest points their phone camera at the code on the table. No app and no account." },
  { title: "Order", text: "They pick dishes, sizes and add-ons, and leave a note such as “less spicy”." },
  { title: "Cook", text: "The order appears on your screens with a chime, and the kitchen moves it along." },
  { title: "Serve", text: "The guest watches it go from sent to ready, so nobody has to ask." },
]

const FEATURES = [
  { icon: BookOpen, title: "Menu", text: "Photos, prices, sizes and add-ons. Mark a dish unavailable and it leaves the guest menu." },
  { icon: ChefHat, title: "Kitchen screen", text: "Waiting orders in one place, with table number and dish notes." },
  { icon: BellRing, title: "Table service", text: "Start and stop each table, and hear when a guest asks for it to be cleaned." },
  { icon: Users, title: "Staff roles", text: "Owner, admin, manager, waiter, cashier and kitchen each see what their job needs." },
  { icon: BarChart3, title: "Reports", text: "Sales by day, dish and category, with tax and service charge shown separately." },
  { icon: ShieldCheck, title: "Order limits", text: "Orders work only while the table is open, with limits against repeated sending." },
]

const DISHES = [
  { name: "Paneer tikka", qty: 1 },
  { name: "Butter naan", qty: 3 },
  { name: "Dal makhani", qty: 1 },
]

const button = "inline-flex h-11 items-center justify-center rounded-full px-6 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C8A96A]"

export default function Home() {
  return (
    <div className="min-h-screen w-full bg-[#F6F5F2] text-[#111113]">
      <header className="mx-auto flex max-w-6xl items-center justify-between px-5 py-5">
        <img src="/kc-and-co-logo.png" alt="KC and CO" width={800} height={204} className="h-auto w-28 sm:w-32" />
        <div className="flex gap-2">
          <Link href="/admin/login" className={`${button} h-10 border border-[#111113]/20 !px-4 hover:border-[#111113] sm:!px-6`}>
            Restaurant login
          </Link>
          <Link href="/signup" className={`${button} h-10 bg-[#111113] !px-4 text-white hover:bg-black sm:!px-6`}>
            Sign up
          </Link>
        </div>
      </header>

      <main>
        <section className="mx-auto max-w-6xl px-3 sm:px-5">
          <div className="grid overflow-hidden rounded-3xl bg-[#111113] text-white lg:grid-cols-[1.1fr_0.9fr]">
            <div className="self-center px-6 py-14 sm:px-12 lg:py-20">
              <h1 className="text-4xl font-medium leading-[1.08] tracking-tight sm:text-6xl">
                Your guests order from the table
              </h1>
              <p className="mt-5 max-w-md text-base leading-relaxed text-white/65">
                One code on each table. Guests choose from your menu on their own phone, and your kitchen has the order
                within seconds.
              </p>
              <div className="mt-8 flex flex-wrap gap-3">
                <Link href="/signup" className={`${button} bg-[#C8A96A] text-[#111113] hover:bg-[#D8BC80]`}>
                  Sign up
                </Link>
                <a href="#how" className={`${button} border border-white/20 text-white hover:border-white/60`}>
                  See how it works
                </a>
              </div>
            </div>

            {/* The dining room, with a sample ticket as the kitchen receives it */}
            <div className="relative min-h-[26rem] lg:min-h-[36rem]">
              <img
                src="/hero-dining.jpg"
                alt="A restaurant dining room with tables laid for guests"
                width={1000}
                height={1100}
                className="absolute inset-0 h-full w-full object-cover object-bottom"
              />
              <figure aria-label="A sample order on the kitchen screen" className="absolute bottom-6 left-6 w-60 -rotate-3 bg-white p-4 pb-5 text-[#111113] shadow-2xl shadow-black/60 [clip-path:polygon(0_0,100%_0,100%_96%,93%_100%,86%_96%,79%_100%,71%_96%,64%_100%,57%_96%,50%_100%,43%_96%,36%_100%,29%_96%,21%_100%,14%_96%,7%_100%,0_96%)]">
                <div className="flex items-baseline justify-between border-b border-dashed border-[#111113]/25 pb-2">
                  <span className="text-lg font-medium">Order 12</span>
                  <span className="rounded-full bg-[#C8A96A] px-2.5 py-0.5 text-[11px] font-medium">Table 4</span>
                </div>
                <ul className="mt-2 space-y-1 text-sm">
                  {DISHES.map((d) => (
                    <li key={d.name} className="flex gap-2">
                      <span className="w-4 font-medium">{d.qty}</span>
                      <span>{d.name}</span>
                    </li>
                  ))}
                </ul>
                <p className="mt-2 text-xs text-[#8A6D32]">Note: less spicy</p>
              </figure>
            </div>
          </div>
        </section>

        <section id="how" className="mx-auto max-w-6xl scroll-mt-6 px-5 py-20">
          <h2 className="text-2xl font-medium tracking-tight sm:text-3xl">From the table to the kitchen</h2>
          <StepsList className="mt-10 grid gap-8 lg:grid-cols-4 lg:gap-6">
            {STEPS.map((step, i) => (
              <li key={step.title} className="step-item relative flex gap-4 lg:block" style={{ animationDelay: `${i * 0.9}s` }}>
                {/* Joins the centre of this number to the next: downwards on phones, across on wide screens */}
                {i < STEPS.length - 1 && (
                  <span
                    aria-hidden
                    style={{ animationDelay: `${i * 0.9 + 0.4}s` }}
                    className="step-link origin-top-left absolute left-[calc(1.375rem-1px)] top-11 h-[calc(100%-0.75rem)] w-0.5 bg-[#C8A96A] lg:left-11 lg:top-[calc(1.375rem-1px)] lg:h-0.5 lg:w-[calc(100%-1.25rem)]"
                  />
                )}
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#111113] text-lg font-bold text-white">
                  {i + 1}
                </span>
                <div>
                  <h3 className="pt-2 text-lg font-medium lg:mt-4 lg:pt-0">{step.title}</h3>
                <p className="mt-1.5 text-sm leading-relaxed text-[#111113]/65">{step.text}</p>
                </div>
              </li>
            ))}
          </StepsList>
        </section>

        <section className="bg-white">
          <div className="mx-auto grid max-w-6xl gap-10 px-5 py-20 lg:grid-cols-[0.8fr_2fr]">
            <div>
              <h2 className="text-2xl font-medium tracking-tight sm:text-3xl">What you run it with</h2>
              <p className="mt-3 max-w-xs text-sm leading-relaxed text-[#111113]/65">
                One restaurant admin, used on a phone, tablet or computer.
              </p>
            </div>
            <ul className="grid gap-x-10 gap-y-9 sm:grid-cols-2">
              {FEATURES.map(({ icon: Icon, title, text }) => (
                <li key={title} className="flex gap-4">
                  <Icon className="mt-0.5 h-5 w-5 shrink-0 text-[#8A6D32]" aria-hidden />
                  <div>
                    <h3 className="font-medium">{title}</h3>
                    <p className="mt-1 text-sm leading-relaxed text-[#111113]/65">{text}</p>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        </section>
      </main>

      <footer className="mx-auto max-w-6xl px-5 py-10">
        <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
          <img src="/kc-and-co-logo.png" alt="KC and CO" width={800} height={204} className="h-auto w-20 self-start" />
          <nav className="flex gap-6 self-start text-sm sm:self-center">
            <Link href="/privacy" className="underline-offset-4 hover:underline">
              Privacy policy
            </Link>
            <Link href="/terms" className="underline-offset-4 hover:underline">
              Terms of use
            </Link>
          </nav>
        </div>
        <div className="mt-6 flex flex-col gap-2 border-t border-[#111113]/10 pt-5 text-xs text-[#111113]/55 sm:flex-row sm:justify-between">
          <span>© 2026 KC and CO</span>
          <span>Ordering as a guest? Scan the code on your table.</span>
        </div>
      </footer>
    </div>
  )
}
