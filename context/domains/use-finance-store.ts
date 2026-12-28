'use client';

import { useCallback, useState } from 'react';
import { getBogotaDateString } from '@/lib/date-utils';
import type {
  FinanceExpense,
  FinanceTitheStatusMap,
  FinanceVasija,
  FinanceVasijaDeposit,
  UserProfile,
} from '@/types/soulmar';

export function useFinanceStore(params: {
  currentUser: UserProfile | null;
  showToast: (msg: string) => void;
}) {
  const { currentUser, showToast } = params;

  const [financeVasijas, setFinanceVasijas] = useState<FinanceVasija[]>([]);
  const [financeExpenses, setFinanceExpenses] = useState<FinanceExpense[]>([]);
  const [financeTitheStatus, setFinanceTitheStatus] = useState<FinanceTitheStatusMap>({});

  const addFinanceVasija = useCallback(
    (data: Omit<FinanceVasija, 'id' | 'createdBy' | 'createdAt' | 'updatedAt'>) => {
      const cleanName = data.name.trim();
      if (!cleanName) {
        return { success: false, error: 'Escribe un nombre para la vasija.' };
      }
      const pct = Math.round(Number(data.percentage) * 10) / 10;
      if (!Number.isFinite(pct) || pct <= 0 || pct > 90) {
        return { success: false, error: 'El porcentaje debe estar entre 0.5% y 90%.' };
      }
      const currentUsed = financeVasijas.reduce((sum, v) => sum + v.percentage, 0);
      if (currentUsed + pct > 90 + 0.001) {
        const available = Math.max(0, Math.round((90 - currentUsed) * 10) / 10);
        return {
          success: false,
          error: `Excede el 100% total (10% Diezmo reservado). Disponible: ${available}%.`,
        };
      }
      const cleanGoalAmount =
        data.goalAmount !== undefined && Number(data.goalAmount) > 0
          ? Math.round(Number(data.goalAmount))
          : undefined;
      const cleanGoalMonths =
        cleanGoalAmount && data.goalMonths !== undefined && Number(data.goalMonths) > 0
          ? Math.max(1, Math.min(120, Math.round(Number(data.goalMonths))))
          : undefined;
      const now = new Date().toISOString();
      const newVasija: FinanceVasija = {
        id: `vasija-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        name: cleanName,
        percentage: pct,
        color: data.color || '#067EFC',
        icon: data.icon || 'piggy',
        description: data.description?.trim() || '',
        goalAmount: cleanGoalAmount,
        goalMonths: cleanGoalMonths,
        goalStartMonth: cleanGoalAmount
          ? data.goalStartMonth || getBogotaDateString().slice(0, 7)
          : undefined,
        deposits: Array.isArray(data.deposits) ? data.deposits : [],
        createdBy: currentUser?.id || 'mariana-caicedo',
        createdAt: now,
        updatedAt: now,
      };
      setFinanceVasijas((prev) => [...prev, newVasija]);
      showToast(
        cleanGoalAmount && cleanGoalMonths
          ? `Vasija "${cleanName}" creada (${pct}% · meta en ${cleanGoalMonths} ${cleanGoalMonths === 1 ? 'mes' : 'meses'})`
          : `Vasija "${cleanName}" creada (${pct}%)`
      );
      return { success: true, vasija: newVasija };
    },
    [financeVasijas, currentUser, showToast]
  );

  const updateFinanceVasija = useCallback(
    (id: string, updates: Partial<Omit<FinanceVasija, 'id' | 'createdBy' | 'createdAt'>>) => {
      const target = financeVasijas.find((v) => v.id === id);
      if (!target) return { success: false, error: 'Vasija no encontrada.' };

      const nextName = updates.name !== undefined ? updates.name.trim() : target.name;
      if (!nextName) return { success: false, error: 'Escribe un nombre para la vasija.' };

      const nextPct =
        updates.percentage !== undefined
          ? Math.round(Number(updates.percentage) * 10) / 10
          : target.percentage;

      if (!Number.isFinite(nextPct) || nextPct <= 0 || nextPct > 90) {
        return { success: false, error: 'El porcentaje debe estar entre 0.5% y 90%.' };
      }

      const otherUsed = financeVasijas
        .filter((v) => v.id !== id)
        .reduce((sum, v) => sum + v.percentage, 0);
      if (otherUsed + nextPct > 90 + 0.001) {
        const available = Math.max(0, Math.round((90 - otherUsed) * 10) / 10);
        return {
          success: false,
          error: `Excede el 100% total (10% Diezmo reservado). Máximo para esta vasija: ${available}%.`,
        };
      }

      setFinanceVasijas((prev) =>
        prev.map((v) => {
          if (v.id !== id) return v;
          const nextGoalAmount =
            'goalAmount' in updates
              ? updates.goalAmount && Number(updates.goalAmount) > 0
                ? Math.round(Number(updates.goalAmount))
                : undefined
              : v.goalAmount;
          const nextGoalMonths = nextGoalAmount
            ? 'goalMonths' in updates && updates.goalMonths
              ? Math.max(1, Math.min(120, Math.round(Number(updates.goalMonths))))
              : v.goalMonths || 6
            : undefined;
          const nextGoalStartMonth = nextGoalAmount
            ? updates.goalStartMonth || v.goalStartMonth || getBogotaDateString().slice(0, 7)
            : undefined;
          return {
            ...v,
            ...updates,
            name: nextName,
            percentage: nextPct,
            description:
              updates.description !== undefined ? updates.description.trim() : v.description,
            goalAmount: nextGoalAmount,
            goalMonths: nextGoalMonths,
            goalStartMonth: nextGoalStartMonth,
            updatedAt: new Date().toISOString(),
          };
        })
      );
      showToast(`Vasija "${nextName}" actualizada`);
      return { success: true };
    },
    [financeVasijas, showToast]
  );

  const deleteFinanceVasija = useCallback(
    (id: string) => {
      const target = financeVasijas.find((v) => v.id === id);
      setFinanceVasijas((prev) => prev.filter((v) => v.id !== id));
      if (target) showToast(`Vasija "${target.name}" eliminada`);
    },
    [financeVasijas, showToast]
  );

  const addVasijaDeposit = useCallback(
    (
      vasijaId: string,
      data: { monthKey: string; amount: number; date?: string; note?: string }
    ): FinanceVasijaDeposit | null => {
      const cleanAmount = Math.max(0, Math.round(Number(data.amount) || 0));
      if (cleanAmount <= 0) return null;
      const target = financeVasijas.find((v) => v.id === vasijaId);
      if (!target) return null;

      const deposit: FinanceVasijaDeposit = {
        id: `vdep-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        monthKey: data.monthKey,
        amount: cleanAmount,
        date: data.date || getBogotaDateString(),
        note: data.note?.trim() || undefined,
        createdBy: currentUser?.id || 'mariana-caicedo',
        createdAt: new Date().toISOString(),
      };

      const prevSaved = (target.deposits || []).reduce((sum, d) => sum + d.amount, 0);
      const nextSaved = prevSaved + cleanAmount;
      const pctText =
        target.goalAmount && target.goalAmount > 0
          ? ` · ${Math.min(100, Math.round((nextSaved / target.goalAmount) * 100))}% de tu meta`
          : '';

      setFinanceVasijas((prev) =>
        prev.map((v) =>
          v.id === vasijaId
            ? {
                ...v,
                deposits: [deposit, ...(v.deposits || [])],
                updatedAt: new Date().toISOString(),
              }
            : v
        )
      );
      const formatted = cleanAmount.toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.');
      showToast(`+$${formatted} COP agregados a "${target.name}"${pctText}`);
      return deposit;
    },
    [financeVasijas, currentUser, showToast]
  );

  const deleteVasijaDeposit = useCallback(
    (vasijaId: string, depositId: string) => {
      setFinanceVasijas((prev) =>
        prev.map((v) =>
          v.id === vasijaId
            ? {
                ...v,
                deposits: (v.deposits || []).filter((d) => d.id !== depositId),
                updatedAt: new Date().toISOString(),
              }
            : v
        )
      );
      showToast('Abono retirado de la vasija');
    },
    [showToast]
  );

  const addFinanceExpense = useCallback(
    (data: Omit<FinanceExpense, 'id' | 'createdBy' | 'createdAt'>) => {
      const isCancelled = Boolean(data.membershipCancelled);
      const isSub = Boolean(data.isSubscription);
      const newExpense: FinanceExpense = {
        id: `gasto-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        title: data.title.trim(),
        amount: Math.max(0, Math.round(Number(data.amount) || 0)),
        category: data.category || 'operacion',
        date: data.date || getBogotaDateString(),
        notes: data.notes?.trim() || '',
        isRecurring: isCancelled ? false : Boolean(data.isRecurring),
        isSubscription: isSub,
        subscriptionStartDate: isSub ? data.subscriptionStartDate || undefined : undefined,
        subscriptionEndDate: isSub ? data.subscriptionEndDate || undefined : undefined,
        appLogoUrl: data.appLogoUrl?.trim() || undefined,
        membershipCancelled: isCancelled,
        membershipCancelledAt: isCancelled
          ? data.membershipCancelledAt || new Date().toISOString()
          : undefined,
        paidBy: data.paidBy || currentUser?.id || 'mariana-caicedo',
        createdBy: currentUser?.id || 'mariana-caicedo',
        createdAt: new Date().toISOString(),
      };
      setFinanceExpenses((prev) => [newExpense, ...prev]);
      showToast(
        isCancelled
          ? `Membresía cancelada: "${newExpense.title}"`
          : `Gasto "${newExpense.title}" registrado`
      );
      return newExpense;
    },
    [currentUser, showToast]
  );

  const updateFinanceExpense = useCallback(
    (id: string, updates: Partial<Omit<FinanceExpense, 'id' | 'createdBy' | 'createdAt'>>) => {
      let toastLabel = 'Gasto actualizado';
      setFinanceExpenses((prev) =>
        prev.map((e) => {
          if (e.id !== id) return e;
          const nextTitle = updates.title !== undefined ? updates.title.trim() : e.title;
          const prevCancelled = Boolean(e.membershipCancelled);
          const nextCancelled =
            updates.membershipCancelled !== undefined
              ? Boolean(updates.membershipCancelled)
              : prevCancelled;
          const nextIsSub =
            updates.isSubscription !== undefined
              ? Boolean(updates.isSubscription)
              : Boolean(e.isSubscription);

          if (!prevCancelled && nextCancelled) {
            toastLabel = `Membresía cancelada: "${nextTitle}"`;
          } else if (prevCancelled && !nextCancelled) {
            toastLabel = `Membresía reactivada: "${nextTitle}"`;
          }

          return {
            ...e,
            ...updates,
            title: nextTitle,
            amount:
              updates.amount !== undefined
                ? Math.max(0, Math.round(Number(updates.amount) || 0))
                : e.amount,
            notes: updates.notes !== undefined ? updates.notes.trim() : e.notes,
            isRecurring: nextCancelled
              ? false
              : updates.isRecurring !== undefined
              ? Boolean(updates.isRecurring)
              : e.isRecurring,
            isSubscription: nextIsSub,
            subscriptionStartDate: nextIsSub
              ? updates.subscriptionStartDate !== undefined
                ? updates.subscriptionStartDate || undefined
                : e.subscriptionStartDate
              : undefined,
            subscriptionEndDate: nextIsSub
              ? updates.subscriptionEndDate !== undefined
                ? updates.subscriptionEndDate || undefined
                : e.subscriptionEndDate
              : undefined,
            appLogoUrl:
              updates.appLogoUrl !== undefined
                ? updates.appLogoUrl.trim() || undefined
                : e.appLogoUrl,
            membershipCancelled: nextCancelled,
            membershipCancelledAt: nextCancelled
              ? updates.membershipCancelledAt || e.membershipCancelledAt || new Date().toISOString()
              : undefined,
          };
        })
      );
      showToast(toastLabel);
    },
    [showToast]
  );

  const deleteFinanceExpense = useCallback(
    (id: string) => {
      setFinanceExpenses((prev) => prev.filter((e) => e.id !== id));
      showToast('Gasto eliminado');
    },
    [showToast]
  );

  const toggleFinanceTithePaid = useCallback(
    (monthKey: string) => {
      setFinanceTitheStatus((prev) => {
        const current = prev[monthKey];
        const nextPaid = !current?.paid;
        showToast(
          nextPaid
            ? 'Diezmo del mes marcado como entregado'
            : 'Diezmo del mes marcado como pendiente'
        );
        return {
          ...prev,
          [monthKey]: {
            paid: nextPaid,
            paidAt: nextPaid ? new Date().toISOString() : undefined,
            paidBy: nextPaid ? currentUser?.id || 'mariana-caicedo' : undefined,
          },
        };
      });
    },
    [currentUser, showToast]
  );

  return {
    financeVasijas,
    setFinanceVasijas,
    financeExpenses,
    setFinanceExpenses,
    financeTitheStatus,
    setFinanceTitheStatus,
    addFinanceVasija,
    updateFinanceVasija,
    deleteFinanceVasija,
    addVasijaDeposit,
    deleteVasijaDeposit,
    addFinanceExpense,
    updateFinanceExpense,
    deleteFinanceExpense,
    toggleFinanceTithePaid,
  };
}
