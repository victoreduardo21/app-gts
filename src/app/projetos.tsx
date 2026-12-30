import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  Platform,
  RefreshControl,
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
  amber: '#F5C860',
  red: '#FB7185',
};

const TOKEN_KEY = 'gts_cliente_token';
const CLIENTE_KEY = 'gts_cliente_dados';
const NOTIF_SEEN_KEY = 'gts_notif_vistas_ids';

interface ClienteSessao {
  _id?: string;
  nome?: string;
  email?: string;
  nomeEmpresa?: string | null;
}

interface ProjectItem {
  _id: string;
  title: string;
  seg: string;
  status: string;
  stage: string;
  pct: number;
  delivery: string;
  deliveryShort: string;
}

interface NotifItem {
  id: string;
  titulo: string;
  descricao: string;
  tipo: 'tarefa' | 'projeto' | 'sistema';
}

let notificationsModuleCache: any | null | undefined;

async function getNotificationsModule() {
  if (notificationsModuleCache !== undefined) return notificationsModuleCache;
  try {
    const mod = await import('expo-notifications');
    mod.setNotificationHandler({
      handleNotification: async () => ({
        shouldShowAlert: true,
        shouldShowBanner: true,
        shouldShowList: true,
        shouldPlaySound: true,
        shouldSetBadge: false,
      }),
    });
    if (Platform.OS === 'android') {
      await mod.setNotificationChannelAsync('gts-default', {
        name: 'GTS Cliente',
        importance: mod.AndroidImportance.HIGH,
      });
    }
    notificationsModuleCache = mod;
    return mod;
  } catch {
    notificationsModuleCache = null;
    return null;
  }
}

export async function dispararNotificacaoCelular(titulo: string, corpo: string) {
  const Notifications = await getNotificationsModule();
  if (!Notifications) {
    return { ok: false, motivo: 'expo-notifications não disponível' };
  }

  const permissaoAtual = await Notifications.getPermissionsAsync();
  let status = permissaoAtual.status;
  if (status !== 'granted') {
    const req = await Notifications.requestPermissionsAsync();
    status = req.status;
  }
  if (status !== 'granted') {
    return { ok: false, motivo: 'permissão negada' };
  }

  await Notifications.scheduleNotificationAsync({
    content: {
      title: titulo,
      body: corpo,
      sound: true,
      ...(Platform.OS === 'android' ? { channelId: 'gts-default' } : {}),
    },
    trigger: null,
  });

  return { ok: true };
}

function getApiUrl() {
  const raw = process.env.EXPO_PUBLIC_API_URL || 'http://192.168.15.69:5001';
  return raw.trim().replace(/\/+$/, '');
}

function getSaudacao() {
  const hora = new Date().getHours();
  if (hora >= 5 && hora < 12) return 'Bom dia,';
  if (hora >= 12 && hora < 18) return 'Boa tarde,';
  return 'Boa noite,';
}

function getIniciais(nome?: string) {
  if (!nome?.trim()) return 'CL';
  const partes = nome.trim().split(/\s+/);
  if (partes.length === 1) return partes[0].slice(0, 2).toUpperCase();
  return `${partes[0][0]}${partes[partes.length - 1][0]}`.toUpperCase();
}

function getStatusStyle(status: string) {
  const s = status.toLowerCase();
  if (
    s.includes('análise') ||
    s.includes('analise') ||
    s.includes('pendente') ||
    s.includes('pausado')
  ) {
    return { color: COLORS.amber, bg: 'rgba(245, 200, 96, 0.14)' };
  }
  if (
    s.includes('conclu') ||
    s.includes('final') ||
    s.includes('aprov') ||
    s.includes('entregue')
  ) {
    return { color: COLORS.green, bg: 'rgba(95, 207, 158, 0.16)' };
  }
  return { color: COLORS.cyan, bg: 'rgba(143, 182, 217, 0.16)' };
}

function formatarDatasEntrega(valor?: string) {
  if (!valor) return { full: 'A definir', short: '--/--' };
  const matchIso = valor.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (matchIso) {
    const [, ano, mes, dia] = matchIso;
    const data = new Date(Number(ano), Number(mes) - 1, Number(dia));
    if (!Number.isNaN(data.getTime())) {
      return {
        full: data.toLocaleDateString('pt-PT', {
          day: '2-digit',
          month: 'short',
          year: 'numeric',
        }),
        short: `${dia}/${mes}`,
      };
    }
  }
  const matchBr = valor.match(/^(\d{2})\/(\d{2})/);
  return {
    full: valor,
    short: matchBr ? `${matchBr[1]}/${matchBr[2]}` : valor.slice(0, 5),
  };
}

function CircuitBackground() {
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      <Svg width="100%" height="100%" viewBox="0 0 390 844" preserveAspectRatio="xMidYMid slice">
        <Defs>
          <Pattern id="dotGridProjetos" width="26" height="26" patternUnits="userSpaceOnUse">
            <Circle cx="1" cy="1" r="1" fill="#333942" />
          </Pattern>
        </Defs>

        <Rect width="390" height="844" fill="url(#dotGridProjetos)" />

        <G strokeWidth={1.3} fill="none">
          <Path d="M -10 140 H 92 L 128 176 H 400" stroke="#8FB6D9" strokeOpacity={0.18} />
          <Path d="M 400 92 H 308 L 274 126 V 240" stroke="#B9D2E8" strokeOpacity={0.16} />
          <Path d="M -10 460 H 68 L 100 492 V 620" stroke="#8FB6D9" strokeOpacity={0.15} />
          <Path d="M 400 540 H 320 L 288 572 V 710" stroke="#B9D2E8" strokeOpacity={0.14} />
        </G>

        <G opacity={0.3}>
          <Circle cx={92} cy={140} r={3} fill="#8FB6D9" />
          <Circle cx={274} cy={126} r={3} fill="#B9D2E8" />
          <Circle cx={68} cy={460} r={3} fill="#8FB6D9" />
          <Circle cx={320} cy={540} r={3} fill="#B9D2E8" />
        </G>
      </Svg>
    </View>
  );
}

export default function ProjetosScreen() {
  const [cliente, setCliente] = useState<ClienteSessao | null>(null);
  const [projetos, setProjetos] = useState<ProjectItem[]>([]);
  const [notificacoes, setNotificacoes] = useState<NotifItem[]>([]);
  const [modalNotif, setModalNotif] = useState(false);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [erroApi, setErroApi] = useState('');
  const [busca, setBusca] = useState('');
  const prevPendingRef = useRef<number | null>(null);

  const carregarDados = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    else setLoading(true);
    setErroApi('');

    try {
      const [token, rawCliente, rawVistas] = await Promise.all([
        SecureStore.getItemAsync(TOKEN_KEY),
        SecureStore.getItemAsync(CLIENTE_KEY),
        SecureStore.getItemAsync(NOTIF_SEEN_KEY),
      ]);

      let vistasSet = new Set<string>();
      if (rawVistas) {
        try {
          const parsed = JSON.parse(rawVistas);
          if (Array.isArray(parsed)) vistasSet = new Set(parsed.map(String));
        } catch {
          // ignora JSON inválido
        }
      }

      if (rawCliente) {
        try {
          setCliente(JSON.parse(rawCliente));
        } catch {
          // ignora JSON inválido no storage
        }
      }

      if (!token) {
        setProjetos([]);
        setNotificacoes([]);
        setErroApi('Sessão não encontrada. Faça login novamente.');
        return;
      }

      const headers = {
        Authorization: `Bearer ${token}`,
        'Cache-Control': 'no-store',
      };

      const [resProjetos, resTarefas] = await Promise.all([
        fetch(`${getApiUrl()}/api/app/v1/projetos`, { headers }),
        fetch(`${getApiUrl()}/api/app/v1/tarefas`, { headers }),
      ]);

      const dadosProjetos = await resProjetos.json().catch(() => ({}));
      if (!resProjetos.ok) {
        setErroApi(
          dadosProjetos.erro ||
            `Não foi possível carregar os seus projetos (HTTP ${resProjetos.status}).`
        );
        setProjetos([]);
      } else {
        const lista = Array.isArray(dadosProjetos.projetos)
          ? dadosProjetos.projetos
          : Array.isArray(dadosProjetos)
            ? dadosProjetos
            : [];

        const normalizados: ProjectItem[] = lista.map((item: any, index: number) => {
          const datas = formatarDatasEntrega(
            item.delivery || item.dataFim || item.previsaoEntrega
          );
          return {
            _id: String(item._id || item.id || `proj-${index}`),
            title: String(item.title || item.nomeProjeto || item.titulo || 'Projeto GTS'),
            seg: String(item.seg || item.categoria || item.segmento || 'Acompanhamento GTS'),
            status: String(item.status || 'Em andamento'),
            stage: String(
              item.stage || item.etapaAtual || item.etapa || item.status || 'em execução'
            ),
            pct: Number.isFinite(Number(item.pct ?? item.progresso))
              ? Math.max(0, Math.min(100, Number(item.pct ?? item.progresso)))
              : 0,
            delivery: datas.full,
            deliveryShort: datas.short,
          };
        });

        setProjetos(normalizados);
      }

      const itensNotif: NotifItem[] = [];
      let pendentesCliente = 0;

      if (resTarefas.ok) {
        const dadosTarefas = await resTarefas.json().catch(() => ({}));
        const listaTarefas = Array.isArray(dadosTarefas?.tarefas) ? dadosTarefas.tarefas : [];
        const pendentes = listaTarefas.filter((t: any) => {
          const owner = t.responsavel === 'gts' || t.owner === 'gts' ? 'gts' : 'voce';
          const isDone =
            Boolean(t.concluida) || t.status === 'concluida' || t.state === 'done';
          return owner === 'voce' && !isDone;
        });
        pendentesCliente = pendentes.length;

        for (const t of pendentes.slice(0, 5)) {
          const id = String(t._id || t.id || t.titulo || Math.random());
          itensNotif.push({
            id: `tarefa-${id}`,
            titulo: String(t.titulo || t.title || 'Tarefa pendente'),
            descricao: 'Aguardando o teu envio ou confirmação na aba Tarefas.',
            tipo: 'tarefa',
          });
        }

        const apiNotifs = Array.isArray(dadosTarefas?.notificacoes)
          ? dadosTarefas.notificacoes
          : [];
        for (const n of apiNotifs) {
          itensNotif.push({
            id: String(n.id || n._id || Math.random()),
            titulo: String(n.titulo || 'Aviso GTS'),
            descricao: String(n.mensagem || n.descricao || ''),
            tipo: 'sistema',
          });
        }
      }

      const naoVistas = itensNotif.filter((n) => !vistasSet.has(n.id));
      setNotificacoes(naoVistas);

      if (
        prevPendingRef.current !== null &&
        pendentesCliente > prevPendingRef.current &&
        naoVistas.length > 0
      ) {
        await dispararNotificacaoCelular(
          'Nova pendência no GTS Cliente',
          `Tens ${pendentesCliente} tarefas pendentes para conferir.`
        );
      }
      prevPendingRef.current = pendentesCliente;
    } catch {
      setErroApi('Sem conexão com o servidor de projetos.');
      setProjetos([]);
      setNotificacoes([]);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    carregarDados(false);
  }, [carregarDados]);

  const abrirNotificacoes = async () => {
    setModalNotif(true);
    if (notificacoes.length > 0) {
      const ids = notificacoes.map((n) => n.id);
      await SecureStore.setItemAsync(NOTIF_SEEN_KEY, JSON.stringify(ids)).catch(() => {});
    }
  };

  const filtrados = useMemo(() => {
    const q = busca.trim().toLowerCase();
    if (!q) return projetos;
    return projetos.filter((p) =>
      `${p.title} ${p.seg} ${p.stage} ${p.status}`.toLowerCase().includes(q)
    );
  }, [busca, projetos]);

  const abrirDetalhe = (id: string) => {
    router.push({ pathname: '/detalhe', params: { id } } as never);
  };

  const tarefasPendentesCount = useMemo(
    () => notificacoes.filter((n) => n.tipo === 'tarefa').length,
    [notificacoes]
  );
  const temAlerta = notificacoes.length > 0;

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
      <StatusBar barStyle="light-content" backgroundColor={COLORS.bg} />
      <CircuitBackground />

      <ScrollView
        contentContainerStyle={styles.scroll}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => carregarDados(true)}
            tintColor={COLORS.cyan}
          />
        }
      >
        <View style={styles.header}>
          <View style={styles.avatar}>
            <Text style={styles.avatarText}>{getIniciais(cliente?.nome)}</Text>
          </View>
          <View style={styles.flex}>
            <Text style={styles.greeting}>{getSaudacao()}</Text>
            <Text style={styles.userName}>{cliente?.nome || 'Cliente GTS'}</Text>
          </View>
          <TouchableOpacity
            style={styles.iconBtn}
            activeOpacity={0.82}
            onPress={abrirNotificacoes}
          >
            <Ionicons name="notifications-outline" size={20} color={COLORS.ink} />
            {temAlerta && <View style={styles.redDot} />}
          </TouchableOpacity>
        </View>

        <Text style={styles.title}>Os teus projetos</Text>
        <Text style={styles.subtitle}>
          Tudo o que a GTS está a construir para a tua conta, em tempo real.
        </Text>

        <View style={styles.searchBox}>
          <Ionicons name="search-outline" size={18} color={COLORS.faint} />
          <TextInput
            style={styles.searchInput}
            value={busca}
            onChangeText={setBusca}
            placeholder="Pesquisar projeto…"
            placeholderTextColor={COLORS.faint}
          />
          {busca.length > 0 && (
            <TouchableOpacity onPress={() => setBusca('')}>
              <Ionicons name="close-circle" size={18} color={COLORS.faint} />
            </TouchableOpacity>
          )}
        </View>

        <View style={styles.statsRow}>
          <View style={styles.statCard}>
            <Text style={styles.statNum}>{projetos.length}</Text>
            <Text style={styles.statLbl}>projetos associados</Text>
          </View>
          <View style={styles.statCard}>
            <Text style={[styles.statNum, { color: COLORS.cyan }]}>
              {projetos.filter((p) => p.pct >= 80).length}
            </Text>
            <Text style={styles.statLbl}>quase prontos</Text>
          </View>
          <View style={styles.statCard}>
            <Text style={styles.statNum}>{projetos[0]?.deliveryShort || '--/--'}</Text>
            <Text style={styles.statLbl}>próx. entrega</Text>
          </View>
        </View>

        <Text style={styles.sectionLabel}>ASSOCIADOS À TUA CONTA</Text>

        {loading ? (
          <View style={styles.emptyCard}>
            <ActivityIndicator color={COLORS.cyan} />
            <Text style={[styles.emptyText, { marginTop: 10 }]}>
              A carregar os teus projetos…
            </Text>
          </View>
        ) : erroApi ? (
          <View style={styles.emptyCard}>
            <Text style={styles.emptyText}>{erroApi}</Text>
            <TouchableOpacity style={styles.retryBtn} onPress={() => carregarDados(false)}>
              <Text style={styles.retryBtnText}>Tentar novamente</Text>
            </TouchableOpacity>
          </View>
        ) : filtrados.length === 0 ? (
          <View style={styles.emptyCard}>
            <Text style={styles.emptyText}>
              {busca.trim()
                ? 'Nenhum projeto encontrado com esse termo.'
                : 'Nenhum projeto associado à tua conta ainda.\nQuando a GTS associar um projeto no sistema, ele aparece aqui.'}
            </Text>
          </View>
        ) : (
          filtrados.map((p) => {
            const st = getStatusStyle(p.status);
            const pctClamp = Math.max(0, Math.min(100, p.pct));
            return (
              <TouchableOpacity
                key={p._id}
                style={styles.projectCard}
                activeOpacity={0.86}
                onPress={() => abrirDetalhe(p._id)}
              >
                <View style={styles.rowBetween}>
                  <View style={styles.flex}>
                    <Text style={styles.projectTitle}>{p.title}</Text>
                    <Text style={styles.projectSeg}>{p.seg}</Text>
                  </View>
                  <View style={[styles.pill, { backgroundColor: st.bg }]}>
                    <View style={[styles.pillDot, { backgroundColor: st.color }]} />
                    <Text style={[styles.pillText, { color: st.color }]}>{p.status}</Text>
                  </View>
                </View>

                <View style={styles.metaRow}>
                  <Text style={styles.metaText}>Etapa: {p.stage}</Text>
                  <Text style={styles.pctText}>{pctClamp}%</Text>
                </View>

                <View style={styles.progressTrack}>
                  <View style={[styles.progressFill, { width: `${pctClamp}%` }]} />
                </View>

                <View style={styles.footRow}>
                  <View style={styles.footItem}>
                    <Ionicons name="calendar-outline" size={14} color={COLORS.faint} />
                    <Text style={styles.footText}>Entrega {p.delivery}</Text>
                  </View>
                  <Text style={styles.linkText}>Ver detalhe →</Text>
                </View>
              </TouchableOpacity>
            );
          })
        )}
      </ScrollView>

      <Modal
        visible={modalNotif}
        transparent
        animationType="fade"
        onRequestClose={() => setModalNotif(false)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Notificações</Text>
              <TouchableOpacity
                style={styles.closeBtn}
                onPress={() => setModalNotif(false)}
                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              >
                <Ionicons name="close" size={20} color={COLORS.ink} />
              </TouchableOpacity>
            </View>

            <View style={styles.modalBody}>
              {notificacoes.length === 0 ? (
                <Text style={styles.modalEmpty}>
                  Sem novas notificações no momento.
                </Text>
              ) : (
                notificacoes.map((item) => (
                  <View key={item.id} style={styles.notifItem}>
                    <Ionicons
                      name={item.tipo === 'tarefa' ? 'checkbox-outline' : 'notifications-outline'}
                      size={18}
                      color={COLORS.cyan}
                    />
                    <View style={styles.flex}>
                      <Text style={styles.notifTitle}>{item.titulo}</Text>
                      <Text style={styles.notifDesc}>{item.descricao}</Text>
                    </View>
                  </View>
                ))
              )}

              {tarefasPendentesCount > 0 && (
                <TouchableOpacity
                  style={styles.modalSecondaryBtn}
                  onPress={() => {
                    setModalNotif(false);
                    router.push('/tarefas' as never);
                  }}
                >
                  <Text style={styles.modalSecondaryText}>
                    Ver {tarefasPendentesCount} tarefa(s) pendente(s)
                  </Text>
                </TouchableOpacity>
              )}
            </View>

            <TouchableOpacity style={styles.modalCloseBtn} onPress={() => setModalNotif(false)}>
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
  header: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 16 },
  avatar: {
    width: 44,
    height: 44,
    borderRadius: 15,
    backgroundColor: COLORS.blueBtn,
    borderWidth: 1,
    borderColor: 'rgba(199, 213, 226, 0.5)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: { color: '#1E242C', fontWeight: '800', fontSize: 14 },
  greeting: { color: COLORS.muted, fontSize: 12 },
  userName: { color: COLORS.ink, fontSize: 16.5, fontWeight: '800' },
  iconBtn: {
    width: 42,
    height: 42,
    borderRadius: 14,
    backgroundColor: COLORS.card,
    borderWidth: 1,
    borderColor: COLORS.line,
    alignItems: 'center',
    justifyContent: 'center',
  },
  redDot: {
    position: 'absolute',
    top: 9,
    right: 10,
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: COLORS.red,
  },
  title: { color: COLORS.ink, fontSize: 24, fontWeight: '800' },
  subtitle: { color: COLORS.muted, fontSize: 13.5, marginTop: 4, marginBottom: 16, lineHeight: 20 },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: COLORS.card,
    borderWidth: 1,
    borderColor: COLORS.line,
    borderRadius: 15,
    paddingHorizontal: 14,
    marginBottom: 14,
  },
  searchInput: { flex: 1, color: COLORS.ink, fontSize: 14.5, paddingVertical: 13 },
  statsRow: { flexDirection: 'row', gap: 9, marginBottom: 6 },
  statCard: {
    flex: 1,
    backgroundColor: COLORS.card,
    borderWidth: 1,
    borderColor: COLORS.line,
    borderRadius: 16,
    padding: 12,
  },
  statNum: { color: COLORS.ink, fontSize: 18, fontWeight: '800' },
  statLbl: { color: COLORS.muted, fontSize: 11, marginTop: 4 },
  sectionLabel: {
    color: COLORS.muted,
    fontSize: 12,
    fontWeight: '800',
    letterSpacing: 1,
    marginTop: 18,
    marginBottom: 10,
    marginLeft: 2,
  },
  projectCard: {
    backgroundColor: COLORS.card,
    borderWidth: 1,
    borderColor: COLORS.line,
    borderRadius: 20,
    padding: 16,
    marginBottom: 12,
  },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', gap: 10 },
  projectTitle: { color: COLORS.ink, fontSize: 15.5, fontWeight: '800' },
  projectSeg: { color: COLORS.muted, fontSize: 12.5, marginTop: 3 },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: 99,
  },
  pillDot: { width: 6, height: 6, borderRadius: 3 },
  pillText: { fontSize: 10.5, fontWeight: '800' },
  metaRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 14, marginBottom: 8 },
  metaText: { color: COLORS.muted, fontSize: 12.5 },
  pctText: { color: COLORS.ink, fontWeight: '800', fontSize: 13 },
  progressTrack: { height: 8, borderRadius: 99, backgroundColor: '#333942', overflow: 'hidden' },
  progressFill: { height: '100%', borderRadius: 99, backgroundColor: COLORS.blueBtn },
  footRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 11 },
  footItem: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  footText: { color: COLORS.muted, fontSize: 12 },
  linkText: { color: COLORS.cyan, fontSize: 12.5, fontWeight: '700' },
  emptyCard: {
    backgroundColor: COLORS.card,
    borderWidth: 1,
    borderColor: COLORS.line,
    borderRadius: 20,
    padding: 24,
    marginBottom: 12,
    alignItems: 'center',
  },
  emptyText: { color: COLORS.muted, fontSize: 13.5, textAlign: 'center', lineHeight: 20 },
  retryBtn: {
    marginTop: 14,
    backgroundColor: COLORS.blueBtn,
    paddingHorizontal: 16,
    paddingVertical: 9,
    borderRadius: 12,
  },
  retryBtnText: { color: '#1E242C', fontWeight: '800', fontSize: 13 },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(10, 13, 18, 0.72)',
    justifyContent: 'center',
    padding: 20,
  },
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
  modalBody: { paddingVertical: 12, gap: 10 },
  modalEmpty: { color: COLORS.muted, fontSize: 13.5, textAlign: 'center', paddingVertical: 8 },
  notifItem: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    backgroundColor: COLORS.card2,
    borderWidth: 1,
    borderColor: '#3A404A',
    borderRadius: 14,
    padding: 12,
  },
  notifTitle: { color: COLORS.ink, fontSize: 13.5, fontWeight: '700' },
  notifDesc: { color: COLORS.muted, fontSize: 12, marginTop: 2 },
  modalSecondaryBtn: {
    alignItems: 'center',
    backgroundColor: 'rgba(185, 210, 232, 0.14)',
    borderRadius: 14,
    paddingVertical: 11,
  },
  modalSecondaryText: { color: COLORS.cyan, fontSize: 13.5, fontWeight: '700' },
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