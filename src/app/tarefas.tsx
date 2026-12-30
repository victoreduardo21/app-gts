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
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import Svg, { Circle, Defs, G, Path, Pattern, Rect } from 'react-native-svg';
import * as SecureStore from 'expo-secure-store';
import * as Notifications from 'expo-notifications';
import Constants from 'expo-constants';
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
const SEEN_TASKS_KEY = 'gts_cliente_seen_tasks_v1';

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldPlaySound: true,
    shouldSetBadge: true,
    shouldShowBanner: true,
    shouldShowList: true,
  }),
});

type FilterKey = 'all' | 'voce' | 'gts' | 'done';

interface TaskItem {
  id: string;
  title: string;
  sub: string;
  owner: 'voce' | 'gts';
  state: 'open' | 'done';
  due?: string;
  hot?: boolean;
  body: string;
}

interface ReuniaoItem {
  id: string;
  titulo: string;
  descricao: string;
  confirmada: boolean;
}

function getApiUrl() {
  const raw = process.env.EXPO_PUBLIC_API_URL || 'http://192.168.15.69:5001';
  return raw.trim().replace(/\/+$/, '');
}

function formatarPrazo(data?: string, horario?: string) {
  if (!data) return undefined;
  const partes = String(data).split('-');
  const dataCurta =
    partes.length === 3 ? `${partes[2]}/${partes[1]}` : String(data);
  return horario ? `${dataCurta} · ${horario}` : dataCurta;
}

async function registrarPushNoBackend(tokenAuth: string) {
  try {
    if (Platform.OS === 'android') {
      await Notifications.setNotificationChannelAsync('tarefas', {
        name: 'Tarefas e Reuniões',
        importance: Notifications.AndroidImportance.HIGH,
        vibrationPattern: [0, 250, 250, 250],
      });
    }

    const perms = await Notifications.getPermissionsAsync();
    let status = perms.status;
    if (status !== 'granted') {
      const req = await Notifications.requestPermissionsAsync();
      status = req.status;
    }
    if (status !== 'granted') return;

    const projectId =
      Constants?.expoConfig?.extra?.eas?.projectId ||
      Constants?.easConfig?.projectId;

    const pushTokenRes = projectId
      ? await Notifications.getExpoPushTokenAsync({ projectId })
      : await Notifications.getExpoPushTokenAsync();

    const expoPushToken = pushTokenRes?.data;
    if (!expoPushToken) return;

    await fetch(`${getApiUrl()}/api/app/v1/dispositivos/push-token`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${tokenAuth}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        expoPushToken,
        plataforma: Platform.OS,
      }),
    });
  } catch {
    // Não bloqueia o ecrã se o ambiente não suportar push (ex.: Expo Go sem projectId)
  }
}

function CircuitBackground() {
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      <Svg width="100%" height="100%" viewBox="0 0 390 844" preserveAspectRatio="xMidYMid slice">
        <Defs>
          <Pattern id="dotGridTarefas" width="26" height="26" patternUnits="userSpaceOnUse">
            <Circle cx="1" cy="1" r="1" fill="#333942" />
          </Pattern>
        </Defs>
        <Rect width="390" height="844" fill="url(#dotGridTarefas)" />
        <G strokeWidth={1.3} fill="none">
          <Path d="M -10 150 H 88 L 122 184 H 400" stroke="#8FB6D9" strokeOpacity={0.16} />
          <Path d="M 400 380 H 316 L 284 412 V 530" stroke="#B9D2E8" strokeOpacity={0.14} />
          <Path d="M -10 660 H 78 L 110 692 V 800" stroke="#8FB6D9" strokeOpacity={0.14} />
        </G>
        <G opacity={0.28}>
          <Circle cx={88} cy={150} r={3} fill="#8FB6D9" />
          <Circle cx={316} cy={380} r={3} fill="#B9D2E8" />
          <Circle cx={78} cy={660} r={3} fill="#8FB6D9" />
        </G>
      </Svg>
    </View>
  );
}

export default function TarefasScreen() {
  const [filter, setFilter] = useState<FilterKey>('all');
  const [tasks, setTasks] = useState<TaskItem[]>([]);
  const [reuniao, setReuniao] = useState<ReuniaoItem | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [erro, setErro] = useState('');
  const [selectedTask, setSelectedTask] = useState<TaskItem | null>(null);
  const [toastMsg, setToastMsg] = useState('');
  const [toastErro, setToastErro] = useState(false);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pushRegistradoRef = useRef(false);

  const mostrarToast = useCallback((msg: string, isErro = false) => {
    setToastErro(isErro);
    setToastMsg(msg);
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => setToastMsg(''), 2800);
  }, []);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    };
  }, []);

  const carregarTarefas = useCallback(
    async (isRefresh = false) => {
      if (isRefresh) setRefreshing(true);
      else setLoading(true);
      setErro('');

      try {
        const token = await SecureStore.getItemAsync(TOKEN_KEY);
        if (!token) {
          setTasks([]);
          setReuniao(null);
          setErro('Sessão não encontrada. Faça login novamente.');
          return;
        }

        if (!pushRegistradoRef.current) {
          pushRegistradoRef.current = true;
          registrarPushNoBackend(token);
        }

        const res = await fetch(`${getApiUrl()}/api/app/v1/tarefas`, {
          headers: {
            Authorization: `Bearer ${token}`,
            'Cache-Control': 'no-store',
          },
        });

        const dados = await res.json().catch(() => ({}));
        if (!res.ok) {
          setTasks([]);
          setReuniao(null);
          setErro(dados?.erro || 'Não foi possível carregar as suas tarefas.');
          return;
        }

        const lista = Array.isArray(dados?.tarefas) ? dados.tarefas : [];
        const normalizadas: TaskItem[] = lista.map((t: any, idx: number) => ({
          id: String(t._id || t.id || `task-${idx}`),
          title: String(t.titulo || t.title || 'Tarefa do projeto'),
          sub: String(t.projetoNome || t.categoria || t.sub || 'Associada ao seu projeto'),
          owner: t.responsavel === 'gts' || t.owner === 'gts' ? 'gts' : 'voce',
          state: t.concluida || t.status === 'concluida' || t.state === 'done' ? 'done' : 'open',
          due: t.prazo || t.due || formatarPrazo(t.data, t.horario),
          hot: Boolean(t.urgente || t.hot || t.prioridade === 'alta'),
          body: String(t.descricao || t.body || 'Acompanhe e marque quando concluir.'),
        }));

        try {
          const rawVistas = await SecureStore.getItemAsync(SEEN_TASKS_KEY);
          const vistas = new Set<string>(rawVistas ? JSON.parse(rawVistas) : []);
          const novasAbertas = normalizadas.filter(
            (t) => t.state === 'open' && !vistas.has(t.id)
          );

          if (vistas.size > 0 && novasAbertas.length > 0) {
            const primeira = novasAbertas[0];
            mostrarToast(`Nova tarefa: ${primeira.title}`);
            await Notifications.scheduleNotificationAsync({
              content: {
                title: 'Nova tarefa no GTS Conect',
                body:
                  novasAbertas.length === 1
                    ? primeira.title
                    : `${novasAbertas.length} novas tarefas associadas ao seu projeto.`,
              },
              trigger: null,
            });
          }

          await SecureStore.setItemAsync(
            SEEN_TASKS_KEY,
            JSON.stringify(normalizadas.map((t) => t.id))
          );
        } catch {
          // ignora falha de armazenamento/notificação local
        }

        setTasks(normalizadas);

        if (dados?.reuniao) {
          setReuniao({
            id: String(dados.reuniao._id || dados.reuniao.id || 'atual'),
            titulo: String(dados.reuniao.titulo || 'Reunião de alinhamento'),
            descricao: String(dados.reuniao.descricao || 'Reunião marcada · confirme a presença'),
            confirmada: Boolean(dados.reuniao.confirmada),
          });
        } else {
          setReuniao(null);
        }
      } catch {
        setTasks([]);
        setReuniao(null);
        setErro('Sem ligação com o servidor para carregar as tarefas.');
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [mostrarToast]
  );

  useEffect(() => {
    carregarTarefas(false);
  }, [carregarTarefas]);

  const openClientCount = useMemo(
    () => tasks.filter((t) => t.owner === 'voce' && t.state === 'open').length,
    [tasks]
  );

  useEffect(() => {
    Notifications.setBadgeCountAsync(openClientCount).catch(() => {});
  }, [openClientCount]);

  const doneCount = useMemo(() => tasks.filter((t) => t.state === 'done').length, [tasks]);
  const totalCount = Math.max(tasks.length, 1);
  const pctWeekly = tasks.length > 0 ? Math.min(100, Math.round((doneCount / totalCount) * 100)) : 0;

  const filteredTasks = useMemo(() => {
    if (filter === 'all') return tasks;
    if (filter === 'done') return tasks.filter((t) => t.state === 'done');
    return tasks.filter((t) => t.owner === filter);
  }, [filter, tasks]);

  const toggleTaskState = async (task: TaskItem) => {
    const nextState: 'open' | 'done' = task.state === 'done' ? 'open' : 'done';
    setTasks((prev) => prev.map((t) => (t.id === task.id ? { ...t, state: nextState } : t)));
    setSelectedTask(null);

    try {
      const token = await SecureStore.getItemAsync(TOKEN_KEY);
      if (!token) throw new Error('Sem token');

      const res = await fetch(`${getApiUrl()}/api/app/v1/tarefas/${task.id}/concluir`, {
        method: 'PATCH',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ concluida: nextState === 'done' }),
      });

      if (!res.ok) throw new Error('Falha ao atualizar');
    } catch {
      setTasks((prev) => prev.map((t) => (t.id === task.id ? { ...t, state: task.state } : t)));
      mostrarToast('Não foi possível atualizar a tarefa.', true);
    }
  };

  const confirmarReuniao = async () => {
    if (!reuniao || reuniao.confirmada) return;
    setReuniao((prev) => (prev ? { ...prev, confirmada: true } : prev));
    mostrarToast('Presença confirmada na reunião.');

    try {
      const token = await SecureStore.getItemAsync(TOKEN_KEY);
      if (!token) return;
      await fetch(`${getApiUrl()}/api/app/v1/reunioes/${reuniao.id}/confirmar`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
      });
    } catch {
      mostrarToast('Erro ao confirmar presença no servidor.', true);
    }
  };

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
      <StatusBar barStyle="light-content" backgroundColor={COLORS.bg} />
      <CircuitBackground />

      {toastMsg ? (
        <View style={[styles.toast, toastErro && styles.toastErro]} pointerEvents="none">
          <Ionicons
            name={toastErro ? 'alert-circle' : 'checkmark-circle'}
            size={18}
            color={toastErro ? COLORS.red : COLORS.green}
          />
          <Text style={styles.toastText}>{toastMsg}</Text>
        </View>
      ) : null}

      <ScrollView
        contentContainerStyle={styles.scroll}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => carregarTarefas(true)}
            tintColor={COLORS.cyan}
          />
        }
      >
        <Text style={styles.title}>Tarefas</Text>
        <Text style={styles.subtitle}>
          Reuniões marcadas, o que depende de si e o que a GTS está a executar.
        </Text>

        {reuniao && (
          <View style={styles.meetingCard}>
            <View style={styles.meetingCal}>
              <Ionicons name="calendar-outline" size={22} color={COLORS.cyan} />
            </View>
            <View style={styles.flex}>
              <Text style={styles.meetingTitle}>{reuniao.titulo}</Text>
              <Text style={styles.meetingSub}>{reuniao.descricao}</Text>
            </View>
            <TouchableOpacity
              style={[styles.meetingBtn, reuniao.confirmada && styles.meetingBtnDone]}
              disabled={reuniao.confirmada}
              onPress={confirmarReuniao}
            >
              <Text
                style={[
                  styles.meetingBtnText,
                  reuniao.confirmada && styles.meetingBtnTextDone,
                ]}
              >
                {reuniao.confirmada ? 'Confirmado ✓' : 'Confirmar'}
              </Text>
            </TouchableOpacity>
          </View>
        )}

        <View style={styles.card}>
          <View style={styles.rowBetween}>
            <Text style={styles.cardTitle}>Progresso das tarefas</Text>
            <View style={styles.greenPill}>
              <View style={styles.greenDot} />
              <Text style={styles.greenPillText}>
                {doneCount} de {tasks.length} concluídas
              </Text>
            </View>
          </View>
          <View style={styles.progressTrack}>
            <View style={[styles.progressFill, { width: `${pctWeekly}%` }]} />
          </View>
          <Text style={styles.cardHint}>
            {openClientCount} {openClientCount === 1 ? 'tarefa depende' : 'tarefas dependem'} de si.
          </Text>
        </View>

        <View style={styles.chips}>
          {[
            { key: 'all', label: 'Todas' },
            { key: 'voce', label: 'Para si' },
            { key: 'gts', label: 'Equipa GTS' },
            { key: 'done', label: 'Concluídas' },
          ].map((chip) => {
            const active = filter === chip.key;
            return (
              <TouchableOpacity
                key={chip.key}
                style={[styles.chip, active && styles.chipActive]}
                onPress={() => setFilter(chip.key as FilterKey)}
                activeOpacity={0.85}
              >
                <Text style={[styles.chipText, active && styles.chipTextActive]}>{chip.label}</Text>
              </TouchableOpacity>
            );
          })}
        </View>

        {loading ? (
          <View style={styles.emptyCard}>
            <ActivityIndicator color={COLORS.cyan} />
            <Text style={[styles.emptyText, { marginTop: 10 }]}>A carregar tarefas…</Text>
          </View>
        ) : erro ? (
          <View style={styles.emptyCard}>
            <Text style={styles.emptyText}>{erro}</Text>
            <TouchableOpacity style={styles.retryBtn} onPress={() => carregarTarefas(false)}>
              <Text style={styles.retryBtnText}>Tentar novamente</Text>
            </TouchableOpacity>
          </View>
        ) : filteredTasks.length === 0 ? (
          <View style={styles.emptyCard}>
            <Text style={styles.emptyText}>
              {tasks.length === 0
                ? 'Nenhuma tarefa associada à sua conta ainda.'
                : 'Nenhuma tarefa neste filtro.'}
            </Text>
          </View>
        ) : (
          filteredTasks.map((task) => {
            const isDone = task.state === 'done';
            const isClient = task.owner === 'voce';
            return (
              <TouchableOpacity
                key={task.id}
                style={[styles.taskCard, isDone && styles.taskCardDone]}
                activeOpacity={0.86}
                onPress={() => setSelectedTask(task)}
              >
                <TouchableOpacity
                  style={[
                    styles.checkBox,
                    isDone && styles.checkBoxDone,
                    !isDone && task.hot && styles.checkBoxHot,
                  ]}
                  onPress={() => toggleTaskState(task)}
                  hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                >
                  {isDone && <Ionicons name="checkmark" size={15} color="#06281C" />}
                </TouchableOpacity>

                <View style={styles.flex}>
                  <Text style={[styles.taskTitle, isDone && styles.taskTitleDone]}>{task.title}</Text>
                  <Text style={styles.taskSub}>{task.sub}</Text>
                </View>

                <View style={styles.side}>
                  {!isDone && task.due && (
                    <Text style={[styles.due, task.hot && styles.dueHot]}>{task.due}</Text>
                  )}
                  <View
                    style={[
                      styles.ownerPill,
                      isDone
                        ? styles.pillGreenBg
                        : isClient
                          ? styles.pillAmberBg
                          : styles.pillBlueBg,
                    ]}
                  >
                    <Text
                      style={[
                        styles.ownerPillText,
                        isDone
                          ? { color: COLORS.green }
                          : isClient
                            ? { color: COLORS.amber }
                            : { color: COLORS.cyan },
                      ]}
                    >
                      {isDone ? 'Concluída' : isClient ? 'Para si' : 'Equipa GTS'}
                    </Text>
                  </View>
                </View>
              </TouchableOpacity>
            );
          })
        )}
      </ScrollView>

      <Modal
        visible={!!selectedTask}
        transparent
        animationType="fade"
        onRequestClose={() => setSelectedTask(null)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>{selectedTask?.title}</Text>
            <Text style={styles.modalBody}>{selectedTask?.body}</Text>

            <View style={styles.modalActions}>
              {selectedTask && (
                <TouchableOpacity
                  style={styles.modalGhostBtn}
                  onPress={() => toggleTaskState(selectedTask)}
                >
                  <Text style={styles.modalGhostText}>
                    {selectedTask.state === 'done' ? 'Reabrir tarefa' : 'Marcar concluída'}
                  </Text>
                </TouchableOpacity>
              )}
              <TouchableOpacity
                style={styles.modalPrimaryBtn}
                onPress={() => setSelectedTask(null)}
              >
                <Text style={styles.modalPrimaryText}>Entendido</Text>
              </TouchableOpacity>
            </View>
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
  toast: {
    position: 'absolute',
    top: 56,
    left: 18,
    right: 18,
    zIndex: 50,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: COLORS.card2,
    borderWidth: 1,
    borderColor: 'rgba(95, 207, 158, 0.45)',
    borderRadius: 16,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  toastErro: { borderColor: 'rgba(251, 113, 133, 0.45)' },
  toastText: { color: COLORS.ink, fontSize: 13, fontWeight: '700', flex: 1 },
  title: { color: COLORS.ink, fontSize: 25, fontWeight: '800', marginTop: 8 },
  subtitle: { color: COLORS.muted, fontSize: 13.5, marginTop: 4, marginBottom: 14, lineHeight: 20 },
  meetingCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: 'rgba(143, 182, 217, 0.16)',
    borderWidth: 1,
    borderColor: '#5B6B7A',
    borderRadius: 20,
    padding: 14,
    marginBottom: 14,
  },
  meetingCal: {
    width: 44,
    height: 44,
    borderRadius: 14,
    backgroundColor: 'rgba(185, 210, 232, 0.14)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  meetingTitle: { color: COLORS.ink, fontWeight: '700', fontSize: 14 },
  meetingSub: { color: COLORS.muted, fontSize: 12, marginTop: 2 },
  meetingBtn: {
    backgroundColor: COLORS.blueBtn,
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: 12,
  },
  meetingBtnDone: {
    backgroundColor: 'rgba(95, 207, 158, 0.18)',
    borderWidth: 1,
    borderColor: 'rgba(95, 207, 158, 0.45)',
  },
  meetingBtnText: { color: '#1E242C', fontWeight: '800', fontSize: 12.5 },
  meetingBtnTextDone: { color: COLORS.green },
  card: {
    backgroundColor: COLORS.card,
    borderWidth: 1,
    borderColor: COLORS.line,
    borderRadius: 20,
    padding: 16,
    marginBottom: 16,
  },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 },
  cardTitle: { color: COLORS.ink, fontSize: 15, fontWeight: '800' },
  greenPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(95, 207, 158, 0.14)',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 99,
  },
  greenDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: COLORS.green },
  greenPillText: { color: '#8FE3BC', fontSize: 11, fontWeight: '800' },
  progressTrack: { height: 8, borderRadius: 99, backgroundColor: '#333942', overflow: 'hidden' },
  progressFill: { height: '100%', borderRadius: 99, backgroundColor: COLORS.blueBtn },
  cardHint: { color: COLORS.muted, fontSize: 12.5, marginTop: 10 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 14 },
  chip: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 99,
    borderWidth: 1,
    borderColor: COLORS.line,
    backgroundColor: COLORS.card,
  },
  chipActive: { backgroundColor: COLORS.blueBtn, borderColor: COLORS.blueBtn },
  chipText: { color: COLORS.muted, fontSize: 13, fontWeight: '700' },
  chipTextActive: { color: '#1E242C' },
  taskCard: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
    backgroundColor: COLORS.card,
    borderWidth: 1,
    borderColor: COLORS.line,
    borderRadius: 18,
    padding: 15,
    marginBottom: 10,
  },
  taskCardDone: { opacity: 0.82 },
  checkBox: {
    width: 26,
    height: 26,
    borderRadius: 8,
    borderWidth: 2,
    borderColor: COLORS.line,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 1,
  },
  checkBoxDone: { backgroundColor: COLORS.green, borderColor: COLORS.green },
  checkBoxHot: { borderColor: COLORS.amber },
  taskTitle: { color: COLORS.ink, fontSize: 14.5, fontWeight: '700', lineHeight: 20 },
  taskTitleDone: { color: COLORS.muted, textDecorationLine: 'line-through' },
  taskSub: { color: COLORS.muted, fontSize: 12.5, marginTop: 3 },
  side: { alignItems: 'flex-end', gap: 6 },
  due: { color: COLORS.faint, fontSize: 11 },
  dueHot: { color: COLORS.amber, fontWeight: '800' },
  ownerPill: { paddingHorizontal: 9, paddingVertical: 4, borderRadius: 99 },
  pillGreenBg: { backgroundColor: 'rgba(95, 207, 158, 0.14)' },
  pillAmberBg: { backgroundColor: 'rgba(245, 200, 96, 0.14)' },
  pillBlueBg: { backgroundColor: 'rgba(143, 182, 217, 0.16)' },
  ownerPillText: { fontSize: 10.5, fontWeight: '800' },
  emptyCard: {
    backgroundColor: COLORS.card,
    borderWidth: 1,
    borderColor: COLORS.line,
    borderRadius: 18,
    padding: 24,
  },
  emptyText: { color: COLORS.muted, textAlign: 'center', fontSize: 13.5 },
  retryBtn: {
    marginTop: 14,
    alignSelf: 'center',
    backgroundColor: COLORS.blueBtn,
    paddingHorizontal: 16,
    paddingVertical: 9,
    borderRadius: 12,
  },
  retryBtnText: { color: '#1E242C', fontWeight: '800', fontSize: 13 },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(3, 7, 14, 0.72)',
    justifyContent: 'flex-end',
  },
  modalCard: {
    backgroundColor: COLORS.card2,
    borderTopLeftRadius: 26,
    borderTopRightRadius: 26,
    borderWidth: 1,
    borderColor: COLORS.line,
    padding: 22,
  },
  modalTitle: { color: COLORS.ink, fontSize: 18, fontWeight: '800', marginBottom: 8 },
  modalBody: { color: COLORS.muted, fontSize: 14, lineHeight: 21, marginBottom: 18 },
  modalActions: { flexDirection: 'row', gap: 10 },
  modalGhostBtn: {
    flex: 1,
    backgroundColor: COLORS.card,
    borderWidth: 1,
    borderColor: COLORS.line,
    borderRadius: 14,
    paddingVertical: 13,
    alignItems: 'center',
  },
  modalGhostText: { color: COLORS.ink, fontWeight: '700', fontSize: 13.5 },
  modalPrimaryBtn: {
    flex: 1,
    backgroundColor: COLORS.blueBtn,
    borderRadius: 14,
    paddingVertical: 13,
    alignItems: 'center',
  },
  modalPrimaryText: { color: '#1E242C', fontWeight: '800', fontSize: 14 },
});