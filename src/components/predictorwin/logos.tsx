import { FaTelegram, FaWhatsapp } from "react-icons/fa";
import { ArrowUpRight } from "lucide-react";

export const WHATSAPP_URL = "https://whatsapp.com/channel/0029VbDVQXBFMqrWXL5wG82M";
export const TELEGRAM_URL = "https://t.me/FreeGainCh2";

export type PlatformName = "1xBet" | "Melbet" | "Betwinner" | "1Win";
export const PLATFORMS: readonly PlatformName[] = ["1Win", "1xBet", "Melbet", "Betwinner"];

/** Fichiers de marque : aucune police de substitution ni badge dessiné. */
const platformImages: Record<PlatformName, string> = {
  "1xBet": "/media/platforms/1xbet.svg",
  Melbet: "/media/platforms/melbet-latin.png",
  Betwinner: "/media/platforms/betwinner.png",
  "1Win": "/media/platforms/1win.svg",
};

export function PlatformLogo({ name, size = "md" }: { name: PlatformName; size?: "sm" | "md" | "lg" }) {
  return <span className={`platform-logo platform-${name.toLowerCase()} size-${size}`}>
    {name === "Melbet" && <img className="platform-dark-image" src="/media/platforms/melbet-latin-dark.png" alt={name} width="160" height="54" loading="eager" />}
    <img className={name === "Melbet" ? "platform-light-image" : undefined} src={platformImages[name]} alt={name} width="160" height="54" loading="eager" />
  </span>;
}

export function PlatformRibbon({ paused = false }: { paused?: boolean }) {
  return <section className={`platform-ribbon ${paused ? "is-paused" : ""}`} aria-label="Plateformes présentées">
    <div className="platform-ribbon-track">
      {[0, 1, 2, 3].map(copy => <div className="platform-ribbon-set" key={copy} aria-hidden={copy > 0 || undefined}>
        {PLATFORMS.map(name => <PlatformLogo key={name} name={name} size="lg" />)}
      </div>)}
    </div>
  </section>;
}

export function SocialCard({ network, compact = false }: { network: "whatsapp" | "telegram"; compact?: boolean }) {
  const wa = network === "whatsapp";
  return (
    <a
      className={`social-card social-${network} ${compact ? "is-compact" : ""}`}
      href={wa ? WHATSAPP_URL : TELEGRAM_URL}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={wa ? "Rejoindre la chaîne WhatsApp" : "Rejoindre le canal Telegram"}
    >
      <span className="social-logo">{wa ? <FaWhatsapp /> : <FaTelegram />}</span>
      <span className="social-text">
        <strong>{wa ? "WhatsApp" : "Telegram"}</strong>
        {!compact && <small>{wa ? "Chaîne officielle PredictorWin" : "Canal @FreeGainCh2"}</small>}
      </span>
      <span className="social-go">
        Rejoindre <ArrowUpRight size={15} />
      </span>
    </a>
  );
}

export function SocialIcons() {
  return (
    <span className="social-icons">
      <a className="social-icon social-whatsapp" href={WHATSAPP_URL} target="_blank" rel="noopener noreferrer" aria-label="WhatsApp">
        <FaWhatsapp />
      </a>
      <a className="social-icon social-telegram" href={TELEGRAM_URL} target="_blank" rel="noopener noreferrer" aria-label="Telegram">
        <FaTelegram />
      </a>
    </span>
  );
}
