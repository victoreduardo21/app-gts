import React, { useCallback, useEffect, useState } from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { router, usePathname } from 'expo-router';
import * as SecureStore from 'expo-secure-store';

const COLORS = {
  line: '#4A515C',
  faint: '#7C8794',
  red: '#FB7185',
  tabbar: 'rgba(35, 39, 46, 0.96)',
};

const TOKEN_KEY = 'gts_cliente_token';
const AVISOS_KEY = 'gts_avisos_cache_ids';
const AVISOS_VISTOS_KEY = 'gts_avisos_vistos_ids';

function getApiUrl() {
  const raw = process.env.EXPO_PUBLIC_API_URL || 'http://192.168.15.69:5001';
  return raw.trim().replace(/\/+$/, '');
}

const TABS = [
  { href: '/projetos', label: 'Projetos', icon: 'home-outline' as const },
  { href: '/tarefas', label: 'Tarefas', icon: 'checkbox-outline' as const },
  { href: '/financeiro', label: 'Financeiro', icon: 'wallet-outline' as const },
  { href: '/novidade', label: 'Novidade', icon: 'megaphone-outline' as const },
  { href: '/perfil', label: 'Perfil', icon: 'person-outline' as const },
];

export function GtsTabBar() {
  const pathname = usePathname();
  const [openTasksCount, setOpenTasksCount] = useState(0);
  const [novidadesUnreadCount, setNovidadesUnreadCount] = useState(0);

  const sincronizarBadges = useCallback(async () => {
    try {
      const [token, cacheIdsRaw, vistosRaw] = await Promise.all([
        SecureStore.getItemAsync(TOKEN_KEY),
        SecureStore.getItemAsync(AVISOS_KEY),
        SecureStore.getItemAsync(AVISOS_VISTOS_KEY),
      ]);

      if (cacheIdsRaw) {
        try {
          const ids: string[] = JSON.parse(cacheIdsRaw);
          const vistos: string[] = vistosRaw ? JSON.parse(vistosRaw) : [];
          const vistosSet = new Set(vistos);
          setNovidadesUnreadCount(
            Array.isArray(ids) ? ids.filter((id) => !vistosSet.has(String(id))).length : 0
          );
        } catch {
          setNovidadesUnreadCount(0);
        }
      }

      if (!token) {
        setOpenTasksCount(0);
        return;
      }

      const res = await fetch(`${getApiUrl()}/api/app/v1/tarefas`, {
        headers: {
          Authorization: `Bearer ${token}`,
          'Cache-Control': 'no-store',
        },
      });

      if (!res.ok) return;

      const dados = await res.json().catch(() => ({}));
      const lista = Array.isArray(dados?.tarefas) ? dados.tarefas : [];
      const pendentes = lista.filter((t: any) => {
        const owner = t.responsavel === 'gts' || t.owner === 'gts' ? 'gts' : 'voce';
        const isDone = Boolean(t.concluida) || t.status === 'concluida' || t.state === 'done';
        return owner === 'voce' && !isDone;
      }).length;
      setOpenTasksCount(pendentes);
    } catch {
      // mantém estado atual em falha de rede
    }
  }, []);

  useEffect(() => {
    sincronizarBadges();
  }, [pathname, sincronizarBadges]);

  return (
    <View style={styles.tabbar}>
      {TABS.map((tab) => {
        const active = pathname === tab.href || pathname.startsWith(`${tab.href}/`);
        const badgeCount =
          tab.href === '/tarefas'
            ? openTasksCount
            : tab.href === '/novidade'
              ? novidadesUnreadCount
              : 0;

        return (
          <TouchableOpacity
            key={tab.href}
            style={[styles.tab, active && styles.tabActive]}
            activeOpacity={0.85}
            onPress={() => {
              if (!active) router.push(tab.href as never);
            }}
          >
            <Ionicons name={tab.icon} size={20} color={active ? '#FFFFFF' : COLORS.faint} />
            <Text style={[styles.tabText, active && { color: '#FFFFFF' }]}>{tab.label}</Text>
            {badgeCount > 0 && (
              <View style={styles.badge}>
                <Text style={styles.badgeText}>{badgeCount}</Text>
              </View>
            )}
          </TouchableOpacity>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  tabbar: {
    position: 'absolute',
    left: 12,
    right: 12,
    bottom: 12,
    flexDirection: 'row',
    backgroundColor: COLORS.tabbar,
    borderWidth: 1,
    borderColor: COLORS.line,
    borderRadius: 22,
    padding: 6,
  },
  tab: { flex: 1, alignItems: 'center', paddingVertical: 8, borderRadius: 16 },
  tabActive: { backgroundColor: 'rgba(143, 182, 217, 0.28)' },
  tabText: { color: COLORS.faint, fontSize: 10, fontWeight: '700', marginTop: 3 },
  badge: {
    position: 'absolute',
    top: 4,
    right: 14,
    minWidth: 16,
    height: 16,
    borderRadius: 8,
    backgroundColor: COLORS.red,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 3,
  },
  badgeText: { color: '#FFFFFF', fontSize: 9.5, fontWeight: '800' },
});