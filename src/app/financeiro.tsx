import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Linking,
  Modal,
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

const WHATSAPP_BOLETO_NUMBER = '5513996104848';
const TOKEN_KEY = 'gts_cliente_token';

function getApiUrl() {
  const raw =
    process.env.EXPO_PUBLIC_API_URL ||
    (__DEV__ ? 'http://192.168.15.155:5001' : 'https://backend-app-yq0o.onrender.com');
  return raw.trim().replace(/\/+$/, '');
}

interface PixCharge {
  label: string;
  amount: string;
  code: string;
}

interface InvoiceItem {
  id: string;
  kind?: 'projeto' | 'mensalidade';
  mensalidadeId?: string | null;
  projetoId?: string | null;
  projetoNome?: string;
  parcela: number;
  title: string;
  subtitle: string;
  amount: string;
  amountValue: number;
  paid: boolean;
  recorrente?: boolean;
  cancelavel?: boolean;
  status?: string;
}

interface ResumoFinanceiro {
  pagas: number;
  faltam: number;
  valorPago: number;
  totalProjeto: number;
  proximaItem: InvoiceItem | null;
  proximaParcelaNumero: number;
  mensalidadesAtivas: number;
  temRecorrencia: boolean;
}

interface ReciboItem {
  id: string;
  titulo: string;
  valor: number;
  data: string | null;
}

function formatBRL(valor: number) {
  return Number(valor || 0).toLocaleString('pt-BR', {
    style: 'currency',
    currency: 'BRL',
  });
}

function CircuitBackground() {
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      <Svg width="100%" height="100%" viewBox="0 0 390 844" preserveAspectRatio="xMidYMid slice">
        <Defs>
          <Pattern id="dotGridFinanceiro" width="26" height="26" patternUnits="userSpaceOnUse">
            <Circle cx="1" cy="1" r="1" fill="#333942" />
          </Pattern>
        </Defs>
        <Rect width="390" height="844" fill="url(#dotGridFinanceiro)" />
        <G strokeWidth={1.3} fill="none">
          <Path d="M -10 130 H 90 L 124 164 H 400" stroke="#8FB6D9" strokeOpacity={0.16} />
          <Path d="M 400 350 H 314 L 282 382 V 500" stroke="#B9D2E8" strokeOpacity={0.14} />
          <Path d="M -10 640 H 76 L 108 672 V 790" stroke="#8FB6D9" strokeOpacity={0.14} />
        </G>
        <G opacity={0.28}>
          <Circle cx={90} cy={130} r={3} fill="#8FB6D9" />
          <Circle cx={314} cy={350} r={3} fill="#B9D2E8" />
          <Circle cx={76} cy={640} r={3} fill="#8FB6D9" />
        </G>
      </Svg>
    </View>
  );
}

export default function FinanceiroScreen() {
  const [pixCharge, setPixCharge] = useState<PixCharge | null>(null);
  const [invoices, setInvoices] = useState<InvoiceItem[]>([]);
  const [recibos, setRecibos] = useState<ReciboItem[]>([]);
  const [resumoApi, setResumoApi] = useState<ResumoFinanceiro | null>(null);
  const [loading, setLoading] = useState(true);
  const [erroApi, setErroApi] = useState('');
  const [refreshing, setRefreshing] = useState(false);

  const carregarFinanceiro = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    else setLoading(true);
    setErroApi('');

    try {
      const token = await SecureStore.getItemAsync(TOKEN_KEY);
      if (!token) {
        setInvoices([]);
        setRecibos([]);
        setResumoApi(null);
        setErroApi('Sessão não encontrada. Faça login novamente.');
        return;
      }

      const headers = {
        Authorization: `Bearer ${token}`,
        'Cache-Control': 'no-store',
      };

      const resFin = await fetch(`${getApiUrl()}/api/app/v1/financeiro`, { headers });

      const dadosFin = await resFin.json().catch(() => ({}));
      if (!resFin.ok) {
        setInvoices([]);
        setRecibos([]);
        setResumoApi(null);
        setErroApi(dadosFin?.erro || `Não foi possível carregar o financeiro (HTTP ${resFin.status}).`);
      } else {
        const lista = Array.isArray(dadosFin?.invoices) ? dadosFin.invoices : [];
        setInvoices(lista);
        setRecibos(Array.isArray(dadosFin?.recibos) ? dadosFin.recibos : []);
        setResumoApi(dadosFin?.resumo || null);
      }
    } catch {
      setErroApi('Sem conexão com o servidor financeiro.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    carregarFinanceiro(false);
  }, [carregarFinanceiro]);

  const resumo = useMemo<ResumoFinanceiro>(() => {
    if (resumoApi) return resumoApi;

    const pagas = invoices.filter((i) => i.paid).length;
    const faltam = invoices.filter((i) => !i.paid).length;
    const valorPago = invoices.filter((i) => i.paid).reduce((acc, item) => acc + item.amountValue, 0);
    const totalProjeto = invoices.reduce((acc, item) => acc + item.amountValue, 0);
    const proximaItem = invoices.find((i) => !i.paid) || null;
    const proximaParcelaNumero = proximaItem ? proximaItem.parcela : pagas + 1;
    const mensalidadesAtivas = invoices.filter((i) => i.recorrente).length;

    return {
      pagas,
      faltam,
      valorPago,
      totalProjeto,
      proximaItem,
      proximaParcelaNumero,
      mensalidadesAtivas,
      temRecorrencia: mensalidadesAtivas > 0,
    };
  }, [invoices, resumoApi]);

  const solicitarBoletoWhatsApp = async (itemAlvo?: InvoiceItem | null) => {
    const parcelaAlvo = itemAlvo || resumo.proximaItem;
    const numeroParcela = parcelaAlvo ? parcelaAlvo.parcela : resumo.proximaParcelaNumero;
    const valorParcelaTexto = parcelaAlvo ? parcelaAlvo.amount : 'a definir';
    const descParcela = parcelaAlvo ? ` (${parcelaAlvo.title})` : '';

    const mensagem =
      `Olá GTS! Gostaria de solicitar o boleto da parcela nº ${numeroParcela}${descParcela} · ` +
      `Valor da parcela: ${valorParcelaTexto} · ` +
      `Pago até agora: ${formatBRL(resumo.valorPago)} (${resumo.pagas} pagas · ${resumo.faltam} faltam) · ` +
      `Total do projeto: ${formatBRL(resumo.totalProjeto)}.`;

    const url = `https://wa.me/${WHATSAPP_BOLETO_NUMBER}?text=${encodeURIComponent(mensagem)}`;

    try {
      const suportado = await Linking.canOpenURL(url);
      if (!suportado) {
        Alert.alert('WhatsApp', 'Não foi possível abrir o WhatsApp no dispositivo.');
        return;
      }
      await Linking.openURL(url);
    } catch {
      Alert.alert('WhatsApp', 'Erro ao direcionar para o WhatsApp (13) 99610-4848.');
    }
  };

  const solicitarCancelamentoMensalidade = (inv: InvoiceItem) => {
    Alert.alert(
      'Encerrar mensalidade',
      `Deseja registrar o pedido de encerramento da recorrência para "${inv.title}"?`,
      [
        { text: 'Manter ativa', style: 'cancel' },
        {
          text: 'Solicitar encerramento',
          style: 'destructive',
          onPress: async () => {
            try {
              const token = await SecureStore.getItemAsync(TOKEN_KEY);
              if (!token) return;
              const res = await fetch(`${getApiUrl()}/api/app/v1/financeiro/mensalidade/cancelar`, {
                method: 'POST',
                headers: {
                  Authorization: `Bearer ${token}`,
                  'Content-Type': 'application/json',
                },
                body: JSON.stringify({
                  mensalidadeId: inv.mensalidadeId || inv.id,
                  motivo: 'Solicitado pelo cliente no app financeiro',
                }),
              });
              const data = await res.json().catch(() => ({}));
              if (!res.ok) {
                Alert.alert('Erro', data?.erro || 'Não foi possível registrar a solicitação.');
                return;
              }
              Alert.alert('Solicitação enviada', data?.mensagem || 'Pedido registrado para a GTS.');
            } catch {
              Alert.alert('Erro', 'Sem conexão com o servidor.');
            }
          },
        },
      ]
    );
  };

  const openPix = (label: string, amount: string) => {
    setPixCharge({
      label,
      amount,
      code: '00020126pix-demonstrativo-gts-cliente',
    });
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
            onRefresh={() => carregarFinanceiro(true)}
            tintColor={COLORS.cyan}
          />
        }
      >
        <Text style={styles.title}>Financeiro</Text>
        <Text style={styles.subtitle}>
          Projetos, parcelas e mensalidades recorrentes direto do banco GTS.
        </Text>

        <View style={styles.summaryRow}>
          <View style={styles.summaryCard}>
            <Text style={styles.summaryLabel}>PAGAS</Text>
            <Text style={[styles.summaryValue, { color: COLORS.green }]}>{resumo.pagas}</Text>
          </View>
          <View style={styles.summaryCard}>
            <Text style={styles.summaryLabel}>FALTAM</Text>
            <Text style={[styles.summaryValue, { color: COLORS.amber }]}>{resumo.faltam}</Text>
          </View>
          <View style={[styles.summaryCard, { flex: 1.35 }]}>
            <Text style={styles.summaryLabel}>VALOR PAGO</Text>
            <Text style={[styles.summaryValue, { color: COLORS.green }]}>
              {formatBRL(resumo.valorPago)}
            </Text>
          </View>
        </View>

        <View style={styles.balanceCard}>
          <Text style={styles.balanceLabel}>
            PRÓXIMA COBRANÇA · Nº {resumo.proximaParcelaNumero}
          </Text>
          <Text style={styles.balanceValue}>
            {resumo.proximaItem ? resumo.proximaItem.amount : 'R$ 0,00'}
            <Text style={styles.balanceUnit}>
              {resumo.proximaItem?.recorrente
                ? ' · mensalidade recorrente'
                : resumo.proximaItem
                  ? ` · parcela ${resumo.proximaItem.parcela}`
                  : ''}
            </Text>
          </Text>
          <Text style={styles.balanceDesc}>
            Pago: <Text style={styles.balanceBold}>{formatBRL(resumo.valorPago)}</Text> · Total consolidado:{' '}
            <Text style={styles.balanceBold}>{formatBRL(resumo.totalProjeto)}</Text>
            {'\n'}
            {resumo.proximaItem
              ? `${resumo.proximaItem.title} · ${resumo.proximaItem.subtitle}`
              : 'Nenhuma cobrança pendente no momento.'}
          </Text>
          <TouchableOpacity
            style={styles.balanceBtn}
            activeOpacity={0.86}
            onPress={() => solicitarBoletoWhatsApp(resumo.proximaItem)}
          >
            <Ionicons name="logo-whatsapp" size={19} color="#23272E" />
            <Text style={styles.balanceBtnText}>
              Solicitar boleto · Nº {resumo.proximaParcelaNumero}
            </Text>
          </TouchableOpacity>
        </View>

        <View style={styles.sectionHeader}>
          <Text style={styles.sectionLabel}>PARCELAS & MENSALIDADES</Text>
          <TouchableOpacity
            onPress={() =>
              Alert.alert(
                'Recibos',
                recibos.length > 0
                  ? `${recibos.length} recibo(s) registrado(s) no sistema.`
                  : 'Nenhum recibo avulso registrado ainda.'
              )
            }
          >
            <Text style={styles.sectionLink}>Ver recibos ({recibos.length})</Text>
          </TouchableOpacity>
        </View>

        {loading ? (
          <View style={styles.emptyCard}>
            <ActivityIndicator color={COLORS.cyan} />
            <Text style={styles.emptyText}>Carregando lançamentos do banco…</Text>
          </View>
        ) : erroApi ? (
          <View style={styles.emptyCard}>
            <Text style={styles.emptyText}>{erroApi}</Text>
            <TouchableOpacity style={styles.retryBtn} onPress={() => carregarFinanceiro(false)}>
              <Text style={styles.retryBtnText}>Tentar novamente</Text>
            </TouchableOpacity>
          </View>
        ) : invoices.length === 0 ? (
          <View style={styles.emptyCard}>
            <Text style={styles.emptyText}>
              Nenhum projeto ou mensalidade vinculada à sua conta ainda.
            </Text>
          </View>
        ) : (
          <View style={[styles.card, { paddingVertical: 6 }]}>
            {invoices.map((inv, idx) => {
              const isLast = idx === invoices.length - 1;
              return (
                <TouchableOpacity
                  key={inv.id}
                  style={[styles.invoiceRow, isLast && { borderBottomWidth: 0 }]}
                  activeOpacity={0.82}
                  onPress={() =>
                    inv.recorrente
                      ? Alert.alert(
                          inv.title,
                          `${inv.subtitle}\nMensalidade recorrente até o encerramento solicitado.`,
                          [
                            { text: 'Pedir boleto', onPress: () => solicitarBoletoWhatsApp(inv) },
                            {
                              text: 'Encerrar recorrência',
                              style: 'destructive',
                              onPress: () => solicitarCancelamentoMensalidade(inv),
                            },
                            { text: 'Fechar', style: 'cancel' },
                          ]
                        )
                      : inv.paid
                        ? Alert.alert('Recibo', 'Parcela já quitada no sistema.')
                        : solicitarBoletoWhatsApp(inv)
                  }
                >
                  <View
                    style={[
                      styles.invoiceIcon,
                      !inv.paid && { backgroundColor: 'rgba(245, 200, 96, 0.14)' },
                    ]}
                  >
                    <Ionicons
                      name={inv.recorrente ? 'repeat-outline' : inv.paid ? 'receipt-outline' : 'time-outline'}
                      size={19}
                      color={inv.paid ? COLORS.cyan : COLORS.amber}
                    />
                  </View>

                  <View style={styles.flex}>
                    <Text style={styles.invoiceTitle}>
                      #{inv.parcela} · {inv.title}
                    </Text>
                    <Text style={styles.invoiceSub}>
                      {inv.projetoNome ? `${inv.projetoNome} · ` : ''}
                      {inv.subtitle}
                    </Text>
                  </View>

                  <View style={styles.invoiceRight}>
                    <Text style={styles.invoiceAmount}>{inv.amount}</Text>
                    <View style={[styles.pill, inv.paid ? styles.pillPaid : styles.pillPending]}>
                      <View
                        style={[
                          styles.pillDot,
                          { backgroundColor: inv.paid ? COLORS.green : COLORS.amber },
                        ]}
                      />
                      <Text
                        style={[
                          styles.pillText,
                          { color: inv.paid ? '#8FE3BC' : COLORS.amber },
                        ]}
                      >
                        {inv.paid ? 'Pago' : inv.recorrente ? 'Mensal' : 'Falta'}
                      </Text>
                    </View>
                  </View>
                </TouchableOpacity>
              );
            })}
          </View>
        )}

        <Text style={[styles.sectionLabel, { marginTop: 20, marginBottom: 10 }]}>
          FORMA DE PAGAMENTO
        </Text>
        <View style={[styles.card, { paddingVertical: 6 }]}>
          <TouchableOpacity
            style={[styles.invoiceRow, { borderBottomWidth: 0 }]}
            activeOpacity={0.82}
            onPress={() => solicitarBoletoWhatsApp(resumo.proximaItem)}
          >
            <View style={styles.invoiceIcon}>
              <Ionicons name="document-text-outline" size={19} color={COLORS.cyan} />
            </View>
            <View style={styles.flex}>
              <Text style={styles.invoiceTitle}>Boleto via WhatsApp</Text>
              <Text style={styles.invoiceSub}>Atendimento GTS · (13) 99610-4848</Text>
            </View>
            <Ionicons name="chevron-forward" size={18} color={COLORS.faint} />
          </TouchableOpacity>
        </View>
      </ScrollView>

      <Modal
        visible={!!pixCharge}
        transparent
        animationType="slide"
        onRequestClose={() => setPixCharge(null)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <View style={styles.grab} />
            <Text style={styles.modalTitle}>Pagar com Pix</Text>
            <Text style={styles.modalBody}>
              {pixCharge?.label} · <Text style={styles.balanceBold}>{pixCharge?.amount}</Text>
            </Text>

            <View style={styles.codeBox}>
              <Text style={styles.codeText} numberOfLines={1}>
                {pixCharge?.code}
              </Text>
            </View>

            <TouchableOpacity
              style={styles.primaryBtn}
              activeOpacity={0.86}
              onPress={() => {
                Alert.alert('Copiado', 'Código Pix copiado.');
                setPixCharge(null);
              }}
            >
              <Text style={styles.primaryBtnText}>Copiar código Pix</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.ghostBtn}
              activeOpacity={0.86}
              onPress={() => setPixCharge(null)}
            >
              <Text style={styles.ghostBtnText}>Fechar</Text>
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
  title: { color: COLORS.ink, fontSize: 25, fontWeight: '800', marginTop: 8 },
  subtitle: { color: COLORS.muted, fontSize: 13.5, marginTop: 4, marginBottom: 16, lineHeight: 20 },
  summaryRow: { flexDirection: 'row', gap: 9, marginBottom: 14 },
  summaryCard: {
    flex: 1,
    backgroundColor: COLORS.card,
    borderWidth: 1,
    borderColor: COLORS.line,
    borderRadius: 16,
    padding: 12,
  },
  summaryLabel: { color: COLORS.muted, fontSize: 10.5, fontWeight: '800', letterSpacing: 0.5 },
  summaryValue: { color: COLORS.ink, fontSize: 16.5, fontWeight: '800', marginTop: 4 },
  balanceCard: {
    backgroundColor: '#353E49',
    borderWidth: 1,
    borderColor: '#6F8FAB',
    borderRadius: 24,
    padding: 20,
  },
  balanceLabel: { color: COLORS.cyan, fontSize: 11.5, fontWeight: '800', letterSpacing: 0.5 },
  balanceValue: { color: COLORS.ink, fontSize: 34, fontWeight: '800', marginTop: 6 },
  balanceUnit: { fontSize: 15, color: COLORS.cyan, fontWeight: '600' },
  balanceDesc: { color: '#D6E2EE', fontSize: 13, lineHeight: 19, marginTop: 4, marginBottom: 16 },
  balanceBold: { color: COLORS.ink, fontWeight: '800' },
  balanceBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: COLORS.ink,
    paddingVertical: 14,
    borderRadius: 15,
  },
  balanceBtnText: { color: COLORS.bg, fontSize: 15, fontWeight: '800' },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 22,
    marginBottom: 10,
    marginHorizontal: 2,
  },
  sectionLabel: { color: COLORS.muted, fontSize: 12, fontWeight: '800', letterSpacing: 1 },
  sectionLink: { color: COLORS.cyan, fontSize: 12.5, fontWeight: '700' },
  card: {
    backgroundColor: COLORS.card,
    borderWidth: 1,
    borderColor: COLORS.line,
    borderRadius: 20,
    paddingHorizontal: 14,
  },
  emptyCard: {
    backgroundColor: COLORS.card,
    borderWidth: 1,
    borderColor: COLORS.line,
    borderRadius: 20,
    padding: 22,
    alignItems: 'center',
    gap: 10,
  },
  emptyText: { color: COLORS.muted, fontSize: 13.5, textAlign: 'center', lineHeight: 20 },
  retryBtn: {
    backgroundColor: COLORS.blueBtn,
    paddingHorizontal: 16,
    paddingVertical: 9,
    borderRadius: 12,
  },
  retryBtnText: { color: '#1E242C', fontWeight: '800', fontSize: 13 },
  invoiceRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 13,
    borderBottomWidth: 1,
    borderBottomColor: '#3A404A',
  },
  invoiceIcon: {
    width: 40,
    height: 40,
    borderRadius: 13,
    backgroundColor: 'rgba(143, 182, 217, 0.14)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  invoiceTitle: { color: COLORS.ink, fontSize: 14, fontWeight: '700' },
  invoiceSub: { color: COLORS.muted, fontSize: 12, marginTop: 2 },
  invoiceRight: { alignItems: 'flex-end', gap: 5 },
  invoiceAmount: { color: COLORS.ink, fontSize: 14, fontWeight: '800' },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 99,
  },
  pillPaid: { backgroundColor: 'rgba(95, 207, 158, 0.14)' },
  pillPending: { backgroundColor: 'rgba(245, 200, 96, 0.14)' },
  pillDot: { width: 6, height: 6, borderRadius: 3 },
  pillText: { fontSize: 10.5, fontWeight: '800' },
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
  grab: {
    width: 42,
    height: 5,
    borderRadius: 99,
    backgroundColor: COLORS.line,
    alignSelf: 'center',
    marginBottom: 14,
  },
  modalTitle: { color: COLORS.ink, fontSize: 19, fontWeight: '800', marginBottom: 8 },
  modalBody: { color: COLORS.muted, fontSize: 13.5, lineHeight: 20, marginBottom: 14 },
  codeBox: {
    backgroundColor: COLORS.bg,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: COLORS.line,
    borderRadius: 13,
    paddingHorizontal: 14,
    paddingVertical: 12,
    marginBottom: 14,
  },
  codeText: { color: COLORS.cyan, fontSize: 12.5, fontWeight: '600' },
  primaryBtn: {
    backgroundColor: COLORS.blueBtn,
    borderRadius: 15,
    paddingVertical: 14,
    alignItems: 'center',
    marginBottom: 10,
  },
  primaryBtnText: { color: '#1E242C', fontSize: 14.5, fontWeight: '800' },
  ghostBtn: {
    backgroundColor: COLORS.card,
    borderWidth: 1,
    borderColor: COLORS.line,
    borderRadius: 15,
    paddingVertical: 14,
    alignItems: 'center',
  },
  ghostBtnText: { color: COLORS.ink, fontSize: 14.5, fontWeight: '700' },
});