import { requireLogin } from '../lib/auth.js';
import Dashboard from '../components/Dashboard.js';
import { logoutAction } from './actions.js';

export const dynamic = 'force-dynamic';

export default async function Home() {
  await requireLogin();
  return (
    <>
      <header className="top">
        <div className="wrap">
          <div className="brand">🌍 Protocolo Barriga<small>Quiz · Portugal · Itália · França</small></div>
          <span className="live"><span className="dot" />ao vivo</span>
          <form action={logoutAction}><button className="btn" type="submit">Sair</button></form>
        </div>
      </header>
      <main className="wrap">
        <Dashboard />
      </main>
    </>
  );
}
