// app/(admin)/konversi-advanced.tsx
import React, { useState, useCallback } from 'react';
import { View, StyleSheet, ScrollView, Alert, RefreshControl, Dimensions } from 'react-native';
import { 
  Text, Card, Button, ActivityIndicator, 
  DataTable, Provider, Chip, Searchbar, Avatar, Portal, Modal, 
  IconButton, Divider, ProgressBar, TextInput, SegmentedButtons, Dialog
} from 'react-native-paper';
import { useFocusEffect } from 'expo-router';
import { supabase } from '../../lib/supabase';
import { AppColors } from '../../theme/colors';
import { MaterialCommunityIcons } from '@expo/vector-icons';

const { width } = Dimensions.get('window');

// ========================================
// INTERFACES
// ========================================

interface Employee {
  id: string;
  full_name: string;
  department?: string;
  position?: string;
  avatar_url?: string;
  salary: number;
  join_date: string;
  created_at: string;
}

interface EmployeeLeaveData {
  id: string;
  full_name: string;
  department?: string;
  position?: string;
  avatar_url?: string;
  salary: number;
  serviceYears: number;
  category: 'A' | 'B' | 'C' | 'D';
  categoryLabel: string;
  leaveAllocation: number;
  usedLeave: number;
  remainingLeave: number;
  collectiveLeaveUsed: number;
  leaveDebt: number;
  isEligible: boolean;
  minConvertibleDays: number;
  maxConvertibleDays: number;
  dailyRate: number;
  conversionAmount: number;
  hasConvertedThisYear: boolean;
}

interface CollectiveLeave {
  id: number;
  year: number;
  leave_date: string;
  description: string;
  days_count: number;
  created_at: string;
}

interface LeaveDebt {
  id: number;
  employee_id: string;
  employee_name: string;
  debt_year: number;
  days_owed: number;
  status: 'pending' | 'paid' | 'waived';
  collective_leave_description?: string;
  created_at: string;
}

interface ConversionHistory {
  id: number;
  employee_id: string;
  employee_name: string;
  converted_days: number;
  amount: number;
  employee_salary: number;
  daily_rate: number;
  service_years: number;
  conversion_year: number;
  processed_at: string;
}

// ========================================
// HELPER FUNCTIONS
// ========================================

const getServiceYears = (joinDate: string, referenceDate: Date = new Date()): number => {
  const join = new Date(joinDate);
  const years = referenceDate.getFullYear() - join.getFullYear();
  const monthDiff = referenceDate.getMonth() - join.getMonth();
  const dayDiff = referenceDate.getDate() - join.getDate();
  
  if (monthDiff < 0 || (monthDiff === 0 && dayDiff < 0)) {
    return Math.max(0, years - 1);
  }
  return Math.max(0, years);
};

const getLeaveAllocation = (serviceYears: number): { 
  allocation: number; 
  category: 'A' | 'B' | 'C' | 'D'; 
  label: string 
} => {
  if (serviceYears < 1) {
    return { allocation: 0, category: 'A', label: 'User A (< 1 tahun)' };
  } else if (serviceYears < 5) {
    return { allocation: 12, category: 'B', label: 'User B (1-4 tahun)' };
  } else if (serviceYears < 10) {
    return { allocation: 18, category: 'C', label: 'User C (5-9 tahun)' };
  } else {
    return { allocation: 24, category: 'D', label: 'User D (≥10 tahun)' };
  }
};

const calculateDailyRate = (salary: number): number => {
  return Math.round(salary / 21);
};

const calculateConversionAmount = (salary: number, days: number): number => {
  const dailyRate = calculateDailyRate(salary);
  return dailyRate * days;
};

const formatCurrency = (amount: number): string => {
  return `Rp ${amount.toLocaleString('id-ID')}`;
};

const formatDate = (dateString: string): string => {
  return new Date(dateString).toLocaleDateString('id-ID', {
    day: 'numeric',
    month: 'long',
    year: 'numeric'
  });
};

// ========================================
// MAIN COMPONENT
// ========================================

export default function KonversiAdvancedScreen() {
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [employeeData, setEmployeeData] = useState<EmployeeLeaveData[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [filterStatus, setFilterStatus] = useState<'all' | 'eligible' | 'converted' | 'ineligible'>('all');
  const [filterCategory, setFilterCategory] = useState<'all' | 'A' | 'B' | 'C' | 'D'>('all');
  
  // Modal states
  const [isConversionModalVisible, setConversionModalVisible] = useState(false);
  const [selectedEmployee, setSelectedEmployee] = useState<EmployeeLeaveData | null>(null);
  const [customDays, setCustomDays] = useState('');
  const [processingId, setProcessingId] = useState<string | null>(null);
  const [isConfirmDialogVisible, setConfirmDialogVisible] = useState(false);
  const [conversionData, setConversionData] = useState<{
    days: number;
    dailyRate: number;
    amount: number;
  } | null>(null);
  // History modal
  const [isHistoryModalVisible, setHistoryModalVisible] = useState(false);
  const [conversionHistory, setConversionHistory] = useState<ConversionHistory[]>([]);
  const [historyLoading, setHistoryLoading] = useState(false);
  
  // Collective Leave modal
  const [isCollectiveLeaveModalVisible, setCollectiveLeaveModalVisible] = useState(false);
  const [collectiveLeaves, setCollectiveLeaves] = useState<CollectiveLeave[]>([]);
  const [collectiveLeaveLoading, setCollectiveLeaveLoading] = useState(false);
  
  // Debt modal
  const [isDebtModalVisible, setDebtModalVisible] = useState(false);
  const [leaveDebts, setLeaveDebts] = useState<LeaveDebt[]>([]);
  const [debtLoading, setDebtLoading] = useState(false);
  const [currentUserRole, setCurrentUserRole] = useState<string | null>(null);

  // ========================================
  // FETCH DATA
  // ========================================

  const fetchData = useCallback(async () => {
    console.log('🔄 fetchData started...');
    setLoading(true);
    const currentYear = new Date().getFullYear();
    const currentYearStart = new Date(currentYear, 0, 1);
    const currentYearEnd = new Date(currentYear, 11, 31);

    try {
        const { data: { user }, error: authError } = await supabase.auth.getUser();
      if (authError) throw authError;
      if (!user) throw new Error('User tidak login');

      const { data: employeeProfile, error: profileError } = await supabase
        .from('employees')
        .select('role')
        .eq('user_id', user.id)
        .single();

      if (profileError) {
        console.error('Error fetching user role:', profileError);
        throw new Error('Tidak dapat memverifikasi role user.');
      }
      
      setCurrentUserRole(employeeProfile.role);
      console.log(`✅ User Role: ${employeeProfile.role}`);
      console.log('📄 Fetching advanced conversion data...');
      
      const [employeesRes, approvedLeavesRes, conversionsRes, collectiveLeavesRes, debtsRes] = await Promise.all([
        supabase
          .from('employees')
          .select('*')
          .order('full_name'),
        supabase
          .from('leave_requests')
          .select('employee_id, start_date, end_date, status, leave_type')
          .eq('status', 'Disetujui'),
        supabase
          .from('leave_conversions')
          .select('employee_id, conversion_year, converted_days')
          .eq('conversion_year', currentYear),
        supabase
          .from('collective_leaves')
          .select('*')
          .eq('year', currentYear),
        supabase
          .from('leave_debts')
          .select('employee_id, days_owed, status')
          .eq('status', 'pending')
      ]);

      if (employeesRes.error) throw employeesRes.error;
      if (approvedLeavesRes.error) throw approvedLeavesRes.error;
      if (conversionsRes.error) throw conversionsRes.error;

      console.log('✅ Data fetched successfully');

      const processedData: EmployeeLeaveData[] = employeesRes.data.map(emp => {
        const serviceYears = getServiceYears(emp.join_date || emp.created_at);
        const { allocation, category, label } = getLeaveAllocation(serviceYears);
        
        // Calculate used leave (exclude collective leaves)
        const usedLeave = approvedLeavesRes.data
          .filter(l => l.employee_id === emp.id && l.leave_type !== 'Cuti Bersama')
          .reduce((acc, leave) => {
            const leaveStart = new Date(leave.start_date);
            const leaveEnd = new Date(leave.end_date);
            const overlapStart = new Date(Math.max(currentYearStart.getTime(), leaveStart.getTime()));
            const overlapEnd = new Date(Math.min(currentYearEnd.getTime(), leaveEnd.getTime()));
            if (overlapStart <= overlapEnd) {
              const diffTime = Math.abs(overlapEnd.getTime() - overlapStart.getTime());
              const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24)) + 1;
              return acc + diffDays;
            }
            return acc;
          }, 0);

        // Calculate collective leave used
        const collectiveLeaveUsed = collectiveLeavesRes.data?.reduce((sum, cl) => sum + cl.days_count, 0) || 0;
        
        // Calculate debt for User A
        const leaveDebt = category === 'A' 
          ? (debtsRes.data?.filter(d => d.employee_id === emp.id).reduce((sum, d) => sum + d.days_owed, 0) || 0)
          : 0;

        // Calculate remaining leave
        let remainingLeave = allocation - usedLeave;
        
        // For User B, C, D: deduct collective leave
        if (category !== 'A') {
          remainingLeave -= collectiveLeaveUsed;
        }
        
        remainingLeave = Math.max(0, remainingLeave);

        // Eligibility check
        const minConvertibleDays = Math.ceil(allocation / 2);
        const isEligible = remainingLeave >= minConvertibleDays && allocation > 0;
        
        // Check if already converted
        const hasConvertedThisYear = conversionsRes.data.some(
          c => c.employee_id === emp.id && c.conversion_year === currentYear
        );

        // Calculate conversion values
        const dailyRate = calculateDailyRate(emp.salary || 0);
        const conversionAmount = isEligible ? calculateConversionAmount(emp.salary || 0, remainingLeave) : 0;

        return {
          id: emp.id,
          full_name: emp.full_name,
          department: emp.department,
          position: emp.position,
          avatar_url: emp.avatar_url,
          salary: emp.salary || 0,
          serviceYears,
          category,
          categoryLabel: label,
          leaveAllocation: allocation,
          usedLeave,
          remainingLeave,
          collectiveLeaveUsed,
          leaveDebt,
          isEligible,
          minConvertibleDays,
          maxConvertibleDays: remainingLeave,
          dailyRate,
          conversionAmount,
          hasConvertedThisYear
        };
      });

      setEmployeeData(processedData);
      console.log('✅ Employee data processed:', processedData.length);
    } catch (error: any) {
      console.error('💥 Error fetching data:', error);
      Alert.alert('Error', 'Gagal memuat data: ' + error.message);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  const fetchConversionHistory = async () => {
    setHistoryLoading(true);
    try {
      const { data, error } = await supabase
        .from('leave_conversions')
        .select(`
          id,
          employee_id,
          converted_days,
          amount,
          employee_salary,
          daily_rate,
          service_years,
          conversion_year,
          processed_at,
          employees!employee_id(full_name)
        `)
        .order('processed_at', { ascending: false })
        .limit(50);

      if (error) throw error;

      const formatted: ConversionHistory[] = data.map(item => ({
        id: item.id,
        employee_id: item.employee_id,
        employee_name: (item.employees as any)?.full_name || 'Unknown',
        converted_days: item.converted_days,
        amount: item.amount,
        employee_salary: item.employee_salary || 0,
        daily_rate: item.daily_rate || 0,
        service_years: item.service_years || 0,
        conversion_year: item.conversion_year,
        processed_at: item.processed_at
      }));

      setConversionHistory(formatted);
    } catch (error: any) {
      console.error('Error fetching history:', error);
      Alert.alert('Error', 'Gagal memuat riwayat: ' + error.message);
    } finally {
      setHistoryLoading(false);
    }
  };

  const fetchCollectiveLeaves = async () => {
    setCollectiveLeaveLoading(true);
    try {
      const { data, error } = await supabase
        .from('collective_leaves')
        .select('*')
        .order('leave_date', { ascending: false });

      if (error) throw error;
      setCollectiveLeaves(data || []);
    } catch (error: any) {
      console.error('Error fetching collective leaves:', error);
      Alert.alert('Error', 'Gagal memuat cuti bersama: ' + error.message);
    } finally {
      setCollectiveLeaveLoading(false);
    }
  };

  const fetchLeaveDebts = async () => {
    setDebtLoading(true);
    try {
      const { data, error } = await supabase
        .from('leave_debts')
        .select(`
          *,
          employees!employee_id(full_name),
          collective_leaves!collective_leave_id(description)
        `)
        .order('created_at', { ascending: false });

      if (error) throw error;

      const formatted: LeaveDebt[] = data.map(item => ({
        id: item.id,
        employee_id: item.employee_id,
        employee_name: (item.employees as any)?.full_name || 'Unknown',
        debt_year: item.debt_year,
        days_owed: item.days_owed,
        status: item.status,
        collective_leave_description: (item.collective_leaves as any)?.description,
        created_at: item.created_at
      }));

      setLeaveDebts(formatted);
    } catch (error: any) {
      console.error('Error fetching debts:', error);
      Alert.alert('Error', 'Gagal memuat hutang cuti: ' + error.message);
    } finally {
      setDebtLoading(false);
    }
  };

  useFocusEffect(
    useCallback(() => {
      fetchData();
    }, [fetchData])
  );

  const onRefresh = useCallback(() => {
    setRefreshing(true);
    fetchData();
  }, [fetchData]);

  // ========================================
  // CONVERSION HANDLERS
  // ========================================

  const openConversionModal = (employee: EmployeeLeaveData) => {
    console.log('📝 Opening conversion modal for:', employee.full_name);
    setSelectedEmployee(employee);
    setCustomDays(employee.remainingLeave.toString());
    setConversionModalVisible(true);
  };

  const closeConversionModal = () => {
    setConversionModalVisible(false);
    setSelectedEmployee(null);
    setCustomDays('');
  };

  const handleProsesKonversi = () => {
    if (!selectedEmployee) return;

    const daysToConvert = parseInt(customDays);
    
    if (isNaN(daysToConvert) || daysToConvert <= 0) {
      Alert.alert('Input Tidak Valid', 'Masukkan jumlah hari yang valid.');
      return;
    }

    if (daysToConvert > selectedEmployee.remainingLeave) {
      Alert.alert('Melebihi Sisa Cuti', `Jumlah maksimal yang bisa dikonversi adalah ${selectedEmployee.remainingLeave} hari.`);
      return;
    }

    if (daysToConvert < selectedEmployee.minConvertibleDays) {
      Alert.alert(
        'Tidak Memenuhi Syarat', 
        `Minimal ${selectedEmployee.minConvertibleDays} hari (50% dari jatah) harus dikonversi.`
      );
      return;
    }

    const dailyRate = calculateDailyRate(selectedEmployee.salary);
    const totalAmount = dailyRate * daysToConvert;

    setConversionData({
      days: daysToConvert,
      dailyRate: dailyRate,
      amount: totalAmount,
    });
    
    setConfirmDialogVisible(true);
  };

  const onConfirmAndProcess = () => {
    if (!selectedEmployee || !conversionData) return;
    
    // Panggil fungsi processConversion yang sudah ada
    processConversion(
      selectedEmployee,
      conversionData.days,
      conversionData.dailyRate,
      conversionData.amount
    );
    
    // Tutup dialog dan reset data
    setConfirmDialogVisible(false);
    setConversionData(null);
  };

  const processConversion = async (
    employee: EmployeeLeaveData, 
    days: number, 
    dailyRate: number,
    amount: number
  ) => {
    console.log('🔄 Step 1: Starting conversion...');
    console.log('📋 Data:', { employee, days, dailyRate, amount });
    setProcessingId(employee.id);
    closeConversionModal();
    
    try {
        console.log('🔄 Step 2: Getting user...');
        const { data: { user }, error: userError } = await supabase.auth.getUser();
        if (userError) {
        console.error('❌ User error:', userError);
        throw new Error('User error: ' + userError.message);
        }
        if (!user) {
        console.error('❌ No user found');
        throw new Error('User tidak login. Silakan login ulang.');
        }

        console.log('✅ User:', user.id);
        console.log('🔄 Step 3: Preparing data...');

      const insertData = {
        employee_id: employee.id,
        conversion_year: new Date().getFullYear(),
        converted_days: days,
        amount: amount,
        employee_salary: employee.salary,
        daily_rate: dailyRate,
        service_years: employee.serviceYears,
        status: 'processed',
        processed_at: new Date().toISOString(),
        processed_by: user.id
      };

        console.log('📤 Insert data:', insertData);
        console.log('🔄 Step 4: Inserting to database...');

      const { data, error } = await supabase
        .from('leave_conversions')
        .insert(insertData);

      if (error) {
        console.error('❌ Insert error:', error);
        console.error('Error code:', error.code);
        console.error('Error message:', error.message);
        console.error('Error details:', error.details);
        console.error('Error hint:', error.hint);
        if (error.code === '23505') {
        throw new Error(`${employee.full_name} sudah melakukan konversi di tahun ${new Date().getFullYear()}`);
      }
      if (error.code === '23503') {
        throw new Error('Data karyawan tidak valid');
      }
      if (error.message.includes('permission') || error.message.includes('policy')) {
        throw new Error('Tidak memiliki izin. Coba login ulang.');
      }
      
      throw new Error(`Database error: ${error.message}`);
    }
    await fetchData();
      Alert.alert(
        'Sukses!', 
        `Konversi berhasil!\n\n` +
        `Karyawan: ${employee.full_name}\n` +
        `Hari: ${days} hari\n` +
        `Nilai: ${formatCurrency(amount)}`,
        [
        { 
          text: 'OK', 
        }
      ]
    );
    } catch (error: any) {
        Alert.alert('Gagal', error.message || 'Tidak dapat memproses konversi');
        } finally {
        setProcessingId(null);
    }
  };

  // ========================================
  // FILTER & STATS
  // ========================================

  const filteredData = employeeData.filter(emp => {
    const matchesSearch = 
      emp.full_name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      emp.department?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      emp.position?.toLowerCase().includes(searchQuery.toLowerCase());

    if (!matchesSearch) return false;

    // Filter by category
    if (filterCategory !== 'all' && emp.category !== filterCategory) return false;

    // Filter by status
    switch (filterStatus) {
      case 'eligible':
        return emp.isEligible && !emp.hasConvertedThisYear;
      case 'converted':
        return emp.hasConvertedThisYear;
      case 'ineligible':
        return !emp.isEligible && !emp.hasConvertedThisYear;
      default:
        return true;
    }
  });

  const stats = {
    totalEmployees: employeeData.length,
    eligibleEmployees: employeeData.filter(e => e.isEligible && !e.hasConvertedThisYear).length,
    convertedThisYear: employeeData.filter(e => e.hasConvertedThisYear).length,
    totalConversion: employeeData
      .filter(e => e.hasConvertedThisYear)
      .reduce((sum, e) => sum + e.conversionAmount, 0),
    categoryA: employeeData.filter(e => e.category === 'A').length,
    categoryB: employeeData.filter(e => e.category === 'B').length,
    categoryC: employeeData.filter(e => e.category === 'C').length,
    categoryD: employeeData.filter(e => e.category === 'D').length,
  };

  const getCategoryColor = (category: string) => {
    const colors: Record<string, string> = {
      'A': AppColors.error,
      'B': AppColors.warning,
      'C': AppColors.info,
      'D': AppColors.success
    };
    return colors[category] || AppColors.textLight;
  };

  const StatCard = ({ title, value, subtitle, color, icon }: any) => (
    <Card style={[styles.statCard, { borderLeftColor: color }]}>
      <Card.Content style={styles.statContent}>
        <View style={styles.statHeader}>
          <MaterialCommunityIcons name={icon} size={28} color={color} />
          <Text variant="headlineSmall" style={[styles.statValue, { color }]}>
            {value}
          </Text>
        </View>
        <Text variant="bodyMedium" style={styles.statTitle}>{title}</Text>
        {subtitle && <Text variant="bodySmall" style={styles.statSubtitle}>{subtitle}</Text>}
      </Card.Content>
    </Card>
  );

  // ==========================================================
  // PERBAIKAN 1: Tambahkan 'return (' di sini
  // ==========================================================
  return (
    <Provider>
      <Portal>
        {/* Conversion Modal */}
        <Modal
          visible={isConversionModalVisible}
          onDismiss={closeConversionModal}
          contentContainerStyle={styles.modalContainer}
        >
          {selectedEmployee && (
            <View style={styles.modalContent}>
              <View style={styles.modalHeader}>
                <Text variant="headlineSmall" style={styles.modalTitle}>
                  Konversi Cuti
                </Text>
                <IconButton icon="close" size={24} onPress={closeConversionModal} />
              </View>

              <Divider style={styles.modalDivider} />

              <ScrollView showsVerticalScrollIndicator={false} style={styles.modalScrollView}>
                {/* Employee Info */}
                <View style={styles.employeeInfoSection}>
                  <Avatar.Image
                    size={64}
                    source={{
                      uri: selectedEmployee.avatar_url || `https://ui-avatars.com/api/?name=${selectedEmployee.full_name}&background=${AppColors.primary.replace('#', '')}&color=fff`
                    }}
                  />
                  <View style={styles.employeeInfoText}>
                    <Text variant="titleLarge" style={styles.employeeInfoName}>
                      {selectedEmployee.full_name}
                    </Text>
                    <Text variant="bodyMedium" style={styles.employeeInfoPosition}>
                      {selectedEmployee.position}
                    </Text>
                    <Chip 
                      mode="flat" 
                      style={{ 
                        backgroundColor: getCategoryColor(selectedEmployee.category) + '20',
                        alignSelf: 'flex-start',
                        marginTop: 4
                      }}
                      textStyle={{ color: getCategoryColor(selectedEmployee.category), fontWeight: '700', fontSize: 11 }}
                    >
                      {selectedEmployee.categoryLabel}
                    </Chip>
                  </View>
                </View>

                {/* Summary Card */}
                <Card style={styles.summaryCard} mode="outlined">
                  <Card.Content>
                    <Text variant="titleMedium" style={styles.summaryTitle}>
                      Ringkasan
                    </Text>
                    <View style={styles.summaryGrid}>
                      <View style={styles.summaryItem}>
                        <MaterialCommunityIcons name="cash" size={20} color={AppColors.success} />
                        <Text style={styles.summaryLabel}>Gaji</Text>
                        <Text style={styles.summaryValue}>
                          {formatCurrency(selectedEmployee.salary)}
                        </Text>
                      </View>
                      <View style={styles.summaryItem}>
                        <MaterialCommunityIcons name="calendar-clock" size={20} color={AppColors.primary} />
                        <Text style={styles.summaryLabel}>Masa Kerja</Text>
                        <Text style={styles.summaryValue}>
                          {selectedEmployee.serviceYears} tahun
                        </Text>
                      </View>
                      <View style={styles.summaryItem}>
                        <MaterialCommunityIcons name="calendar-star" size={20} color={AppColors.info} />
                        <Text style={styles.summaryLabel}>Jatah Cuti</Text>
                        <Text style={styles.summaryValue}>
                          {selectedEmployee.leaveAllocation} hari
                        </Text>
                      </View>
                    </View>

                    <Divider style={{ marginVertical: 12 }} />

                    <View style={styles.detailRow}>
                      <Text variant="bodySmall" style={styles.detailLabel}>Rate Harian (Gaji ÷ 21)</Text>
                      <Text variant="bodyMedium" style={styles.detailValue}>
                        {formatCurrency(selectedEmployee.dailyRate)}
                      </Text>
                    </View>
                    <View style={styles.detailRow}>
                      <Text variant="bodySmall" style={styles.detailLabel}>Terpakai</Text>
                      <Text variant="bodyMedium" style={styles.detailValue}>
                        {selectedEmployee.usedLeave} hari
                      </Text>
                    </View>
                    {selectedEmployee.collectiveLeaveUsed > 0 && (
                      <View style={styles.detailRow}>
                        <Text variant="bodySmall" style={styles.detailLabel}>Cuti Bersama</Text>
                        <Text variant="bodyMedium" style={[styles.detailValue, { color: AppColors.warning }]}>
                          -{selectedEmployee.collectiveLeaveUsed} hari
                        </Text>
                      </View>
                    )}
                    {selectedEmployee.leaveDebt > 0 && (
                      <View style={styles.detailRow}>
                        <Text variant="bodySmall" style={[styles.detailLabel, { color: AppColors.error }]}>
                          Hutang Cuti
                        </Text>
                        <Text variant="bodyMedium" style={[styles.detailValue, { color: AppColors.error, fontWeight: '700' }]}>
                          {selectedEmployee.leaveDebt} hari
                        </Text>
                      </View>
                    )}
                    <View style={styles.detailRow}>
                      <Text variant="bodyMedium" style={[styles.detailLabel, { fontWeight: '700' }]}>
                        Sisa Cuti
                      </Text>
                      <Text variant="titleMedium" style={[styles.detailValue, { color: AppColors.success, fontWeight: '700' }]}>
                        {selectedEmployee.remainingLeave} hari
                      </Text>
                    </View>
                  </Card.Content>
                </Card>

                {/* Conversion Input */}
                <View style={styles.conversionSection}>
                  <Text variant="titleMedium" style={styles.conversionTitle}>
                    Jumlah Hari Dikonversi
                  </Text>
                  <TextInput
                    mode="outlined"
                    label="Jumlah Hari"
                    value={customDays}
                    onChangeText={setCustomDays}
                    keyboardType="number-pad"
                    style={styles.conversionInput}
                  />

                  <View style={styles.quickButtons}>
                    <Chip
                      mode="outlined"
                      onPress={() => setCustomDays(selectedEmployee.minConvertibleDays.toString())}
                      style={styles.quickChip}
                    >
                      50% ({selectedEmployee.minConvertibleDays})
                    </Chip>
                    <Chip
                      mode="outlined"
                      onPress={() => setCustomDays(Math.ceil(selectedEmployee.remainingLeave * 0.75).toString())}
                      style={styles.quickChip}
                    >
                      75%
                    </Chip>
                    <Chip
                      mode="outlined"
                      onPress={() => setCustomDays(selectedEmployee.remainingLeave.toString())}
                      style={styles.quickChip}
                    >
                      100% ({selectedEmployee.remainingLeave})
                    </Chip>
                  </View>

                  {/* Amount Preview */}
                  <Card style={styles.amountCard} mode="elevated">
                    <Card.Content>
                      <View style={styles.amountPreview}>
                        <MaterialCommunityIcons name="calculator" size={32} color={AppColors.success} />
                        <View style={{ flex: 1 }}>
                            <Text variant="bodySmall" style={styles.amountLabel}>
                            Total Nilai Konversi
                            </Text>
                          <Text variant="headlineSmall" style={styles.amountValue}>
                            {formatCurrency(calculateConversionAmount(selectedEmployee.salary, parseInt(customDays) || 0))}
                          </Text>
                          <Text variant="bodySmall" style={styles.amountFormula}>
                            ({formatCurrency(selectedEmployee.salary)} ÷ 21) × {customDays || 0} hari
                          </Text>
                        </View>
                      </View>
                    </Card.Content>
                  </Card>
                </View>
              </ScrollView>

              {/* ========================================================== */}
              {/* PERBAIKAN 2: Terapkan IIFE di sini untuk modalActions */}
              {/* ========================================================== */}
              {(() => {
                // Pindahkan logika ke sini
                // Guard clause untuk selectedEmployee sudah ada di wrapping <Modal>
                
                const days = parseInt(customDays);
                const isInvalid = 
                  isNaN(days) || 
                  days <= 0 || 
                  days < selectedEmployee.minConvertibleDays || 
                  days > selectedEmployee.remainingLeave;

                return (
                  <View style={styles.modalActions}>
                    <Button
                      mode="outlined"
                      onPress={closeConversionModal}
                      style={styles.modalButton}
                      icon="close"
                    >
                      Batal
                    </Button>
                    <Button
                      mode="contained"
                      onPress={handleProsesKonversi}
                      style={[styles.modalButton, styles.modalButtonPrimary]}
                      icon="check"
                      disabled={isInvalid} // Sekarang 'isInvalid' valid
                    >
                      Proses Konversi
                    </Button>
                  </View>
                );
              })()}
              {/* ========================================================== */}

            </View>
          )}
        </Modal>

        {/* History Modal */}
        <Modal
          visible={isHistoryModalVisible}
          onDismiss={() => setHistoryModalVisible(false)}
          contentContainerStyle={styles.modalContainer}
        >
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text variant="headlineSmall" style={styles.modalTitle}>
                Riwayat Konversi
              </Text>
              <IconButton icon="close" size={24} onPress={() => setHistoryModalVisible(false)} />
            </View>
            <Divider style={styles.modalDivider} />
            
            {historyLoading ? (
              <View style={styles.loadingContainer}>
                <ActivityIndicator size="large" color={AppColors.primary} />
              </View>
            ) : (
              <ScrollView showsVerticalScrollIndicator={false} style={styles.modalScrollView}>
                {conversionHistory.map((item) => (
                  <Card key={item.id} style={styles.historyCard} mode="outlined">
                    <Card.Content>
                      <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 8 }}>
                        <Text variant="titleMedium" style={{ fontWeight: '700' }}>
                          {item.employee_name}
                        </Text>
                        <Chip mode="flat" style={{ backgroundColor: AppColors.primary + '20', height: 24 }}>
                          {item.conversion_year}
                        </Chip>
                      </View>
                      <View style={{ gap: 6 }}>
                        <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                          <Text variant="bodySmall" style={{ color: AppColors.textLight }}>Gaji Dasar</Text>
                          <Text variant="bodySmall" style={{ fontWeight: '600' }}>
                            {formatCurrency(item.employee_salary)}
                          </Text>
                        </View>
                        <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                          <Text variant="bodySmall" style={{ color: AppColors.textLight }}>Rate Harian</Text>
                          <Text variant="bodySmall" style={{ fontWeight: '600' }}>
                            {formatCurrency(item.daily_rate)}
                          </Text>
                        </View>
                        <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                          <Text variant="bodySmall" style={{ color: AppColors.textLight }}>Masa Kerja</Text>
                          <Text variant="bodySmall" style={{ fontWeight: '600' }}>
                            {item.service_years} tahun
                          </Text>
                        </View>
                        <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                          <Text variant="bodySmall" style={{ color: AppColors.textLight }}>Hari Dikonversi</Text>
                          <Text variant="bodySmall" style={{ fontWeight: '700', color: AppColors.primary }}>
                            {item.converted_days} hari
                          </Text>
                        </View>
                        <Divider style={{ marginVertical: 4 }} />
                        <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                          <Text variant="bodyMedium" style={{ fontWeight: '700' }}>Total Nilai</Text>
                          <Text variant="bodyLarge" style={{ fontWeight: '700', color: AppColors.success }}>
                            {formatCurrency(item.amount)}
                          </Text>
                        </View>
                      </View>
                      <Text variant="bodySmall" style={{ color: AppColors.textLight, marginTop: 8 }}>
                        {formatDate(item.processed_at)}
                      </Text>
                    </Card.Content>
                  </Card>
                ))}
                {conversionHistory.length === 0 && (
                  <View style={styles.emptyState}>
                    <MaterialCommunityIcons name="history" size={48} color={AppColors.textLight} />
                    <Text style={styles.emptyText}>Belum ada riwayat konversi</Text>
                  </View>
                )}
              </ScrollView>
            )}
          </View>
        </Modal>
        <Dialog
          visible={isConfirmDialogVisible}
          onDismiss={() => setConfirmDialogVisible(false)}
          style={{ backgroundColor: AppColors.surface }}
        >
          <Dialog.Title>Konfirmasi Konversi</Dialog.Title>
          <Dialog.Content>
            {selectedEmployee && conversionData && (
              <View style={{ gap: 8 }}>
                <Text variant="bodyMedium">
                  Karyawan: <Text style={{ fontWeight: '700' }}>{selectedEmployee.full_name}</Text>
                </Text>
                <Text variant="bodyMedium">
                  Kategori: <Text style={{ fontWeight: '700' }}>{selectedEmployee.categoryLabel}</Text>
                </Text>
                
                <Divider style={{ marginVertical: 8 }} />

                <Text variant="bodyMedium">
                  Rate Harian: {formatCurrency(conversionData.dailyRate)}
                </Text>
                <Text variant="bodyMedium">
                  Hari: {conversionData.days} hari
                </Text>
                
                <Divider style={{ marginVertical: 8 }} />
                
                <Text variant="titleMedium">
                  Total Nilai: <Text style={{ color: AppColors.success, fontWeight: '700' }}>
                    {formatCurrency(conversionData.amount)}
                  </Text>
                </Text>
                
                <Text variant="bodySmall" style={{ color: AppColors.textLight, marginTop: 4 }}>
                  Formula: ({formatCurrency(selectedEmployee.salary)} ÷ 21) × {conversionData.days}
                </Text>
              </View>
            )}
            <Text variant="bodyLarge" style={{ marginTop: 20 }}>
              Lanjutkan proses konversi?
            </Text>
          </Dialog.Content>
          <Dialog.Actions>
            <Button onPress={() => setConfirmDialogVisible(false)}>Batal</Button>
            <Button mode="contained" onPress={onConfirmAndProcess}>Ya, Proses</Button>
          </Dialog.Actions>
        </Dialog>
      </Portal>

      <ScrollView
        style={styles.container}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={[AppColors.primary]} />
        }
        showsVerticalScrollIndicator={false}
      >
        {/* Header */}
        <View style={styles.header}>
          <View>
            <Text variant="headlineLarge" style={styles.headerTitle}>
              Konversi Cuti Advanced
            </Text>
            <Text variant="bodyMedium" style={styles.headerSubtitle}>
              Sistem konversi dengan perhitungan gaji & kategori karyawan
            </Text>
          </View>
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <IconButton
              icon="history"
              size={24}
              iconColor={AppColors.primary}
              onPress={() => {
                setHistoryModalVisible(true);
                fetchConversionHistory();
              }}
              style={styles.headerButton}
            />
          </View>
        </View>

        {/* Statistics */}
        <View style={styles.statsContainer}>
          <StatCard
            title="Total Karyawan"
            value={stats.totalEmployees}
            color={AppColors.primary}
            icon="account-group"
          />
          <StatCard
            title="Memenuhi Syarat"
            value={stats.eligibleEmployees}
            color={AppColors.warning}
            icon="clock-check-outline"
          />
          <StatCard
            title="Telah Dikonversi"
            value={stats.convertedThisYear}
            color={AppColors.success}
            icon="check-circle"
          />
          <StatCard
            title="Total Konversi"
            value={`Rp${(stats.totalConversion / 1000000).toFixed(1)}JT`}
            subtitle={`Tahun ${new Date().getFullYear()}`}
            color={AppColors.info}
            icon="cash-multiple"
          />
        </View>

        {/* Category Stats */}
        <View style={styles.categoryStatsContainer}>
          <Card style={styles.categoryCard}>
            <Card.Content>
              <Text variant="titleMedium" style={styles.categoryTitle}>
                Distribusi Kategori Karyawan
              </Text>
              <View style={styles.categoryGrid}>
                <View style={styles.categoryItem}>
                  <Chip
                    mode="flat"
                    style={{ backgroundColor: getCategoryColor('A') + '20' }}
                    textStyle={{ color: getCategoryColor('A'), fontWeight: '700' }}
                  >
                    User A
                  </Chip>
                  <Text variant="titleLarge" style={{ fontWeight: '700', color: getCategoryColor('A'), marginTop: 8 }}>
                    {stats.categoryA}
                  </Text>
                  <Text variant="bodySmall" style={{ color: AppColors.textLight }}>
                    {"< 1 tahun (0 hari)"}
                  </Text>
                </View>
                <View style={styles.categoryItem}>
                  <Chip
                    mode="flat"
                    style={{ backgroundColor: getCategoryColor('B') + '20' }}
                    textStyle={{ color: getCategoryColor('B'), fontWeight: '700' }}
                  >
                    User B
                  </Chip>
                  <Text variant="titleLarge" style={{ fontWeight: '700', color: getCategoryColor('B'), marginTop: 8 }}>
                    {stats.categoryB}
                  </Text>
                  <Text variant="bodySmall" style={{ color: AppColors.textLight }}>
                    1-4 tahun (12 hari)
                  </Text>
                </View>
                <View style={styles.categoryItem}>
                  <Chip
                    mode="flat"
                    style={{ backgroundColor: getCategoryColor('C') + '20' }}
                    textStyle={{ color: getCategoryColor('C'), fontWeight: '700' }}
                  >
                    User C
                  </Chip>
                  <Text variant="titleLarge" style={{ fontWeight: '700', color: getCategoryColor('C'), marginTop: 8 }}>
                    {stats.categoryC}
                  </Text>
                  <Text variant="bodySmall" style={{ color: AppColors.textLight }}>
                    5-9 tahun (18 hari)
                  </Text>
                </View>
                <View style={styles.categoryItem}>
                  <Chip
                    mode="flat"
                    style={{ backgroundColor: getCategoryColor('D') + '20' }}
                    textStyle={{ color: getCategoryColor('D'), fontWeight: '700' }}
                  >
                    User D
                  </Chip>
                  <Text variant="titleLarge" style={{ fontWeight: '700', color: getCategoryColor('D'), marginTop: 8 }}>
                    {stats.categoryD}
                  </Text>
                  <Text variant="bodySmall" style={{ color: AppColors.textLight }}>
                    {"≥10 tahun (24 hari)"}
                  </Text>
                </View>
              </View>
            </Card.Content>
          </Card>
        </View>

        {/* Filters */}
        <Card style={styles.filterCard} mode="elevated">
          <Card.Content>
            <Searchbar
              placeholder="Cari karyawan..."
              value={searchQuery}
              onChangeText={setSearchQuery}
              style={styles.searchBar}
              iconColor={AppColors.primary}
            />

            <Text variant="bodySmall" style={{ marginTop: 12, marginBottom: 8, fontWeight: '600' }}>
              Filter Status:
            </Text>
            <View style={styles.filterChips}>
              <Chip
                mode={filterStatus === 'all' ? 'flat' : 'outlined'}
                selected={filterStatus === 'all'}
                onPress={() => setFilterStatus('all')}
                style={styles.filterChip}
              >
                Semua
              </Chip>
              <Chip
                mode={filterStatus === 'eligible' ? 'flat' : 'outlined'}
                selected={filterStatus === 'eligible'}
                onPress={() => setFilterStatus('eligible')}
                style={styles.filterChip}
                icon="clock-check"
              >
                Eligible
              </Chip>
              <Chip
                mode={filterStatus === 'converted' ? 'flat' : 'outlined'}
                selected={filterStatus === 'converted'}
                onPress={() => setFilterStatus('converted')}
                style={styles.filterChip}
                icon="check-circle"
              >
                Dikonversi
              </Chip>
              <Chip
                mode={filterStatus === 'ineligible' ? 'flat' : 'outlined'}
                selected={filterStatus === 'ineligible'}
                onPress={() => setFilterStatus('ineligible')}
                style={styles.filterChip}
                icon="close-circle"
              >
                Tidak Eligible
              </Chip>
            </View>

            <Text variant="bodySmall" style={{ marginTop: 12, marginBottom: 8, fontWeight: '600' }}>
              Filter Kategori:
            </Text>
            <View style={styles.filterChips}>
              <Chip
                mode={filterCategory === 'all' ? 'flat' : 'outlined'}
                selected={filterCategory === 'all'}
                onPress={() => setFilterCategory('all')}
                style={styles.filterChip}
              >
                Semua
              </Chip>
              <Chip
                mode={filterCategory === 'A' ? 'flat' : 'outlined'}
                selected={filterCategory === 'A'}
                onPress={() => setFilterCategory('A')}
                style={styles.filterChip}
              >
                User A
              </Chip>
              <Chip
                mode={filterCategory === 'B' ? 'flat' : 'outlined'}
                selected={filterCategory === 'B'}
                onPress={() => setFilterCategory('B')}
                style={styles.filterChip}
              >
                User B
              </Chip>
              <Chip
                mode={filterCategory === 'C' ? 'flat' : 'outlined'}
                selected={filterCategory === 'C'}
                onPress={() => setFilterCategory('C')}
                style={styles.filterChip}
              >
                User C
              </Chip>
              <Chip
                mode={filterCategory === 'D' ? 'flat' : 'outlined'}
                selected={filterCategory === 'D'}
                onPress={() => setFilterCategory('D')}
                style={styles.filterChip}
              >
                User D
              </Chip>
            </View>
          </Card.Content>
        </Card>

        {/* Employee Table */}
        <Card style={styles.contentCard} mode="elevated">
          <Card.Content>
            <Text variant="titleLarge" style={styles.sectionTitle}>
              Daftar Konversi ({filteredData.length} karyawan)
            </Text>

            {loading ? (
              <View style={styles.loadingContainer}>
                <ActivityIndicator size="large" color={AppColors.primary} />
                <Text style={styles.loadingText}>Memuat data...</Text>
              </View>
            ) : (
              <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                <DataTable style={styles.dataTable}>
                  <DataTable.Header>
                    <DataTable.Title style={styles.tableCell}>Karyawan</DataTable.Title>
                    <DataTable.Title style={styles.tableCell}>Kategori</DataTable.Title>
                    <DataTable.Title numeric style={styles.tableCell}>Gaji</DataTable.Title>
                    <DataTable.Title numeric style={styles.tableCell}>Rate/Hari</DataTable.Title>
                    <DataTable.Title numeric style={styles.tableCell}>Jatah</DataTable.Title>
                    <DataTable.Title numeric style={styles.tableCell}>Terpakai</DataTable.Title>
                    <DataTable.Title numeric style={styles.tableCell}>Sisa</DataTable.Title>
                    <DataTable.Title numeric style={styles.tableCell}>Nilai Max</DataTable.Title>
                    <DataTable.Title style={styles.tableCell}>Status</DataTable.Title>
                    <DataTable.Title style={[styles.tableCell, styles.actionsCell]}>Aksi</DataTable.Title>
                  </DataTable.Header>

                  {filteredData.map(emp => (
                    <DataTable.Row key={emp.id} style={styles.tableRow}>
                      <DataTable.Cell style={styles.tableCell}>
                        <View style={styles.employeeCell}>
                          <Avatar.Image
                            size={36}
                            source={{
                              uri: emp.avatar_url || `https://ui-avatars.com/api/?name=${emp.full_name}&background=${AppColors.primary.replace('#', '')}&color=fff`
                            }}
                          />
                          <View style={styles.employeeText}>
                            <Text style={styles.employeeName}>{emp.full_name}</Text>
                            <Text style={styles.employeePosition}>{emp.position}</Text>
                          </View>
                        </View>
                      </DataTable.Cell>
                      <DataTable.Cell style={styles.tableCell}>
                        <Chip
                          mode="flat"
                          style={{
                            backgroundColor: getCategoryColor(emp.category) + '20',
                            height: 26
                          }}
                          textStyle={{
                            color: getCategoryColor(emp.category),
                            fontWeight: '700',
                            fontSize: 11
                          }}
                        >
                          {emp.category} ({emp.serviceYears}th)
                        </Chip>
                      </DataTable.Cell>
                      <DataTable.Cell numeric style={styles.tableCell}>
                        <Text style={styles.salaryText}>
                          {formatCurrency(emp.salary)}
                        </Text>
                      </DataTable.Cell>
                      <DataTable.Cell numeric style={styles.tableCell}>
                        <Text style={styles.rateText}>
                          {formatCurrency(emp.dailyRate)}
                        </Text>
                      </DataTable.Cell>
                      <DataTable.Cell numeric style={styles.tableCell}>
                        <Text style={styles.allocationText}>{emp.leaveAllocation}</Text>
                      </DataTable.Cell>
                      <DataTable.Cell numeric style={styles.tableCell}>
                        <Text style={styles.usedText}>{emp.usedLeave}</Text>
                      </DataTable.Cell>
                      <DataTable.Cell numeric style={styles.tableCell}>
                        <Chip
                          mode="flat"
                          style={{
                            backgroundColor: emp.isEligible ? AppColors.success + '20' : AppColors.error + '20',
                            height: 26
                          }}
                          textStyle={{
                            color: emp.isEligible ? AppColors.success : AppColors.error,
                            fontWeight: '700'
                          }}
                        >
                          {emp.remainingLeave}
                        </Chip>
                      </DataTable.Cell>
                      <DataTable.Cell numeric style={styles.tableCell}>
                        <Text style={styles.conversionText}>
                          {emp.isEligible ? formatCurrency(emp.conversionAmount) : '-'}
                        </Text>
                      </DataTable.Cell>
                      <DataTable.Cell style={styles.tableCell}>
                        <Chip
                          mode="outlined"
                          icon={emp.hasConvertedThisYear ? 'check-circle' : emp.isEligible ? 'clock-check' : 'close-circle'}
                          style={{
                            borderColor: emp.hasConvertedThisYear ? AppColors.success : emp.isEligible ? AppColors.warning : AppColors.error,
                            backgroundColor: (emp.hasConvertedThisYear ? AppColors.success : emp.isEligible ? AppColors.warning : AppColors.error) + '10',
                            height: 28
                          }}
                          textStyle={{
                            color: emp.hasConvertedThisYear ? AppColors.success : emp.isEligible ? AppColors.warning : AppColors.error,
                            fontSize: 11,
                            fontWeight: '600'
                          }}
                        >
                          {emp.hasConvertedThisYear ? 'Dikonversi' : emp.isEligible ? 'Eligible' : 'Tidak Eligible'}
                        </Chip>
                      </DataTable.Cell>
                      <DataTable.Cell style={[styles.tableCell, styles.actionsCell]}>
                        {processingId === emp.id ? (
                          <ActivityIndicator size="small" color={AppColors.primary} />
                        ) : (
                          <Button
                            mode="contained"
                            compact
                            onPress={() => openConversionModal(emp)}
                            disabled={!emp.isEligible || emp.hasConvertedThisYear}
                            style={styles.actionButton}
                            icon="cash-sync"
                          >
                            Konversi
                          </Button>
                        )}
                      </DataTable.Cell>
                    </DataTable.Row>
                  ))}

                  {filteredData.length === 0 && (
                    <DataTable.Row>
                      <DataTable.Cell>
                        <View style={styles.emptyState}>
                          <MaterialCommunityIcons name="account-search" size={48} color={AppColors.textLight} />
                          <Text style={styles.emptyText}>Tidak ada data</Text>
                        </View>
                      </DataTable.Cell>
                    </DataTable.Row>
                  )}
                </DataTable>
              </ScrollView>
            )}
          </Card.Content>
        </Card>

        {/* Info Card */}
        <Card style={styles.infoCard} mode="elevated">
          <Card.Content>
            <View style={styles.infoHeader}>
              <MaterialCommunityIcons name="information" size={24} color={AppColors.primary} />
              <Text variant="titleMedium" style={styles.infoTitle}>
                Ketentuan Konversi Cuti Advanced
              </Text>
            </View>
            <View style={styles.infoContent}>
              <View style={styles.infoItem}>
                <MaterialCommunityIcons name="account-group" size={20} color={AppColors.error} />
                <Text style={styles.infoText}>
                  <Text style={styles.infoBold}>User A ({"< 1 tahun"}):</Text> Jatah 0 hari. Cuti bersama dipotong tahun depan (hutang)
                </Text>
              </View>
              <View style={styles.infoItem}>
                <MaterialCommunityIcons name="account-group" size={20} color={AppColors.warning} />
                <Text style={styles.infoText}>
                  <Text style={styles.infoBold}>User B (1-4 tahun):</Text> Jatah 12 hari. Cuti bersama langsung dipotong
                </Text>
              </View>
              <View style={styles.infoItem}>
                <MaterialCommunityIcons name="account-group" size={20} color={AppColors.info} />
                <Text style={styles.infoText}>
                  <Text style={styles.infoBold}>User C (5-9 tahun):</Text> Jatah 18 hari. Cuti bersama langsung dipotong
                </Text>
              </View>
              <View style={styles.infoItem}>
                <MaterialCommunityIcons name="account-group" size={20} color={AppColors.success} />
                <Text style={styles.infoText}>
                  <Text style={styles.infoBold}>User D (≥10 tahun):</Text> Jatah 24 hari. Cuti bersama langsung dipotong
                </Text>
              </View>
              <Divider style={{ marginVertical: 12 }} />
              <View style={styles.infoItem}>
                <MaterialCommunityIcons name="calculator" size={20} color={AppColors.primary} />
                <Text style={styles.infoText}>
                  <Text style={styles.infoBold}>Formula:</Text> Nilai Konversi = (Gaji ÷ 21) × Jumlah Hari Cuti
                </Text>
              </View>
              <View style={styles.infoItem}>
                <MaterialCommunityIcons name="check-circle" size={20} color={AppColors.success} />
                <Text style={styles.infoText}>
                  Eligible jika sisa cuti ≥ 50% dari jatah tahunan
                </Text>
              </View>
            </View>
          </Card.Content>
        </Card>

        <View style={styles.bottomSpacer} />
      </ScrollView>
    </Provider>
  );
  // ==========================================================
  // PERBAIKAN 3: kurung tutup untuk 'return ('
  // ==========================================================
}

// ========================================
// STYLES
// ========================================

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: AppColors.background,
  },
  header: {
    padding: 24,
    backgroundColor: AppColors.surface,
    borderBottomWidth: 1,
    borderBottomColor: AppColors.border,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
  },
  headerTitle: {
    fontWeight: '700',
    color: AppColors.text,
    marginBottom: 4,
  },
  headerSubtitle: {
    color: AppColors.textLight,
  },
  headerButton: {
    margin: -8,
  },
  statsContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    padding: 16,
    gap: 12,
  },
  statCard: {
    flex: 1,
    minWidth: (width - 56) / 2,
    borderLeftWidth: 4,
    borderRadius: 12,
    backgroundColor: AppColors.surface,
  },
  statContent: {
    paddingVertical: 16,
  },
  statHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  statValue: {
    fontWeight: '700',
  },
  statTitle: {
    color: AppColors.textLight,
    fontSize: 13,
    fontWeight: '500',
  },
  statSubtitle: {
    color: AppColors.textLight,
    fontSize: 11,
    marginTop: 2,
  },
  categoryStatsContainer: {
    padding: 16,
    paddingTop: 0,
  },
  categoryCard: {
    borderRadius: 12,
    backgroundColor: AppColors.surface,
  },
  categoryTitle: {
    fontWeight: '600',
    color: AppColors.text,
    marginBottom: 16,
  },
  categoryGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
  },
  categoryItem: {
    flex: 1,
    minWidth: (width - 88) / 2,
    alignItems: 'center',
    padding: 16,
    backgroundColor: AppColors.background,
    borderRadius: 12,
  },
  filterCard: {
    margin: 16,
    marginTop: 0,
    borderRadius: 12,
    backgroundColor: AppColors.surface,
  },
  searchBar: {
    backgroundColor: AppColors.background,
    borderRadius: 8,
  },
  filterChips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  filterChip: {
    height: 32,
  },
  contentCard: {
    margin: 16,
    borderRadius: 12,
    backgroundColor: AppColors.surface,
  },
  sectionTitle: {
    fontWeight: '600',
    color: AppColors.text,
    marginBottom: 16,
  },
  loadingContainer: {
    paddingVertical: 40,
    alignItems: 'center',
  },
  loadingText: {
    marginTop: 12,
    color: AppColors.textLight,
  },
  dataTable: {
    minWidth: width - 32,
  },
  tableCell: {
    minWidth: 120,
    justifyContent: 'center',
  },
  actionsCell: {
    minWidth: 120,
  },
  tableRow: {
    borderBottomWidth: 1,
    borderBottomColor: AppColors.border,
  },
  employeeCell: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  employeeText: {
    flex: 1,
  },
  employeeName: {
    fontWeight: '600',
    color: AppColors.text,
    marginBottom: 2,
  },
  employeePosition: {
    fontSize: 12,
    color: AppColors.textLight,
  },
  salaryText: {
    fontSize: 13,
    fontWeight: '600',
    color: AppColors.success,
  },
  rateText: {
    fontSize: 12,
    fontWeight: '600',
    color: AppColors.primary,
  },
  allocationText: {
    fontSize: 14,
    fontWeight: '600',
    color: AppColors.text,
  },
  usedText: {
    fontSize: 14,
    color: AppColors.textLight,
  },
  conversionText: {
    fontSize: 12,
    fontWeight: '700',
    color: AppColors.success,
  },
  actionButton: {
    borderRadius: 6,
  },
  emptyState: {
    paddingVertical: 60,
    alignItems: 'center',
  },
  emptyText: {
    fontSize: 16,
    fontWeight: '600',
    color: AppColors.text,
    marginTop: 12,
  },
  infoCard: {
    margin: 16,
    borderRadius: 12,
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
    gap: 12,
  },
  infoText: {
    flex: 1,
    color: AppColors.textLight,
    fontSize: 14,
    lineHeight: 20,
  },
  infoBold: {
    fontWeight: '700',
    color: AppColors.text,
  },
  bottomSpacer: {
    height: 20,
  },
  // Modal Styles
  modalContainer: {
    backgroundColor: AppColors.surface,
    margin: 20,
    borderRadius: 16,
    maxHeight: '90%',
    elevation: 8,
  },
  modalContent: {
    // MODIFIKASI: Hapus 'flex: 1' agar modal bisa menyesuaikan tinggi konten
    // flex: 1, 
  },
  modalScrollView: {
    maxHeight: (Dimensions.get('window').height * 0.9) - 200, // Batasi tinggi scrollview
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 20,
    paddingBottom: 0,
  },
  modalTitle: {
    fontWeight: '700',
    color: AppColors.text,
  },
  modalDivider: {
    marginVertical: 20,
    backgroundColor: AppColors.border,
  },
  employeeInfoSection: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
    padding: 20,
    paddingTop: 0,
  },
  employeeInfoText: {
    flex: 1,
  },
  employeeInfoName: {
    fontWeight: '700',
    color: AppColors.text,
    marginBottom: 4,
  },
  employeeInfoPosition: {
    color: AppColors.primary,
    fontWeight: '500',
    marginBottom: 2,
  },
  summaryCard: {
    margin: 20,
    marginTop: 0,
    backgroundColor: AppColors.background,
  },
  summaryTitle: {
    fontWeight: '600',
    color: AppColors.text,
    marginBottom: 16,
  },
  summaryGrid: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: 16,
  },
  summaryItem: {
    flex: 1,
    alignItems: 'center',
    gap: 8,
    padding: 12,
    backgroundColor: AppColors.surface,
    borderRadius: 8,
  },
  summaryLabel: {
    fontSize: 11,
    color: AppColors.textLight,
    textAlign: 'center',
  },
  summaryValue: {
    fontSize: 14,
    fontWeight: '700',
    color: AppColors.text,
    textAlign: 'center',
  },
  detailRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 8,
  },
  detailLabel: {
    color: AppColors.textLight,
  },
  detailValue: {
    fontWeight: '600',
    color: AppColors.text,
  },
  conversionSection: {
    padding: 20,
    paddingTop: 0,
    gap: 16,
  },
  conversionTitle: {
    fontWeight: '600',
    color: AppColors.text,
  },
  conversionInput: {
    backgroundColor: AppColors.background,
  },
  quickButtons: {
    flexDirection: 'row',
    gap: 8,
    flexWrap: 'wrap',
  },
  quickChip: {
    height: 32,
  },
  amountCard: {
    backgroundColor: AppColors.success + '10',
    borderColor: AppColors.success,
    borderWidth: 1,
  },
  amountPreview: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
  },
  amountLabel: {
    color: AppColors.textLight,
    marginBottom: 4,
  },
  amountValue: {
    color: AppColors.success,
    fontWeight: '700',
    marginBottom: 4,
  },
  amountFormula: {
    color: AppColors.textLight,
    fontSize: 12,
  },
  modalActions: {
    flexDirection: 'row',
    gap: 12,
    padding: 20,
    borderTopWidth: 1,
    borderTopColor: AppColors.border,
  },
  modalButton: {
    flex: 1,
    borderRadius: 8,
  },
  modalButtonPrimary: {
    flex: 2,
  },
  historyCard: {
    marginBottom: 12,
    marginHorizontal: 20,
    backgroundColor: AppColors.background,
  },
});