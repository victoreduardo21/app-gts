import React, { useState } from 'react';
import {
  Alert,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import Svg, { Circle, Defs, G, Path, Pattern, Rect } from 'react-native-svg';

const COLORS = {
  bg: '#23272E',
  card: '#2E333B',
  line: '#4A515C',
  ink: '#F4F7FA',
  muted: '#A9B4C0',
  faint: '#7C8794',
  cyan: '#B9D2E8',
  blueBtn: '#8FB6D9',
  green: '#5FCF9E',
};

type Step = 'email' | 'codigo' | 'senha';

function getApiUrl() {
  const raw = process.env.EXPO_PUBLIC_API_URL || 'http://192.168.15.69:5001';
  return raw.trim().replace(/\/+$/, '');
}

function CircuitBackground() {
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      <Svg width="100%" height="100%" viewBox="0 0 390 844" preserveAspectRatio="xMidYMid slice">
        <Defs>
          <Pattern id="dotGridRecuperar" width="26" height="26" patternUnits="userSpaceOnUse">
            <Circle cx="1" cy="1" r="1" fill="#333942" />
          </Pattern>
        </Defs>
        <Rect width="390" height="844" fill="url(#dotGridRecuperar)" />
        <G strokeWidth={1.3} fill="none">
          <Path d="M -10 140 H 88 L 122 174 H 400" stroke="#8FB6D9" strokeOpacity={0.2} />
          <Path d="M 400 360 H 314 L 282 392 V 520" stroke="#B9D2E8" strokeOpacity={0.18} />
          <Path d="M 52 854 V 720 L 90 682 H 196" stroke="#8FB6D9" strokeOpacity={0.2} />
        </G>
        <G opacity={0.32}>
          <Circle cx={88} cy={140} r={3} fill="#8FB6D9" />
          <Circle cx={314} cy={360} r={3} fill="#B9D2E8" />
          <Circle cx={90} cy={682} r={3} fill="#8FB6D9" />
        </G>
      </Svg>
    </View>
  );
}

export default function RecuperarSenhaScreen() {
  const params = useLocalSearchParams<{ email?: string }>();
  const [step, setStep] = useState<Step>('email');
  const [email, setEmail] = useState(typeof params.email === 'string' ? params.email : '');
  const [codigo, setCodigo] = useState('');
  const [resetToken, setResetToken] = useState<string | null>(null);
  const [novaSenha, setNovaSenha] = useState('');
  const [confirmarSenha, setConfirmarSenha] = useState('');
  const [mostrarSenha, setMostrarSenha] = useState(false);
  const [loading, setLoading] = useState(false);

  const handleEnviarCodigo = async () => {
    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail || !cleanEmail.includes('@')) {
      Alert.alert('E-mail inválido', 'Digite o e-mail cadastrado na GTS.');
      return;
    }

    const endpoint = `${getApiUrl()}/api/app/v1/auth/recuperar-senha/solicitar`;
    setLoading(true);
    try {
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: cleanEmail }),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        Alert.alert(
          res.status === 404 ? 'E-mail não encontrado' : 'Erro ao enviar código',
          data.erro || 'Não foi possível solicitar o código.'
        );
        return;
      }

      setStep('codigo');
      setCodigo('');
      setResetToken(null);
      Alert.alert('Código enviado', `Enviamos um código de verificação para ${cleanEmail}.`);
    } catch {
      Alert.alert(
        'Sem conexão',
        `Não foi possível falar com ${endpoint}. Confira se o backend app está rodando.`
      );
    } finally {
      setLoading(false);
    }
  };

  const handleValidarCodigo = async () => {
    const cleanEmail = email.trim().toLowerCase();
    const cleanCode = codigo.trim();

    if (cleanCode.length !== 6) {
      Alert.alert('Código inválido', 'Digite os 6 dígitos enviados ao seu e-mail.');
      return;
    }

    const endpoint = `${getApiUrl()}/api/app/v1/auth/recuperar-senha/validar`;
    setLoading(true);
    try {
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: cleanEmail, codigo: cleanCode }),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.resetToken) {
        Alert.alert('Código incorreto', data.erro || 'Verifique o código e tente novamente.');
        return;
      }

      setResetToken(data.resetToken);
      setStep('senha');
      Alert.alert('Código validado', 'Agora você já pode definir sua nova senha.');
    } catch {
      Alert.alert(
        'Sem conexão',
        `Não foi possível falar com ${endpoint}. Confira se o backend app está rodando.`
      );
    } finally {
      setLoading(false);
    }
  };

  const handleRedefinir = async () => {
    if (step !== 'senha' || !resetToken) {
      Alert.alert('Validação pendente', 'Valide o código antes de alterar a senha.');
      return;
    }
    if (novaSenha.length < 6) {
      Alert.alert('Senha curta', 'Use pelo menos 6 caracteres para sua nova senha.');
      return;
    }
    if (novaSenha !== confirmarSenha) {
      Alert.alert('Senhas diferentes', 'A confirmação precisa ser igual à nova senha.');
      return;
    }

    const endpoint = `${getApiUrl()}/api/app/v1/auth/recuperar-senha/redefinir`;
    setLoading(true);
    try {
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: email.trim().toLowerCase(),
          resetToken,
          novaSenha,
        }),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        Alert.alert('Erro ao salvar', data.erro || 'Não foi possível atualizar a senha.');
        return;
      }

      Alert.alert(
        'Senha atualizada',
        'Sua nova senha já pode ser usada para entrar no app.',
        [{ text: 'Voltar ao login', onPress: () => router.replace('/' as never) }]
      );
    } catch {
      Alert.alert(
        'Sem conexão',
        `Não foi possível falar com ${endpoint}. Confira se o backend app está rodando.`
      );
    } finally {
      setLoading(false);
    }
  };

  const handleVoltarParaEmail = () => {
    setStep('email');
    setCodigo('');
    setResetToken(null);
    setNovaSenha('');
    setConfirmarSenha('');
  };

  const subtitleText =
    step === 'email'
      ? 'Primeiro informe o e-mail cadastrado. Se ele existir no sistema, enviamos o código.'
      : step === 'codigo'
        ? 'Digite o código de 6 dígitos enviado ao seu e-mail.'
        : 'Código confirmado! Defina e confirme sua nova senha de acesso.';

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
      <StatusBar barStyle="light-content" backgroundColor={COLORS.bg} />
      <CircuitBackground />

      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          contentContainerStyle={styles.scroll}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.topRow}>
            <TouchableOpacity style={styles.backBtn} onPress={() => router.back()}>
              <Ionicons name="chevron-back" size={20} color={COLORS.ink} />
            </TouchableOpacity>
            <Text style={styles.topTag}>RECUPERAR ACESSO</Text>
          </View>

          <View style={styles.stepper}>
            <View style={[styles.stepPill, styles.stepPillActive]}>
              <Text style={styles.stepPillTextActive}>1. E-mail</Text>
            </View>
            <View style={[styles.stepPill, step !== 'email' && styles.stepPillActive]}>
              <Text style={step !== 'email' ? styles.stepPillTextActive : styles.stepPillText}>
                2. Código
              </Text>
            </View>
            <View style={[styles.stepPill, step === 'senha' && styles.stepPillActive]}>
              <Text style={step === 'senha' ? styles.stepPillTextActive : styles.stepPillText}>
                3. Nova senha
              </Text>
            </View>
          </View>

          <Text style={styles.title}>Recuperar senha</Text>
          <Text style={styles.subtitle}>{subtitleText}</Text>

          {/* ETAPA 1: E-MAIL */}
          <Text style={styles.label}>E-mail cadastrado</Text>
          <View style={[styles.inputBox, step !== 'email' && styles.inputBoxLocked]}>
            <Ionicons name="mail-outline" size={18} color={COLORS.faint} />
            <TextInput
              style={styles.input}
              value={email}
              onChangeText={setEmail}
              editable={step === 'email'}
              keyboardType="email-address"
              autoCapitalize="none"
              autoCorrect={false}
              placeholder="cliente@empresa.com.br"
              placeholderTextColor={COLORS.faint}
            />
            {step !== 'email' && (
              <Ionicons name="checkmark-circle" size={19} color={COLORS.green} />
            )}
          </View>

          {/* ETAPA 2: CÓDIGO */}
          {(step === 'codigo' || step === 'senha') && (
            <>
              <Text style={styles.label}>Código de verificação</Text>
              <View style={[styles.inputBox, step === 'senha' && styles.inputBoxLocked]}>
                <Ionicons name="keypad-outline" size={18} color={COLORS.faint} />
                <TextInput
                  style={styles.input}
                  value={codigo}
                  onChangeText={setCodigo}
                  editable={step === 'codigo'}
                  keyboardType="number-pad"
                  maxLength={6}
                  placeholder="000000"
                  placeholderTextColor={COLORS.faint}
                />
                {step === 'senha' && (
                  <Ionicons name="checkmark-circle" size={19} color={COLORS.green} />
                )}
              </View>
            </>
          )}

          {/* ETAPA 3: NOVA SENHA */}
          {step === 'senha' && (
            <>
              <Text style={styles.label}>Nova senha</Text>
              <View style={styles.inputBox}>
                <Ionicons name="lock-closed-outline" size={18} color={COLORS.faint} />
                <TextInput
                  style={styles.input}
                  value={novaSenha}
                  onChangeText={setNovaSenha}
                  secureTextEntry={!mostrarSenha}
                  autoCapitalize="none"
                  placeholder="Mínimo 6 caracteres"
                  placeholderTextColor={COLORS.faint}
                />
                <TouchableOpacity onPress={() => setMostrarSenha((prev) => !prev)}>
                  <Ionicons
                    name={mostrarSenha ? 'eye-off-outline' : 'eye-outline'}
                    size={19}
                    color={COLORS.muted}
                  />
                </TouchableOpacity>
              </View>

              <Text style={styles.label}>Confirmar nova senha</Text>
              <View style={styles.inputBox}>
                <Ionicons name="shield-checkmark-outline" size={18} color={COLORS.faint} />
                <TextInput
                  style={styles.input}
                  value={confirmarSenha}
                  onChangeText={setConfirmarSenha}
                  secureTextEntry={!mostrarSenha}
                  autoCapitalize="none"
                  placeholder="Repita a nova senha"
                  placeholderTextColor={COLORS.faint}
                />
              </View>
            </>
          )}

          <TouchableOpacity
            style={[styles.primaryBtn, loading && styles.btnDisabled]}
            onPress={
              step === 'email'
                ? handleEnviarCodigo
                : step === 'codigo'
                  ? handleValidarCodigo
                  : handleRedefinir
            }
            disabled={loading}
            activeOpacity={0.85}
          >
            <Text style={styles.primaryBtnText}>
              {loading
                ? 'Validando...'
                : step === 'email'
                  ? 'Verificar e-mail e enviar código'
                  : step === 'codigo'
                    ? 'Validar código'
                    : 'Salvar nova senha'}
            </Text>
            <Ionicons name="arrow-forward" size={18} color="#1E242C" />
          </TouchableOpacity>

          {step === 'codigo' && (
            <TouchableOpacity style={styles.linkBtn} onPress={handleEnviarCodigo}>
              <Text style={styles.linkText}>Reenviar código</Text>
            </TouchableOpacity>
          )}

          {step !== 'email' && (
            <TouchableOpacity style={styles.linkBtn} onPress={handleVoltarParaEmail}>
              <Text style={styles.linkText}>Alterar e-mail</Text>
            </TouchableOpacity>
          )}

          <TouchableOpacity style={styles.linkBtn} onPress={() => router.replace('/' as never)}>
            <Text style={styles.linkText}>Voltar para o login</Text>
          </TouchableOpacity>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  safe: { flex: 1, backgroundColor: COLORS.bg },
  scroll: { flexGrow: 1, justifyContent: 'center', padding: 20, paddingBottom: 38 },
  topRow: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 14 },
  backBtn: {
    width: 42,
    height: 42,
    borderRadius: 14,
    backgroundColor: COLORS.card,
    borderWidth: 1,
    borderColor: COLORS.line,
    alignItems: 'center',
    justifyContent: 'center',
  },
  topTag: { color: COLORS.cyan, fontSize: 12, fontWeight: '800', letterSpacing: 1 },
  stepper: { flexDirection: 'row', gap: 8, marginBottom: 16 },
  stepPill: {
    flex: 1,
    paddingVertical: 7,
    borderRadius: 99,
    backgroundColor: COLORS.card,
    borderWidth: 1,
    borderColor: COLORS.line,
    alignItems: 'center',
  },
  stepPillActive: {
    backgroundColor: 'rgba(143, 182, 217, 0.2)',
    borderColor: COLORS.blueBtn,
  },
  stepPillText: { color: COLORS.faint, fontSize: 11.5, fontWeight: '700' },
  stepPillTextActive: { color: COLORS.cyan, fontSize: 11.5, fontWeight: '800' },
  title: { color: COLORS.ink, fontSize: 27, fontWeight: '800', lineHeight: 34 },
  subtitle: { color: COLORS.muted, fontSize: 13.5, lineHeight: 20, marginTop: 6, marginBottom: 10 },
  label: {
    color: COLORS.muted,
    fontSize: 12.5,
    fontWeight: '700',
    marginTop: 14,
    marginBottom: 8,
    marginLeft: 2,
  },
  inputBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: COLORS.card,
    borderWidth: 1,
    borderColor: COLORS.line,
    borderRadius: 15,
    paddingHorizontal: 14,
  },
  inputBoxLocked: { opacity: 0.78 },
  input: { flex: 1, color: COLORS.ink, fontSize: 15, paddingVertical: 14 },
  primaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: COLORS.blueBtn,
    paddingVertical: 15,
    borderRadius: 16,
    marginTop: 22,
  },
  btnDisabled: { opacity: 0.7 },
  primaryBtnText: { color: '#1E242C', fontWeight: '800', fontSize: 15 },
  linkBtn: { alignItems: 'center', paddingVertical: 11, marginTop: 2 },
  linkText: { color: COLORS.cyan, fontSize: 13.5, fontWeight: '700' },
});