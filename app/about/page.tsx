
import Brand from "@/components/brand";

export const metadata = {
  title: "About CampusKart | CampusKart",
  description:
    "Discover CampusKart — connecting student entrepreneurs, campus communities and creative ideas.",
};

const features = [
  {
    number: "01",
    title: "Discover",
    description:
      "Explore a variety of student-run stalls and unique offerings.",
  },
  {
    number: "02",
    title: "Connect",
    description:
      "Bring student creators and campus communities closer together.",
  },
  {
    number: "03",
    title: "Experience",
    description:
      "Enjoy a simpler, more convenient campus shopping experience.",
  },
  {
    number: "04",
    title: "Empower",
    description:
      "Support young entrepreneurs and encourage innovation.",
  },
];

export default function Page() {
  return (
    <main className="min-h-screen bg-[#faf9f6] text-stone-900">

      {/* Header */}
      <header className="border-b border-stone-200 bg-white">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3">
          <Brand />

          <a
            href="/stalls"
            className="rounded-full bg-orange-600 px-5 py-2.5 text-sm font-bold text-white transition hover:bg-orange-700"
          >
            Shop Now →
          </a>
        </div>
      </header>

      {/* About Introduction */}
      <section className="mx-auto max-w-5xl px-4 pb-10 pt-10 sm:pb-12 sm:pt-14">
        <div className="max-w-3xl">

          <p className="mb-3 text-xs font-extrabold uppercase tracking-[0.2em] text-orange-600">
            Get to know us
          </p>

          <h1 className="text-3xl font-extrabold tracking-tight sm:text-4xl">
            About <span className="text-orange-600">CampusKart</span>
          </h1>

          <h2 className="mt-4 text-xl font-bold leading-relaxed text-stone-700 sm:text-2xl">
            Where Campus Creativity Meets Opportunity.
          </h2>

          <div className="mt-5 space-y-4 text-sm leading-7 text-stone-600 sm:text-base sm:leading-8">

            <p>
              CampusKart is more than just a marketplace — it's a platform
              built to bring campus communities, student entrepreneurs, and
              creative ideas together.
            </p>

            <p>
              We believe every great idea deserves an opportunity to grow.
              CampusKart provides a digital space where student-run stalls
              can showcase their products, connect with customers, and turn
              their creativity into meaningful entrepreneurial experiences.
            </p>

            <p>
              Through one convenient platform, customers can discover
              participating campus stalls, explore unique products, and
              place orders for hassle-free collection at the event.
            </p>

          </div>
        </div>
      </section>

      {/* What We Bring to Campus */}
      <section className="border-y border-stone-200 bg-white py-8 sm:py-10">
        <div className="mx-auto max-w-5xl px-4">

          <div className="mb-5">
            <p className="mb-1.5 text-xs font-extrabold uppercase tracking-[0.18em] text-orange-600">
              The CampusKart Experience
            </p>

            <h2 className="text-2xl font-extrabold tracking-tight sm:text-3xl">
              What We Bring to Campus
            </h2>

            <p className="mt-2 max-w-2xl text-sm leading-6 text-stone-500">
              Bringing together ideas, people, and opportunities to make
              campus experiences more meaningful.
            </p>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">

            {features.map((feature) => (
              <div
                key={feature.number}
                className="rounded-xl border border-stone-200 bg-[#faf9f6] p-4 transition duration-200 hover:border-orange-300 hover:shadow-sm"
              >
                <div className="mb-3 flex h-9 w-9 items-center justify-center rounded-lg bg-orange-100 text-xs font-extrabold text-orange-700">
                  {feature.number}
                </div>

                <h3 className="text-lg font-bold">
                  {feature.title}
                </h3>

                <p className="mt-1 text-sm leading-6 text-stone-600">
                  {feature.description}
                </p>
              </div>
            ))}

          </div>
        </div>
      </section>

      {/* Organisers and Contact Information */}
      <section className="mx-auto max-w-5xl px-4 py-9 sm:py-12">

        <div className="mb-5">
          <p className="mb-1.5 text-xs font-extrabold uppercase tracking-[0.18em] text-orange-600">
            Have questions?
          </p>

          <h2 className="text-2xl font-extrabold sm:text-3xl">
            Organisers & Contact Information
          </h2>

          <p className="mt-2 text-sm text-stone-500">
            Get in touch with the team behind CampusKart.
          </p>
        </div>

        <div className="grid gap-5 rounded-2xl border border-stone-200 bg-white p-5 sm:grid-cols-2 sm:p-7">

          {/* Organisers */}
          <div className="sm:col-span-2">
            <p className="text-sm font-semibold text-stone-500">
              Organised by
            </p>

            <div className="mt-3 flex flex-wrap gap-3">

              <a
                href="https://www.linkedin.com/in/akashgupta5643"
                target="_blank"
                rel="noopener noreferrer"
                className="rounded-full bg-orange-50 px-5 py-2.5 text-sm font-bold text-orange-700 transition hover:bg-orange-100"
              >
                Akash Gupta ↗
              </a>

              <a
                href="https://www.linkedin.com/in/rohit-talmale"
                target="_blank"
                rel="noopener noreferrer"
                className="rounded-full bg-orange-50 px-5 py-2.5 text-sm font-bold text-orange-700 transition hover:bg-orange-100"
              >
                Rohit Talmale ↗
              </a>

            </div>
          </div>

          {/* Email */}
          <div>
            <p className="text-sm font-semibold text-stone-500">
              Email
            </p>

            <a
              href="mailto:rohit.talmale2026@siib.ac.in"
              className="mt-1 inline-block break-all text-sm font-bold text-orange-700 hover:underline"
            >
              rohit.talmale2026@siib.ac.in
            </a>
          </div>

          {/* Phone */}
          <div>
            <p className="text-sm font-semibold text-stone-500">
              Phone
            </p>

            <a
              href="tel:7219095560"
              className="mt-1 inline-block text-sm font-bold text-orange-700 hover:underline"
            >
              7219095560
            </a>
          </div>

          {/* Venue */}
          <div>
            <p className="text-sm font-semibold text-stone-500">
              Venue
            </p>

            <p className="mt-1 text-sm font-bold">
              Cherry Blossom Boys Hostel, Pune
            </p>
          </div>

          {/* Event Date */}
          <div>
            <p className="text-sm font-semibold text-stone-500">
              Event Date
            </p>

            <p className="mt-1 text-sm font-bold">
              19th December 2026
            </p>
          </div>

          {/* Refund Information */}
          <div className="border-t border-stone-200 pt-4 sm:col-span-2">
            <p className="text-sm font-semibold text-stone-500">
              Refund Processing Time
            </p>

            <p className="mt-1 text-sm font-bold text-stone-900">
              Within 48 hours
            </p>
          </div>

        </div>
      </section>

    </main>
  );
}
