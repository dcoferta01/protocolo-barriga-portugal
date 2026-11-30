import { loginAction } from '../actions.js';

export const dynamic = 'force-dynamic';

export default function Login() {
  return (
    <div className="login">
      <div className="login-badge">🌍</div>
      <h1>Protocolo Barriga</h1>
      <p className="muted">Painel ao vivo das três ofertas — Portugal, Itália e França.</p>
      <form action={loginAction}>
        <button type="submit">Acessar o painel →</button>
      </form>
    </div>
  );
}
