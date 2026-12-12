import Link from "next/link";
import Brand from "./brand";
import type { ReactNode } from "react";
export default function SiteNav({cart}: {cart?: ReactNode}) {return <header className="urban-nav"><div className="urban-nav-inner"><Brand/><nav aria-label="Main navigation"><Link href="/admin/login">Admin</Link><Link href="/vendor/login">Vendor</Link><Link href="/stalls" className="urban-buy">Buy Now <span aria-hidden="true">↗</span></Link>{cart}</nav></div></header>}
