import type { Metadata, Viewport } from "next";
import "@fontsource-variable/public-sans";
import "@fontsource-variable/red-hat-display";
import "@fontsource-variable/red-hat-text";
import "@fontsource/red-hat-mono/400.css";
import "@fontsource/red-hat-mono/500.css";
import "./globals.css";
import "./inicio.css";
import "./tema.css";
import "./tema-gov.css";
import "./tema-rede.css";
import "./tema-redhat.css";
import "./paisagem.css";
import "./folhas.css";
import "./rede.css";
import "./mesa-faixas.css";
import "./audiencias.css";
import "./tema-navy.css";
import { getUnidade } from "@/lib/unidade";

export async function generateMetadata(): Promise<Metadata> {
  const u = await getUnidade();
  return {
    title: { default: `Portal dos Servidores — ${u.nomeCurto}`, template: `%s — ${u.nomeCurto}` },
    description: `Uso interno da ${u.nome}.`,
    robots: { index: false, follow: false },
  };
}

export const viewport: Viewport = { themeColor: "#F7F7F7" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pt-BR">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
        {/* eslint-disable-next-line @next/next/no-page-custom-font */}
        <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Raleway:wght@400..800&display=swap" />
      </head>
      <body>{children}</body>
    </html>
  );
}
