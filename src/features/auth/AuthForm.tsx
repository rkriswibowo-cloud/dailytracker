import { Link } from 'expo-router';
import Eye from 'lucide-react-native/icons/eye';
import EyeOff from 'lucide-react-native/icons/eye-off';
import { useRef, useState } from 'react';
import { Pressable, StyleSheet, TextInput, View, type TextInputInstance } from 'react-native';
import { notify } from '../../components/ui/AppToast';
import { Button, Copy } from '../../components/ui/ui';
import { auth } from '../../services/firebase-auth';
import { colors, font, radius, spacing } from '../../theme/tokens';
import { authMessage, login, register, resetPassword } from './actions';
import { AuthFrame } from './AuthFrame';

type Mode = 'login' | 'register' | 'reset';

const fields = {
  login: { title: 'Selamat datang', subtitle: 'Masuk untuk mengelola pengeluaran Anda.', action: 'Masuk' },
  register: { title: 'Buat akun', subtitle: 'Gunakan email yang bisa Anda buka untuk verifikasi.', action: 'Daftar' },
  reset: { title: 'Atur ulang kata sandi', subtitle: 'Masukkan email yang Anda gunakan untuk mendaftar.', action: 'Kirim tautan' },
};

export function AuthForm({ mode }: { mode: Mode }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [visible, setVisible] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const inFlight = useRef(false);
  const passwordField = useRef<TextInputInstance>(null);
  const details = fields[mode];

  async function submit() {
    if (inFlight.current) return;
    if (!auth) { setError('Konfigurasi Firebase belum tersedia.'); return; }
    const address = email.trim();
    if (!/^\S+@\S+\.\S+$/.test(address)) { setError('Masukkan alamat email yang valid.'); return; }
    if (mode !== 'reset' && (!password || (mode === 'register' && password.length < 6))) {
      setError(mode === 'register' ? 'Kata sandi minimal 6 karakter.' : 'Masukkan kata sandi Anda.');
      return;
    }
    inFlight.current = true;
    setBusy(true);
    setError('');
    try {
      if (mode === 'register') await register(address, password);
      if (mode === 'login') await login(address, password);
      if (mode === 'reset') {
        await resetPassword(address);
        notify('info', 'Periksa kotak masuk untuk tautan pengaturan ulang.');
      }
    } catch (failure) {
      setError(authMessage(failure));
    } finally {
      inFlight.current = false;
      setBusy(false);
    }
  }

  return (
    <AuthFrame title={details.title} subtitle={details.subtitle}>
      <Copy style={styles.label}>Email</Copy>
      <TextInput accessibilityLabel="Email" autoCapitalize="none" autoCorrect={false} autoComplete="email"
        editable={!busy} keyboardType="email-address" value={email} onChangeText={setEmail}
        placeholder="nama@email.com" placeholderTextColor={colors.muted}
        returnKeyType={mode === 'reset' ? 'done' : 'next'} style={styles.input}
        onSubmitEditing={() => mode === 'reset' ? void submit() : passwordField.current?.focus()} />
      {mode !== 'reset' && <>
        <Copy style={styles.label}>Kata sandi</Copy>
        <View style={styles.passwordRow}>
          <TextInput ref={passwordField} accessibilityLabel="Kata sandi" autoCapitalize="none"
            autoCorrect={false} autoComplete={mode === 'register' ? 'new-password' : 'current-password'}
            editable={!busy} placeholder="Kata sandi" placeholderTextColor={colors.muted}
            secureTextEntry={!visible} value={password} onChangeText={setPassword} onSubmitEditing={submit}
            style={styles.passwordInput} />
          <Pressable style={styles.reveal} accessibilityRole="button" onPress={() => setVisible(!visible)}
            accessibilityLabel={visible ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi'}>
            {visible ? <EyeOff size={20} color={colors.muted} /> : <Eye size={20} color={colors.muted} />}
          </Pressable>
        </View>
      </>}
      {error ? <Copy accessibilityLiveRegion="polite" style={{ color: colors.dangerInk }}>{error}</Copy> : null}
      <Button label={details.action} busy={busy} onPress={submit} />
      {mode === 'login' && <Link href="/forgot-password" style={styles.link}>Lupa kata sandi?</Link>}
      <Link href={mode === 'login' ? '/register' : '/login'} style={styles.link}>
        {mode === 'login' ? 'Buat akun baru' : 'Kembali ke halaman masuk'}
      </Link>
    </AuthFrame>
  );
}

const styles = StyleSheet.create({
  label: { fontFamily: font.semibold },
  input: { minHeight: 52, borderWidth: 1, borderColor: colors.border, borderRadius: radius.sm,
    paddingHorizontal: spacing.md, color: colors.ink, fontFamily: font.regular, fontSize: 15 },
  passwordRow: { flexDirection: 'row', borderWidth: 1, borderColor: colors.border,
    borderRadius: radius.sm, alignItems: 'center' },
  passwordInput: { minHeight: 52, flex: 1, paddingHorizontal: spacing.md, color: colors.ink,
    fontFamily: font.regular, fontSize: 15 },
  reveal: { width: 48, height: 48, alignItems: 'center', justifyContent: 'center' },
  link: { color: colors.primary, fontFamily: font.bold, textAlign: 'center', paddingVertical: spacing.md },
});
