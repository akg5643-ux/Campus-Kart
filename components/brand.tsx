import Link from "next/link";
export default function Brand() {
  return <Link href="/" className="inline-flex shrink-0 items-center gap-2.5 text-[#25201c]" aria-label="CampusKart home">
    <span className="grid h-10 w-10 place-items-center rounded-xl bg-orange-600 text-white shadow-sm">
      <svg width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M4 8h16l1 13H3L4 8Z"/><path d="M8 9V6a4 4 0 0 1 8 0v3"/><path d="m9 15 2 2 4-4"/></svg>
    </span><span><span className="block text-lg font-extrabold leading-tight tracking-tight">CampusKart<span className="text-orange-600">.</span></span><span className="block text-[9px] font-bold tracking-[.16em] text-stone-500">CAMPUS MARKETPLACE</span></span>
  </Link>;
}
