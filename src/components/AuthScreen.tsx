import React, { useState } from 'react';
import { ArrowRight, Lock } from 'lucide-react';
import { supabase } from '../lib/supabase';

export const AuthScreen: React.FC = () => {
  const [mode, setMode] = useState<'login' | 'signup'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!supabase) return;
    setLoading(true);
    setError(null);
    setInfo(null);

    try {
      if (mode === 'login') {
        const { error: err } = await supabase.auth.signInWithPassword({ email, password });
        if (err) throw err;
      } else {
        const { error: err } = await supabase.auth.signUp({ email, password });
        if (err) throw err;
        setInfo('Kayıt oluşturuldu. E-posta onayı gerekiyorsa gelen kutunu kontrol et.');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Giriş yapılamadı.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-dvh bg-[#121210] flex items-center justify-center px-5 py-12">
      <div className="w-full max-w-sm bg-[#1A1A17] border border-white/[0.08] rounded-2xl p-7 shadow-[0_24px_64px_rgba(0,0,0,0.45)]">
        <div className="flex items-center gap-3 mb-6">
          <img src="./icon.svg" alt="Ritim" className="w-9 h-9 rounded-xl" />
          <div>
            <h1 className="text-lg font-semibold tracking-tight text-[#F3F1EC]">Ritim</h1>
            <p className="text-xs text-[#9C988E]">Kişisel takip alanın</p>
          </div>
        </div>

        <div className="flex gap-1 p-1 rounded-xl bg-[#121210] border border-white/[0.06] mb-5">
          <button
            type="button"
            onClick={() => {
              setMode('login');
              setError(null);
            }}
            className={`flex-1 py-1.5 text-xs font-medium rounded-lg transition-colors cursor-pointer ${
              mode === 'login' ? 'bg-[#22221E] text-[#F3F1EC]' : 'text-[#9C988E] hover:text-[#F3F1EC]'
            }`}
          >
            Giriş Yap
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('signup');
              setError(null);
            }}
            className={`flex-1 py-1.5 text-xs font-medium rounded-lg transition-colors cursor-pointer ${
              mode === 'signup' ? 'bg-[#22221E] text-[#F3F1EC]' : 'text-[#9C988E] hover:text-[#F3F1EC]'
            }`}
          >
            Hesap Aç
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3.5">
          <div>
            <label className="block text-xs text-[#9C988E] mb-1.5">E-posta</label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="ornek@mail.com"
              className="w-full px-3.5 py-2.5 rounded-xl bg-[#121210] border border-white/[0.08] text-sm text-[#F3F1EC] placeholder:text-[#66635B] focus:outline-none focus:border-[#E5A95C]/50"
            />
          </div>
          <div>
            <label className="block text-xs text-[#9C988E] mb-1.5">Şifre</label>
            <input
              type="password"
              required
              minLength={6}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••"
              className="w-full px-3.5 py-2.5 rounded-xl bg-[#121210] border border-white/[0.08] text-sm text-[#F3F1EC] placeholder:text-[#66635B] focus:outline-none focus:border-[#E5A95C]/50"
            />
          </div>

          {error && (
            <p className="text-xs text-[#E07A68] bg-[#E07A68]/10 border border-[#E07A68]/20 rounded-lg px-3 py-2">
              {error}
            </p>
          )}
          {info && (
            <p className="text-xs text-[#7BB896] bg-[#7BB896]/10 border border-[#7BB896]/20 rounded-lg px-3 py-2">
              {info}
            </p>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full mt-1 py-2.5 px-4 rounded-xl bg-[#E5A95C] text-[#121210] text-sm font-semibold flex items-center justify-center gap-2 hover:bg-[#ebb66f] transition-colors disabled:opacity-60 cursor-pointer"
          >
            <Lock className="w-3.5 h-3.5" />
            {loading ? 'Bekleniyor...' : mode === 'login' ? 'Devam Et' : 'Kayıt Ol'}
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </form>
      </div>
    </div>
  );
};
