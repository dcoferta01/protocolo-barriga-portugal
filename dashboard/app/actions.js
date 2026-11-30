'use server';
import { redirect } from 'next/navigation';
import { checkPassword, setSession, clearSession } from '../lib/auth.js';

export async function loginAction() {
  // Sem senha: basta clicar em Acessar.
  await setSession();
  redirect('/');
}
export async function logoutAction() { await clearSession(); redirect('/login'); }
