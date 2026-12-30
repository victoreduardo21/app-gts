import React, { useEffect, useState } from 'react';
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
import { router } from 'expo-router';
import Svg, { Circle, G, Line, Path } from 'react-native-svg';
import * as LocalAuthentication from 'expo-local-authentication';
import * as SecureStore from 'expo-secure-store';

const COLORS = {
  bg: '#23272E',        // Fundo #23272E
  card: '#2E333B',      // Cartão #2E333B
  line: '#3E4652',      // Linhas / Bordas
  ink: '#EEF4FF',       // Texto claro
  muted: '#A5B2C6',     // Texto secundário
  faint: '#6E7B8E',     // Texto sutil
  cyan: '#B9D2E8',      // Destaque #B9D2E8
  blueBtn: '#8FB6D9',   // Primária #8FB6D9
};

const TOKEN_KEY = 'gts_cliente_token';
const CLIENTE_KEY = 'gts_cliente_dados';
const BIOMETRIA_KEY = 'gts_cliente_biometria';

function getApiUrl() {
  const raw = process.env.EXPO_PUBLIC_API_URL || 'http://192.168.15.69:5001';
  return raw.trim().replace(/\/+$/, '');
}

function CircuitBackground() {
  const traceColor = '#8FB6D9';
  const nodeColor = '#B9D2E8';

  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      <Svg width="100%" height="100%" viewBox="0 0 390 844" preserveAspectRatio="xMidYMid slice">
        <G opacity={0.11} stroke={traceColor} strokeWidth={1.25} fill="none">
          {/* Trilhas superiores */}
          <Path d="M -10 88 H 84 L 116 120 H 196" />
          <Path d="M 410 64 H 316 L 284 96 V 168" />
          <Path d="M 152 -8 V 56 L 176 80 H 254" />

          {/* Trilhas laterais */}
          <Path d="M -10 340 H 54 L 78 364 V 448" />
          <Path d="M 410 392 H 338 L 310 420 V 512" />

          {/* Trilhas inferiores */}
          <Path d="M 44 854 V 732 L 76 700 H 168" />
          <Path d="M 332 854 V 756 L 296 720 H 222" />
          <Path d="M -10 640 H 92 L 122 670" />
        </G>

        {/* Pontinhos / nós discretos */}
        <G opacity={0.18} fill={nodeColor}>
          <Circle cx={84} cy={88} r={3} />
          <Circle cx={196} cy={120} r={2.5} />
          <Circle cx={284} cy={96} r={3} />
          <Circle cx={254} cy={80} r={2.5} />
          <Circle cx={54} cy={340} r={2.5} />
          <Circle cx={338} cy={392} r={2.5} />
          <Circle cx={76} cy={700} r={3} />
          <Circle cx={296} cy={720} r={3} />
          <Circle cx={122} cy={670} r={2.5} />
        </G>

        {/* Micro-grade de pontos bem sutil */}
        <G opacity={0.07} fill={nodeColor}>
          {[140, 260, 380, 500, 620].map((y) =>
            [48, 122, 196, 270, 344].map((x) => (
              <Line
                key={`${x}-${y}`}
                x1={x}
                y1={y}
                x2={x + 1.5}
                y2={y}
                stroke={nodeColor}
                strokeWidth={1.5}
              />
            ))
          )}
        </G>
      </Svg>
    </View>
  );
}

export default function LoginScreen() {
  const [email, setEmail] = useState('');
  const [senha, setSenha] = useState('');
  const [mostrarSenha, setMostrarSenha] = useState(false);
  const [loading, setLoading] = useState(false);
  const [biometriaPronta, setBiometriaPronta] = useState(false);

  useEffect(() => {
    (async () => {
      try {
        const [temHardware, temCadastro, ativada, tokenSalvo] = await Promise.all([
          LocalAuthentication.hasHardwareAsync(),
          LocalAuthentication.isEnrolledAsync(),
          SecureStore.getItemAsync(BIOMETRIA_KEY),
          SecureStore.getItemAsync(TOKEN_KEY),
        ]);
        setBiometriaPronta(Boolean(temHardware && temCadastro && ativada === '1' && tokenSalvo));
      } catch {
        setBiometriaPronta(false);
      }
    })();
  }, []);

  const handleEntrar = async () => {
    const emailLimpo = email.trim();
    if (!emailLimpo || !senha.trim()) {
      Alert.alert('Campos obrigatórios', 'Preencha o teu e-mail e a tua senha para entrar.');
      return;
    }

    const endpoint = `${getApiUrl()}/api/app/v1/auth/login`;
    setLoading(true);

    try {
      if (__DEV__) {
        console.log('[LOGIN APP] Enviando para:', endpoint);
      }

      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: emailLimpo.toLowerCase(),
          identificador: emailLimpo,
          senha,
        }),
      });

      const dados = await res.json().catch(() => ({}));

      if (res.status === 428 || dados.codigo === 'PRIMEIRO_ACESSO_SEM_SENHA') {
        Alert.alert(
          'Primeiro acesso',
          dados.erro || 'Defina sua senha em "Esqueci a minha senha" para entrar.',
          [
            { text: 'Cancelar', style: 'cancel' },
            {
              text: 'Definir senha',
              onPress: () =>
                router.push({
                  pathname: '/recuperar-senha' as never,
                  params: { email: dados.email || emailLimpo },
                }),
            },
          ]
        );
        return;
      }

      if (!res.ok || !dados.token) {
        Alert.alert('Acesso negado', dados.erro || 'E-mail ou senha inválidos.');
        return;
      }

      await SecureStore.setItemAsync(TOKEN_KEY, dados.token);
      await SecureStore.setItemAsync(CLIENTE_KEY, JSON.stringify(dados.cliente || {}));
      await SecureStore.setItemAsync(BIOMETRIA_KEY, '1');
      setBiometriaPronta(true);

      router.replace('/projetos' as never);
    } catch {
      Alert.alert(
        'Sem conexão',
        `Não foi possível conectar com ${endpoint}. Confira se o backend app está rodando.`
      );
    } finally {
      setLoading(false);
    }
  };

  const handleBiometria = async () => {
    try {
      const [temHardware, temCadastro, tokenSalvo] = await Promise.all([
        LocalAuthentication.hasHardwareAsync(),
        LocalAuthentication.isEnrolledAsync(),
        SecureStore.getItemAsync(TOKEN_KEY),
      ]);

      if (!temHardware || !temCadastro) {
        Alert.alert(
          'Biometria indisponível',
          'Este aparelho não possui biometria (digital ou rosto) configurada.'
        );
        return;
      }

      if (!tokenSalvo) {
        Alert.alert(
          'Biometria',
          'Faça o primeiro login com e-mail e senha para ativar o acesso biométrico.'
        );
        return;
      }

      const resultado = await LocalAuthentication.authenticateAsync({
        promptMessage: 'Entrar no GTS Cliente',
        fallbackLabel: 'Usar senha',
        cancelLabel: 'Cancelar',
      });

      if (resultado.success) {
        router.replace('/projetos' as never);
      }
    } catch {
      Alert.alert('Erro na biometria', 'Não foi possível validar sua biometria.');
    }
  };

  const handleEsqueciSenha = () => {
    router.push('/recuperar-senha' as never);
  };

  const handleCriarConta = () => {
    router.push('/cadastro' as never);
  };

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
          <Text style={styles.title}>O teu projeto na palma da tua mão.</Text>

          <Text style={styles.label}>E-mail</Text>
          <View style={styles.inputBox}>
            <Ionicons name="mail-outline" size={18} color={COLORS.faint} />
            <TextInput
              style={styles.input}
              value={email}
              onChangeText={setEmail}
              keyboardType="email-address"
              autoCapitalize="none"
              autoCorrect={false}
              placeholder="cliente@empresa.com.br"
              placeholderTextColor={COLORS.faint}
            />
          </View>

          <Text style={styles.label}>Senha</Text>
          <View style={styles.inputBox}>
            <Ionicons name="lock-closed-outline" size={18} color={COLORS.faint} />
            <TextInput
              style={styles.input}
              value={senha}
              onChangeText={setSenha}
              secureTextEntry={!mostrarSenha}
              autoCapitalize="none"
              placeholder="••••••••"
              placeholderTextColor={COLORS.faint}
            />
            <TouchableOpacity
              onPress={() => setMostrarSenha((prev) => !prev)}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            >
              <Ionicons
                name={mostrarSenha ? 'eye-off-outline' : 'eye-outline'}
                size={19}
                color={COLORS.muted}
              />
            </TouchableOpacity>
          </View>

          <View style={styles.row}>
            <Text style={styles.hint}>Acesso enviado pela GTS</Text>
            <TouchableOpacity onPress={handleEsqueciSenha}>
              <Text style={styles.forgot}>Esqueci a minha senha</Text>
            </TouchableOpacity>
          </View>

          <TouchableOpacity
            style={[styles.primaryBtn, loading && styles.btnDisabled]}
            onPress={handleEntrar}
            disabled={loading}
            activeOpacity={0.85}
          >
            <Text style={styles.primaryBtnText}>{loading ? 'A entrar...' : 'Entrar'}</Text>
            <Ionicons name="arrow-forward" size={18} color="#1E242C" />
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.secondaryBtn, !biometriaPronta && { opacity: 0.8 }]}
            onPress={handleBiometria}
            activeOpacity={0.85}
          >
            <Ionicons name="finger-print-outline" size={20} color={COLORS.ink} />
            <Text style={styles.secondaryBtnText}>Entrar com biometria</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.registerLink}
            onPress={handleCriarConta}
            activeOpacity={0.8}
          >
            <Text style={styles.registerText}>Criar sua conta</Text>
          </TouchableOpacity>

          <Text style={styles.footer}>{'GTS Global Tech Software\nPortal do Cliente'}</Text>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  safe: { flex: 1, backgroundColor: COLORS.bg },
  scroll: { flexGrow: 1, justifyContent: 'center', padding: 20, paddingBottom: 36 },
  title: {
    color: COLORS.ink,
    fontSize: 28,
    fontWeight: '800',
    lineHeight: 35,
    marginBottom: 20,
    paddingHorizontal: 2,
  },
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
  input: { flex: 1, color: COLORS.ink, fontSize: 15, paddingVertical: 14 },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginVertical: 16,
  },
  hint: { color: COLORS.muted, fontSize: 13 },
  forgot: { color: COLORS.cyan, fontWeight: '700', fontSize: 13 },
  primaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: COLORS.blueBtn,
    paddingVertical: 15,
    borderRadius: 16,
  },
  btnDisabled: { opacity: 0.7 },
  primaryBtnText: { color: '#1E242C', fontWeight: '800', fontSize: 15 },
  secondaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: COLORS.card,
    borderWidth: 1,
    borderColor: COLORS.line,
    paddingVertical: 15,
    borderRadius: 16,
    marginTop: 12,
  },
  secondaryBtnText: { color: COLORS.ink, fontWeight: '800', fontSize: 15 },
  registerLink: {
    alignItems: 'center',
    paddingVertical: 14,
    marginTop: 6,
  },
  registerText: {
    color: COLORS.cyan,
    fontSize: 13.5,
    fontWeight: '700',
  },
  footer: {
    textAlign: 'center',
    color: COLORS.faint,
    fontSize: 12,
    marginTop: 18,
    lineHeight: 18,
  },
});