import './globals.css';

export const metadata = {
  title: 'Dashboard · Protocolo Barriga',
  description: 'Métricas ao vivo do quiz nos três países, com globo 3D de visitas e vendas.',
};

export default function RootLayout({ children }) {
  return (
    <html lang="pt-PT">
      <body>{children}</body>
    </html>
  );
}
