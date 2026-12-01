import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { Geist, Geist_Mono } from "next/font/google";
import { Toaster } from "sonner";
import "./globals.css";

const geistSans = Geist({ variable: "--font-geist-sans", subsets: ["latin"] });
const geistMono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"] });

export const metadata: Metadata = {
  title: "Contratos · Produtiva Engenharia",
  description: "Cadastro de prestadores e geração de contratos de prestação de serviços",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="pt-BR" className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}>
      <body className="flex min-h-full flex-col font-sans">
        <header className="sticky top-0 z-30 border-b border-zinc-200/70 bg-fundo/80 backdrop-blur-md">
          <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6">
            <Link href="/" className="flex items-center gap-3">
              <Image src="/logo-produtiva.png" alt="Produtiva Engenharia" width={133} height={40} priority className="h-8 w-auto mix-blend-multiply" />
              <span className="hidden h-5 w-px bg-zinc-300 sm:block" />
              <span className="hidden text-sm font-medium tracking-tight text-zinc-500 sm:block">Contratos</span>
            </Link>
            <Link
              href="/prestadores/novo"
              className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-marinho px-3.5 text-sm font-medium text-white shadow-sm transition hover:bg-marinho-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-bronze"
            >
              <span className="text-base leading-none">+</span> Novo prestador
            </Link>
          </div>
        </header>
        <main className="flex-1">{children}</main>
        <Toaster position="bottom-right" toastOptions={{ className: "!rounded-xl !font-sans" }} />
      </body>
    </html>
  );
}
