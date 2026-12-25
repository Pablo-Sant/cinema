import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Assistente de cinema",
  description: "Encontre cinemas, filmes e sessões conversando com nosso assistente.",
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="pt-BR">
      <body>{children}</body>
    </html>
  );
}
