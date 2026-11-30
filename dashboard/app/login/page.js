import { loginAction } from '../actions.js';
import { passwordConfigured } from '../../lib/auth.js';

export const dynamic = 'force-dynamic';

export default async function Login({ searchParams }) {
  const sp = await searchParams;
  return (
    <div className="login">
      <h1 style={{ marginTop: 0, fontSize: 20 }}>Dashboard · Protocolo Barriga</h1>
      {!passwordConfigured() ? (
        <p className="muted">Defina <code>DASHBOARD_PASSWORD</code> no projeto da Vercel para entrar.</p>
      ) : (
        <form action={loginAction}>
          <input type="password" name="senha" placeholder="Senha" autoFocus required />
          {sp?.erro ? <p style={{ color: '#ff6b6b', margin: '4px 0', fontSize: 13 }}>Senha incorreta.</p> : null}
          <button type="submit">Entrar</button>
        </form>
      )}
    </div>
  );
}
