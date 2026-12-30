import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useAppBadges } from '@/context/AppBadgeContext';

type TabKey = 'projetos' | 'tarefas' | 'financeiro' | 'suporte' | 'perfil';

const COLORS = {
  faint: '#7C8794',
  red: '#FB7185',
  line: '#4A515C',
  tabbar: 'rgba(35, 39, 46, 0.96)',
};

export function BottomTabBar({ active }: { active: TabKey }) {
  const { openTasksCount, supportUnreadCount } = useAppBadges();

  return (
    <View style={styles.tabbar}>
      <TouchableOpacity
        style={[styles.tab, active === 'projetos' && styles.tabActive]}
        onPress={() => router.push('/projetos' as never)}
      >
        <Ionicons
          name="home-outline"
          size={20}
          color={active === 'projetos' ? '#FFFFFF' : COLORS.faint}
        />
        <Text style={[styles.tabText, active === 'projetos' && { color: '#FFFFFF' }]}>
          Projetos
        </Text>
      </TouchableOpacity>

      <TouchableOpacity
        style={[styles.tab, active === 'tarefas' && styles.tabActive]}
        onPress={() => router.push('/tarefas' as never)}
      >
        <Ionicons
          name="checkbox-outline"
          size={20}
          color={active === 'tarefas' ? '#FFFFFF' : COLORS.faint}
        />
        <Text style={[styles.tabText, active === 'tarefas' && { color: '#FFFFFF' }]}>
          Tarefas
        </Text>
        {openTasksCount > 0 && (
          <View style={styles.badge}>
            <Text style={styles.badgeText}>{openTasksCount}</Text>
          </View>
        )}
      </TouchableOpacity>

      <TouchableOpacity
        style={[styles.tab, active === 'financeiro' && styles.tabActive]}
        onPress={() => router.push('/financeiro' as never)}
      >
        <Ionicons
          name="wallet-outline"
          size={20}
          color={active === 'financeiro' ? '#FFFFFF' : COLORS.faint}
        />
        <Text style={[styles.tabText, active === 'financeiro' && { color: '#FFFFFF' }]}>
          Financeiro
        </Text>
      </TouchableOpacity>

      <TouchableOpacity
        style={[styles.tab, active === 'suporte' && styles.tabActive]}
        onPress={() => router.push('/suporte' as never)}
      >
        <Ionicons
          name="chatbubble-ellipses-outline"
          size={20}
          color={active === 'suporte' ? '#FFFFFF' : COLORS.faint}
        />
        <Text style={[styles.tabText, active === 'suporte' && { color: '#FFFFFF' }]}>
          Suporte
        </Text>
        {supportUnreadCount > 0 && (
          <View style={styles.badge}>
            <Text style={styles.badgeText}>{supportUnreadCount}</Text>
          </View>
        )}
      </TouchableOpacity>

      <TouchableOpacity
        style={[styles.tab, active === 'perfil' && styles.tabActive]}
        onPress={() => router.push('/perfil' as never)}
      >
        <Ionicons
          name="person-outline"
          size={20}
          color={active === 'perfil' ? '#FFFFFF' : COLORS.faint}
        />
        <Text style={[styles.tabText, active === 'perfil' && { color: '#FFFFFF' }]}>
          Perfil
        </Text>
      </TouchableOpacity>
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