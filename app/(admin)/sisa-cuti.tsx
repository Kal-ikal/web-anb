// app/(admin)/sisa-cuti.tsx (ENHANCED - Modern Layout with Gradient & Better UX)
import React, { useState, useCallback, useEffect } from 'react';
import { View, StyleSheet, ScrollView, Alert, RefreshControl, Dimensions, TouchableOpacity } from 'react-native';
import { 
  Text, Card, ActivityIndicator, DataTable, Provider, Searchbar, 
  Chip, Badge, Surface, Avatar, IconButton, ProgressBar 
} from 'react-native-paper';
import { useFocusEffect } from 'expo-router';
import { supabase } from '../../lib/supabase';
import { AppColors } from '../../theme/colors';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';

const { width } = Dimensions.get('window');

interface EmployeeBalance {
  id: string;
  full_name: string;
  department?: string;
  total_allocation: number;
  used_leave: number;
  remaining_leave: number;
  position?: string;
  avatar_url?: string;
  join_date?: string;
}

const StatCard = ({ title, value, subtitle, color, icon, trend, onPress }: any) => (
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
            <MaterialCommunityIcons name={icon} size={28} color="#fff" />
          </View>
          {trend !== undefined && (
            <View style={styles.trendBadge}>
              <MaterialCommunityIcons 
                name={trend >= 0 ? "trending-up" : "trending-down"} 
                size={12} 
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

const EmployeeBalanceCard = ({ item, index }: { item: EmployeeBalance; index: number }) => {
  const getRemainingColor = (remaining: number, total: number) => {
    if (total === 0) return AppColors.textLight;
    const percentage = (remaining / total) * 100;
    if (percentage >= 50) return AppColors.success;
    if (percentage >= 25) return AppColors.warning;
    return AppColors.error;
  };

  const getStatusLabel = (remaining: number) => {
    if (remaining <= 3) return 'Menipis';
    if (remaining <= 6) return 'Cukup';
    return 'Aman';
  };

  const percentage = item.total_allocation > 0 
    ? (item.remaining_leave / item.total_allocation) 
    : 0;

  return (
    <Card style={styles.employeeCard} mode="elevated">
      <Card.Content>
        <View style={styles.employeeCardHeader}>
          <View style={styles.employeeInfo}>
            <Avatar.Image 
              size={48} 
              source={{ 
                uri: item.avatar_url || `https://ui-avatars.com/api/?name=${item.full_name}&background=${AppColors.primary.replace('#', '')}&color=fff`
              }} 
              style={styles.avatar}
            />
            <View style={styles.employeeDetails}>
              <Text variant="titleMedium" style={styles.employeeName}>
                {item.full_name}
              </Text>
              <Text variant="bodySmall" style={styles.employeePosition}>
                {item.position || 'Tidak ada posisi'}
              </Text>
              {item.department && (
                <Chip 
                  mode="outlined" 
                  compact
                  style={styles.departmentChipSmall}
                  textStyle={styles.departmentChipTextSmall}
                >
                  {item.department}
                </Chip>
              )}
            </View>
          </View>
          <Chip
            mode="flat"
            style={[
              styles.statusChipLarge,
              { backgroundColor: `${getRemainingColor(item.remaining_leave, item.total_allocation)}15` }
            ]}
            textStyle={[
              styles.statusTextLarge,
              { color: getRemainingColor(item.remaining_leave, item.total_allocation) }
            ]}
            icon="information"
          >
            {getStatusLabel(item.remaining_leave)}
          </Chip>
        </View>

        <View style={styles.progressSection}>
          <View style={styles.progressHeader}>
            <Text variant="bodySmall" style={styles.progressLabel}>
              Penggunaan Cuti
            </Text>
            <Text variant="bodySmall" style={styles.progressPercentage}>
              {Math.round(percentage * 100)}%
            </Text>
          </View>
          <ProgressBar 
            progress={1 - percentage} 
            color={getRemainingColor(item.remaining_leave, item.total_allocation)}
            style={styles.progressBar}
          />
        </View>

        <View style={styles.statsRow}>
          <View style={styles.statItem}>
            <MaterialCommunityIcons name="calendar" size={20} color={AppColors.primary} />
            <View style={styles.statItemContent}>
              <Text style={styles.statItemLabel}>Jatah</Text>
              <Text style={styles.statItemValue}>{item.total_allocation} hari</Text>
            </View>
          </View>
          <View style={styles.statItem}>
            <MaterialCommunityIcons name="calendar-check" size={20} color={AppColors.warning} />
            <View style={styles.statItemContent}>
              <Text style={styles.statItemLabel}>Terpakai</Text>
              <Text style={styles.statItemValue}>{item.used_leave} hari</Text>
            </View>
          </View>
          <View style={styles.statItem}>
            <MaterialCommunityIcons 
              name="calendar-clock" 
              size={20} 
              color={getRemainingColor(item.remaining_leave, item.total_allocation)} 
            />
            <View style={styles.statItemContent}>
              <Text style={styles.statItemLabel}>Sisa</Text>
              <Text style={[
                styles.statItemValue,
                { color: getRemainingColor(item.remaining_leave, item.total_allocation) }
              ]}>
                {item.remaining_leave} hari
              </Text>
            </View>
          </View>
        </View>
      </Card.Content>
    </Card>
  );
};

export default function SisaCutiScreen() {
    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);
    const [balances, setBalances] = useState<EmployeeBalance[]>([]);
    const [searchQuery, setSearchQuery] = useState('');
    const [departmentFilter, setDepartmentFilter] = useState('Semua');
    const [viewMode, setViewMode] = useState<'card' | 'table'>('card');
    const [isRealtimeActive, setIsRealtimeActive] = useState(false);

    const calculateLeaveBalance = useCallback(async () => {
        const currentYear = new Date().getFullYear();

        try {
            const { data: employees, error: empError } = await supabase
                .from('employees')
                .select('id, full_name, department, position, join_date, avatar_url, created_at')
                .order('full_name');

            if (empError) throw empError;

            const { data: approvedLeaves, error: leavesError } = await supabase
                .from('leave_requests')
                .select('employee_id, start_date, end_date, status')
                .eq('status', 'Disetujui')
                .gte('start_date', `${currentYear}-01-01`)
                .lte('start_date', `${currentYear}-12-31`);

            if (leavesError) throw leavesError;

            const balanceData = employees.map(emp => {
                const joinDate = new Date(emp.join_date || emp.created_at);
                const serviceYear = new Date().getFullYear() - joinDate.getFullYear();
                const total_allocation = serviceYear >= 5 ? 18 : 12;

                const employeeLeaves = approvedLeaves.filter(l => l.employee_id === emp.id);
                const used_leave = employeeLeaves.reduce((total, leave) => {
                    const start = new Date(leave.start_date);
                    const end = new Date(leave.end_date);
                    const duration = Math.ceil((end.getTime() - start.getTime()) / (1000 * 60 * 60 * 24)) + 1;
                    return total + duration;
                }, 0);

                const remaining_leave = Math.max(0, total_allocation - used_leave);

                return {
                    id: emp.id,
                    full_name: emp.full_name,
                    department: emp.department,
                    position: emp.position,
                    avatar_url: emp.avatar_url,
                    join_date: emp.join_date,
                    total_allocation,
                    used_leave,
                    remaining_leave
                };
            });

            return balanceData;

        } catch (error: any) {
            console.error('Error calculating leave balance:', error);
            throw error;
        }
    }, []);

    const fetchData = useCallback(async () => {
        setLoading(true);
        try {
            const balanceData = await calculateLeaveBalance();
            setBalances(balanceData);
        } catch (error: any) {
            Alert.alert('Error', 'Gagal memuat data sisa cuti karyawan: ' + error.message);
        } finally {
            setLoading(false);
            setRefreshing(false);
        }
    }, [calculateLeaveBalance]);

    useEffect(() => {
        let channel: any;
        let isMounted = true;

        const setupRealtimeSubscription = async () => {
            try {
                if (!isMounted) return;
                console.log('🔴 Setting up realtime subscription for leave balance...');

                channel = supabase
                    .channel('leave_balance_changes')
                    .on(
                        'postgres_changes',
                        {
                            event: '*',
                            schema: 'public',
                            table: 'leave_requests'
                        },
                        async (payload) => {
                            if (!isMounted) return;
                            console.log('🔄 Leave request changed, recalculating balances...', payload);
                            
                            if (payload.eventType === 'UPDATE' || payload.eventType === 'INSERT') {
                                const newRecord = payload.new as any;
                                
                                if (newRecord.status === 'Disetujui') {
                                    console.log('✅ Approved leave detected, updating balance...');
                                    try {
                                        const updatedBalances = await calculateLeaveBalance();
                                        if (isMounted) {
                                            setBalances(updatedBalances);
                                        }
                                    } catch (error) {
                                        console.error('Error updating balances:', error);
                                    }
                                }
                            }

                            if (payload.eventType === 'DELETE') {
                                console.log('🗑️ Leave request deleted, updating balance...');
                                try {
                                    const updatedBalances = await calculateLeaveBalance();
                                    if (isMounted) {
                                        setBalances(updatedBalances);
                                    }
                                } catch (error) {
                                    console.error('Error updating balances:', error);
                                }
                            }
                        }
                    )
                    .subscribe((status) => {
                        if (!isMounted) return;
                        if (status === 'SUBSCRIBED') {
                            console.log('✅ Realtime subscription active for leave balance');
                            setIsRealtimeActive(true);
                        } else if (status === 'CHANNEL_ERROR') {
                            console.error('❌ Realtime subscription error');
                            setIsRealtimeActive(false);
                        }
                    });

            } catch (error) {
                console.error('Error setting up realtime subscription:', error);
                setIsRealtimeActive(false);
            }
        };

        setupRealtimeSubscription();

        return () => {
            isMounted = false;
            if (channel) {
                console.log('🔌 Unsubscribing from leave balance changes...');
                supabase.removeChannel(channel);
                setIsRealtimeActive(false);
            }
        };
    }, [calculateLeaveBalance]);

    useFocusEffect(
        useCallback(() => {
            fetchData();
        }, [fetchData])
    );

    const onRefresh = useCallback(() => {
        setRefreshing(true);
        fetchData();
    }, [fetchData]);

    const filteredBalances = balances.filter(b => {
        const matchesSearch = b.full_name.toLowerCase().includes(searchQuery.toLowerCase()) ||
                            b.department?.toLowerCase().includes(searchQuery.toLowerCase()) ||
                            b.position?.toLowerCase().includes(searchQuery.toLowerCase());
        const matchesDepartment = departmentFilter === 'Semua' || b.department === departmentFilter;
        return matchesSearch && matchesDepartment;
    });

    const departments = ['Semua', ...Array.from(new Set(balances.map(b => b.department).filter(Boolean))) as string[]];

    const getRemainingColor = (remaining: number, total: number) => {
        if (total === 0) return AppColors.textLight;
        const percentage = (remaining / total) * 100;
        if (percentage >= 50) return AppColors.success;
        if (percentage >= 25) return AppColors.warning;
        return AppColors.error;
    };

    const getRemainingIcon = (remaining: number, total: number) => {
        if (total === 0) return 'help-circle';
        const percentage = (remaining / total) * 100;
        if (percentage >= 75) return 'emoticon-happy';
        if (percentage >= 50) return 'emoticon-neutral';
        if (percentage >= 25) return 'emoticon-sad';
        return 'emoticon-dead';
    };

    const getStatusLabel = (remaining: number) => {
        if (remaining <= 3) return 'Menipis';
        if (remaining <= 6) return 'Cukup';
        return 'Aman';
    };

    const stats = {
        totalEmployees: filteredBalances.length,
        totalRemaining: filteredBalances.reduce((sum, b) => sum + b.remaining_leave, 0),
        averageRemaining: filteredBalances.length > 0 ? 
            (filteredBalances.reduce((sum, b) => sum + b.remaining_leave, 0) / filteredBalances.length).toFixed(1) : 0,
        lowBalance: filteredBalances.filter(b => b.remaining_leave <= 3).length
    };

    return (
        <Provider>
            <ScrollView 
                style={styles.container}
                refreshControl={
                    <RefreshControl 
                        refreshing={refreshing} 
                        onRefresh={onRefresh}
                        colors={[AppColors.primary]}
                    />
                }
                showsVerticalScrollIndicator={false}
            >
                {/* Header dengan Gradient */}
                <LinearGradient
                    colors={[AppColors.primary, AppColors.primaryLight]}
                    style={styles.header}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 1 }}
                >
                    <View style={styles.headerContent}>
                        <View>
                            <Text variant="headlineLarge" style={styles.headerTitle}>
                                Sisa Cuti 📅
                            </Text>
                            <Text variant="bodyMedium" style={styles.headerSubtitle}>
                                Monitor saldo cuti karyawan secara realtime
                            </Text>
                        </View>
                        <View style={styles.realtimeIndicator}>
                            <View style={[
                                styles.realtimeDot,
                                { backgroundColor: isRealtimeActive ? '#10b981' : '#ef4444' }
                            ]} />
                            <Text style={styles.realtimeText}>
                                {isRealtimeActive ? 'Live' : 'Offline'}
                            </Text>
                        </View>
                    </View>
                </LinearGradient>

                {/* Statistics */}
                <View style={styles.statsContainer}>
                    <StatCard 
                        title="Total Karyawan" 
                        value={stats.totalEmployees} 
                        color="#3b82f6"
                        icon="account-group"
                    />
                    <StatCard 
                        title="Sisa Cuti Total" 
                        value={stats.totalRemaining} 
                        subtitle="hari tersedia"
                        color="#10b981"
                        icon="calendar-check"
                    />
                    <StatCard 
                        title="Rata-rata Sisa" 
                        value={stats.averageRemaining} 
                        subtitle="hari/karyawan"
                        color="#8b5cf6"
                        icon="chart-line"
                    />
                    <StatCard 
                        title="Cuti Menipis" 
                        value={stats.lowBalance} 
                        subtitle="perlu perhatian"
                        color="#f59e0b"
                        icon="alert-circle"
                    />
                </View>

                {/* Filter Section */}
                <Card style={styles.filterCard} mode="elevated">
                    <Card.Content>
                        <View style={styles.filterHeader}>
                            <View style={styles.sectionTitleContainer}>
                                <MaterialCommunityIcons name="filter-variant" size={24} color={AppColors.primary} />
                                <Text variant="titleLarge" style={styles.sectionTitle}>
                                    Filter & Pencarian
                                </Text>
                            </View>
                            <View style={styles.viewModeToggle}>
                                <IconButton
                                    icon="view-grid"
                                    size={20}
                                    iconColor={viewMode === 'card' ? AppColors.primary : AppColors.textLight}
                                    onPress={() => setViewMode('card')}
                                    style={[styles.viewModeButton, viewMode === 'card' && styles.activeViewMode]}
                                />
                                <IconButton
                                    icon="table"
                                    size={20}
                                    iconColor={viewMode === 'table' ? AppColors.primary : AppColors.textLight}
                                    onPress={() => setViewMode('table')}
                                    style={[styles.viewModeButton, viewMode === 'table' && styles.activeViewMode]}
                                />
                            </View>
                        </View>

                        <Searchbar
                            placeholder="Cari nama, departemen, atau posisi..."
                            value={searchQuery}
                            onChangeText={setSearchQuery}
                            style={styles.searchBar}
                            iconColor={AppColors.primary}
                        />

                        <ScrollView 
                            horizontal 
                            showsHorizontalScrollIndicator={false}
                            contentContainerStyle={styles.chipContainer}
                        >
                            {departments.map(dept => (
                                <Chip
                                    key={dept}
                                    selected={departmentFilter === dept}
                                    onPress={() => setDepartmentFilter(dept)}
                                    style={[
                                        styles.departmentChip,
                                        departmentFilter === dept && styles.selectedChip
                                    ]}
                                    textStyle={[
                                        styles.chipText,
                                        departmentFilter === dept && styles.selectedChipText
                                    ]}
                                    showSelectedCheck={false}
                                    mode={departmentFilter === dept ? "flat" : "outlined"}
                                >
                                    {dept}
                                </Chip>
                            ))}
                        </ScrollView>
                    </Card.Content>
                </Card>

                {/* Content Section */}
                {loading ? (
                    <View style={styles.loadingContainer}>
                        <ActivityIndicator size="large" color={AppColors.primary} />
                        <Text style={styles.loadingText}>Memuat data sisa cuti...</Text>
                    </View>
                ) : filteredBalances.length === 0 ? (
                    <Card style={styles.emptyCard} mode="elevated">
                        <Card.Content style={styles.emptyState}>
                            <MaterialCommunityIcons 
                                name="account-search" 
                                size={64} 
                                color={AppColors.textLight} 
                            />
                            <Text style={styles.emptyTitle}>
                                Tidak ada data yang cocok
                            </Text>
                            <Text style={styles.emptySubtitle}>
                                Coba ubah kata kunci pencarian atau filter departemen
                            </Text>
                        </Card.Content>
                    </Card>
                ) : viewMode === 'card' ? (
                    <View style={styles.cardsContainer}>
                        {filteredBalances.map((item, index) => (
                            <EmployeeBalanceCard key={item.id} item={item} index={index} />
                        ))}
                    </View>
                ) : (
                    <Card style={styles.tableCard} mode="elevated">
                        <Card.Content>
                            <View style={styles.tableTitleRow}>
                                <Text variant="titleLarge" style={styles.sectionTitle}>
                                    Daftar Sisa Cuti ({filteredBalances.length} karyawan)
                                </Text>
                                {isRealtimeActive && (
                                    <Badge style={styles.liveBadge}>LIVE</Badge>
                                )}
                            </View>

                            <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                                <DataTable style={styles.dataTable}>
                                    <DataTable.Header>
                                        <DataTable.Title style={styles.tableCell}>Karyawan</DataTable.Title>
                                        <DataTable.Title style={styles.tableCell}>Departemen</DataTable.Title>
                                        <DataTable.Title style={styles.tableCell}>Posisi</DataTable.Title>
                                        <DataTable.Title numeric style={styles.tableCell}>Jatah</DataTable.Title>
                                        <DataTable.Title numeric style={styles.tableCell}>Terpakai</DataTable.Title>
                                        <DataTable.Title numeric style={styles.tableCell}>Sisa</DataTable.Title>
                                        <DataTable.Title style={styles.tableCell}>Status</DataTable.Title>
                                    </DataTable.Header>

                                    {filteredBalances.map(item => (
                                        <DataTable.Row key={item.id} style={styles.tableRow}>
                                            <DataTable.Cell style={styles.tableCell}>
                                                <View style={styles.employeeCellTable}>
                                                    <Avatar.Image 
                                                        size={32} 
                                                        source={{ 
                                                            uri: item.avatar_url || `https://ui-avatars.com/api/?name=${item.full_name}&background=${AppColors.primary.replace('#', '')}&color=fff`
                                                        }} 
                                                    />
                                                    <Text style={styles.employeeName}>
                                                        {item.full_name}
                                                    </Text>
                                                </View>
                                            </DataTable.Cell>
                                            <DataTable.Cell style={styles.tableCell}>
                                                <Text style={styles.departmentText}>
                                                    {item.department || '-'}
                                                </Text>
                                            </DataTable.Cell>
                                            <DataTable.Cell style={styles.tableCell}>
                                                <Text style={styles.positionText}>
                                                    {item.position || '-'}
                                                </Text>
                                            </DataTable.Cell>
                                            <DataTable.Cell numeric style={styles.tableCell}>
                                                <Text style={styles.allocationText}>
                                                    {item.total_allocation}
                                                </Text>
                                            </DataTable.Cell>
                                            <DataTable.Cell numeric style={styles.tableCell}>
                                                <Text style={styles.usedText}>
                                                    {item.used_leave}
                                                </Text>
                                            </DataTable.Cell>
                                            <DataTable.Cell numeric style={styles.tableCell}>
                                                <Text style={[
                                                    styles.remainingText,
                                                    { color: getRemainingColor(item.remaining_leave, item.total_allocation) }
                                                ]}>
                                                    {item.remaining_leave}
                                                </Text>
                                            </DataTable.Cell>
                                            <DataTable.Cell style={styles.tableCell}>
                                                <Chip
                                                    mode="outlined"
                                                    icon={getRemainingIcon(item.remaining_leave, item.total_allocation)}
                                                    style={[
                                                        styles.statusChip,
                                                        { 
                                                            borderColor: getRemainingColor(item.remaining_leave, item.total_allocation),
                                                            backgroundColor: getRemainingColor(item.remaining_leave, item.total_allocation) + '10'
                                                        }
                                                    ]}
                                                    textStyle={[
                                                        styles.statusText,
                                                        { color: getRemainingColor(item.remaining_leave, item.total_allocation) }
                                                    ]}
                                                >
                                                    {getStatusLabel(item.remaining_leave)}
                                                </Chip>
                                            </DataTable.Cell>
                                        </DataTable.Row>
                                    ))}
                                </DataTable>
                            </ScrollView>
                        </Card.Content>
                    </Card>
                )}

                {/* Info Card */}
                <Card style={styles.infoCard} mode="elevated">
                    <Card.Content>
                        <View style={styles.infoHeader}>
                            <MaterialCommunityIcons 
                                name="information-outline" 
                                size={24} 
                                color={AppColors.primary} 
                            />
                            <Text variant="titleMedium" style={styles.infoTitle}>
                                Informasi Sistem
                            </Text>
                        </View>
                        <View style={styles.infoContent}>
                            <View style={styles.infoItem}>
                                <MaterialCommunityIcons name="check-circle" size={16} color={AppColors.success} />
                                <Text style={styles.infoText}>
                                    Data diperbarui secara realtime saat ada persetujuan cuti
                                </Text>
                            </View>
                            <View style={styles.infoItem}>
                                <MaterialCommunityIcons name="calendar-multiple" size={16} color={AppColors.primary} />
                                <Text style={styles.infoText}>
                                    Jatah cuti: 12 hari (masa kerja {'<'} 5 tahun) | 18 hari (≥ 5 tahun)
                                </Text>
                            </View>
                            <View style={styles.infoItem}>
                                <MaterialCommunityIcons name="alert-circle" size={16} color={AppColors.warning} />
                                <Text style={styles.infoText}>
                                    Status "Menipis" muncul jika sisa cuti ≤ 3 hari
                                </Text>
                            </View>
                            <View style={styles.infoItem}>
                                <MaterialCommunityIcons name="chart-timeline-variant" size={16} color={AppColors.info} />
                                <Text style={styles.infoText}>
                                    Saldo dihitung berdasarkan cuti disetujui tahun ini ({new Date().getFullYear()})
                                </Text>
                            </View>
                        </View>
                    </Card.Content>
                </Card>

                <View style={styles.bottomSpacer} />
            </ScrollView>
        </Provider>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: AppColors.background,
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
    realtimeIndicator: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
        paddingHorizontal: 12,
        paddingVertical: 6,
        backgroundColor: 'rgba(255, 255, 255, 0.2)',
        borderRadius: 20,
    },
    realtimeDot: {
        width: 8,
        height: 8,
        borderRadius: 4,
    },
    realtimeText: {
        fontSize: 12,
        fontWeight: '600',
        color: AppColors.surface,
    },
    statsContainer: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        padding: 16,
        gap: 12,
        marginTop: -30,
    },
    statCardWrapper: {
        width: 'calc(50% - 6px)',
        minWidth: 150,
    },
    statCard: {
        borderRadius: 16,
        overflow: 'hidden',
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
        fontSize: 10,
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
    filterCard: {
        margin: 16,
        borderRadius: 16,
        backgroundColor: AppColors.surface,
    },
    filterHeader: {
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
    viewModeToggle: {
        flexDirection: 'row',
        backgroundColor: AppColors.background,
        borderRadius: 8,
        padding: 2,
    },
    viewModeButton: {
        margin: 0,
    },
    activeViewMode: {
        backgroundColor: AppColors.surface,
    },
    searchBar: {
        backgroundColor: AppColors.background,
        borderRadius: 8,
        marginBottom: 16,
    },
    chipContainer: {
        gap: 8,
        paddingBottom: 4,
    },
    departmentChip: {
        backgroundColor: AppColors.background,
        borderColor: AppColors.border,
    },
    selectedChip: {
        backgroundColor: AppColors.primary,
        borderColor: AppColors.primary,
    },
    chipText: {
        color: AppColors.text,
        fontSize: 12,
        fontWeight: '500',
    },
    selectedChipText: {
        color: AppColors.surface,
    },
    loadingContainer: {
        paddingVertical: 60,
        alignItems: 'center',
    },
    loadingText: {
        marginTop: 12,
        color: AppColors.textLight,
        fontSize: 16,
    },
    emptyCard: {
        margin: 16,
        borderRadius: 16,
        backgroundColor: AppColors.surface,
    },
    emptyState: {
        paddingVertical: 60,
        alignItems: 'center',
    },
    emptyTitle: {
        fontSize: 18,
        fontWeight: '600',
        color: AppColors.text,
        marginTop: 16,
        marginBottom: 8,
    },
    emptySubtitle: {
        color: AppColors.textLight,
        textAlign: 'center',
        fontSize: 14,
    },
    cardsContainer: {
        padding: 16,
        gap: 16,
    },
    employeeCard: {
        borderRadius: 16,
        backgroundColor: AppColors.surface,
    },
    employeeCardHeader: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'flex-start',
        marginBottom: 16,
    },
    employeeInfo: {
        flexDirection: 'row',
        alignItems: 'flex-start',
        flex: 1,
        gap: 12,
    },
    avatar: {
        backgroundColor: AppColors.primary,
    },
    employeeDetails: {
        flex: 1,
    },
    employeeName: {
        fontWeight: '600',
        color: AppColors.text,
        marginBottom: 4,
    },
    employeePosition: {
        color: AppColors.textLight,
        marginBottom: 6,
    },
    departmentChipSmall: {
        alignSelf: 'flex-start',
        height: 24,
        backgroundColor: 'transparent',
        borderColor: AppColors.primary,
    },
    departmentChipTextSmall: {
        fontSize: 11,
        color: AppColors.primary,
    },
    statusChipLarge: {
        height: 32,
    },
    statusTextLarge: {
        fontSize: 12,
        fontWeight: '600',
    },
    progressSection: {
        marginBottom: 16,
    },
    progressHeader: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginBottom: 8,
    },
    progressLabel: {
        color: AppColors.textLight,
        fontWeight: '500',
    },
    progressPercentage: {
        color: AppColors.text,
        fontWeight: '700',
    },
    progressBar: {
        height: 8,
        borderRadius: 4,
        backgroundColor: AppColors.background,
    },
    statsRow: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        gap: 8,
    },
    statItem: {
        flex: 1,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
        padding: 12,
        backgroundColor: AppColors.background,
        borderRadius: 12,
    },
    statItemContent: {
        flex: 1,
    },
    statItemLabel: {
        fontSize: 11,
        color: AppColors.textLight,
        marginBottom: 2,
    },
    statItemValue: {
        fontSize: 13,
        fontWeight: '700',
        color: AppColors.text,
    },
    tableCard: {
        margin: 16,
        borderRadius: 16,
        backgroundColor: AppColors.surface,
    },
    tableTitleRow: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginBottom: 16,
    },
    liveBadge: {
        backgroundColor: AppColors.success,
        color: AppColors.surface,
    },
    dataTable: {
        minWidth: width - 32,
    },
    tableCell: {
        minWidth: 120,
        justifyContent: 'center',
    },
    tableRow: {
        borderBottomWidth: 1,
        borderBottomColor: AppColors.border,
    },
    employeeCellTable: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
    },
    departmentText: {
        color: AppColors.text,
        fontSize: 12,
    },
    positionText: {
        color: AppColors.textLight,
        fontSize: 12,
    },
    allocationText: {
        color: AppColors.text,
        fontWeight: '500',
    },
    usedText: {
        color: AppColors.textLight,
    },
    remainingText: {
        fontWeight: '700',
        fontSize: 14,
    },
    statusChip: {
        height: 28,
        alignSelf: 'flex-start',
    },
    statusText: {
        fontSize: 11,
        fontWeight: '500',
    },
    infoCard: {
        margin: 16,
        borderRadius: 16,
        backgroundColor: AppColors.surface,
    },
    infoHeader: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
        marginBottom: 16,
    },
    infoTitle: {
        fontWeight: '600',
        color: AppColors.text,
    },
    infoContent: {
        gap: 12,
    },
    infoItem: {
        flexDirection: 'row',
        alignItems: 'flex-start',
        gap: 8,
    },
    infoText: {
        flex: 1,
        color: AppColors.textLight,
        fontSize: 14,
        lineHeight: 20,
    },
    bottomSpacer: {
        height: 20,
    },
});