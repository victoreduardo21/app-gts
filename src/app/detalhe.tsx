import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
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
import { router, useLocalSearchParams } from 'expo-router';
import Svg, { Circle, Defs, G, LinearGradient, Path, Pattern, Rect, Stop } from 'react-native-svg';
import * as SecureStore from 'expo-secure-store';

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
  tabbar: 'rgba(35, 39, 46, 0.96)',
};

const TOKEN_KEY = 'gts_cliente_token';

type StepState = 'done' | 'now' | 'todo';

interface ProjectDetail {
  _id: string;
  title: string;
  seg: string;
  descricao: string;
  observacao?: string | null;
  status: string;
  statusColor: string;
  statusBg: string;
  pct: number;
  stage: string;
  next: string;
  inicio?: string;
  equipe: string[];
  timeline: [StepState, string, string, string][];
}

function getApiUrl() {
  const raw = process.env.EXPO_PUBLIC_API_URL || 'http://192.168.15.69:5001';
  return raw.trim().replace(/\/+$/, '');
}

function formatarData(valor?: string | null, fallback = 'A definir') {
  if (!valor) return fallback;
  const data = new Date(valor);
  if (Number.isNaN(data.getTime())) return String(valor);
  return data.toLocaleDateString('pt-BR', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

function formatarDataCurta(valor?: string | null, fallback = '—') {
  if (!valor) return fallback;
  const data = new Date(valor);
  if (Number.isNaN(data.getTime())) return String(valor);
  return data.toLocaleDateString('pt-BR', {
    day: '2-digit',
    month: 'short',
  });
}

function getStatusStyle(status: string) {
  const s = status.toLowerCase();
  if (s.includes('análise') || s.includes('analise') || s.includes('pendente') || s.includes('pausado')) {
    return { statusColor: COLORS.amber, statusBg: 'rgba(245, 200, 96, 0.14)' };
  }
  if (s.includes('conclu') || s.includes('final') || s.includes('aprov') || s.includes('entregue')) {
    return { statusColor: COLORS.green, statusBg: 'rgba(95, 207, 158, 0.16)' };
  }
  return { statusColor: COLORS.cyan, statusBg: 'rgba(143, 182, 217, 0.16)' };
}

function montarTimeline(raw: any, pct: number, stage: string, status: string): [StepState, string, string, string][] {
  if (Array.isArray(raw?.timeline) && raw.timeline.length > 0) {
    return raw.timeline;
  }

  const inicioLabel = formatarDataCurta(raw?.dataInicio, 'Início');
  const fimLabel = formatarDataCurta(raw?.dataFim, 'Entrega');
  const entregue = pct >= 100 || status.toLowerCase() === 'entregue';

  const etapaEstado = (limiarDone: number, limiarNow: number): StepState => {
    if (entregue || pct >= limiarDone) return 'done';
    if (pct >= limiarNow) return 'now';
    return 'todo';
  };

  return [
    ['done', 'Briefing e escopo', raw?.descricao || 'Requisitos e vínculo com o cliente registrados', inicioLabel],
    [
      etapaEstado(35, 15),
      'Planejamento e arquitetura',
      'Estruturação técnica, fluxos e cronograma do projeto',
      pct >= 35 ? 'Concluído' : 'Em fila',
    ],
    [
      etapaEstado(75, 35),
      'Desenvolvimento',
      stage || 'Implementação das funcionalidades principais',
      !entregue && pct >= 35 && pct < 75 ? 'agora' : pct >= 75 ? 'Concluído' : 'Em fila',
    ],
    [
      etapaEstado(95, 75),
      'Testes e revisão',
      'Validação com a equipe e ajustes finais com você',
      !entregue && pct >= 75 && pct < 95 ? 'agora' : pct >= 95 ? 'Concluído' : 'Em fila',
    ],
    [
      entregue ? 'done' : 'todo',
      'Entrega e publicação',
      'Disponibilização final e acompanhamento GTS',
      fimLabel,
    ],
  ];
}

function normalizarDetalhe(raw: any): ProjectDetail {
  const status = String(raw?.status || 'Em andamento');
  const st = getStatusStyle(status);
  const pct = Number.isFinite(Number(raw?.pct ?? raw?.progresso))
    ? Math.max(0, Math.min(100, Number(raw?.pct ?? raw?.progresso)))
    : 0;
  const stage = String(raw?.stage || raw?.etapaAtual || raw?.etapa || status);
  const equipe = Array.isArray(raw?.funcionariosNomes)
    ? raw.funcionariosNomes.filter(Boolean)
    : raw?.funcionarioNome
      ? [String(raw.funcionarioNome)]
      : [];

  return {
    _id: String(raw?._id || raw?.id || ''),
    title: String(raw?.title || raw?.nomeProjeto || raw?.titulo || 'Projeto GTS'),
    seg: String(raw?.seg || raw?.categoria || raw?.segmento || 'Acompanhamento GTS'),
    descricao: String(raw?.descricao || 'Acompanhamento em tempo real pelo painel GTS.'),
    observacao: raw?.observacao || null,
    status,
    statusColor: st.statusColor,
    statusBg: st.statusBg,
    pct,
    stage,
    next: formatarData(raw?.dataFim || raw?.previsaoEntrega || raw?.delivery, 'A definir'),
    inicio: raw?.dataInicio ? formatarData(raw.dataInicio, 'A definir') : undefined,
    equipe,
    timeline: montarTimeline(raw, pct, stage, status),
  };
}

function CircuitBackground() {
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      <Svg width="100%" height="100%" viewBox="0 0 390 844" preserveAspectRatio="xMidYMid slice">
        <Defs>
          <Pattern id="dotGridDetalhe" width="26" height="26" patternUnits="userSpaceOnUse">
            <Circle cx="1" cy="1" r="1" fill="#333942" />
          </Pattern>
        </Defs>
        <Rect width="390" height="844" fill="url(#dotGridDetalhe)" />
        <G strokeWidth={1.3} fill="none">
          <Path d="M -10 120 H 84 L 116 152 H 400" stroke="#8FB6D9" strokeOpacity={0.16} />
          <Path d="M 400 320 H 312 L 280 352 V 460" stroke="#B9D2E8" strokeOpacity={0.14} />
          <Path d="M -10 610 H 72 L 106 644 V 760" stroke="#8FB6D9" strokeOpacity={0.14} />
        </G>
        <G opacity={0.28}>
          <Circle cx={84} cy={120} r={3} fill="#8FB6D9" />
          <Circle cx={312} cy={320} r={3} fill="#B9D2E8" />
          <Circle cx={72} cy={610} r={3} fill="#8FB6D9" />
        </G>
      </Svg>
    </View>
  );
}

export default function DetalheScreen() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const projetoId = String(id || '').trim();

  const [project, setProject] = useState<ProjectDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [erro, setErro] = useState('');

  const carregarDetalhe = useCallback(
    async (isRefresh = false) => {
      if (isRefresh) setRefreshing(true);
      else setLoading(true);
      setErro('');

      try {
        const token = await SecureStore.getItemAsync(TOKEN_KEY);
        if (!token) {
          setErro('Sessão não encontrada. Faça login novamente.');
          setProject(null);
          return;
        }

        const headers = {
          Authorization: `Bearer ${token}`,
          'Cache-Control': 'no-store',
        };

        if (projetoId) {
          const resDetalhe = await fetch(`${getApiUrl()}/api/app/v1/projetos/${projetoId}`, {
            headers,
          });
          if (resDetalhe.ok) {
            const dados = await resDetalhe.json().catch(() => ({}));
            const item = dados?.projeto || dados;
            if (item && (item._id || item.nomeProjeto || item.title)) {
              setProject(normalizarDetalhe(item));
              return;
            }
          }
        }

        // Fallback caso o backend ainda exponha apenas GET /api/app/v1/projetos
        const resLista = await fetch(`${getApiUrl()}/api/app/v1/projetos`, { headers });
        const dadosLista = await resLista.json().catch(() => ({}));
        if (!resLista.ok) {
          setErro(dadosLista?.erro || 'Não foi possível carregar os detalhes do projeto.');
          setProject(null);
          return;
        }

        const lista = Array.isArray(dadosLista?.projetos) ? dadosLista.projetos : [];
        const encontrado = lista.find((p: any) => String(p._id || p.id) === projetoId) || lista[0];

        if (!encontrado) {
          setErro('Projeto não encontrado para esta conta.');
          setProject(null);
          return;
        }

        setProject(normalizarDetalhe(encontrado));
      } catch {
        setErro('Sem conexão com o servidor para carregar o detalhe.');
        setProject(null);
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [projetoId]
  );

  useEffect(() => {
    carregarDetalhe(false);
  }, [carregarDetalhe]);

  const pct = project?.pct ?? 0;
  const circumference = 2 * Math.PI * 45;
  const strokeDashoffset = useMemo(
    () => circumference * (1 - Math.max(0, Math.min(100, pct)) / 100),
    [circumference, pct]
  );

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
      <StatusBar barStyle="light-content" backgroundColor={COLORS.bg} />
      <CircuitBackground />

      <ScrollView
        contentContainerStyle={styles.scroll}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => carregarDetalhe(true)}
            tintColor={COLORS.cyan}
          />
        }
      >
        <View style={styles.backRow}>
          <TouchableOpacity
            style={styles.iconBtn}
            onPress={() => router.back()}
            activeOpacity={0.8}
          >
            <Ionicons name="chevron-back" size={20} color={COLORS.ink} />
          </TouchableOpacity>

          <View style={styles.flex}>
            <Text style={styles.seg} numberOfLines={1}>
              {project?.seg || 'Detalhes do projeto'}
            </Text>
            <Text style={styles.headTitle} numberOfLines={1}>
              {project?.title || 'Carregando…'}
            </Text>
          </View>

          {project && (
            <View style={[styles.pill, { backgroundColor: project.statusBg }]}>
              <View style={[styles.pillDot, { backgroundColor: project.statusColor }]} />
              <Text style={[styles.pillText, { color: project.statusColor }]}>
                {project.status}
              </Text>
            </View>
          )}
        </View>

        {loading ? (
          <View style={styles.card}>
            <ActivityIndicator color={COLORS.cyan} />
            <Text style={[styles.tlDesc, { textAlign: 'center', marginTop: 10 }]}>
              Buscando andamento do projeto…
            </Text>
          </View>
        ) : erro || !project ? (
          <View style={styles.card}>
            <Text style={[styles.tlDesc, { textAlign: 'center' }]}>
              {erro || 'Não foi possível carregar este projeto.'}
            </Text>
            <TouchableOpacity style={styles.retryBtn} onPress={() => carregarDetalhe(false)}>
              <Text style={styles.retryBtnText}>Tentar novamente</Text>
            </TouchableOpacity>
          </View>
        ) : (
          <>
            <View style={styles.ringCard}>
              <View style={styles.ringWrap}>
                <Svg width={104} height={104} viewBox="0 0 104 104">
                  <Defs>
                    <LinearGradient id="ringGrad" x1="0" y1="0" x2="1" y2="1">
                      <Stop offset="0" stopColor="#8FB6D9" />
                      <Stop offset="1" stopColor="#B9D2E8" />
                    </LinearGradient>
                  </Defs>
                  <Circle
                    cx={52}
                    cy={52}
                    r={45}
                    fill="none"
                    stroke="#333942"
                    strokeWidth={10}
                  />
                  <Circle
                    cx={52}
                    cy={52}
                    r={45}
                    fill="none"
                    stroke="url(#ringGrad)"
                    strokeWidth={10}
                    strokeLinecap="round"
                    strokeDasharray={circumference}
                    strokeDashoffset={strokeDashoffset}
                    rotation={-90}
                    origin="52, 52"
                  />
                </Svg>
                <View style={styles.ringCenter}>
                  <Text style={styles.ringPct}>{pct}%</Text>
                  <Text style={styles.ringLbl}>concluído</Text>
                </View>
              </View>

              <View style={styles.flex}>
                <Text style={styles.ringStage}>{project.stage}</Text>
                <Text style={styles.ringNext}>
                  Previsão de entrega: <Text style={styles.ringDate}>{project.next}</Text>.
                </Text>
                {project.inicio && (
                  <Text style={[styles.ringNext, { marginTop: 2 }]}>
                    Início: <Text style={styles.ringDate}>{project.inicio}</Text>
                  </Text>
                )}
              </View>
            </View>

            <Text style={styles.sectionLabel}>RESUMO E EQUIPE</Text>
            <View style={styles.card}>
              <Text style={styles.tlDesc}>{project.descricao}</Text>
              {project.equipe.length > 0 && (
                <Text style={[styles.ringNext, { marginTop: 10 }]}>
                  Equipe: <Text style={styles.ringDate}>{project.equipe.join(', ')}</Text>
                </Text>
              )}
              {project.observacao && (
                <Text style={[styles.ringNext, { marginTop: 8 }]}>
                  OBS: <Text style={styles.ringDate}>{project.observacao}</Text>
                </Text>
              )}
            </View>

            <Text style={styles.sectionLabel}>ETAPAS DO PROJETO</Text>
            <View style={styles.card}>
              {project.timeline.map(([state, title, desc, when], index) => {
                const isLast = index === project.timeline.length - 1;
                return (
                  <View key={`${title}-${index}`} style={styles.tlItem}>
                    {!isLast && (
                      <View
                        style={[
                          styles.tlLine,
                          state === 'done' && { backgroundColor: COLORS.green },
                        ]}
                      />
                    )}

                    <View
                      style={[
                        styles.tlDot,
                        state === 'done' && styles.tlDotDone,
                        state === 'now' && styles.tlDotNow,
                      ]}
                    >
                      {state === 'done' ? (
                        <Ionicons name="checkmark" size={14} color={COLORS.green} />
                      ) : (
                        <Text
                          style={[
                            styles.tlDotText,
                            state === 'now' && { color: COLORS.cyan },
                          ]}
                        >
                          {index + 1}
                        </Text>
                      )}
                    </View>

                    <View style={styles.flex}>
                      <Text style={styles.tlTitle}>{title}</Text>
                      <Text style={styles.tlDesc}>{desc}</Text>
                    </View>

                    <Text style={styles.tlWhen}>{when}</Text>
                  </View>
                );
              })}
            </View>
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  safe: { flex: 1, backgroundColor: COLORS.bg },
  scroll: { padding: 18, paddingBottom: 38 },
  backRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 16 },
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
  seg: { color: COLORS.muted, fontSize: 12 },
  headTitle: { color: COLORS.ink, fontSize: 15.5, fontWeight: '800' },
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
  ringCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
    backgroundColor: COLORS.card,
    borderWidth: 1,
    borderColor: COLORS.line,
    borderRadius: 20,
    padding: 16,
  },
  ringWrap: { width: 104, height: 104, alignItems: 'center', justifyContent: 'center' },
  ringCenter: { position: 'absolute', alignItems: 'center' },
  ringPct: { color: COLORS.ink, fontSize: 22, fontWeight: '800' },
  ringLbl: { color: COLORS.muted, fontSize: 10 },
  ringStage: { color: COLORS.ink, fontSize: 15, fontWeight: '800', lineHeight: 20 },
  ringNext: { color: COLORS.muted, fontSize: 13, lineHeight: 19, marginTop: 6 },
  ringDate: { color: COLORS.ink, fontWeight: '700' },
  sectionLabel: {
    color: COLORS.muted,
    fontSize: 12,
    fontWeight: '800',
    letterSpacing: 1,
    marginTop: 20,
    marginBottom: 10,
    marginLeft: 2,
  },
  card: {
    backgroundColor: COLORS.card,
    borderWidth: 1,
    borderColor: COLORS.line,
    borderRadius: 20,
    padding: 16,
  },
  tlItem: { flexDirection: 'row', alignItems: 'flex-start', gap: 12, paddingBottom: 18, position: 'relative' },
  tlLine: {
    position: 'absolute',
    left: 14,
    top: 30,
    bottom: 0,
    width: 2,
    backgroundColor: '#454C57',
  },
  tlDot: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: COLORS.card2,
    borderWidth: 1,
    borderColor: COLORS.line,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 1,
  },
  tlDotDone: {
    backgroundColor: 'rgba(95, 207, 158, 0.16)',
    borderColor: 'rgba(95, 207, 158, 0.5)',
  },
  tlDotNow: {
    backgroundColor: 'rgba(185, 210, 232, 0.15)',
    borderColor: COLORS.cyan,
  },
  tlDotText: { color: COLORS.faint, fontSize: 12, fontWeight: '800' },
  tlTitle: { color: COLORS.ink, fontSize: 14, fontWeight: '700' },
  tlDesc: { color: COLORS.muted, fontSize: 12.5, lineHeight: 18, marginTop: 2 },
  tlWhen: { color: COLORS.faint, fontSize: 11.5, marginTop: 2 },
  retryBtn: {
    marginTop: 14,
    alignSelf: 'center',
    backgroundColor: COLORS.blueBtn,
    paddingHorizontal: 16,
    paddingVertical: 9,
    borderRadius: 12,
  },
  retryBtnText: { color: '#1E242C', fontWeight: '800', fontSize: 13 },
});