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
import { router } from 'expo-router';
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
};

function getApiUrl() {
  const raw = process.env.EXPO_PUBLIC_API_URL || 'http://localhost:5000';
  return raw.trim().replace(/\/+$/, '');
}

function formatTelefone(value: string) {
  const digits = value.replace(/\D/g, '').slice(0, 11);
  if (digits.length <= 2) return digits;
  if (digits.length <= 6) return `(${digits.slice(0, 2)}) ${digits.slice(2)}`;
  if (digits.length <= 10) {
    return `(${digits.slice(0, 2)}) ${digits.slice(2, 6)}-${digits.slice(6)}`;
  }
  return `(${digits.slice(0, 2)}) ${digits.slice(2, 7)}-${digits.slice(7)}`;
}

function formatCpf(value: string) {
  const digits = value.replace(/\D/g, '').slice(0, 11);
  if (digits.length <= 3) return digits;
  if (digits.length <= 6) return `${digits.slice(0, 3)}.${digits.slice(3)}`;
  if (digits.length <= 9) {
    return `${digits.slice(0, 3)}.${digits.slice(3, 6)}.${digits.slice(6)}`;
  }
  return `${digits.slice(0, 3)}.${digits.slice(3, 6)}.${digits.slice(6, 9)}-${digits.slice(9)}`;
}

function formatCnpj(value: string) {
  const digits = value.replace(/\D/g, '').slice(0, 14);
  if (digits.length <= 2) return digits;
  if (digits.length <= 5) return `${digits.slice(0, 2)}.${digits.slice(2)}`;
  if (digits.length <= 8) {
    return `${digits.slice(0, 2)}.${digits.slice(2, 5)}.${digits.slice(5)}`;
  }
  if (digits.length <= 12) {
    return `${digits.slice(0, 2)}.${digits.slice(2, 5)}.${digits.slice(5, 8)}/${digits.slice(8)}`;
  }
  return `${digits.slice(0, 2)}.${digits.slice(2, 5)}.${digits.slice(5, 8)}/${digits.slice(8, 12)}-${digits.slice(12)}`;
}

function CircuitBackground() {
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      <Svg width="100%" height="100%" viewBox="0 0 390 844" preserveAspectRatio="xMidYMid slice">
        <Defs>
          <Pattern id="dotGridCadastro" width="26" height="26" patternUnits="userSpaceOnUse">
            <Circle cx="1" cy="1" r="1" fill="#333942" />
          </Pattern>
        </Defs>
        <Rect width="390" height="844" fill="url(#dotGridCadastro)" />
        <G strokeWidth={1.3} fill="none">
          <Path d="M -10 120 H 92 L 128 156 H 400" stroke="#8FB6D9" strokeOpacity={0.2} />
          <Path d="M 400 320 H 312 L 278 354 V 490" stroke="#B9D2E8" strokeOpacity={0.18} />
          <Path d="M 52 854 V 718 L 90 680 H 196" stroke="#8FB6D9" strokeOpacity={0.2} />
        </G>
        <G opacity={0.32}>
          <Circle cx={92} cy={120} r={3} fill="#8FB6D9" />
          <Circle cx={312} cy={320} r={3} fill="#B9D2E8" />
          <Circle cx={90} cy={680} r={3} fill="#8FB6D9" />
        </G>
      </Svg>
    </View>
  );
}

export default function CadastroScreen() {
  // Dados do responsável (obrigatórios)
  const [nome, setNome] = useState('');
  const [telefone, setTelefone] = useState('');
  const [cpf, setCpf] = useState('');
  const [email, setEmail] = useState('');

  // Dados da empresa (opcionais)
  const [razaoSocial, setRazaoSocial] = useState('');
  const [cnpj, setCnpj] = useState('');

  // Acesso
  const [senha, setSenha] = useState('');
  const [confirmarSenha, setConfirmarSenha] = useState('');
  const [mostrarSenha, setMostrarSenha] = useState(false);
  const [loading, setLoading] = useState(false);

  const handleCadastrar = async () => {
    const telDigits = telefone.replace(/\D/g, '');
    const cpfDigits = cpf.replace(/\D/g, '');
    const cnpjDigits = cnpj.replace(/\D/g, '');
    const emailLimpo = email.trim().toLowerCase();

    if (!nome.trim() || !telDigits || !cpfDigits || !emailLimpo || !senha.trim()) {
      Alert.alert(
        'Campos obrigatórios',
        'Preencha nome completo, telefone, CPF, e-mail de contato e senha.'
      );
      return;
    }
    if (telDigits.length < 10) {
      Alert.alert('Telefone inválido', 'Informe um telefone com DDD.');
      return;
    }
    if (cpfDigits.length !== 11) {
      Alert.alert('CPF inválido', 'Informe os 11 dígitos do CPF.');
      return;
    }
    if (!emailLimpo.includes('@')) {
      Alert.alert('E-mail inválido', 'Informe um e-mail de contato válido.');
      return;
    }
    if (cnpjDigits.length > 0 && cnpjDigits.length !== 14) {
      Alert.alert('CNPJ inválido', 'Informe os 14 dígitos do CNPJ ou deixe o campo em branco.');
      return;
    }
    if (senha.length < 6) {
      Alert.alert('Senha curta', 'Use pelo menos 6 caracteres para sua senha.');
      return;
    }
    if (senha !== confirmarSenha) {
      Alert.alert('Senhas diferentes', 'A confirmação de senha precisa ser igual à senha.');
      return;
    }

    const apiUrl = getApiUrl();
    const endpoint = `${apiUrl}/api/app/v1/auth/cadastro`;

    setLoading(true);
    try {
      if (__DEV__) {
        console.log('[CADASTRO APP] Enviando para:', endpoint);
      }

      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          nome: nome.trim(),
          telefone: telefone.trim(),
          cpf: cpfDigits,
          email: emailLimpo,
          nomeEmpresa: razaoSocial.trim() || null,
          cnpj: cnpjDigits || null,
          senha,
        }),
      });

      const dados = await res.json().catch(() => ({}));
      if (!res.ok) {
        Alert.alert('Não foi possível cadastrar', dados.erro || 'Verifique os dados informados.');
        return;
      }

      Alert.alert(
        'Cadastro concluído',
        'Sua conta de cliente foi criada e já está no sistema. Faça login para continuar.',
        [{ text: 'Ir para login', onPress: () => router.replace('/' as never) }]
      );
    } catch {
      Alert.alert(
        'Sem conexão',
        `Não foi possível falar com ${endpoint}. Confira o EXPO_PUBLIC_API_URL no app/.env e reinicie o Expo com -c.`
      );
    } finally {
      setLoading(false);
    }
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
          <View style={styles.topRow}>
            <TouchableOpacity style={styles.backBtn} onPress={() => router.back()}>
              <Ionicons name="chevron-back" size={20} color={COLORS.ink} />
            </TouchableOpacity>
            <Text style={styles.topTag}>NOVO CLIENTE</Text>
          </View>

          <Text style={styles.title}>Criar conta de cliente</Text>
          <Text style={styles.subtitle}>
            Preencha os dados do responsável e, se tiver empresa, informe os dados opcionais.
          </Text>

          {/* DADOS DO RESPONSÁVEL */}
          <Text style={styles.sectionTitle}>DADOS DO RESPONSÁVEL</Text>

          <Text style={styles.label}>Nome Completo *</Text>
          <View style={styles.inputBox}>
            <Ionicons name="person-outline" size={18} color={COLORS.faint} />
            <TextInput
              style={styles.input}
              value={nome}
              onChangeText={setNome}
              placeholder="Ex: João Silva"
              placeholderTextColor={COLORS.faint}
            />
          </View>

          <View style={styles.rowFields}>
            <View style={styles.halfField}>
              <Text style={styles.label}>Telefone *</Text>
              <View style={styles.inputBox}>
                <Ionicons name="call-outline" size={17} color={COLORS.faint} />
                <TextInput
                  style={styles.input}
                  value={telefone}
                  onChangeText={(text) => setTelefone(formatTelefone(text))}
                  keyboardType="phone-pad"
                  placeholder="(11) 99999-9999"
                  placeholderTextColor={COLORS.faint}
                />
              </View>
            </View>

            <View style={styles.halfField}>
              <Text style={styles.label}>CPF *</Text>
              <View style={styles.inputBox}>
                <Ionicons name="document-text-outline" size={17} color={COLORS.faint} />
                <TextInput
                  style={styles.input}
                  value={cpf}
                  onChangeText={(text) => setCpf(formatCpf(text))}
                  keyboardType="number-pad"
                  placeholder="000.000.000-00"
                  placeholderTextColor={COLORS.faint}
                />
              </View>
            </View>
          </View>

          <Text style={styles.label}>E-mail de Contato *</Text>
          <View style={styles.inputBox}>
            <Ionicons name="mail-outline" size={18} color={COLORS.faint} />
            <TextInput
              style={styles.input}
              value={email}
              onChangeText={setEmail}
              keyboardType="email-address"
              autoCapitalize="none"
              autoCorrect={false}
              placeholder="joao@email.com"
              placeholderTextColor={COLORS.faint}
            />
          </View>

          {/* DADOS DA EMPRESA (OPCIONAIS) */}
          <Text style={[styles.sectionTitle, { marginTop: 22 }]}>
            DADOS DA EMPRESA (OPCIONAIS)
          </Text>

          <Text style={styles.label}>Razão Social / Nome Fantasia</Text>
          <View style={styles.inputBox}>
            <Ionicons name="business-outline" size={18} color={COLORS.faint} />
            <TextInput
              style={styles.input}
              value={razaoSocial}
              onChangeText={setRazaoSocial}
              placeholder="Ex: GTS Conect LTDA"
              placeholderTextColor={COLORS.faint}
            />
          </View>

          <Text style={styles.label}>CNPJ</Text>
          <View style={styles.inputBox}>
            <Ionicons name="document-text-outline" size={18} color={COLORS.faint} />
            <TextInput
              style={styles.input}
              value={cnpj}
              onChangeText={(text) => setCnpj(formatCnpj(text))}
              keyboardType="number-pad"
              placeholder="00.000.000/0001-00"
              placeholderTextColor={COLORS.faint}
            />
          </View>

          {/* SENHA DE ACESSO */}
          <Text style={[styles.sectionTitle, { marginTop: 22 }]}>ACESSO AO APLICATIVO</Text>

          <Text style={styles.label}>Senha *</Text>
          <View style={styles.inputBox}>
            <Ionicons name="lock-closed-outline" size={18} color={COLORS.faint} />
            <TextInput
              style={styles.input}
              value={senha}
              onChangeText={setSenha}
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

          <Text style={styles.label}>Confirmar Senha *</Text>
          <View style={styles.inputBox}>
            <Ionicons name="shield-checkmark-outline" size={18} color={COLORS.faint} />
            <TextInput
              style={styles.input}
              value={confirmarSenha}
              onChangeText={setConfirmarSenha}
              secureTextEntry={!mostrarSenha}
              autoCapitalize="none"
              placeholder="Repita a senha"
              placeholderTextColor={COLORS.faint}
            />
          </View>

          <TouchableOpacity
            style={[styles.primaryBtn, loading && styles.btnDisabled]}
            onPress={handleCadastrar}
            disabled={loading}
            activeOpacity={0.85}
          >
            <Text style={styles.primaryBtnText}>
              {loading ? 'Salvando...' : 'Salvar e criar conta'}
            </Text>
            <Ionicons name="arrow-forward" size={18} color="#1E242C" />
          </TouchableOpacity>

          <TouchableOpacity style={styles.linkBtn} onPress={() => router.replace('/' as never)}>
            <Text style={styles.linkText}>Já tenho conta · Fazer login</Text>
          </TouchableOpacity>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  safe: { flex: 1, backgroundColor: COLORS.bg },
  scroll: { flexGrow: 1, padding: 20, paddingBottom: 38 },
  topRow: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 18 },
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
  title: { color: COLORS.ink, fontSize: 27, fontWeight: '800', lineHeight: 34 },
  subtitle: { color: COLORS.muted, fontSize: 13.5, lineHeight: 20, marginTop: 6, marginBottom: 16 },
  sectionTitle: {
    color: COLORS.cyan,
    fontSize: 11.5,
    fontWeight: '800',
    letterSpacing: 0.9,
    marginLeft: 2,
    marginBottom: 2,
  },
  rowFields: {
    flexDirection: 'row',
    gap: 10,
  },
  halfField: {
    flex: 1,
  },
  label: {
    color: COLORS.muted,
    fontSize: 12.5,
    fontWeight: '700',
    marginTop: 12,
    marginBottom: 7,
    marginLeft: 2,
  },
  inputBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: COLORS.card,
    borderWidth: 1,
    borderColor: COLORS.line,
    borderRadius: 15,
    paddingHorizontal: 12,
  },
  input: { flex: 1, color: COLORS.ink, fontSize: 14.5, paddingVertical: 13 },
  primaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: COLORS.blueBtn,
    paddingVertical: 15,
    borderRadius: 16,
    marginTop: 24,
  },
  btnDisabled: { opacity: 0.7 },
  primaryBtnText: { color: '#1E242C', fontWeight: '800', fontSize: 15 },
  linkBtn: { alignItems: 'center', paddingVertical: 14, marginTop: 6 },
  linkText: { color: COLORS.cyan, fontSize: 13.5, fontWeight: '700' },
});