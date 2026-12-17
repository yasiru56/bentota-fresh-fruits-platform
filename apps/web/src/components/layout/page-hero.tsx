import type { ReactNode } from "react";

/** Tiny leaf shape, repeated as a soft pattern (drawn in code, no image file). */
const LEAF_PATTERN =
  "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='64' height='64' viewBox='0 0 64 64'%3E%3Cpath d='M16 40c0-12 10-22 22-22 0 12-10 22-22 22z' fill='none' stroke='%23C4F25A' stroke-opacity='.12' stroke-width='1.5'/%3E%3Cpath d='M16 40l14-14' stroke='%23C4F25A' stroke-opacity='.12' stroke-width='1.5'/%3E%3C/svg%3E\")";

/**
 * Page banner in the brand colours: Forest Black with lime and sage glows and
 * a light leaf pattern. Used at the top of content pages.
 */
export function PageHero({
  eyebrow = "Benthota Fresh Fruits",
  title,
  children,
}: {
  eyebrow?: string;
  title: string;
  children?: ReactNode;
}) {
  return (
    <section className="band-dark relative isolate overflow-hidden">
      <div
        aria-hidden
        className="absolute inset-0 -z-10"
        style={{
          backgroundImage: `radial-gradient(circle at 85% 20%, rgb(196 242 90 / .22), transparent 40%), radial-gradient(circle at 10% 90%, rgb(168 195 160 / .25), transparent 45%), ${LEAF_PATTERN}`,
        }}
      />
      <div className="mx-auto flex max-w-7xl flex-col gap-3 px-4 py-12 md:py-16">
        <p className="font-ui text-sm font-bold tracking-widest text-accent uppercase">{eyebrow}</p>
        <h1 className="text-4xl md:text-6xl">{title}</h1>
        {children && <div className="max-w-2xl text-lg text-on-dark/85">{children}</div>}
      </div>
    </section>
  );
}
