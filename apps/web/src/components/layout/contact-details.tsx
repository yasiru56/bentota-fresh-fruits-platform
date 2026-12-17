import { Mail, MapPin, MessageCircle, Phone } from "lucide-react";
import type { Settings } from "@/features/settings/schemas";
import { hoursSummary } from "@/lib/hours";
import { telLink, whatsappLink } from "@/lib/whatsapp";
import { OpenNow } from "./open-now";

/** Phones, WhatsApp, email, address and hours from Admin → Settings. */
export function ContactDetails({
  settings,
  whatsappText,
}: {
  settings: Settings;
  whatsappText?: string;
}) {
  const { store, hours } = settings;
  const wa = whatsappLink(store.whatsapp, whatsappText ?? `Hello ${store.name}!`);
  return (
    <div className="flex flex-col gap-5">
      <ul className="flex flex-col gap-2">
        {store.phones.map((p) => (
          <li key={p}>
            <a
              href={telLink(p)}
              className="inline-flex min-h-11 items-center gap-3 font-medium hover:underline"
            >
              <Phone className="size-5 text-success" aria-hidden /> {p}
            </a>
          </li>
        ))}
        {wa && (
          <li>
            <a
              href={wa}
              target="_blank"
              rel="noreferrer"
              className="inline-flex min-h-11 items-center gap-3 font-medium hover:underline"
            >
              <MessageCircle className="size-5 text-success" aria-hidden /> Chat on WhatsApp
            </a>
          </li>
        )}
        {store.email && (
          <li>
            <a
              href={`mailto:${store.email}`}
              className="inline-flex min-h-11 items-center gap-3 font-medium break-all hover:underline"
            >
              <Mail className="size-5 text-success" aria-hidden /> {store.email}
            </a>
          </li>
        )}
        {store.address && (
          <li className="flex gap-3 py-2">
            <MapPin className="mt-0.5 size-5 shrink-0 text-success" aria-hidden />
            <span>
              <span className="whitespace-pre-line">{store.address}</span>
              {store.mapUrl && (
                <>
                  <br />
                  <a href={store.mapUrl} target="_blank" rel="noreferrer" className="underline">
                    Get directions
                  </a>
                </>
              )}
            </span>
          </li>
        )}
      </ul>
      <div>
        <h3 className="mb-2 text-lg">Opening hours</h3>
        <OpenNow hours={hours} tone="light" className="mb-2" />
        <table className="text-sm">
          <tbody>
            {hoursSummary(hours).map((row) => (
              <tr key={row.days}>
                <th scope="row" className="py-0.5 pr-4 text-left font-medium">
                  {row.days}
                </th>
                <td className="py-0.5">{row.hours}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {hours.closedDates.length > 0 && (
          <p className="mt-2 text-sm text-text-muted">
            Closed on:{" "}
            {hours.closedDates.map((c) => `${c.date}${c.note ? ` (${c.note})` : ""}`).join(", ")}
          </p>
        )}
      </div>
    </div>
  );
}
