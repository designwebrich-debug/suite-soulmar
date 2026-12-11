export interface SoulmarAnalyticsPayload {
  ok: boolean;
  revision?: number;
  todayDate: string;
  kpis: {
    todayCount: number;
    conversionRate: string;
    totalActiveCount: number;
    confirmedCount: number;
    pendingCount: number;
    cancelledCount: number;
    totalRecords: number;
  };
  chart7Days: Array<{
    date: string;
    label: string;
    count: number;
    confirmed?: number;
    pending?: number;
  }>;
  timelineItems?: Array<{
    date: string;
    time: string;
    status: 'pending' | 'confirmed' | 'cancelled' | 'no_show';
    reason: string;
    patientName?: string;
  }>;
  demand: {
    topDay: string;
    topDayPct: number;
    lowestDay: string;
    lowestDayPct: number;
    peakHour: string;
    peakPeriod: string;
    amCount: number;
    pmCount: number;
    topReason: string;
    topReasonCount: number;
    topReasons: Array<{
      reason: string;
      count: number;
      pct: number;
    }>;
  };
  revenue: {
    sessionPrice: number;
    currentMonthRevenue: number;
    currentMonthCount: number;
    currentMonthLabel: string;
    totalConfirmedRevenue: number;
    weeklyData: Array<{
      label: string;
      range: string;
      revenue: number;
      count: number;
      totalCount?: number;
      pendingCount?: number;
    }>;
    monthlyData: Array<{
      label: string;
      shortLabel?: string;
      monthKey: string;
      revenue: number;
      count: number;
      totalCount?: number;
      pendingCount?: number;
    }>;
  };
  connectivity: {
    supabaseConnected: boolean;
    googleCalendarConfigured: boolean;
    hasGoogleClientId: boolean;
    hasGoogleClientSecret: boolean;
    hasGoogleRefreshToken: boolean;
    sourceUrl: string;
    syncedAt: string;
  };
}
