import { useRef, useState } from 'react';
import { notify } from '../src/components/ui/AppToast';
import { Button, Copy } from '../src/components/ui/ui';
import { authMessage, logout, refreshVerification, sendVerification } from '../src/features/auth/actions';
import { AuthFrame } from '../src/features/auth/AuthFrame';
import { useSession } from '../src/features/auth/session';
import { colors } from '../src/theme/tokens';

export default function VerifyEmail() {
  const { user } = useSession();
  const running = useRef(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function run(action: () => Promise<void>) {
    if (running.current) return;
    running.current = true;
    setBusy(true);
    setError('');
    try { await action(); }
    catch (failure) { setError(authMessage(failure)); }
    finally { running.current = false; setBusy(false); }
  }

  return (
    <AuthFrame title="Verifikasi email" subtitle="Buka tautan dari Firebase untuk melanjutkan ke DailySpend.">
      <Copy selectable>{user?.email}</Copy>
      {error ? <Copy accessibilityLiveRegion="polite" style={{ color: colors.dangerInk }}>{error}</Copy> : null}
      <Button label="Saya sudah verifikasi" busy={busy} onPress={() => run(async () => {
        if (!await refreshVerification()) setError('Email belum terverifikasi. Buka tautan terlebih dahulu.');
      })} />
      <Button label="Kirim email verifikasi" secondary busy={busy} onPress={() => run(async () => {
        await sendVerification();
        notify('info', 'Email verifikasi dikirim', 'Periksa kotak masuk atau folder spam.');
      })} />
      <Button label="Keluar" secondary busy={busy} onPress={() => run(logout)} />
    </AuthFrame>
  );
}
