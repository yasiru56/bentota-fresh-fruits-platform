import { Mail, MapPin, MessageCircle, Phone } from "lucide-react";
import { cacheLife } from "next/cache";
import Link from "next/link";
import { isEnabled } from "@/config/features";
import { helpNav, mainNav, policyNav } from "@/config/navigation";
import type { Settings } from "@/features/settings/schemas";
import { hoursSummary } from "@/lib/hours";
import { telLink, whatsappLink } from "@/lib/whatsapp";
import { Brand } from "@/components/brand";
import { OpenNow } from "./open-now";

async function Year() {
  "use cache";
  cacheLife("days");
  return <>{new Date().getFullYear()}</>;
}

/**
 * Site footer (plan v3 §13.1): contact details, opening hours with a live
 * badge, shop and policy links, social links. All from Admin → Settings;
 * anything not filled in is simply not shown (no dead links).
 */
export function Footer({ settings }: { settings: Settings }) {
  const { store, hours } = settings;
  const wa = whatsappLink(store.whatsapp, `Hello ${store.name}!`);
  const socials = [
    { label: "Facebook", href: store.facebook },
    { label: "Instagram", href: store.instagram },
    { label: "TikTok", href: store.tiktok },
  ].filter((s) => s.href);

  return (
    <footer className="band-dark mt-16 print:hidden">
      <div className="mx-auto grid max-w-7xl gap-10 px-4 py-12 sm:grid-cols-2 lg:grid-cols-4">
        <div>
          <Brand name={store.name} size="lg" />
          {store.tagline && <p className="mt-2 text-on-dark/80">{store.tagline}</p>}
          {socials.length > 0 && (
            <ul className="mt-4 flex flex-wrap gap-3">
              {socials.map((s) => (
                <li key={s.label}>
                  <a
                    href={s.href}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex min-h-11 items-center underline-offset-4 hover:underline"
                  >
                    {s.label}
                  </a>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div>
          <h2 className="mb-3 text-lg">Contact us</h2>
          <ul className="flex flex-col gap-2">
            {store.phones.map((p) => (
              <li key={p}>
                <a
                  href={telLink(p)}
                  className="inline-flex min-h-11 items-center gap-2 hover:underline"
                >
                  <Phone className="size-4" aria-hidden /> {p}
                </a>
              </li>
            ))}
            {wa && (
              <li>
                <a
                  href={wa}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex min-h-11 items-center gap-2 hover:underline"
                >
                  <MessageCircle className="size-4" aria-hidden /> Chat on WhatsApp
                </a>
              </li>
            )}
            {store.email && (
              <li>
                <a
                  href={`mailto:${store.email}`}
                  className="inline-flex min-h-11 items-center gap-2 break-all hover:underline"
                >
                  <Mail className="size-4" aria-hidden /> {store.email}
                </a>
              </li>
            )}
            {store.address && (
              <li className="flex gap-2 py-2">
                <MapPin className="mt-1 size-4 shrink-0" aria-hidden />
                <span>
                  <span className="whitespace-pre-line">{store.address}</span>
                  {store.mapUrl && (
                    <>
                      {" · "}
                      <a href={store.mapUrl} target="_blank" rel="noreferrer" className="underline">
                        Get directions
                      </a>
                    </>
                  )}
                </span>
              </li>
            )}
          </ul>
        </div>

        <div>
          <h2 className="mb-3 text-lg">Opening hours</h2>
          <OpenNow hours={hours} className="mb-3" />
          <table className="text-sm">
            <tbody>
              {hoursSummary(hours).map((row) => (
                <tr key={row.days}>
                  <th scope="row" className="py-0.5 pr-4 text-left font-medium">
                    {row.days}
                  </th>
                  <td className="py-0.5 text-on-dark/85">{row.hours}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <nav aria-label="Footer">
          <h2 className="mb-3 text-lg">Shop</h2>
          <ul className="mb-6 flex flex-col">
            {mainNav
              .filter((i) => !i.feature || isEnabled(i.feature))
              .map((item) => (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    className="inline-flex min-h-11 items-center hover:underline"
                  >
                    {item.label}
                  </Link>
                </li>
              ))}
          </ul>
          <h2 className="mb-3 text-lg">Help</h2>
          <ul className="mb-6 flex flex-col">
            {helpNav
              .filter((i) => !i.feature || isEnabled(i.feature))
              .map((item) => (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    className="inline-flex min-h-11 items-center hover:underline"
                  >
                    {item.label}
                  </Link>
                </li>
              ))}
          </ul>
          <h2 className="mb-3 text-lg">Policies</h2>
          <ul className="flex flex-col">
            {policyNav.map((item) => (
              <li key={item.href}>
                <Link
                  href={item.href}
                  className="inline-flex min-h-11 items-center hover:underline"
                >
                  {item.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      </div>
      <div className="border-t border-white/10">
        <p className="mx-auto max-w-7xl px-4 py-4 text-sm text-on-dark/70">
          © <Year /> {store.name}
        </p>
      </div>
    </footer>
  );
}
