
const stalls = [
  {
    name: "The Burger Lab",
    category: "Food & Snacks",
    description: "Fresh burgers, fries and delicious combos.",
    emoji: "🍔",
    color: "bg-orange-100",
    tag: "Popular",
  },
  {
    name: "Sip & Chill",
    category: "Drinks",
    description: "Refreshing mojitos, shakes and cold coffee.",
    emoji: "🥤",
    color: "bg-green-100",
    tag: "Trending",
  },
  {
    name: "Sweet Treats",
    category: "Desserts",
    description: "Waffles, brownies and delicious desserts.",
    emoji: "🧁",
    color: "bg-pink-100",
    tag: "New",
  },
];

const categories = [
  { name: "Food", emoji: "🍕" },
  { name: "Drinks", emoji: "🥤" },
  { name: "Games", emoji: "🎯" },
  { name: "Fashion", emoji: "👕" },
  { name: "Desserts", emoji: "🍰" },
  { name: "Others", emoji: "✨" },
];

export default function Home() {
  return (
    <main className="min-h-screen bg-[#faf9f6] text-gray-900">
      {/* Navigation */}
      <nav className="sticky top-0 z-50 border-b border-gray-200 bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-6 py-4">
          <a href="/" className="text-2xl font-black tracking-tight text-orange-600">
            CampusKart<span className="text-gray-900">2026</span>
          </a>

          <div className="hidden items-center gap-8 text-sm font-medium md:flex">
            <a href="/stalls" className="hover:text-orange-600">Explore Stalls</a>
            <a href="#categories" className="hover:text-orange-600">Categories</a>
            <a href="#how-it-works" className="hover:text-orange-600">How it works</a>
          </div>

          <a
            href="/stalls"
            className="rounded-full bg-orange-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-orange-700"
          >
            Explore Now →
          </a>
        </div>
      </nav>

      {/* Hero */}
      <section className="mx-auto max-w-7xl px-6 py-16 md:py-24">
        <div className="grid items-center gap-12 md:grid-cols-2">
          <div>
            <span className="inline-block rounded-full bg-orange-100 px-4 py-2 text-sm font-semibold text-orange-700">
              🎉 The Campus Fest Marketplace
            </span>

            <h1 className="mt-7 text-5xl font-black leading-tight tracking-tight md:text-6xl">
              Your Campus.
              <br />
              Your Stalls.
              <br />
              <span className="text-orange-600">Your Kart.</span>
            </h1>

            <p className="mt-6 max-w-lg text-lg leading-8 text-gray-600">
              Discover amazing food, exciting games and unique products
              from student-run stalls. Explore, order and enjoy your
              campus event — all in one place.
            </p>

            <div className="mt-9 flex flex-wrap gap-4">
              <a
                href="/stalls"
                className="rounded-full bg-orange-600 px-7 py-4 font-bold text-white shadow-lg shadow-orange-200 hover:bg-orange-700"
              >
                Explore Marketplace →
              </a>

              <a
                href="#how-it-works"
                className="rounded-full border border-gray-300 bg-white px-7 py-4 font-bold hover:bg-gray-100"
              >
                How it works
              </a>
            </div>

            <div className="mt-10 flex gap-8">
              <div>
                <p className="text-2xl font-black">20+</p>
                <p className="text-sm text-gray-500">Expected Stalls</p>
              </div>
              <div>
                <p className="text-2xl font-black">100+</p>
                <p className="text-sm text-gray-500">Products</p>
              </div>
              <div>
                <p className="text-2xl font-black">1</p>
                <p className="text-sm text-gray-500">Marketplace</p>
              </div>
            </div>
          </div>

          <div className="relative flex min-h-[350px] items-center justify-center rounded-[2rem] bg-orange-100 p-8">
            <div className="absolute left-8 top-8 rotate-[-8deg] rounded-2xl bg-white p-4 shadow-lg">
              <span className="text-4xl">🍔</span>
            </div>
            <div className="absolute right-8 top-12 rotate-6 rounded-2xl bg-white p-4 shadow-lg">
              <span className="text-4xl">🧋</span>
            </div>
            <div className="absolute bottom-10 left-10 rotate-6 rounded-2xl bg-white p-4 shadow-lg">
              <span className="text-4xl">🎮</span>
            </div>
            <div className="absolute bottom-10 right-10 -rotate-6 rounded-2xl bg-white p-4 shadow-lg">
              <span className="text-4xl">🍕</span>
            </div>

            <div className="text-center">
              <div className="text-8xl">🛍️</div>
              <h2 className="mt-5 text-3xl font-black">Discover. Order. Enjoy.</h2>
              <p className="mt-2 text-gray-600">Everything happening on campus.</p>
            </div>
          </div>
        </div>
      </section>

      {/* Categories */}
      <section id="categories" className="mx-auto max-w-7xl px-6 py-14">
        <div className="mb-8">
          <p className="font-semibold text-orange-600">EXPLORE MORE</p>
          <h2 className="mt-2 text-3xl font-black">Browse Categories</h2>
          <p className="mt-2 text-gray-500">Find something you love.</p>
        </div>

        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-6">
          {categories.map((category) => (
            <a
              key={category.name}
              href="/stalls"
              className="rounded-2xl border border-gray-200 bg-white p-5 text-center transition hover:-translate-y-1 hover:border-orange-300 hover:shadow-md"
            >
              <div className="text-4xl">{category.emoji}</div>
              <p className="mt-3 font-bold">{category.name}</p>
            </a>
          ))}
        </div>
      </section>

      {/* Featured Stalls */}
      <section id="stalls" className="bg-white py-16">
        <div className="mx-auto max-w-7xl px-6">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="font-semibold text-orange-600">STUDENT ENTREPRENEURS</p>
              <h2 className="mt-2 text-3xl font-black">Featured Stalls</h2>
              <p className="mt-2 text-gray-500">
                Discover what your fellow students are selling.
              </p>
            </div>

            <a
              href="/stalls"
              className="rounded-full bg-orange-50 px-5 py-3 text-sm font-bold text-orange-700 hover:bg-orange-100"
            >
              View All Approved Stalls →
            </a>
          </div>

          <div className="mt-9 grid gap-6 md:grid-cols-3">
            {stalls.map((stall) => (
              <article
                key={stall.name}
                className="overflow-hidden rounded-3xl border border-gray-200 bg-white transition hover:-translate-y-1 hover:shadow-xl"
              >
                <div className={`relative flex h-52 items-center justify-center ${stall.color}`}>
                  <span className="text-8xl">{stall.emoji}</span>
                  <span className="absolute left-4 top-4 rounded-full bg-white px-3 py-1 text-xs font-bold">
                    {stall.tag}
                  </span>
                </div>

                <div className="p-6">
                  <p className="text-sm font-semibold text-orange-600">
                    {stall.category}
                  </p>
                  <h3 className="mt-2 text-xl font-black">{stall.name}</h3>
                  <p className="mt-2 text-sm leading-6 text-gray-500">
                    {stall.description}
                  </p>
                  <a
                    href="/stalls"
                    className="mt-6 inline-block font-bold text-orange-600 hover:text-orange-800"
                  >
                    Explore Marketplace →
                  </a>
                </div>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* How it works */}
      <section id="how-it-works" className="mx-auto max-w-7xl px-6 py-20">
        <div className="text-center">
          <p className="font-semibold text-orange-600">SIMPLE & CONVENIENT</p>
          <h2 className="mt-2 text-3xl font-black">How CampusKart Works</h2>
          <p className="mt-3 text-gray-500">
            Three simple steps to enjoy your campus marketplace.
          </p>
        </div>

        <div className="mt-12 grid gap-8 md:grid-cols-3">
          {[
            { number: "01", emoji: "🔍", title: "Discover", desc: "Explore stalls and browse products before the event." },
            { number: "02", emoji: "🛒", title: "Order", desc: "Choose your products and place an order conveniently." },
            { number: "03", emoji: "🎉", title: "Collect & Enjoy", desc: "Visit the stall, verify your order and enjoy your purchase." },
          ].map((step) => (
            <div key={step.number} className="rounded-3xl bg-white p-8 text-center shadow-sm">
              <p className="text-sm font-bold text-orange-600">{step.number}</p>
              <div className="mt-4 text-5xl">{step.emoji}</div>
              <h3 className="mt-5 text-xl font-black">{step.title}</h3>
              <p className="mt-3 leading-7 text-gray-500">{step.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Footer */}
      <footer className="bg-gray-950 px-6 py-10 text-white">
        <div className="mx-auto flex max-w-7xl flex-col justify-between gap-5 md:flex-row md:items-center">
          <div>
            <h2 className="text-2xl font-black">
              CampusKart<span className="text-orange-500">2026</span>
            </h2>
            <p className="mt-2 text-sm text-gray-400">
              One campus. Many stalls. Endless experiences.
            </p>
          </div>
          <p className="text-sm text-gray-400">
            © 2026 CampusKart2026. All rights reserved.
            <br />
             Developed by Akash Gupta & Rohit Talmale
          </p>
        </div>
      </footer>
    </main>
  );
}
