import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Image,
  Linking,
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
const AVISOS_VISTOS_KEY = 'gts_avisos_vistos_ids';

type TipoAviso = 'novidade' | 'promocao' | 'manutencao' | 'geral';
type FiltroAviso = 'todos' | TipoAviso;

interface AvisoItem {
  _id: string;
  titulo: string;
  mensagem: string;
  tipo: TipoAviso;
  imagemUrl?: string | null;
  linkUrl?: string | null;
  linkTexto?: string | null;
  createdAt?: string;
}

function getApiUrl() {
  const raw = process.env.EXPO_PUBLIC_API_URL || 'http://192.168.15.69:5000';
  return raw.trim().replace(/\/+$/, '');
}

function normalizarTipo(valor?: string): TipoAviso {
  const t = String(valor || '').toLowerCase();
  if (t.includes('promo') || t.includes('publi') || t.includes('oferta')) return 'promocao';
  if (t.includes('manut') || t.includes('alerta')) return 'manutencao';
  if (t.includes('novid') || t.includes('lanc')) return 'novidade';
  return 'geral';
}

function getTipoMeta(tipo: TipoAviso) {
  switch (tipo) {
    case 'promocao':
      return { label: 'Publicidade', color: COLORS.green, bg: 'rgba(95, 207, 158, 0.16)' };
    case 'manutencao':
      return { label: 'Aviso', color: COLORS.amber, bg: 'rgba(245, 200, 96, 0.15)' };
    case 'novidade':
      return { label: 'Novidade', color: COLORS.cyan, bg: 'rgba(143, 182, 217, 0.18)' };
    default:
      return { label: 'Geral GTS', color: COLORS.muted, bg: 'rgba(169, 180, 192, 0.14)' };
  }
}

function formatarDataAviso(valor?: string) {
  if (!valor) return 'Agora';
  const d = new Date(valor);
  if (Number.isNaN(d.getTime())) return valor;
  return d.toLocaleDateString('pt-BR', {
    day: '2-digit',
    month: 'short',
  });
}

function CircuitBackground() {
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      <Svg width="100%" height="100%" viewBox="0 0 390 844" preserveAspectRatio="xMidYMid slice">
        <Defs>
          <Pattern id="dotGridAvisos" width="26" height="26" patternUnits="userSpaceOnUse">
            <Circle cx="1" cy="1" r="1" fill="#333942" />
          </Pattern>
        </Defs>
        <Rect width="390" height="844" fill="url(#dotGridAvisos)" />
        <G strokeWidth={1.3} fill="none">
          <Path d="M -10 140 H 86 L 120 174 H 400" stroke="#8FB6D9" strokeOpacity={0.16} />
          <Path d="M 400 360 H 314 L 282 392 V 510" stroke="#B9D2E8" strokeOpacity={0.14} />
          <Path d="M -10 650 H 74 L 106 682 V 790" stroke="#8FB6D9" strokeOpacity={0.14} />
        </G>
        <G opacity={0.28}>
          <Circle cx={86} cy={140} r={3} fill="#8FB6D9" />
          <Circle cx={314} cy={360} r={3} fill="#B9D2E8" />
          <Circle cx={74} cy={650} r={3} fill="#8FB6D9" />
        </G>
      </Svg>
    </View>
  );
}

const FILTROS: { key: FiltroAviso; label: string }[] = [
  { key: 'todos', label: 'Todos' },
  { key: 'novidade', label: 'Novidades' },
  { key: 'promocao', label: 'Publicidade' },
  { key: 'manutencao', label: 'Alertas' },
];

export default function AvisosScreen() {
  const [avisos, setAvisos] = useState<AvisoItem[]>([]);
  const [vistosIds, setVistosIds] = useState<string[]>([]);
  const [filtro, setFiltro] = useState<FiltroAviso>('todos');
  const [imagensQuebradas, setImagensQuebradas] = useState<Record<string, boolean>>({});
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [erroApi, setErroApi] = useState('');

  const marcarComoVistos = useCallback(async (lista: AvisoItem[]) => {
    if (lista.length === 0) return;
    try {
      const atualRaw = await SecureStore.getItemAsync(AVISOS_VISTOS_KEY);
      const atuais: string[] = atualRaw ? JSON.parse(atualRaw) : [];
      const mesclados = Array.from(new Set([...atuais, ...lista.map((a) => a._id)]));
      setVistosIds(mesclados);
      await SecureStore.setItemAsync(AVISOS_VISTOS_KEY, JSON.stringify(mesclados));
    } catch {
      // ignora falha de storage
    }
  }, []);

  const carregarDados = useCallback(
    async (isRefresh = false) => {
      if (isRefresh) setRefreshing(true);
      else setLoading(true);
      setErroApi('');

      try {
        const [token, vistosRaw] = await Promise.all([
          SecureStore.getItemAsync(TOKEN_KEY),
          SecureStore.getItemAsync(AVISOS_VISTOS_KEY),
        ]);

        if (vistosRaw) {
          try {
            const parsed = JSON.parse(vistosRaw);
            if (Array.isArray(parsed)) setVistosIds(parsed.map(String));
          } catch {
            // ignora JSON inválido
          }
        }

        const headers: Record<string, string> = { 'Cache-Control': 'no-store' };
        if (token) headers.Authorization = `Bearer ${token}`;

        const resAvisos = await fetch(`${getApiUrl()}/api/app/v1/avisos`, { headers });

        if (!resAvisos.ok) {
          setAvisos([]);
          setErroApi('Não foi possível carregar as novidades no momento.');
          return;
        }

        const dados = await resAvisos.json().catch(() => ({}));
        const rawLista = Array.isArray(dados?.avisos)
          ? dados.avisos
          : Array.isArray(dados)
            ? dados
            : [];

        const normalizados: AvisoItem[] = rawLista
          .filter((item: any) => item?.ativo !== false)
          .map((item: any, idx: number) => ({
            _id: String(item._id || item.id || `aviso-${idx}`),
            titulo: String(item.titulo || item.title || 'Comunicado GTS'),
            mensagem: String(item.mensagem || item.descricao || item.texto || ''),
            tipo: normalizarTipo(item.tipo || item.categoria),
            imagemUrl: item.imagemUrl || item.bannerUrl || null,
            linkUrl: item.linkUrl || item.url || null,
            linkTexto: item.linkTexto || 'Saiba mais',
            createdAt: item.createdAt || item.data || null,
          }));

        setAvisos(normalizados);
        await marcarComoVistos(normalizados);
      } catch {
        setAvisos([]);
        setErroApi('Sem conexão com o servidor de novidades.');
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [marcarComoVistos]
  );

  useEffect(() => {
    carregarDados(false);
  }, [carregarDados]);

  const filtrados = useMemo(() => {
    if (filtro === 'todos') return avisos;
    return avisos.filter((a) => a.tipo === filtro);
  }, [avisos, filtro]);

  const abrirLink = async (url?: string | null) => {
    if (!url) return;
    try {
      const ok = await Linking.canOpenURL(url);
      if (!ok) {
        Alert.alert('Link indisponível', 'Não foi possível abrir este endereço no aparelho.');
        return;
      }
      await Linking.openURL(url);
    } catch {
      Alert.alert('Erro', 'Falha ao abrir o link.');
    }
  };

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
            onRefresh={() => carregarDados(true)}
            tintColor={COLORS.cyan}
          />
        }
      >
        <View style={styles.header}>
          <View style={styles.avatar}>
            <Ionicons name="megaphone-outline" size={21} color="#1E242C" />
          </View>
          <View style={styles.flex}>
            <Text style={styles.title}>Novidades GTS</Text>
            <Text style={styles.subtitle}>
              Publicações, novidades e comunicados gerais para todos os clientes.
            </Text>
          </View>
        </View>

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.filtersRow}
        >
          {FILTROS.map((f) => {
            const ativo = filtro === f.key;
            return (
              <TouchableOpacity
                key={f.key}
                style={[styles.chip, ativo && styles.chipActive]}
                activeOpacity={0.85}
                onPress={() => setFiltro(f.key)}
              >
                <Text style={[styles.chipText, ativo && styles.chipTextActive]}>{f.label}</Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>

        {loading && avisos.length === 0 ? (
          <View style={styles.emptyCard}>
            <ActivityIndicator color={COLORS.cyan} />
            <Text style={styles.emptyText}>Carregando novidades…</Text>
          </View>
        ) : filtrados.length === 0 ? (
          <View style={styles.emptyCard}>
            <Ionicons name="notifications-off-outline" size={28} color={COLORS.faint} />
            <Text style={styles.emptyTitle}>Sem publicações por aqui</Text>
            <Text style={styles.emptyText}>
              {erroApi ||
                'Quando a GTS publicar uma novidade ou campanha geral, ela aparece aqui.'}
            </Text>
            <TouchableOpacity style={styles.retryBtn} onPress={() => carregarDados(false)}>
              <Text style={styles.retryBtnText}>Atualizar mural</Text>
            </TouchableOpacity>
          </View>
        ) : (
          filtrados.map((item) => {
            const meta = getTipoMeta(item.tipo);
            const eraNovo = !vistosIds.includes(item._id);
            const mostrarImg = Boolean(item.imagemUrl) && !imagensQuebradas[item._id];

            return (
              <View key={item._id} style={styles.card}>
                {mostrarImg && (
                  <Image
                    source={{ uri: item.imagemUrl as string }}
                    style={styles.banner}
                    resizeMode="cover"
                    onError={() =>
                      setImagensQuebradas((prev) => ({ ...prev, [item._id]: true }))
                    }
                  />
                )}

                <View style={styles.cardBody}>
                  <View style={styles.cardTop}>
                    <View style={[styles.pill, { backgroundColor: meta.bg }]}>
                      <View style={[styles.pillDot, { backgroundColor: meta.color }]} />
                      <Text style={[styles.pillText, { color: meta.color }]}>{meta.label}</Text>
                    </View>
                    <View style={styles.dateRow}>
                      {eraNovo && <View style={styles.newDot} />}
                      <Text style={styles.dateText}>{formatarDataAviso(item.createdAt)}</Text>
                    </View>
                  </View>

                  <Text style={styles.cardTitle}>{item.titulo}</Text>
                  <Text style={styles.cardMessage}>{item.mensagem}</Text>

                  {item.linkUrl ? (
                    <TouchableOpacity
                      style={styles.actionBtn}
                      activeOpacity={0.85}
                      onPress={() => abrirLink(item.linkUrl)}
                    >
                      <Text style={styles.actionBtnText}>{item.linkTexto || 'Saiba mais'}</Text>
                      <Ionicons name="open-outline" size={16} color="#1E242C" />
                    </TouchableOpacity>
                  ) : null}
                </View>
              </View>
            );
          })
        )}
      </ScrollView>

      <GtsTabBar />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  safe: { flex: 1, backgroundColor: COLORS.bg },
  scroll: { padding: 18, paddingBottom: 112 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 4, marginBottom: 14 },
  avatar: {
    width: 46,
    height: 46,
    borderRadius: 15,
    backgroundColor: COLORS.blueBtn,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: { color: COLORS.ink, fontSize: 22, fontWeight: '800' },
  subtitle: { color: COLORS.muted, fontSize: 12.5, lineHeight: 18, marginTop: 2 },
  filtersRow: { gap: 8, paddingBottom: 14 },
  chip: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 99,
    backgroundColor: COLORS.card,
    borderWidth: 1,
    borderColor: COLORS.line,
  },
  chipActive: {
    backgroundColor: 'rgba(143, 182, 217, 0.24)',
    borderColor: COLORS.blueBtn,
  },
  chipText: { color: COLORS.muted, fontSize: 12.5, fontWeight: '700' },
  chipTextActive: { color: COLORS.ink },
  card: {
    backgroundColor: COLORS.card,
    borderWidth: 1,
    borderColor: COLORS.line,
    borderRadius: 20,
    overflow: 'hidden',
    marginBottom: 14,
  },
  banner: { width: '100%', height: 168, backgroundColor: COLORS.card2 },
  cardBody: { padding: 16 },
  cardTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 99,
  },
  pillDot: { width: 6, height: 6, borderRadius: 3 },
  pillText: { fontSize: 11, fontWeight: '800' },
  dateRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  newDot: { width: 7, height: 7, borderRadius: 4, backgroundColor: COLORS.cyan },
  dateText: { color: COLORS.faint, fontSize: 12, fontWeight: '600' },
  cardTitle: { color: COLORS.ink, fontSize: 16.5, fontWeight: '800', marginTop: 12 },
  cardMessage: { color: COLORS.muted, fontSize: 13.5, lineHeight: 20, marginTop: 6 },
  actionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: COLORS.blueBtn,
    borderRadius: 13,
    paddingVertical: 11,
    marginTop: 14,
  },
  actionBtnText: { color: '#1E242C', fontSize: 13.5, fontWeight: '800' },
  emptyCard: {
    alignItems: 'center',
    gap: 8,
    backgroundColor: COLORS.card,
    borderWidth: 1,
    borderColor: COLORS.line,
    borderRadius: 20,
    padding: 26,
    marginTop: 4,
  },
  emptyTitle: { color: COLORS.ink, fontSize: 15.5, fontWeight: '800' },
  emptyText: { color: COLORS.muted, fontSize: 13, textAlign: 'center', lineHeight: 19 },
  retryBtn: {
    backgroundColor: COLORS.blueBtn,
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingVertical: 9,
    marginTop: 6,
  },
  retryBtnText: { color: '#1E242C', fontSize: 13, fontWeight: '800' },
});