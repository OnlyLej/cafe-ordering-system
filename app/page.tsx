import Link from "next/link";

const features: [string, string, string][] = [
  ["Menu", "Live cards of what is in the kitchen, with prices and sold-out states.", "/menu"],
  ["Reserve", "Book a future table and pre-order so the food is ready when you arrive.", "/reserve"],
  ["Songs", "Add a track to the room queue and it plays on its own.", "/songs"],
];

export default function Home() {
  return (
    <main>
      <section aria-labelledby="home-h">
        <div className="relative">
          <img
            src="/assets/photos/photo-m187311853-1200.webp"
            alt="A barista's hands tamping ground coffee in a portafilter beside an espresso machine"
            className="h-80 w-full object-cover sm:h-[420px] lg:h-[480px]"
            style={{ objectPosition: "58% 50%" }}
          />
        </div>
        <div className="mx-auto grid max-w-7xl gap-10 px-4 py-12 lg:grid-cols-2 lg:py-16">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-coffee-500">Coffee bar &middot; Manila</p>
            <h1 id="home-h" className="enter mt-3 text-4xl font-bold tracking-tight text-coffee-900 lg:text-5xl">The Daily Grind</h1>
            <p className="mt-4 max-w-md text-lg text-coffee-700">Espresso and filter coffee, pastries made every morning, open daily from 7:00 to 20:00.</p>
          </div>
          <div className="flex flex-col justify-center gap-4">
            <Link href="/reserve" className="press group flex h-14 items-center justify-between rounded-2xl bg-coffee-900 px-6 text-lg font-bold text-white">
              Reserve a table
              <span aria-hidden="true" className="transition group-hover:translate-x-1">&rarr;</span>
            </Link>
            <Link href="/menu" className="press group flex h-14 items-center justify-between rounded-2xl border border-coffee-200 bg-white px-6 text-lg font-bold text-coffee-900">
              See the menu
              <span aria-hidden="true" className="transition group-hover:translate-x-1">&rarr;</span>
            </Link>
          </div>
        </div>
      </section>

      <section aria-labelledby="features-h" className="border-t border-coffee-100 bg-white">
        <div className="mx-auto max-w-7xl px-4 py-14">
          <h2 id="features-h" className="text-2xl font-bold text-coffee-900">Order, book, and control the music</h2>
          <div className="stagger mt-8 grid gap-5 md:grid-cols-3">
            {features.map(([title, body, href]) => (
              <Link key={href} href={href} className="lift group flex flex-col rounded-3xl border border-coffee-100 bg-coffee-50/50 p-6">
                <h3 className="text-lg font-bold text-coffee-900 underline-draw">{title}</h3>
                <p className="mt-2 flex-1 text-sm text-coffee-700">{body}</p>
                <span className="mt-4 text-sm font-bold text-coffee-500">Open {title} <span aria-hidden="true">&rarr;</span></span>
              </Link>
            ))}
          </div>
        </div>
      </section>

      <section aria-labelledby="visit-h" className="bg-coffee-900 text-white">
        <div className="mx-auto grid max-w-7xl gap-8 px-4 py-14 md:grid-cols-2">
          <div>
            <h2 id="visit-h" className="text-2xl font-bold">Visit</h2>
            <dl className="mt-5 space-y-3 text-sm">
              <div className="flex justify-between border-b border-white/15 pb-3"><dt className="text-orange-200">Hours</dt><dd className="font-semibold">Daily 7:00&ndash;20:00</dd></div>
              <div className="flex justify-between border-b border-white/15 pb-3"><dt className="text-orange-200">Where</dt><dd className="font-semibold">Manila</dd></div>
              <div className="flex justify-between border-b border-white/15 pb-3"><dt className="text-orange-200">Payment</dt><dd className="font-semibold">Cash at the counter</dd></div>
            </dl>
          </div>
          <div className="flex flex-col justify-center">
            <img src="/assets/photos/photo-m28989985-1200.webp" alt="A hand holding a small white cup under a bottomless portafilter as espresso runs, pressure gauge and steel machine behind" loading="lazy" className="zoom-in-frame h-64 w-full rounded-3xl object-cover" style={{ objectPosition: "62% 62%" }} />
          </div>
        </div>
      </section>
    </main>
  );
}
