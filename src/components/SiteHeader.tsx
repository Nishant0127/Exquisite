export function SiteHeader() {
  return (
    <header className="flex flex-col items-center gap-3 pt-8 pb-2">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/logo.png" alt="ExQuisite Living" className="h-16 w-auto sm:h-[4.5rem]" />
      <p className="text-[0.7rem] tracking-[0.28em] uppercase text-gold">Preliminary conversation</p>
    </header>
  );
}
