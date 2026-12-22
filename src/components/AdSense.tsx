"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";
import Script from "next/script";
import { SITE } from "@/lib/site";

/** Páginas de compra: o anúncio fixo no rodapé cobria os botões. */
const SEM_ANUNCIOS = ["/planos", "/conta"];

/**
 * Carrega o script do Google AdSense (Auto Ads). Os anúncios aparecem
 * automaticamente onde o Google julgar melhor, sem blocos manuais.
 * Só é injetado em produção para não gerar erros em desenvolvimento.
 */
export function AdSense() {
  const client = process.env.NEXT_PUBLIC_ADSENSE_CLIENT || SITE.adsenseClient;
  const semAnuncios = SEM_ANUNCIOS.includes(usePathname());

  // Vindo de outra página sem recarregar, o script e o anúncio continuam na tela.
  useEffect(() => {
    if (semAnuncios && document.querySelector('script[src*="adsbygoogle.js"]')) location.reload();
  }, [semAnuncios]);

  if (process.env.NODE_ENV !== "production" || !client || semAnuncios) return null;
  return (
    <Script
      id="adsbygoogle-init"
      async
      strategy="afterInteractive"
      src={`https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${client}`}
      crossOrigin="anonymous"
    />
  );
}
