import { router } from 'expo-router';
import AtSign from 'lucide-react-native/icons/at-sign';
import Eye from 'lucide-react-native/icons/eye';
import EyeOff from 'lucide-react-native/icons/eye-off';
import Lock from 'lucide-react-native/icons/lock';
import { useRef, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, TextInput, View, type TextInputInstance } from 'react-native';
import { notify } from '../../components/ui/AppToast';
import { Copy } from '../../components/ui/ui';
import { auth } from '../../services/firebase-auth';
import { usePreferences } from '../../stores/preferences';
import { colors, font, spacing } from '../../theme/tokens';
import { authMessage, login, register, resetPassword } from './actions';
import { AuthFrame } from './AuthFrame';
import { markRecentAuth } from './biometrics';
import { saveQuickLogin } from './quick-login';

type Mode = 'login' | 'register' | 'reset';

const fields = {
  login: { title: 'Selamat datang kembali', subtitle: 'Masuk ke akun DailySpend Anda.', action: 'Masuk' },
  register: { title: 'Buat Akun', subtitle: 'Gunakan email aktif untuk pendaftaran akun Anda.', action: 'Daftar' },
  reset: { title: 'Lupa Sandi', subtitle: 'Masukkan email yang terdaftar untuk mengatur ulang.', action: 'Kirim' },
};

export function AuthForm({ mode, onBack }: { mode: Mode; onBack?: () => void }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [visible, setVisible] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const inFlight = useRef(false);
  const passwordField = useRef<TextInputInstance>(null);
  const dark = usePreferences((s) => s.theme === 'dark');
  const details = fields[mode];

  const inputBg = dark ? '#1E293B' : '#F3F4F6';
  const inputText = dark ? '#F8FAFC' : '#0F172A';
  const mutedIcon = dark ? '#94A3B8' : '#64748B';
  const linkColor = dark ? '#60A5FA' : colors.primary;
  const secondaryBg = dark ? '#1E293B' : '#F8FAFC';
  const secondaryBorder = dark ? '#334155' : '#E2E8F0';
  const secondaryText = dark ? '#E2E8F0' : '#0F172A';
  const primaryBg = dark ? colors.primary : '#10457A';

  async function submit() {
    if (inFlight.current) return;
    if (!auth) {
      setError('Konfigurasi Firebase belum tersedia.');
      return;
    }
    const address = email.trim();
    if (!/^\S+@\S+\.\S+$/.test(address)) {
      setError('Masukkan alamat email yang valid.');
      return;
    }
    if (mode !== 'reset' && (!password || (mode === 'register' && password.length < 6))) {
      setError(mode === 'register' ? 'Kata sandi minimal 6 karakter.' : 'Masukkan kata sandi Anda.');
      return;
    }
    inFlight.current = true;
    setBusy(true);
    setError('');
    try {
      if (mode === 'register') await register(address, password);
      if (mode === 'login') {
        await login(address, password);
        markRecentAuth();
        await saveQuickLogin(address, password);
      }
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

  function handleSecondaryPress() {
    if (busy) return;
    if (mode === 'login') {
      router.push('/register');
      return;
    }
    if (onBack) {
      onBack();
      return;
    }
    router.push('/login');
  }

  return (
    <AuthFrame title={details.title} subtitle={details.subtitle} onBack={onBack}>
      <View style={[styles.inputPill, { backgroundColor: inputBg }]}>
        <AtSign size={18} color={mutedIcon} />
        <TextInput
          accessibilityLabel="Email"
          autoCapitalize="none"
          autoCorrect={false}
          autoComplete="email"
          editable={!busy}
          keyboardType="email-address"
          value={email}
          onChangeText={setEmail}
          placeholder="nama@email.com"
          placeholderTextColor={mutedIcon}
          returnKeyType={mode === 'reset' ? 'done' : 'next'}
          style={[styles.inputField, { color: inputText }]}
          onSubmitEditing={() => (mode === 'reset' ? void submit() : passwordField.current?.focus())}
        />
      </View>

      {mode !== 'reset' && (
        <View style={[styles.inputPill, { backgroundColor: inputBg }]}>
          <Lock size={18} color={mutedIcon} />
          <TextInput
            ref={passwordField}
            accessibilityLabel="Kata sandi"
            autoCapitalize="none"
            autoCorrect={false}
            autoComplete={mode === 'register' ? 'new-password' : 'current-password'}
            editable={!busy}
            placeholder="Kata sandi"
            placeholderTextColor={mutedIcon}
            secureTextEntry={!visible}
            value={password}
            onChangeText={setPassword}
            onSubmitEditing={submit}
            style={[styles.inputField, { color: inputText }]}
          />
          <Pressable
            style={styles.reveal}
            accessibilityRole="button"
            onPress={() => setVisible(!visible)}
            accessibilityLabel={visible ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi'}
          >
            {visible ? <EyeOff size={18} color={mutedIcon} /> : <Eye size={18} color={mutedIcon} />}
          </Pressable>
        </View>
      )}

      {mode === 'login' && (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Lupa kata sandi?"
          onPress={() => router.push('/forgot-password')}
          style={styles.forgotWrap}
        >
          <Copy style={[styles.forgotText, { color: linkColor }]}>Lupa kata sandi?</Copy>
        </Pressable>
      )}

      {error ? (
        <Copy accessibilityLiveRegion="polite" style={styles.errorText}>
          {error}
        </Copy>
      ) : null}

      <View style={styles.actionsRow}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={mode === 'login' ? 'Daftar' : 'Masuk'}
          disabled={busy}
          onPress={handleSecondaryPress}
          style={[
            styles.secondaryBtn,
            { backgroundColor: secondaryBg, borderColor: secondaryBorder },
          ]}
        >
          <Copy style={[styles.secondaryBtnText, { color: secondaryText }]}>
            {mode === 'login' ? 'Daftar' : 'Masuk'}
          </Copy>
        </Pressable>

        <Pressable
          accessibilityRole="button"
          accessibilityLabel={details.action}
          disabled={busy}
          onPress={() => void submit()}
          style={[styles.primaryBtn, { backgroundColor: primaryBg }]}
        >
          {busy ? (
            <ActivityIndicator color={colors.white} />
          ) : (
            <Copy style={styles.primaryBtnText}>{details.action}</Copy>
          )}
        </Pressable>
      </View>
    </AuthFrame>
  );
}

const styles = StyleSheet.create({
  inputPill: {
    minHeight: 54,
    borderRadius: 27,
    paddingLeft: 18,
    paddingRight: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  inputField: {
    flex: 1,
    minHeight: 52,
    fontFamily: font.regular,
    fontSize: 15,
  },
  reveal: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  forgotWrap: {
    alignSelf: 'flex-end',
    paddingVertical: 2,
    paddingHorizontal: 4,
  },
  forgotText: {
    fontSize: 13,
    fontFamily: font.semibold,
  },
  errorText: {
    color: colors.dangerInk,
    textAlign: 'center',
    fontSize: 13,
  },
  actionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    marginTop: spacing.xs,
  },
  secondaryBtn: {
    flex: 1,
    height: 54,
    borderRadius: 27,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  secondaryBtnText: {
    fontFamily: font.bold,
    fontSize: 15,
  },
  primaryBtn: {
    flex: 1,
    height: 54,
    borderRadius: 27,
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 4,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.16,
    shadowRadius: 8,
  },
  primaryBtnText: {
    color: colors.white,
    fontFamily: font.bold,
    fontSize: 15,
  },
});
