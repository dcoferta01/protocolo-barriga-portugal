'use server';
import { redirect } from 'next/navigation';
import { checkPassword, setSession, clearSession } from '../lib/auth.js';

export async function loginAction(formData) {
  if (checkPassword(formData.get('senha'))) { await setSession(); redirect('/'); }
  redirect('/login?erro=1');
}
export async function logoutAction() { await clearSession(); redirect('/login'); }
