import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowLeft, Check, Clock3, Search } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { useAccount } from "@/hooks/use-account";
import { useTimezone } from "@/components/predictorwin/timezone-provider";
import { formatDateTimeInZone } from "@/lib/timezone";
import { Layout } from "@/components/predictorwin/layout";

export const Route = createFileRoute("/heure")({ component: HeurePage });

const zones = [
  { country: "Côte d’Ivoire", city: "Abidjan", zone: "Africa/Abidjan" },
  { country: "Congo-Brazzaville", city: "Brazzaville", zone: "Africa/Brazzaville" },
  { country: "République démocratique du Congo", city: "Kinshasa", zone: "Africa/Kinshasa" },
  { country: "Bénin", city: "Porto-Novo", zone: "Africa/Porto-Novo" },
  { country: "Sénégal", city: "Dakar", zone: "Africa/Dakar" },
  { country: "Mali", city: "Bamako", zone: "Africa/Bamako" },
  { country: "Burkina Faso", city: "Ouagadougou", zone: "Africa/Ouagadougou" },
  { country: "Cameroun", city: "Douala", zone: "Africa/Douala" },
  { country: "Togo", city: "Lomé", zone: "Africa/Lome" },
  { country: "France", city: "Paris", zone: "Europe/Paris" },
  { country: "Ghana", city: "Accra", zone: "Africa/Accra" },
  { country: "Nigeria", city: "Lagos", zone: "Africa/Lagos" },
  { country: "Afrique du Sud", city: "Johannesburg", zone: "Africa/Johannesburg" },
  { country: "Maroc", city: "Casablanca", zone: "Africa/Casablanca" },
  { country: "Algérie", city: "Alger", zone: "Africa/Algiers" },
  { country: "Kenya", city: "Nairobi", zone: "Africa/Nairobi" },
  { country: "Égypte", city: "Le Caire", zone: "Africa/Cairo" },
  { country: "Royaume-Uni", city: "Londres", zone: "Europe/London" },
  { country: "Belgique", city: "Bruxelles", zone: "Europe/Brussels" },
  { country: "Suisse", city: "Zurich", zone: "Europe/Zurich" },
  { country: "Canada", city: "Montréal", zone: "America/Toronto" },
  { country: "États-Unis", city: "New York", zone: "America/New_York" },
  { country: "Émirats arabes unis", city: "Dubaï", zone: "Asia/Dubai" },
  { country: "Japon", city: "Tokyo", zone: "Asia/Tokyo" },
];

function HeurePage() {
  return <Layout><HeureContent /></Layout>;
}

function HeureContent() {
  const { user } = useAccount();
  const { timeZone, selectedTimeZone, loading, saveTimeZone } = useTimezone();
  const [search, setSearch] = useState("");
  const [now, setNow] = useState(Date.now());
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 250);
    return () => window.clearInterval(id);
  }, []);
  const detectedLocation = zones.find((item) => item.zone === timeZone);
  const filtered = useMemo(() => {
    const q = search.trim().toLocaleLowerCase("fr");
    return zones.filter((item) => !q || [item.country, item.city, item.zone].some((v) => v.toLocaleLowerCase("fr").includes(q)));
  }, [search]);
  async function choose(zone: string | null) {
    setSaving(true); setMessage("");
    try {
      await saveTimeZone(zone);
      setMessage(zone ? "Fuseau horaire enregistré." : "Détection automatique activée.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Enregistrement impossible.");
    } finally { setSaving(false); }
  }
  return <main className="mx-auto w-full max-w-3xl px-4 py-8">
    <Link to="/" className="mb-6 inline-flex items-center gap-2 text-sm text-muted-foreground"><ArrowLeft size={16}/> Retour</Link>
    <header className="mb-6">
      <span className="text-xs font-semibold tracking-widest text-primary">PRÉFÉRENCES</span>
      <h1 className="mt-2 text-3xl font-bold">Heure</h1>
      <p className="mt-2 text-sm text-muted-foreground">Choisissez le fuseau utilisé pour afficher les analyses, les historiques et les notifications.</p>
    </header>
    <section className="rounded-xl border border-border bg-card p-5">
      <div className="flex items-center gap-2 text-sm font-medium"><Clock3 size={17}/> Heure locale actuelle</div>
      <div className="mt-3 font-mono text-4xl font-semibold tabular-nums">{formatDateTimeInZone(now, timeZone)}</div>
      <p className="mt-2 text-sm text-muted-foreground">{detectedLocation ? `${detectedLocation.country} · ${detectedLocation.city} · ` : ""}{timeZone} · {selectedTimeZone ? "Fuseau choisi" : "Fuseau de l’appareil (automatique)"}</p>
    </section>
    <section className="mt-5 rounded-xl border border-border bg-card p-5">
      <h2 className="font-semibold">Fuseau horaire</h2>
      <button type="button" disabled={!user || saving || loading} onClick={() => void choose(null)} className="mt-4 flex w-full items-center justify-between rounded-lg border border-border px-4 py-3 text-left text-sm hover:bg-accent disabled:opacity-50">
        <span><strong className="block">Détection automatique</strong><span className="text-muted-foreground">Utiliser le fuseau de l’appareil</span></span>
        {!selectedTimeZone && <Check size={18} className="text-primary"/>}
      </button>
      <label className="mt-5 flex items-center gap-2 rounded-lg border border-border px-3"><Search size={17} className="text-muted-foreground"/><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Rechercher un pays, une ville ou un fuseau…" className="h-11 min-w-0 flex-1 bg-transparent text-sm outline-none"/></label>
      <div className="mt-3 max-h-80 overflow-y-auto">
        {filtered.map((item) => <button key={item.zone} type="button" disabled={!user || saving || loading} onClick={() => void choose(item.zone)} className="flex w-full items-center justify-between gap-3 border-b border-border/60 px-2 py-3 text-left hover:bg-accent disabled:opacity-50">
          <span><strong className="block text-sm">{item.country} — {item.city}</strong><span className="text-xs text-muted-foreground">{item.zone}</span></span>
          {selectedTimeZone === item.zone && <Check size={18} className="shrink-0 text-primary"/>}
        </button>)}
        {!filtered.length && <p className="p-4 text-sm text-muted-foreground">Aucun fuseau trouvé dans cette liste.</p>}
      </div>
      {message && <p role="status" className="mt-4 text-sm text-primary">{message}</p>}
      {!user && <p className="mt-4 text-sm text-muted-foreground">Connectez-vous pour enregistrer votre choix sur votre compte.</p>}
    </section>
  </main>;
}
