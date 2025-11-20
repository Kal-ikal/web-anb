// app/(admin)/index.tsx - RESPONSIVE DASHBOARD (2x2 Stats, Horizontal Charts)
import React, { useState, useCallback } from 'react';
import { View, StyleSheet, ScrollView, RefreshControl, Alert, Dimensions, TouchableOpacity, useWindowDimensions } from 'react-native';
import { Text, Card, ActivityIndicator, Chip, Button, Surface, Avatar, Divider } from 'react-native-paper';
import { router, useFocusEffect } from 'expo-router';
import { supabase } from '../../lib/supabase';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { VictoryChart, VictoryLine, VictoryAxis, VictoryTheme, VictoryBar, VictoryArea, VictoryPie, VictoryLabel } from 'victory';
import { AppColors } from '../../theme/colors';
import { LinearGradient } from 'expo-linear-gradient';

interface StatCardProps {
  title: string;
  value: number | string;
  icon: keyof typeof MaterialCommunityIcons.glyphMap;
  color: string;
  subtitle?: string;
  trend?: number;
  onPress?: () => void;
}

interface ActivityItemProps {
  item: any;
  index: number;
}

const StatCard: React.FC<StatCardProps> = ({ title, value, icon, color, subtitle, trend, onPress }) => (
  <TouchableOpacity onPress={onPress} disabled={!onPress} style={styles.statCardWrapper}>
    <Surface style={styles.statCard} elevation={4}>
      <LinearGradient
        colors={[color, `${color}dd`]}
        style={styles.statGradient}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
      >
        <View style={styles.statHeader}>
          <View style={styles.statIconContainer}>
            <MaterialCommunityIcons name={icon} size={32} color="#fff" />
          </View>
          {trend !== undefined && (
            <View style={styles.trendBadge}>
              <MaterialCommunityIcons 
                name={trend >= 0 ? "trending-up" : "trending-down"} 
                size={14} 
                color="#fff" 
              />
              <Text style={styles.trendText}>{Math.abs(trend)}%</Text>
            </View>
          )}
        </View>
        <Text style={styles.statValue}>{value}</Text>
        <Text style={styles.statTitle}>{title}</Text>
        {subtitle && <Text style={styles.statSubtitle}>{subtitle}</Text>}
      </LinearGradient>
    </Surface>
  </TouchableOpacity>
);

const ActivityItem: React.FC<ActivityItemProps> = ({ item, index }) => {
  const getStatusColor = (status: string) => {
    switch (status) {
      case 'Disetujui': return AppColors.success;
      case 'Ditolak': return AppColors.error;
      case 'Dalam Proses': return AppColors.warning;
      default: return AppColors.textLight;
    }
  };

  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'Disetujui': return 'check-circle';
      case 'Ditolak': return 'close-circle';
      case 'Dalam Proses': return 'clock';
      default: return 'help-circle';
    }
  };

  return (
    <Surface style={styles.activityItem} elevation={1}>
      <View style={styles.activityLeft}>
        <Avatar.Image 
          size={48} 
          source={{ 
            uri: item.employees?.avatar_url || `https://ui-avatars.com/api/?name=${item.employees?.full_name || 'User'}&background=${AppColors.primary.replace('#', '')}&color=fff`
          }} 
        />
        <View style={styles.activityInfo}>
          <Text style={styles.activityName} numberOfLines={1}>
            {item.employees?.full_name || 'Karyawan'}
          </Text>
          <Text style={styles.activityType} numberOfLines={1}>
            {item.leave_type}
          </Text>
          <Text style={styles.activityTime}>
            {new Date(item.created_at).toLocaleDateString('id-ID', {
              day: 'numeric',
              month: 'short'
            })}
          </Text>
        </View>
      </View>
      <Chip 
        mode="flat"
        icon={getStatusIcon(item.status)}
        style={[styles.activityChip, { backgroundColor: `${getStatusColor(item.status)}15` }]}
        textStyle={{ color: getStatusColor(item.status), fontSize: 12, fontWeight: '600' }}
        compact
      >
        {item.status}
      </Chip>
    </Surface>
  );
};

export default function DashboardScreen() {
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [stats, setStats] = useState({ 
    totalKaryawan: 0, 
    cutiPending: 0, 
    cutiDisetujui: 0,
    cutiDitolak: 0,
    trends: { karyawan: 0, pending: 5, disetujui: 12, ditolak: -8 }
  });
  const [recentActivities, setRecentActivities] = useState<any[]>([]);
  const [leaveTrendData, setLeaveTrendData] = useState<{x: string, y: number}[]>([]);
  const [leaveByType, setLeaveByType] = useState<{x: string, y: number}[]>([]);
  const [departmentStats, setDepartmentStats] = useState<{x: string, y: number}[]>([]);

  const { width: windowWidth } = useWindowDimensions();
  const isDesktop = windowWidth >= 768;

  const fetchDashboardData = useCallback(async () => {
    setLoading(true);
    try {
      const [
        karyawanRes, 
        pendingRes, 
        disetujuiRes, 
        ditolakRes,
        recentRes, 
        trendRes,
        typeRes,
        deptRes
      ] = await Promise.all([
        supabase.from('employees').select('*', { count: 'exact', head: true }),
        supabase.from('leave_requests').select('*', { count: 'exact', head: true }).eq('status', 'Dalam Proses'),
        supabase.from('leave_requests').select('*', { count: 'exact', head: true }).eq('status', 'Disetujui'),
        supabase.from('leave_requests').select('*', { count: 'exact', head: true }).eq('status', 'Ditolak'),
        supabase.from('leave_requests')
          .select('id, leave_type, status, created_at, employees:user_id(full_name, avatar_url)')
          .order('created_at', { ascending: false })
          .limit(10),
        supabase.rpc('get_leave_trend_last_6_months').select('*'),
        supabase.from('leave_requests')
          .select('leave_type')
          .eq('status', 'Disetujui'),
        supabase.from('leave_requests')
          .select('employees:user_id(department)')
          .eq('status', 'Disetujui')
      ]);

      if (karyawanRes.error) throw karyawanRes.error;
      if (pendingRes.error) throw pendingRes.error;
      if (disetujuiRes.error) throw disetujuiRes.error;
      if (ditolakRes.error) throw ditolakRes.error;
      if (recentRes.error) throw recentRes.error;
      
      setStats({
        totalKaryawan: karyawanRes.count || 0,
        cutiPending: pendingRes.count || 0,
        cutiDisetujui: disetujuiRes.count || 0,
        cutiDitolak: ditolakRes.count || 0,
        trends: { karyawan: 0, pending: 5, disetujui: 12, ditolak: -8 }
      });

      const formattedActivities = (recentRes.data || []).map(item => ({
        ...item,
        employees: Array.isArray(item.employees) ? item.employees[0] : item.employees
      }));
      setRecentActivities(formattedActivities);

      if (trendRes.data) {
        const formattedTrend = trendRes.data.map((item: any) => ({
          x: item.month_name?.substring(0, 3) || '',
          y: item.leave_count || 0
        }));
        setLeaveTrendData(formattedTrend);
      }

      if (typeRes.data) {
        const typeCounts: { [key: string]: number } = {};
        typeRes.data.forEach((item: any) => {
          typeCounts[item.leave_type] = (typeCounts[item.leave_type] || 0) + 1;
        });
        const typeData = Object.entries(typeCounts).map(([type, count]) => ({
          x: type.replace('Cuti ', ''),
          y: count
        }));
        setLeaveByType(typeData);
      }

      if (deptRes.data) {
        const deptCounts: { [key: string]: number } = {};
        deptRes.data.forEach((item: any) => {
          const dept = item.employees?.department || 'Lainnya';
          deptCounts[dept] = (deptCounts[dept] || 0) + 1;
        });
        const deptData = Object.entries(deptCounts)
          .sort(([, a], [, b]) => b - a)
          .slice(0, 5)
          .map(([dept, count]) => ({
            x: dept,
            y: count
          }));
        setDepartmentStats(deptData);
      }

    } catch (error: any) {
      console.error("Gagal memuat data dashboard:", error);
      Alert.alert("Error", "Tidak dapat memuat data dashboard.");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  const onRefresh = useCallback(() => {
    setRefreshing(true);
    fetchDashboardData();
  }, [fetchDashboardData]);

  useFocusEffect(
    useCallback(() => {
      fetchDashboardData();
    }, [fetchDashboardData])
  );

  if (loading && recentActivities.length === 0) {
    return (
      <View style={styles.loaderContainer}>
        <ActivityIndicator animating={true} size="large" color={AppColors.primary} />
        <Text style={styles.loadingText}>Memuat dashboard...</Text>
      </View>
    );
  }

  const totalLeaves = stats.cutiPending + stats.cutiDisetujui + stats.cutiDitolak;

  return (
    <ScrollView 
      style={styles.container}
      refreshControl={
        <RefreshControl 
          refreshing={refreshing} 
          onRefresh={onRefresh}
          colors={[AppColors.primary]}
          tintColor={AppColors.primary}
        />
      }
      showsVerticalScrollIndicator={false}
    >
      {/* Header Section */}
      <LinearGradient
        colors={[AppColors.primary, AppColors.primaryLight]}
        style={styles.header}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
      >
        <View style={styles.headerContent}>
          <View>
            <Text variant="headlineLarge" style={styles.headerTitle}>
              Dashboard 👋
            </Text>
            <Text variant="bodyMedium" style={styles.headerSubtitle}>
              Selamat datang kembali, Admin!
            </Text>
          </View>
          <View style={styles.dateBadge}>
            <MaterialCommunityIcons name="calendar-today" size={16} color={AppColors.primary} />
            <Text style={styles.dateText}>
              {new Date().toLocaleDateString('id-ID', { 
                day: 'numeric', 
                month: 'short'
              })}
            </Text>
          </View>
        </View>
      </LinearGradient>

      {/* Stats Grid - 2x2 Layout */}
      <View style={[styles.statsGrid, isDesktop && styles.statsGridDesktop]}>
        <StatCard 
          title="Total Karyawan" 
          value={stats.totalKaryawan} 
          icon="account-group" 
          color="#3b82f6"
          trend={stats.trends.karyawan}
          onPress={() => router.push('/(admin)/karyawan')}
        />
        <StatCard 
          title="Cuti Pending" 
          value={stats.cutiPending} 
          icon="clock-alert-outline" 
          color="#f59e0b"
          trend={stats.trends.pending}
          onPress={() => router.push('/(admin)/cuti')}
        />
        <StatCard 
          title="Cuti Disetujui" 
          value={stats.cutiDisetujui} 
          icon="check-circle" 
          color="#10b981"
          subtitle={`${totalLeaves > 0 ? ((stats.cutiDisetujui / totalLeaves) * 100).toFixed(0) : 0}% dari total`}
          trend={stats.trends.disetujui}
        />
        <StatCard 
          title="Cuti Ditolak" 
          value={stats.cutiDitolak} 
          icon="close-circle" 
          color="#ef4444"
          subtitle={`${totalLeaves > 0 ? ((stats.cutiDitolak / totalLeaves) * 100).toFixed(0) : 0}% dari total`}
          trend={stats.trends.ditolak}
        />
      </View>

      {/* Quick Actions */}
      <Card style={styles.sectionCard}>
        <Card.Content>
          <View style={styles.sectionHeader}>
            <View style={styles.sectionTitleContainer}>
              <MaterialCommunityIcons name="lightning-bolt" size={24} color={AppColors.primary} />
              <Text variant="titleLarge" style={styles.sectionTitle}>Aksi Cepat</Text>
            </View>
          </View>
          <View style={styles.actionsGrid}>
            <TouchableOpacity 
              style={styles.actionCard}
              onPress={() => router.push('/(admin)/cuti')}
            >
              <View style={[styles.actionIcon, { backgroundColor: '#3b82f615' }]}>
                <MaterialCommunityIcons name="calendar-check" size={28} color="#3b82f6" />
              </View>
              <Text style={styles.actionTitle}>Tinjau Cuti</Text>
              {stats.cutiPending > 0 && (
                <View style={styles.actionBadge}>
                  <Text style={styles.actionBadgeText}>{stats.cutiPending}</Text>
                </View>
              )}
            </TouchableOpacity>

            <TouchableOpacity 
              style={styles.actionCard}
              onPress={() => router.push('/(admin)/karyawan')}
            >
              <View style={[styles.actionIcon, { backgroundColor: '#10b98115' }]}>
                <MaterialCommunityIcons name="account-group" size={28} color="#10b981" />
              </View>
              <Text style={styles.actionTitle}>Karyawan</Text>
            </TouchableOpacity>

            <TouchableOpacity 
              style={styles.actionCard}
              onPress={() => router.push('/(admin)/laporan')}
            >
              <View style={[styles.actionIcon, { backgroundColor: '#8b5cf615' }]}>
                <MaterialCommunityIcons name="chart-box" size={28} color="#8b5cf6" />
              </View>
              <Text style={styles.actionTitle}>Laporan</Text>
            </TouchableOpacity>

            <TouchableOpacity 
              style={styles.actionCard}
              onPress={() => router.push('/(admin)/sisa-cuti')}
            >
              <View style={[styles.actionIcon, { backgroundColor: '#f59e0b15' }]}>
                <MaterialCommunityIcons name="calendar-account" size={28} color="#f59e0b" />
              </View>
              <Text style={styles.actionTitle}>Sisa Cuti</Text>
            </TouchableOpacity>
          </View>
        </Card.Content>
      </Card>

      {/* Charts Section - Responsive 3 Charts */}
      <View style={[styles.chartsContainer, isDesktop && styles.chartsContainerDesktop]}>
        {/* Trend Chart */}
        <Card style={[styles.chartCard, isDesktop && styles.chartCardDesktop]}>
          <Card.Content>
            <View style={styles.chartHeader}>
              <View style={styles.chartTitleContainer}>
                <MaterialCommunityIcons name="chart-line" size={20} color={AppColors.primary} />
                <Text variant="titleMedium" style={styles.chartTitle}>
                  Trend Cuti
                </Text>
              </View>
              <Chip mode="outlined" compact textStyle={styles.chipText}>6 Bulan</Chip>
            </View>
            
            {leaveTrendData.length > 0 ? (
              <View style={styles.chartContainer}>
                <VictoryChart
                  theme={VictoryTheme.material}
                  domainPadding={{ x: 20, y: 10 }}
                  height={200}
                  padding={{ top: 10, bottom: 40, left: 40, right: 10 }}
                >
                  <VictoryAxis
                    style={{
                      axis: { stroke: AppColors.border, strokeWidth: 1 },
                      tickLabels: { 
                        fontSize: 10, 
                        padding: 5,
                        fill: AppColors.text,
                        fontWeight: '600'
                      },
                      grid: { stroke: AppColors.border, strokeWidth: 0.5, strokeDasharray: '4,4' }
                    }}
                  />
                  <VictoryAxis
                    dependentAxis
                    style={{
                      axis: { stroke: AppColors.border, strokeWidth: 1 },
                      tickLabels: { 
                        fontSize: 10, 
                        padding: 5,
                        fill: AppColors.text,
                        fontWeight: '600'
                      },
                      grid: { stroke: AppColors.border, strokeWidth: 0.5, strokeDasharray: '4,4' }
                    }}
                  />
                  <VictoryArea
                    data={leaveTrendData}
                    style={{
                      data: { 
                        fill: `${AppColors.primary}40`,
                        stroke: AppColors.primary,
                        strokeWidth: 2.5
                      }
                    }}
                    interpolation="monotoneX"
                  />
                </VictoryChart>
              </View>
            ) : (
              <View style={styles.emptyChart}>
                <MaterialCommunityIcons name="chart-line" size={32} color={AppColors.textLight} />
                <Text style={styles.emptyChartText}>Tidak ada data</Text>
              </View>
            )}
          </Card.Content>
        </Card>

        {/* Leave Type Pie Chart */}
        <Card style={[styles.chartCard, isDesktop && styles.chartCardDesktop]}>
          <Card.Content>
            <View style={styles.chartHeader}>
              <View style={styles.chartTitleContainer}>
                <MaterialCommunityIcons name="chart-donut" size={20} color={AppColors.primary} />
                <Text variant="titleMedium" style={styles.chartTitle}>
                  Jenis Cuti
                </Text>
              </View>
            </View>
            {leaveByType.length > 0 ? (
              <View style={styles.pieChartContainer}>
                <VictoryPie
                  data={leaveByType}
                  height={200}
                  colorScale={['#3b82f6', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6']}
                  innerRadius={50}
                  labelRadius={70}
                  style={{
                    labels: { fontSize: 10, fontWeight: 'bold', fill: AppColors.text }
                  }}
                  labels={({ datum }) => `${datum.x}\n${datum.y}`}
                />
              </View>
            ) : (
              <View style={styles.emptyChart}>
                <MaterialCommunityIcons name="chart-donut" size={32} color={AppColors.textLight} />
                <Text style={styles.emptyChartText}>Tidak ada data</Text>
              </View>
            )}
          </Card.Content>
        </Card>

        {/* Department Stats */}
        <Card style={[styles.chartCard, isDesktop && styles.chartCardDesktop]}>
          <Card.Content>
            <View style={styles.chartHeader}>
              <View style={styles.chartTitleContainer}>
                <MaterialCommunityIcons name="chart-bar" size={20} color={AppColors.primary} />
                <Text variant="titleMedium" style={styles.chartTitle}>
                  Top Dept
                </Text>
              </View>
            </View>
            {departmentStats.length > 0 ? (
              <View style={styles.chartContainer}>
                <VictoryChart
                  theme={VictoryTheme.material}
                  domainPadding={{ x: 20 }}
                  height={200}
                  padding={{ top: 10, bottom: 50, left: 40, right: 10 }}
                >
                  <VictoryAxis
                    style={{
                      tickLabels: { 
                        angle: -45, 
                        textAnchor: 'end', 
                        fontSize: 9, 
                        padding: 5,
                        fill: AppColors.text,
                        fontWeight: '600'
                      }
                    }}
                  />
                  <VictoryAxis
                    dependentAxis
                    style={{
                      tickLabels: { 
                        fontSize: 10,
                        fill: AppColors.text,
                        fontWeight: '600'
                      },
                      grid: { stroke: AppColors.border, strokeWidth: 0.5, strokeDasharray: '4,4' }
                    }}
                  />
                  <VictoryBar
                    data={departmentStats}
                    style={{ 
                      data: { 
                        fill: AppColors.primary,
                        width: 18
                      } 
                    }}
                    cornerRadius={{ top: 6 }}
                    labels={({ datum }) => datum.y}
                    labelComponent={<VictoryLabel dy={-5} style={{ fontSize: 10, fontWeight: 'bold', fill: AppColors.primary }} />}
                  />
                </VictoryChart>
              </View>
            ) : (
              <View style={styles.emptyChart}>
                <MaterialCommunityIcons name="chart-bar" size={32} color={AppColors.textLight} />
                <Text style={styles.emptyChartText}>Tidak ada data</Text>
              </View>
            )}
          </Card.Content>
        </Card>
      </View>

      {/* Recent Activities */}
      <Card style={styles.sectionCard}>
        <Card.Content>
          <View style={styles.sectionHeader}>
            <View style={styles.sectionTitleContainer}>
              <MaterialCommunityIcons name="history" size={24} color={AppColors.primary} />
              <Text variant="titleLarge" style={styles.sectionTitle}>
                Aktivitas Terbaru
              </Text>
            </View>
            <Button 
              mode="text" 
              onPress={() => router.push('/(admin)/cuti')}
              textColor={AppColors.primary}
              compact
            >
              Lihat Semua
            </Button>
          </View>
          
          {recentActivities.length > 0 ? (
            <View style={styles.activitiesList}>
              {recentActivities.map((activity, index) => (
                <ActivityItem key={activity.id} item={activity} index={index} />
              ))}
            </View>
          ) : (
            <View style={styles.emptyState}>
              <MaterialCommunityIcons name="bell-off" size={48} color={AppColors.textLight} />
              <Text style={styles.emptyStateText}>Tidak ada aktivitas terbaru</Text>
            </View>
          )}
        </Card.Content>
      </Card>

      <View style={styles.bottomSpacing} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: AppColors.background,
  },
  loaderContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: AppColors.background,
  },
  loadingText: {
    marginTop: 16,
    color: AppColors.textLight,
    fontSize: 16,
  },
  header: {
    padding: 24,
    paddingTop: 40,
    borderBottomLeftRadius: 30,
    borderBottomRightRadius: 30,
    elevation: 8,
  },
  headerContent: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
  },
  headerTitle: {
    fontWeight: '700',
    color: AppColors.surface,
    marginBottom: 4,
  },
  headerSubtitle: {
    color: AppColors.surface,
    opacity: 0.9,
  },
  dateBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: AppColors.surface,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
  },
  dateText: {
    color: AppColors.primary,
    fontSize: 12,
    fontWeight: '600',
  },
  // 2x2 Stats Grid
  statsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    padding: 16,
    gap: 12,
    marginTop: -30,
  },
  statsGridDesktop: {
    maxWidth: 1200,
    alignSelf: 'center',
    width: '100%',
  },
  statCardWrapper: {
    width: 'calc(50% - 6px)', // 2 columns
    minWidth: 150,
  },
  statCard: {
    borderRadius: 16,
    overflow: 'hidden',
    backgroundColor: AppColors.surface,
    height: '100%',
  },
  statGradient: {
    padding: 16,
    height: '100%',
  },
  statHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 12,
  },
  statIconContainer: {
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    padding: 8,
    borderRadius: 12,
  },
  trendBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
  },
  trendText: {
    color: '#fff',
    fontSize: 11,
    fontWeight: '700',
  },
  statValue: {
    fontSize: 28,
    fontWeight: '700',
    color: '#fff',
    marginBottom: 4,
  },
  statTitle: {
    fontSize: 13,
    color: '#fff',
    opacity: 0.95,
    fontWeight: '600',
  },
  statSubtitle: {
    fontSize: 11,
    color: '#fff',
    opacity: 0.8,
    marginTop: 4,
  },
  sectionCard: {
    marginHorizontal: 16,
    marginBottom: 16,
    borderRadius: 16,
    backgroundColor: AppColors.surface,
    elevation: 2,
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  sectionTitleContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  sectionTitle: {
    fontWeight: '700',
    color: AppColors.text,
    fontSize: 18,
  },
  actionsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
  },
  actionCard: {
    flex: 1,
    minWidth: 'calc(50% - 6px)',
    backgroundColor: AppColors.background,
    borderRadius: 16,
    padding: 16,
    alignItems: 'center',
    position: 'relative',
  },
  actionIcon: {
    padding: 16,
    borderRadius: 16,
    marginBottom: 12,
  },
  actionTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: AppColors.text,
    textAlign: 'center',
  },
  actionBadge: {
    position: 'absolute',
    top: 8,
    right: 8,
    backgroundColor: AppColors.error,
    borderRadius: 12,
    minWidth: 24,
    height: 24,
    justifyContent: 'center',
    alignItems: 'center',
  },
  actionBadgeText: {
    color: '#fff',
    fontSize: 12,
    fontWeight: '700',
  },
  // Responsive Charts Container
  chartsContainer: {
    paddingHorizontal: 16,
    gap: 16,
  },
  chartsContainerDesktop: {
    flexDirection: 'row',
    flexWrap: 'nowrap',
    maxWidth: 1200,
    alignSelf: 'center',
    width: '100%',
  },
  chartCard: {
    borderRadius: 16,
    backgroundColor: AppColors.surface,
    elevation: 2,
    marginBottom: 16,
  },
  chartCardDesktop: {
    flex: 1,
    marginBottom: 0,
  },
  chartHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  chartTitleContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  chartTitle: {
    fontWeight: '600',
    color: AppColors.text,
    fontSize: 14,
  },
  chipText: {
    fontSize: 10,
  },
  chartContainer: {
    marginTop: 8,
  },
  pieChartContainer: {
    alignItems: 'center',
    marginVertical: 8,
  },
  emptyChart: {
    padding: 30,
    alignItems: 'center',
  },
  emptyChartText: {
    marginTop: 8,
    color: AppColors.textLight,
    fontSize: 12,
    textAlign: 'center',
  },
  activitiesList: {
    gap: 12,
  },
  activityItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 12,
    borderRadius: 12,
    backgroundColor: AppColors.background,
  },
  activityLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    flex: 1,
  },
  activityInfo: {
    flex: 1,
  },
  activityName: {
    fontSize: 14,
    fontWeight: '600',
    color: AppColors.text,
    marginBottom: 2,
  },
  activityType: {
    fontSize: 13,
    color: AppColors.textLight,
    marginBottom: 2,
  },
  activityTime: {
    fontSize: 11,
    color: AppColors.textLight,
  },
  activityChip: {
    height: 28,
  },
  emptyState: {
    paddingVertical: 40,
    alignItems: 'center',
  },
  emptyStateText: {
    marginTop: 12,
    color: AppColors.textLight,
    fontSize: 16,
    textAlign: 'center',
  },
  bottomSpacing: {
    height: 20,
  },
});       