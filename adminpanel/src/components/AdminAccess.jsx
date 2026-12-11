import { useEffect, useState } from 'react';
import apiClient, { getErrorMessage } from '../services/apiClient';

export default function AdminAccess({ children }) {
  const [authorized, setAuthorized] = useState(false);
  const [checking, setChecking] = useState(true);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    const expired = () => { if (active) setAuthorized(false); };
    window.addEventListener('admin-session-expired', expired);
    const check = async () => {
      try {
        if (sessionStorage.getItem('adminToken')) {
          await apiClient.get('/admin/session');
          if (active) setAuthorized(true);
        }
      } catch { if (active) setAuthorized(false); }
      finally { if (active) setChecking(false); }
    };
    check();
    return () => { active = false; window.removeEventListener('admin-session-expired', expired); };
  }, []);

  const login = async event => {
    event.preventDefault();
    setBusy(true); setError('');
    try {
      const { data } = await apiClient.post('/login', { email, password });
      sessionStorage.setItem('adminToken', data.token);
      await apiClient.get('/admin/session');
      setPassword(''); setAuthorized(true);
    } catch (failure) {
      sessionStorage.removeItem('adminToken');
      setError(failure.response?.status === 403 ? 'This account does not have administrator access.'
        : getErrorMessage(failure, 'Unable to sign in. Please try again.'));
    } finally { setBusy(false); }
  };

  if (checking) return <p className="container py-5" role="status">Checking administrator session...</p>;
  if (authorized) return <>
    <div className="d-flex justify-content-end p-2 border-bottom">
      <button className="btn btn-outline-secondary btn-sm" onClick={() => {
        sessionStorage.removeItem('adminToken'); setAuthorized(false);
      }}>Sign out</button>
    </div>
    {children}
  </>;
  return <main className="container py-5" style={{ maxWidth: 480 }}>
    <h1 className="h3 mb-3">Foodies administrator</h1>
    <p>Sign in with your administrator account to manage foods and orders.</p>
    {error && <div className="alert alert-danger" role="alert">{error}</div>}
    <form onSubmit={login}>
      <label className="form-label" htmlFor="admin-email">Email</label>
      <input id="admin-email" className="form-control mb-3" type="email" autoComplete="username" required value={email} onChange={event => setEmail(event.target.value)} />
      <label className="form-label" htmlFor="admin-password">Password</label>
      <input id="admin-password" className="form-control mb-3" type="password" autoComplete="current-password" required value={password} onChange={event => setPassword(event.target.value)} />
      <button className="btn btn-primary w-100" disabled={busy}>{busy ? 'Signing in...' : 'Sign in'}</button>
    </form>
  </main>;
}
