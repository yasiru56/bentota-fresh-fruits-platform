import Image from "next/image";
import { cn } from "@/lib/cn";

const SIZES = {
  sm: { logo: 36, text: "text-lg" },
  md: { logo: 44, text: "text-lg sm:text-2xl md:text-3xl" },
  lg: { logo: 72, text: "text-3xl md:text-4xl" },
  xl: { logo: 120, text: "text-4xl md:text-5xl" },
} as const;

/**
 * The shop's brand: the apple logo and the name "Benthota Fresh Fruits",
 * shown big and everywhere (owner request). Used in the header, footer,
 * home banner, admin and login screens.
 */
export function Brand({
  name = "Benthota Fresh Fruits",
  size = "md",
  subtitle,
  className,
  priority = false,
}: {
  name?: string;
  size?: keyof typeof SIZES;
  /** Small line under the name, e.g. "Admin". */
  subtitle?: string;
  className?: string;
  priority?: boolean;
}) {
  const s = SIZES[size];
  return (
    <span className={cn("inline-flex items-center gap-3", className)}>
      <Image
        src="/brand/logo.jpg"
        alt=""
        width={s.logo}
        height={s.logo}
        priority={priority}
        className="shrink-0 rounded-full ring-2 ring-accent/60"
      />
      <span className="flex flex-col leading-none">
        <span className={cn("font-heading font-bold tracking-tight", s.text)}>{name}</span>
        {subtitle && (
          <span className="mt-1 font-ui text-xs font-bold tracking-widest text-accent uppercase">
            {subtitle}
          </span>
        )}
      </span>
    </span>
  );
}
