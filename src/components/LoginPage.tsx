import { useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Lock } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { play } from '../lib/sound';
import { useToast } from './Toast';

export function LoginPage() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const navigate = useNavigate();
  const { push } = useToast();

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
    setBusy(false);

    if (error) {
      play('error');
      push('邮箱或密码不对', 'error');
      return;
    }
    play('save');
    push('登录成功', 'ok');
    navigate('/', { replace: true });
  }

  return (
    <div className="flex min-h-dvh items-center justify-center bg-bg px-4">
      <motion.form
        onSubmit={onSubmit}
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.25 }}
        className="w-full max-w-sm rounded-2xl border border-line bg-surface p-6"
      >
        <div className="mb-6 flex items-center gap-3">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-surface-2 text-accent">
            <Lock className="h-5 w-5" />
          </span>
          <div>
            <h1 className="text-lg font-medium">提示词库</h1>
            <p className="text-xs text-muted">登录后即可查看和编辑</p>
          </div>
        </div>

        <label className="mb-4 block">
          <span className="mb-1.5 block text-xs text-muted">邮箱</span>
          <input
            type="email"
            autoComplete="username"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="w-full rounded-lg border border-line bg-surface-2 px-3 py-2.5 text-sm outline-none focus:border-accent"
            placeholder="you@example.com"
          />
        </label>

        <label className="mb-6 block">
          <span className="mb-1.5 block text-xs text-muted">密码</span>
          <input
            type="password"
            autoComplete="current-password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="w-full rounded-lg border border-line bg-surface-2 px-3 py-2.5 text-sm outline-none focus:border-accent"
            placeholder="••••••••"
          />
        </label>

        <button
          type="submit"
          disabled={busy}
          className="w-full rounded-lg bg-accent px-4 py-2.5 text-sm font-medium text-accent-ink transition-opacity disabled:opacity-60"
        >
          {busy ? '登录中…' : '登录'}
        </button>
      </motion.form>
    </div>
  );
}
