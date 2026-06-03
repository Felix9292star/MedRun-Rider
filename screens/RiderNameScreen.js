import React, { useState } from 'react';
import {
  View, Text, TextInput, StyleSheet, TouchableOpacity,
  KeyboardAvoidingView, Platform, ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { doc, setDoc, serverTimestamp } from 'firebase/firestore';
import { db } from '../firebase';
import { RC } from '../theme';

export default function RiderNameScreen({ route }) {
  const { phone, uid } = route.params;
  const [first,   setFirst]   = useState('');
  const [last,    setLast]    = useState('');
  const [focused, setFocused] = useState(null);
  const [loading, setLoading] = useState(false);

  const valid = first.trim().length >= 2 && last.trim().length >= 2;

  const handleSave = async () => {
    if (!valid) return;
    setLoading(true);
    const normalized = phone.replace(/\s/g, '');
    await setDoc(doc(db, 'riders', normalized), {
      uid,
      phone:       normalized,
      firstName:   first.trim(),
      lastName:    last.trim(),
      isActive:    true,
      pushToken:   null,
      updatedAt:   serverTimestamp(),
      createdAt:   serverTimestamp(),
    }, { merge: true });
    // AuthContext onAuthStateChanged will re-fire and set rider profile
  };

  const input = (f) => [s.input, focused === f && s.inputFocused];

  return (
    <SafeAreaView style={s.safe} edges={['top','bottom']}>
      <KeyboardAvoidingView style={{ flex:1 }} behavior={Platform.OS==='ios'?'padding':'height'}>
        <View style={s.container}>
          <View style={s.logoArea}>
            <LinearGradient colors={['#FF6B35','#FF9A5C']} style={s.icon}>
              <Ionicons name="person" size={28} color="#fff" />
            </LinearGradient>
            <Text style={s.title}>What's your name?</Text>
            <Text style={s.sub}>So pharmacies and customers know who is delivering.</Text>
          </View>

          <View style={s.form}>
            <View style={s.field}>
              <Text style={s.label}>First name</Text>
              <TextInput
                style={input('first')}
                value={first} onChangeText={setFirst}
                onFocus={() => setFocused('first')} onBlur={() => setFocused(null)}
                placeholder="e.g. Kofi" placeholderTextColor={RC.textMuted}
                autoCapitalize="words" autoFocus
              />
            </View>
            <View style={s.field}>
              <Text style={s.label}>Last name</Text>
              <TextInput
                style={input('last')}
                value={last} onChangeText={setLast}
                onFocus={() => setFocused('last')} onBlur={() => setFocused(null)}
                placeholder="e.g. Mensah" placeholderTextColor={RC.textMuted}
                autoCapitalize="words" returnKeyType="done" onSubmitEditing={handleSave}
              />
            </View>
          </View>

          <TouchableOpacity
            style={[s.btn, (!valid || loading) && s.btnDisabled]}
            onPress={handleSave}
            disabled={!valid || loading}
            activeOpacity={0.85}
          >
            <LinearGradient colors={['#FF6B35','#FF9A5C']} style={s.btnGrad} start={{x:0,y:0}} end={{x:1,y:0}}>
              {loading ? <ActivityIndicator color="#fff" /> : <Text style={s.btnText}>Continue</Text>}
            </LinearGradient>
          </TouchableOpacity>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  safe: { flex:1, backgroundColor: RC.bg },
  container: { flex:1, paddingHorizontal:24, justifyContent:'center', gap:32 },
  logoArea: { alignItems:'center', gap:12 },
  icon: { width:68, height:68, borderRadius:20, alignItems:'center', justifyContent:'center' },
  title: { fontSize:26, fontWeight:'800', color:RC.text, letterSpacing:-0.4, textAlign:'center' },
  sub: { fontSize:14, color:RC.textSub, textAlign:'center', lineHeight:20 },
  form: { gap:16 },
  field: { gap:7 },
  label: { fontSize:13, fontWeight:'600', color:RC.textSub },
  input: { height:52, backgroundColor:RC.bgInput, borderRadius:12, borderWidth:1.5, borderColor:RC.border, paddingHorizontal:16, fontSize:15, color:RC.text },
  inputFocused: { borderColor:RC.accent },
  btn: { borderRadius:12, overflow:'hidden' },
  btnDisabled: { opacity:0.45 },
  btnGrad: { height:52, alignItems:'center', justifyContent:'center' },
  btnText: { fontSize:16, fontWeight:'700', color:'#fff' },
});
