import { SiteHeader } from "@/components/SiteHeader";

export default function HomePage() {
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-lg flex-col px-5 pb-12">
      <SiteHeader />
      <section className="mt-10 rounded-3xl border border-[var(--line)] bg-paper px-6 py-10 text-center shadow-[0_20px_50px_rgba(43,41,38,0.06)]">
        <h1 className="font-serif text-3xl leading-tight text-charcoal sm:text-4xl">
          Your invitation is personal
        </h1>
        <p className="mt-5 text-base leading-relaxed text-charcoal-soft">
          If you have been invited to a preliminary conversation with ExQuisite Living, please open
          the private link sent to you. That link is unique to you and lets you choose a time.
        </p>
        <p className="mt-6 text-sm leading-relaxed text-charcoal-soft">
          If you need help, reply to{" "}
          <a className="text-gold underline decoration-gold/40 underline-offset-4" href="mailto:pn@exquisite.living">
            pn@exquisite.living
          </a>
          .
        </p>
      </section>
    </main>
  );
}
