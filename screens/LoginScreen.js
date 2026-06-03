import React, { useState, useRef, useEffect } from 'react';
import {
  View, Text, TextInput, StyleSheet, TouchableOpacity,
  KeyboardAvoidingView, Platform, ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { sendOTP, verifyOTP } from '../services/riderService';
import { RC } from '../theme';

const LEN = 6;

export default function LoginScreen() {
  const [step,    setStep]    = useState('phone');
  const [phone,   setPhone]   = useState('');
  const [digits,  setDigits]  = useState(Array(LEN).fill(''));
  const [loading, setLoading] = useState(false);
  const [sending, setSending] = useState(false);
  const [timer,   setTimer]   = useState(0);
  const [error,   setError]   = useState('');
  const refs = useRef([]);

  useEffect(() => {
    if (!timer) return;
    const t = setTimeout(() => setTimer(v => v - 1), 1000);
    return () => clearTimeout(t);
  }, [timer]);

  const handleSend = async () => {
    setSending(true); setError('');
    try {
      await sendOTP(`+233${phone.replace(/\s/g, '')}`);
      setStep('otp'); setTimer(30);
      setTimeout(() => refs.current[0]?.focus(), 100);
    } catch (e) { setError(e.message); }
    finally { setSending(false); }
  };

  const handleDigit = (text, i) => {
    const ch = text.replace(/\D/g, '').slice(-1);
    const next = [...digits]; next[i] = ch; setDigits(next); setError('');
    if (ch && i < LEN - 1) refs.current[i + 1]?.focus();
    if (next.every(v => v) && i === LEN - 1) handleVerify(next.join(''));
  };

  const handleKey = (e, i) => {
    if (e.nativeEvent.key === 'Backspace' && !digits[i] && i > 0) {
      refs.current[i - 1]?.focus();
      const next = [...digits]; next[i - 1] = ''; setDigits(next);
    }
  };

  const handleVerify = async (code = digits.join('')) => {
    if (code.length < LEN) return;
    setLoading(true); setError('');
    try { await verifyOTP(code); }
    catch { setError('Incorrect code. Please try again.'); setDigits(Array(LEN).fill('')); setLoading(false); refs.current[0]?.focus(); }
  };

  return (
    <View style={s.root}>
      <SafeAreaView style={{ flex: 1 }} edges={['top', 'bottom']}>
        <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
          <View style={s.container}>

            {/* Logo */}
            <View style={s.logoArea}>
              <LinearGradient colors={['#FF6B35', '#FF9A5C']} style={s.logoIcon} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}>
                <Ionicons name="bicycle" size={30} color="#fff" />
              </LinearGradient>
              <Text style={s.logoText}>MedRun</Text>
              <View style={s.riderpill}>
                <Ionicons name="radio-button-on" size={8} color={RC.accent} />
                <Text style={s.riderpillText}>Rider Portal</Text>
              </View>
            </View>

            {/* Card */}
            <View style={s.card}>
              {step === 'phone' ? (
                <>
                  <Text style={s.cardTitle}>Welcome back</Text>
                  <Text style={s.cardSub}>Sign in with your Ghana phone number.</Text>

                  <Text style={s.label}>Phone number</Text>
                  <View style={s.phoneRow}>
                    <Text style={s.prefix}>+233</Text>
                    <View style={s.sep} />
                    <TextInput
                      style={s.phoneInput}
                      value={phone}
                      onChangeText={setPhone}
                      placeholder="XX XXX XXXX"
                      placeholderTextColor={RC.textMuted}
                      keyboardType="phone-pad"
                      maxLength={12}
                      autoFocus
                    />
                  </View>

                  {error ? <Text style={s.error}>{error}</Text> : null}

                  <TouchableOpacity
                    style={[s.btn, (!phone || sending) && s.btnDisabled]}
                    onPress={handleSend}
                    disabled={!phone || sending}
                    activeOpacity={0.85}
                  >
                    <LinearGradient colors={['#FF6B35', '#FF9A5C']} style={s.btnGrad} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}>
                      {sending ? <ActivityIndicator color="#fff" /> : <Text style={s.btnText}>Send Code</Text>}
                    </LinearGradient>
                  </TouchableOpacity>
                </>
              ) : (
                <>
                  <Text style={s.cardTitle}>Enter code</Text>
                  <Text style={s.cardSub}>Sent to <Text style={{ color: RC.text }}>+233 {phone}</Text></Text>

                  <View style={s.otpRow}>
                    {digits.map((d, i) => (
                      <TextInput
                        key={i}
                        ref={r => refs.current[i] = r}
                        style={[s.cell, d && s.cellFilled, error && s.cellError]}
                        value={d}
                        onChangeText={t => handleDigit(t, i)}
                        onKeyPress={e => handleKey(e, i)}
                        maxLength={1}
                        keyboardType="number-pad"
                        selectTextOnFocus
                        caretHidden
                      />
                    ))}
                  </View>

                  {error ? <Text style={s.error}>{error}</Text> : null}

                  <View style={s.resendRow}>
                    <Text style={s.resendMuted}>Didn't receive it?  </Text>
                    {timer > 0
                      ? <Text style={s.resendTimer}>Resend in {timer}s</Text>
                      : <TouchableOpacity onPress={handleSend}><Text style={s.resendLink}>Resend</Text></TouchableOpacity>
                    }
                  </View>

                  <TouchableOpacity
                    style={[s.btn, (!digits.every(v => v) || loading) && s.btnDisabled]}
                    onPress={() => handleVerify()}
                    disabled={!digits.every(v => v) || loading}
                    activeOpacity={0.85}
                  >
                    <LinearGradient colors={['#FF6B35', '#FF9A5C']} style={s.btnGrad} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}>
                      {loading ? <ActivityIndicator color="#fff" /> : <Text style={s.btnText}>Verify & Sign In</Text>}
                    </LinearGradient>
                  </TouchableOpacity>

                  <TouchableOpacity style={s.changeNum} onPress={() => { setStep('phone'); setDigits(Array(LEN).fill('')); setError(''); }}>
                    <Text style={s.changeNumText}>Change number</Text>
                  </TouchableOpacity>
                </>
              )}
            </View>
          </View>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </View>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: RC.bg },
  container: { flex: 1, paddingHorizontal: 24, justifyContent: 'center', gap: 28 },

  logoArea: { alignItems: 'center', gap: 10 },
  logoIcon: { width: 72, height: 72, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  logoText: { fontSize: 30, fontWeight: '800', color: RC.text, letterSpacing: -0.8 },
  riderpill: { flexDirection: 'row', alignItems: 'center', gap: 5, backgroundColor: RC.accentLight, borderRadius: 99, paddingVertical: 5, paddingHorizontal: 12, borderWidth: 1, borderColor: RC.accentBorder },
  riderpillText: { fontSize: 12, fontWeight: '600', color: RC.accent },

  card: { backgroundColor: RC.bgCard, borderRadius: 20, padding: 22, borderWidth: 1, borderColor: RC.border, gap: 16 },
  cardTitle: { fontSize: 22, fontWeight: '800', color: RC.text, letterSpacing: -0.3 },
  cardSub: { fontSize: 14, color: RC.textSub, lineHeight: 20, marginTop: -8 },
  label: { fontSize: 13, fontWeight: '600', color: RC.textSub, marginBottom: -8 },

  phoneRow: { flexDirection: 'row', alignItems: 'center', backgroundColor: RC.bgInput, borderRadius: 12, borderWidth: 1, borderColor: RC.border, height: 52, overflow: 'hidden' },
  prefix: { fontSize: 15, fontWeight: '600', color: RC.text, paddingHorizontal: 14 },
  sep: { width: 1, height: 22, backgroundColor: RC.border },
  phoneInput: { flex: 1, fontSize: 15, color: RC.text, paddingHorizontal: 14, height: '100%' },

  otpRow: { flexDirection: 'row', justifyContent: 'space-between' },
  cell: { width: 44, height: 54, borderRadius: 12, borderWidth: 1.5, borderColor: RC.border, backgroundColor: RC.bgInput, fontSize: 22, fontWeight: '700', color: RC.text, textAlign: 'center' },
  cellFilled: { borderColor: RC.accent, backgroundColor: RC.accentLight, color: RC.accent },
  cellError: { borderColor: RC.error, backgroundColor: 'rgba(248,81,73,0.1)' },

  error: { fontSize: 13, color: RC.error },
  resendRow: { flexDirection: 'row', alignItems: 'center', marginTop: -4 },
  resendMuted: { fontSize: 13, color: RC.textSub },
  resendTimer: { fontSize: 13, fontWeight: '500', color: RC.textMuted },
  resendLink: { fontSize: 13, fontWeight: '700', color: RC.accent },

  btn: { borderRadius: 12, overflow: 'hidden' },
  btnDisabled: { opacity: 0.45 },
  btnGrad: { height: 52, alignItems: 'center', justifyContent: 'center' },
  btnText: { fontSize: 16, fontWeight: '700', color: '#fff' },

  changeNum: { alignItems: 'center', paddingTop: 4 },
  changeNumText: { fontSize: 13, color: RC.textSub },
});
