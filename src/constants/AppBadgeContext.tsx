import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import * as SecureStore from 'expo-secure-store';

const TOKEN_KEY = 'gts_cliente_token';

interface BadgeState {
  openTasksCount: number;
  supportUnreadCount: number;
  refreshBadges: () => Promise<void>;
  setSupportUnreadCount: (count: number) => void;
}

const AppBadgeContext = createContext<BadgeState>({
  openTasksCount: 0,
  supportUnreadCount: 0,
  refreshBadges: async () => {},
  setSupportUnreadCount: () => {},
});

function getApiUrl() {
  const raw = process.env.EXPO_PUBLIC_API_URL || 'http://192.168.15.69:5001';
  return raw.trim().replace(/\/+$/, '');
}

export function AppBadgeProvider({ children }: { children: React.ReactNode }) {
  const [openTasksCount, setOpenTasksCount] = useState(0);
  const [supportUnreadCount, setSupportUnreadCount] = useState(0);

  const refreshBadges = useCallback(async () => {
    try {
      const token = await SecureStore.getItemAsync(TOKEN_KEY);
      if (!token) {
        setOpenTasksCount(0);
        setSupportUnreadCount(0);
        return;
      }

      const headers = {
        Authorization: `Bearer ${token}`,
        'Cache-Control': 'no-store',
      };

      const resTarefas = await fetch(`${getApiUrl()}/api/app/v1/tarefas`, { headers });
      if (resTarefas.ok) {
        const dados = await resTarefas.json().catch(() => ({}));
        const lista = Array.isArray(dados?.tarefas) ? dados.tarefas : [];
        const pendentesCliente = lista.filter((t: any) => {
          const owner = t.responsavel === 'gts' || t.owner === 'gts' ? 'gts' : 'voce';
          const isDone = Boolean(t.concluida) || t.status === 'concluida' || t.state === 'done';
          return owner === 'voce' && !isDone;
        }).length;
        setOpenTasksCount(pendentesCliente);
      } else {
        setOpenTasksCount(0);
      }

      // Se você tiver endpoint de suporte não lido, descomente abaixo:
      // const resSuporte = await fetch(`${getApiUrl()}/api/app/v1/suporte/nao-lidas`, { headers });
      // if (resSuporte.ok) {
      //   const d = await resSuporte.json().catch(() => ({}));
      //   setSupportUnreadCount(Number(d?.count || 0));
      // }
    } catch {
      // mantém estado atual em falha de rede
    }
  }, []);

  useEffect(() => {
    refreshBadges();
  }, [refreshBadges]);

  return (
    <AppBadgeContext.Provider
      value={{
        openTasksCount,
        supportUnreadCount,
        refreshBadges,
        setSupportUnreadCount,
      }}
    >
      {children}
    </AppBadgeContext.Provider>
  );
}

export function useAppBadges() {
  return useContext(AppBadgeContext);
}