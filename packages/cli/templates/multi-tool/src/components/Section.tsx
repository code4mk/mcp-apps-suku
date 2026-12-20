import type { ReactNode } from "react";

/** A titled block within a screen. */
export function Section({
  title,
  description,
  children,
}: {
  title: string;
  description?: string;
  children: ReactNode;
}): ReactNode {
  return (
    <section className="mt-5 first:mt-0">
      <div className="mb-2">
        <h2 className="m-0 text-[13px] font-semibold">{title}</h2>
        {description ? <p className="text-faint mt-0.5 mb-0 text-[11px]">{description}</p> : null}
      </div>
      {children}
    </section>
  );
}
