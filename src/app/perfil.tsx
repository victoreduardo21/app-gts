import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Linking,
  Modal,
  ScrollView,
  StatusBar,
  StyleSheet,
  Switch,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import Svg, { Circle, Defs, G, Path, Pattern, Rect } from 'react-native-svg';
import * as SecureStore from 'expo-secure-store';
import { GtsTabBar } from '@/components/GtsTabBar';

const COLORS = {
  bg: '#23272E',
  card: '#2E333B',
  card2: '#262B32',
  line: '#4A515C',
  ink: '#F4F7FA',
  muted: '#A9B4C0',
  faint: '#7C8794',
  cyan: '#B9D2E8',
  blueBtn: '#8FB6D9',
  green: '#5FCF9E',
  red: '#FB7185',
  logoutText: '#FDA4AF',
};

const TOKEN_KEY = 'gts_cliente_token';
const CLIENTE_KEY = 'gts_cliente_dados';
const BIOMETRIA_KEY = 'gts_cliente_biometria';
const INSTAGRAM_HANDLE = 'global_tech_software';
const WHATSAPP_NUMBER = '5513996104848';

const ASSUNTOS_ZAP = [
  {
    id: 'projeto',
    label: 'Projeto',
    desc: 'Andamento, etapas, prazos ou alterações',
    icon: 'folder-open-outline' as const,
    mensagem: 'quero falar sobre o andamento do meu projeto.',
  },
  {
    id: 'financeiro',
    label: 'Financeiro',
    desc: 'Parcelas, boletos, recibos ou mensalidade',
    icon: 'wallet-outline' as const,
    mensagem: 'preciso de ajuda com o financeiro / cobranças.',
  },
  {
    id: 'tarefas',
    label: 'Tarefas e arquivos',
    desc: 'Envio de fotos, materiais ou pendências',
    icon: 'checkbox-outline' as const,
    mensagem: 'quero enviar fotos ou tirar dúvida sobre uma tarefa.',
  },
  {
    id: 'outro',
    label: 'Outro assunto',
    desc: 'Suporte geral com a equipe GTS',
    icon: 'chatbubble-ellipses-outline' as const,
    mensagem: 'gostaria de falar com a equipe sobre outro assunto.',
  },
];

type ModalSecao = 'dados' | 'seguranca' | 'notificacoes' | 'termos' | null;

interface ClientePerfil {
  _id?: string;
  empresaId?: string;
  nome?: string;
  email?: string;
  telefone?: string;
  cpf?: string;
  nomeEmpresa?: string | null;
  cnpj?: string | null;
}

function getIniciais(nome?: string) {
  if (!nome?.trim()) return 'CL';
  const partes = nome.trim().split(/\s+/);
  if (partes.length === 1) return partes[0].slice(0, 2).toUpperCase();
  return `${partes[0][0]}${partes[partes.length - 1][0]}`.toUpperCase();
}

function formatarCpf(cpf?: string) {
  if (!cpf) return 'Não informado';
  const d = cpf.replace(/\D/g, '');
  if (d.length !== 11) return cpf;
  return `${d.slice(0, 3)}.${d.slice(3, 6)}.${d.slice(6, 9)}-${d.slice(9)}`;
}

function formatarCnpj(cnpj?: string | null) {
  if (!cnpj) return 'Não informado';
  const d = cnpj.replace(/\D/g, '');
  if (d.length !== 14) return cnpj;
  return `${d.slice(0, 2)}.${d.slice(2, 5)}.${d.slice(5, 8)}/${d.slice(8, 12)}-${d.slice(12)}`;
}

function CircuitBackground() {
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      <Svg width="100%" height="100%" viewBox="0 0 390 844" preserveAspectRatio="xMidYMid slice">
        <Defs>
          <Pattern id="dotGridPerfil" width="26" height="26" patternUnits="userSpaceOnUse">
            <Circle cx="1" cy="1" r="1" fill="#333942" />
          </Pattern>
        </Defs>
        <Rect width="390" height="844" fill="url(#dotGridPerfil)" />
        <G strokeWidth={1.3} fill="none">
          <Path d="M -10 130 H 88 L 122 164 H 400" stroke="#8FB6D9" strokeOpacity={0.16} />
          <Path d="M 400 350 H 314 L 282 382 V 500" stroke="#B9D2E8" strokeOpacity={0.14} />
          <Path d="M -10 640 H 74 L 106 672 V 790" stroke="#8FB6D9" strokeOpacity={0.14} />
        </G>
        <G opacity={0.28}>
          <Circle cx={88} cy={130} r={3} fill="#8FB6D9" />
          <Circle cx={314} cy={350} r={3} fill="#B9D2E8" />
          <Circle cx={74} cy={640} r={3} fill="#8FB6D9" />
        </G>
      </Svg>
    </View>
  );
}

export default function PerfilScreen() {
  const [cliente, setCliente] = useState<ClientePerfil | null>(null);
  const [biometriaAtiva, setBiometriaAtiva] = useState(false);
  const [notifEnabled, setNotifEnabled] = useState(true);
  const [modalSecao, setModalSecao] = useState<ModalSecao>(null);
  const [modalZap, setModalZap] = useState(false);
  const [confirmarSaida, setConfirmarSaida] = useState(false);
  const [saindo, setSaindo] = useState(false);

  useEffect(() => {
    (async () => {
      try {
        const [rawCliente, bio] = await Promise.all([
          SecureStore.getItemAsync(CLIENTE_KEY),
          SecureStore.getItemAsync(BIOMETRIA_KEY),
        ]);
        if (rawCliente) {
          setCliente(JSON.parse(rawCliente));
        }
        setBiometriaAtiva(bio === '1');
      } catch (err) {
        console.error('[PERFIL] Erro ao ler dados locais:', err);
      }
    })();
  }, []);

  const abrirInstagram = async () => {
    const appUrl = `instagram://user?username=${INSTAGRAM_HANDLE}`;
    const webUrl = `https://www.instagram.com/${INSTAGRAM_HANDLE}/`;

    try {
      const podeAbrirApp = await Linking.canOpenURL(appUrl);
      await Linking.openURL(podeAbrirApp ? appUrl : webUrl);
    } catch {
      try {
        await Linking.openURL(webUrl);
      } catch {
        Alert.alert('Instagram', `Não foi possível abrir @${INSTAGRAM_HANDLE}.`);
      }
    }
  };

  const abrirWhatsAppPorAssunto = async (assunto: (typeof ASSUNTOS_ZAP)[number]) => {
    const nome = cliente?.nome?.trim() || 'Cliente';
    const empresa = cliente?.nomeEmpresa?.trim() ? ` (${cliente.nomeEmpresa.trim()})` : '';
    const texto = `Olá GTS! Sou ${nome}${empresa} e ${assunto.mensagem}`;
    const url = `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(texto)}`;

    setModalZap(false);

    try {
      const suportado = await Linking.canOpenURL(url);
      if (!suportado) {
        Alert.alert('WhatsApp', 'Não foi possível abrir o WhatsApp no dispositivo.');
        return;
      }
      await Linking.openURL(url);
    } catch {
      Alert.alert('WhatsApp', 'Erro ao abrir o WhatsApp (13) 99610-4848.');
    }
  };

  const toggleNotif = (value: boolean) => {
    setNotifEnabled(value);
  };

  const handleSair = () => {
    if (saindo) return;
    setConfirmarSaida(true);
  };

  const confirmarLogout = async () => {
    if (saindo) return;
    setSaindo(true);
    try {
      await Promise.all([
        SecureStore.deleteItemAsync(TOKEN_KEY),
        SecureStore.deleteItemAsync(CLIENTE_KEY),
        SecureStore.deleteItemAsync(BIOMETRIA_KEY),
      ]);
      setConfirmarSaida(false);
      router.replace('/' as never);
    } catch {
      setSaindo(false);
      Alert.alert('Erro', 'Não foi possível encerrar a sessão agora.');
    }
  };

  const nomeExibicao = cliente?.nome || 'Cliente GTS';
  const subExibicao = [cliente?.nomeEmpresa || 'Pessoa Física', cliente?.email || null]
    .filter(Boolean)
    .join(' · ');

  const modalTitulo =
    modalSecao === 'dados'
      ? 'Meus dados'
      : modalSecao === 'seguranca'
        ? 'Segurança e senha'
        : modalSecao === 'notificacoes'
          ? 'Notificações'
          : 'Termos e privacidade';

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
      <StatusBar barStyle="light-content" backgroundColor={COLORS.bg} />
      <CircuitBackground />

      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        <View style={styles.profileHero}>
          <View style={styles.avatar}>
            <Text style={styles.avatarText}>{getIniciais(cliente?.nome)}</Text>
          </View>
          <Text style={styles.name}>{nomeExibicao}</Text>
          <Text style={styles.meta}>{subExibicao || 'Conta conectada'}</Text>
          <View style={styles.planPill}>
            <View style={styles.planDot} />
            <Text style={styles.planText}>Portal do Cliente GTS</Text>
          </View>
        </View>

        <Text style={styles.sectionLabel}>CONTA</Text>

        <View style={[styles.card, { paddingVertical: 4 }]}>
          <TouchableOpacity
            style={styles.menuRow}
            activeOpacity={0.82}
            onPress={() => setModalSecao('dados')}
          >
            <View style={styles.menuIcon}>
              <Ionicons name="business-outline" size={19} color={COLORS.cyan} />
            </View>
            <View style={styles.flex}>
              <Text style={styles.menuTitle}>Meus dados</Text>
              <Text style={styles.menuSub}>
                {cliente?.nomeEmpresa
                  ? `${cliente.nomeEmpresa} · ${cliente.telefone || ''}`
                  : `CPF ${formatarCpf(cliente?.cpf)}`}
              </Text>
            </View>
            <Ionicons name="chevron-forward" size={18} color={COLORS.faint} />
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.menuRow}
            activeOpacity={0.82}
            onPress={() => setModalSecao('seguranca')}
          >
            <View style={styles.menuIcon}>
              <Ionicons name="shield-checkmark-outline" size={19} color={COLORS.cyan} />
            </View>
            <View style={styles.flex}>
              <Text style={styles.menuTitle}>Segurança e senha</Text>
              <Text style={styles.menuSub}>
                Biometria {biometriaAtiva ? 'ativa' : 'inativa'} · Trocar senha
              </Text>
            </View>
            <Ionicons name="chevron-forward" size={18} color={COLORS.faint} />
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.menuRow}
            activeOpacity={0.82}
            onPress={() => setModalSecao('notificacoes')}
          >
            <View style={styles.menuIcon}>
              <Ionicons name="notifications-outline" size={19} color={COLORS.cyan} />
            </View>
            <View style={styles.flex}>
              <Text style={styles.menuTitle}>Notificações</Text>
              <Text style={styles.menuSub}>Etapas, vencimentos e respostas</Text>
            </View>
            <Switch
              value={notifEnabled}
              onValueChange={toggleNotif}
              trackColor={{ false: '#3B4149', true: COLORS.blueBtn }}
              thumbColor={notifEnabled ? '#FFFFFF' : '#A9B4C0'}
            />
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.menuRow, { borderBottomWidth: 0 }]}
            activeOpacity={0.82}
            onPress={() => setModalSecao('termos')}
          >
            <View style={styles.menuIcon}>
              <Ionicons name="document-text-outline" size={19} color={COLORS.cyan} />
            </View>
            <View style={styles.flex}>
              <Text style={styles.menuTitle}>Termos e privacidade</Text>
              <Text style={styles.menuSub}>Contrato e LGPD</Text>
            </View>
            <Ionicons name="chevron-forward" size={18} color={COLORS.faint} />
          </TouchableOpacity>
        </View>

        <Text style={styles.sectionLabel}>REDES SOCIAIS</Text>

        <View style={[styles.card, { paddingVertical: 4 }]}>
          <TouchableOpacity
            style={styles.menuRow}
            activeOpacity={0.82}
            onPress={abrirInstagram}
          >
            <View style={styles.menuIcon}>
              <Ionicons name="logo-instagram" size={19} color={COLORS.cyan} />
            </View>
            <View style={styles.flex}>
              <Text style={styles.menuTitle}>Instagram da GTS</Text>
              <Text style={styles.menuSub}>@{INSTAGRAM_HANDLE} · Siga para novidades</Text>
            </View>
            <Ionicons name="open-outline" size={18} color={COLORS.cyan} />
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.menuRow, { borderBottomWidth: 0 }]}
            activeOpacity={0.82}
            onPress={() => setModalZap(true)}
          >
            <View style={[styles.menuIcon, { backgroundColor: 'rgba(95, 207, 158, 0.14)' }]}>
              <Ionicons name="logo-whatsapp" size={19} color={COLORS.green} />
            </View>
            <View style={styles.flex}>
              <Text style={styles.menuTitle}>WhatsApp da GTS</Text>
              <Text style={styles.menuSub}>(13) 99610-4848 · Escolha o assunto</Text>
            </View>
            <Ionicons name="chevron-forward" size={18} color={COLORS.faint} />
          </TouchableOpacity>
        </View>

        <TouchableOpacity style={styles.logoutBtn} activeOpacity={0.85} onPress={handleSair}>
          <Ionicons name="log-out-outline" size={20} color={COLORS.logoutText} />
          <Text style={styles.logoutText}>Sair da conta</Text>
        </TouchableOpacity>

        <Text style={styles.version}>GTS Cliente · versão 1.0</Text>
      </ScrollView>

      <Modal
        visible={modalZap}
        transparent
        animationType="fade"
        onRequestClose={() => setModalZap(false)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Sobre o que quer conversar?</Text>
              <TouchableOpacity
                style={styles.closeBtn}
                onPress={() => setModalZap(false)}
                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              >
                <Ionicons name="close" size={20} color={COLORS.ink} />
              </TouchableOpacity>
            </View>

            <View style={styles.zapList}>
              {ASSUNTOS_ZAP.map((assunto) => (
                <TouchableOpacity
                  key={assunto.id}
                  style={styles.zapOption}
                  activeOpacity={0.82}
                  onPress={() => abrirWhatsAppPorAssunto(assunto)}
                >
                  <View style={[styles.menuIcon, { backgroundColor: 'rgba(95, 207, 158, 0.14)' }]}>
                    <Ionicons name={assunto.icon} size={19} color={COLORS.green} />
                  </View>
                  <View style={styles.flex}>
                    <Text style={styles.menuTitle}>{assunto.label}</Text>
                    <Text style={styles.menuSub}>{assunto.desc}</Text>
                  </View>
                  <Ionicons name="logo-whatsapp" size={18} color={COLORS.green} />
                </TouchableOpacity>
              ))}
            </View>

            <TouchableOpacity style={styles.modalCloseBtn} onPress={() => setModalZap(false)}>
              <Text style={styles.modalCloseText}>Cancelar</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      <Modal
        visible={confirmarSaida}
        transparent
        animationType="fade"
        onRequestClose={() => !saindo && setConfirmarSaida(false)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.confirmCard}>
            <View style={styles.confirmIconWrap}>
              <Ionicons name="log-out-outline" size={24} color={COLORS.logoutText} />
            </View>
            <Text style={styles.confirmTitle}>Sair da conta?</Text>
            <Text style={styles.confirmSubtitle}>
              Sua sessão em <Text style={styles.confirmHighlight}>{nomeExibicao}</Text> será
              encerrada neste aparelho.
            </Text>

            <View style={styles.confirmActions}>
              <TouchableOpacity
                style={styles.cancelBtn}
                activeOpacity={0.84}
                disabled={saindo}
                onPress={() => setConfirmarSaida(false)}
              >
                <Text style={styles.cancelBtnText}>Cancelar</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.confirmLogoutBtn, saindo && { opacity: 0.7 }]}
                activeOpacity={0.84}
                disabled={saindo}
                onPress={confirmarLogout}
              >
                {saindo ? (
                  <ActivityIndicator size="small" color={COLORS.logoutText} />
                ) : (
                  <Text style={styles.confirmLogoutText}>Sair</Text>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      <Modal
        visible={modalSecao !== null}
        transparent
        animationType="fade"
        onRequestClose={() => setModalSecao(null)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>{modalTitulo}</Text>
              <TouchableOpacity
                style={styles.closeBtn}
                onPress={() => setModalSecao(null)}
                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              >
                <Ionicons name="close" size={20} color={COLORS.ink} />
              </TouchableOpacity>
            </View>

            {modalSecao === 'dados' && (
              <View style={styles.modalBody}>
                <View style={styles.infoLine}>
                  <Text style={styles.infoLabel}>Responsável</Text>
                  <Text style={styles.infoValue}>{cliente?.nome || 'Não informado'}</Text>
                </View>
                <View style={styles.infoLine}>
                  <Text style={styles.infoLabel}>CPF</Text>
                  <Text style={styles.infoValue}>{formatarCpf(cliente?.cpf)}</Text>
                </View>
                <View style={styles.infoLine}>
                  <Text style={styles.infoLabel}>Telefone</Text>
                  <Text style={styles.infoValue}>{cliente?.telefone || 'Não informado'}</Text>
                </View>
                <View style={styles.infoLine}>
                  <Text style={styles.infoLabel}>E-mail</Text>
                  <Text style={styles.infoValue}>{cliente?.email || 'Não informado'}</Text>
                </View>
                <View style={styles.infoLine}>
                  <Text style={styles.infoLabel}>Empresa</Text>
                  <Text style={styles.infoValue}>
                    {cliente?.nomeEmpresa || 'Pessoa Física / Sem empresa'}
                  </Text>
                </View>
                <View style={[styles.infoLine, { borderBottomWidth: 0 }]}>
                  <Text style={styles.infoLabel}>CNPJ</Text>
                  <Text style={styles.infoValue}>{formatarCnpj(cliente?.cnpj)}</Text>
                </View>
              </View>
            )}

            {modalSecao === 'seguranca' && (
              <View style={styles.modalBody}>
                <View style={styles.infoLine}>
                  <Text style={styles.infoLabel}>Biometria</Text>
                  <Text style={styles.infoValue}>
                    {biometriaAtiva ? 'Ativa neste aparelho' : 'Inativa'}
                  </Text>
                </View>
                <View style={[styles.infoLine, { borderBottomWidth: 0 }]}>
                  <Text style={styles.infoLabel}>E-mail de acesso</Text>
                  <Text style={styles.infoValue}>{cliente?.email || 'Não informado'}</Text>
                </View>

                <TouchableOpacity
                  style={styles.modalPrimaryBtn}
                  onPress={() => {
                    const emailDestino = cliente?.email || '';
                    setModalSecao(null);
                    router.push({
                      pathname: '/recuperar-senha' as never,
                      params: { email: emailDestino },
                    });
                  }}
                >
                  <Ionicons name="key-outline" size={18} color="#1E242C" />
                  <Text style={styles.modalPrimaryText}>Trocar senha por e-mail</Text>
                </TouchableOpacity>
              </View>
            )}

            {modalSecao === 'notificacoes' && (
              <View style={styles.modalBody}>
                <View style={[styles.infoLine, { borderBottomWidth: 0 }]}>
                  <View style={styles.flex}>
                    <Text style={styles.infoValue}>Alertas do portal</Text>
                    <Text style={styles.modalHint}>
                      {notifEnabled
                        ? 'Ativadas para etapas, vencimentos e respostas.'
                        : 'Pausadas no momento.'}
                    </Text>
                  </View>
                  <Switch
                    value={notifEnabled}
                    onValueChange={toggleNotif}
                    trackColor={{ false: '#3B4149', true: COLORS.blueBtn }}
                    thumbColor={notifEnabled ? '#FFFFFF' : '#A9B4C0'}
                  />
                </View>
              </View>
            )}

            {modalSecao === 'termos' && (
              <View style={styles.modalBody}>
                <Text style={styles.modalParagraph}>
                  O uso do Portal do Cliente GTS segue os termos do seu contrato de prestação de
                  serviços e a Lei Geral de Proteção de Dados (LGPD). Seus dados cadastrais são
                  usados exclusivamente para autenticação, acompanhamento de projetos e suporte.
                </Text>
              </View>
            )}

            <TouchableOpacity style={styles.modalCloseBtn} onPress={() => setModalSecao(null)}>
              <Text style={styles.modalCloseText}>Fechar</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      <GtsTabBar />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  safe: { flex: 1, backgroundColor: COLORS.bg },
  scroll: { padding: 18, paddingBottom: 112 },
  profileHero: { alignItems: 'center', paddingTop: 14, paddingBottom: 8 },
  avatar: {
    width: 82,
    height: 82,
    borderRadius: 26,
    backgroundColor: COLORS.blueBtn,
    borderWidth: 1,
    borderColor: 'rgba(199, 213, 226, 0.5)',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 14,
  },
  avatarText: { color: '#1E242C', fontSize: 26, fontWeight: '800' },
  name: { color: COLORS.ink, fontSize: 22, fontWeight: '800' },
  meta: {
    color: COLORS.muted,
    fontSize: 13.5,
    marginTop: 4,
    marginBottom: 12,
    textAlign: 'center',
  },
  planPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(185, 210, 232, 0.13)',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 99,
  },
  planDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: COLORS.cyan },
  planText: { color: COLORS.cyan, fontSize: 11.5, fontWeight: '800' },
  sectionLabel: {
    color: COLORS.muted,
    fontSize: 12,
    fontWeight: '800',
    letterSpacing: 1,
    marginTop: 22,
    marginBottom: 10,
    marginLeft: 2,
  },
  card: {
    backgroundColor: COLORS.card,
    borderWidth: 1,
    borderColor: COLORS.line,
    borderRadius: 20,
    paddingHorizontal: 14,
  },
  menuRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 13,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: '#3A404A',
  },
  menuIcon: {
    width: 40,
    height: 40,
    borderRadius: 13,
    backgroundColor: 'rgba(143, 182, 217, 0.13)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  menuTitle: { color: COLORS.ink, fontSize: 14.5, fontWeight: '700' },
  menuSub: { color: COLORS.muted, fontSize: 12.5, marginTop: 2 },
  zapList: { gap: 8, paddingVertical: 12 },
  zapOption: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: COLORS.card2,
    borderWidth: 1,
    borderColor: '#3A404A',
    borderRadius: 15,
    padding: 12,
  },
  logoutBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: COLORS.card,
    borderWidth: 1,
    borderColor: COLORS.line,
    borderRadius: 16,
    paddingVertical: 15,
    marginTop: 20,
  },
  logoutText: { color: COLORS.logoutText, fontSize: 15, fontWeight: '800' },
  version: {
    textAlign: 'center',
    color: COLORS.faint,
    fontSize: 12,
    lineHeight: 19,
    marginTop: 18,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(10, 13, 18, 0.72)',
    justifyContent: 'center',
    padding: 20,
  },
  confirmCard: {
    backgroundColor: COLORS.card,
    borderWidth: 1,
    borderColor: COLORS.line,
    borderRadius: 24,
    padding: 22,
    alignItems: 'center',
  },
  confirmIconWrap: {
    width: 52,
    height: 52,
    borderRadius: 17,
    backgroundColor: 'rgba(251, 113, 133, 0.14)',
    borderWidth: 1,
    borderColor: 'rgba(251, 113, 133, 0.32)',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 14,
  },
  confirmTitle: { color: COLORS.ink, fontSize: 19, fontWeight: '800' },
  confirmSubtitle: {
    color: COLORS.muted,
    fontSize: 13.5,
    lineHeight: 20,
    textAlign: 'center',
    marginTop: 8,
    marginBottom: 20,
  },
  confirmHighlight: { color: COLORS.ink, fontWeight: '700' },
  confirmActions: { flexDirection: 'row', gap: 10, width: '100%' },
  cancelBtn: {
    flex: 1,
    backgroundColor: COLORS.card2,
    borderWidth: 1,
    borderColor: COLORS.line,
    borderRadius: 14,
    paddingVertical: 13,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cancelBtnText: { color: COLORS.ink, fontSize: 14.5, fontWeight: '700' },
  confirmLogoutBtn: {
    flex: 1,
    backgroundColor: 'rgba(251, 113, 133, 0.18)',
    borderWidth: 1,
    borderColor: 'rgba(251, 113, 133, 0.45)',
    borderRadius: 14,
    paddingVertical: 13,
    alignItems: 'center',
    justifyContent: 'center',
  },
  confirmLogoutText: { color: COLORS.logoutText, fontSize: 14.5, fontWeight: '800' },
  modalCard: {
    backgroundColor: COLORS.card,
    borderWidth: 1,
    borderColor: COLORS.line,
    borderRadius: 22,
    padding: 18,
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#3A404A',
  },
  modalTitle: { color: COLORS.ink, fontSize: 17, fontWeight: '800' },
  closeBtn: {
    width: 34,
    height: 34,
    borderRadius: 11,
    backgroundColor: COLORS.card2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalBody: { paddingVertical: 10 },
  infoLine: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#3A404A',
  },
  infoLabel: { color: COLORS.muted, fontSize: 12.5, fontWeight: '700' },
  infoValue: {
    color: COLORS.ink,
    fontSize: 13.5,
    fontWeight: '700',
    textAlign: 'right',
    flexShrink: 1,
  },
  modalHint: { color: COLORS.muted, fontSize: 12.5, marginTop: 4 },
  modalParagraph: { color: COLORS.muted, fontSize: 13.5, lineHeight: 20 },
  modalPrimaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: COLORS.blueBtn,
    borderRadius: 14,
    paddingVertical: 13,
    marginTop: 14,
  },
  modalPrimaryText: { color: '#1E242C', fontSize: 14, fontWeight: '800' },
  modalCloseBtn: {
    alignItems: 'center',
    backgroundColor: COLORS.card2,
    borderWidth: 1,
    borderColor: COLORS.line,
    borderRadius: 14,
    paddingVertical: 12,
    marginTop: 6,
  },
  modalCloseText: { color: COLORS.ink, fontSize: 14, fontWeight: '700' },
});