import React, { useState, useCallback } from 'react';
import { View, StyleSheet, ScrollView, Alert, RefreshControl, Dimensions } from 'react-native';
import { 
  Text, Card, Button, ActivityIndicator, 
  DataTable, Provider, Chip, Searchbar, Avatar, Portal, Modal, 
  IconButton, Divider, ProgressBar, TextInput
} from 'react-native-paper';
import { useFocusEffect } from 'expo-router';
import { supabase } from '../../lib/supabase';
import { AppColors } from '../../theme/colors';
import { MaterialCommunityIcons } from '@expo/vector-icons';

const { width } = Dimensions.get('window');

interface EmployeeLeaveData {
  id: string;
  full_name: string;
  department?: string;
  position?: string;
  avatar_url?: string;
  remainingLeave: number;
  isEligible: boolean;
  conversionAmount: number;
  hasConvertedThisYear: boolean;
  leaveAllocation: number;
  usedLeave: number;
  minConvertibleDays: number;
  maxConvertibleDays: number;
}

interface ConversionHistory {
  id: number;
  employee_name: string;
  converted_days: number;
  amount: number;
  conversion_year: number;
  processed_at: string;
}

interface EditConversionData {
  id: number;
  employee_id: string;
  employee_name: string;
  converted_days: number;
  amount: number;
  conversion_year: number;
  status: string;
  notes?: string;
}

const LEAVE_CONVERSION_RATE = 100000;

export default function KonversiCutiScreen() {
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [employeeData, setEmployeeData] = useState<EmployeeLeaveData[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [processingId, setProcessingId] = useState<string | null>(null);
  const [filterStatus, setFilterStatus] = useState<'all' | 'eligible' | 'converted' | 'ineligible'>('all');
  
  // Modal states
  const [isConversionModalVisible, setConversionModalVisible] = useState(false);
  const [selectedEmployee, setSelectedEmployee] = useState<EmployeeLeaveData | null>(null);
  const [customDays, setCustomDays] = useState('');
  
  // History modal
  const [isHistoryModalVisible, setHistoryModalVisible] = useState(false);
  const [conversionHistory, setConversionHistory] = useState<ConversionHistory[]>([]);
  const [historyLoading, setHistoryLoading] = useState(false);
  
  // Edit modal
  const [isEditModalVisible, setEditModalVisible] = useState(false);
  const [editingConversion, setEditingConversion] = useState<EditConversionData | null>(null);
  const [editDays, setEditDays] = useState('');
  const [editNotes, setEditNotes] = useState('');

  const fetchData = useCallback(async () => {
    setLoading(true);
    const currentYear = new Date().getFullYear();
    const currentYearStart = new Date(currentYear, 0, 1);
    const currentYearEnd = new Date(currentYear, 11, 31);

    try {
      console.log('📄 Fetching conversion data...');
      
      const [employeesRes, approvedLeavesRes, conversionsRes] = await Promise.all([
        supabase.from('employees').select('*').order('full_name'),
        supabase.from('leave_requests')
          .select('employee_id, start_date, end_date, status')
          .eq('status', 'Disetujui'),
        supabase.from('leave_conversions')
          .select('employee_id, conversion_year, converted_days')
          .eq('conversion_year', currentYear)
      ]);

      if (employeesRes.error) throw employeesRes.error;
      if (approvedLeavesRes.error) throw approvedLeavesRes.error;
      if (conversionsRes.error) throw conversionsRes.error;

      console.log('✅ Data fetched:', {
        employees: employeesRes.data?.length,
        leaves: approvedLeavesRes.data?.length,
        conversions: conversionsRes.data?.length
      });

      const processedData = employeesRes.data.map(emp => {
        const joinDate = new Date(emp.join_date || emp.created_at);
        const serviceYear = new Date().getFullYear() - joinDate.getFullYear();
        const leaveAllocation = serviceYear >= 5 ? 18 : 12;

        const usedLeave = approvedLeavesRes.data
          .filter(l => l.employee_id === emp.id)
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

        const remainingLeave = Math.max(0, leaveAllocation - usedLeave);
        const minConvertibleDays = Math.ceil(leaveAllocation / 2);
        const maxConvertibleDays = remainingLeave;
        const isEligible = remainingLeave >= minConvertibleDays && leaveAllocation > 0;
        
        const existingConversion = conversionsRes.data.find(
          c => c.employee_id === emp.id && c.conversion_year === currentYear
        );
        
        const hasConvertedThisYear = !!existingConversion;
        const conversionAmount = isEligible ? remainingLeave * LEAVE_CONVERSION_RATE : 0;

        return {
          id: emp.id,
          full_name: emp.full_name,
          department: emp.department,
          position: emp.position,
          avatar_url: emp.avatar_url,
          remainingLeave,
          isEligible,
          conversionAmount,
          hasConvertedThisYear,
          leaveAllocation,
          usedLeave,
          minConvertibleDays,
          maxConvertibleDays
        };
      });

      setEmployeeData(processedData);
      console.log('✅ Employee data processed:', processedData.length);
    } catch (error: any) {
      console.error('💥 Error fetching conversion data:', error);
      Alert.alert('Error', 'Gagal memuat data konversi cuti: ' + error.message);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  const fetchConversionHistory = async () => {
    setHistoryLoading(true);
    try {
      console.log('📜 Fetching conversion history...');
      
      const { data, error } = await supabase
        .from('leave_conversions')
        .select(`
          id,
          converted_days,
          amount,
          conversion_year,
          processed_at,
          employee_id,
          employees!employee_id(full_name)
        `)
        .order('processed_at', { ascending: false })
        .limit(50);

      if (error) throw error;

      const formatted = data.map(item => ({
        id: item.id,
        employee_id: item.employee_id,
        employee_name: (item.employees as any)?.full_name || 'Unknown',
        converted_days: item.converted_days,
        amount: item.amount,
        conversion_year: item.conversion_year,
        processed_at: item.processed_at
      }));

      setConversionHistory(formatted);
      console.log('✅ History loaded:', formatted.length);
    } catch (error: any) {
      console.error('💥 Error fetching history:', error);
      Alert.alert('Error', 'Gagal memuat riwayat konversi: ' + error.message);
    } finally {
      setHistoryLoading(false);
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
        `Minimal ${selectedEmployee.minConvertibleDays} hari (50% dari jatah ${selectedEmployee.leaveAllocation} hari) harus dikonversi.`
      );
      return;
    }

    const totalAmount = daysToConvert * LEAVE_CONVERSION_RATE;

    Alert.alert(
      'Konfirmasi Konversi',
      `Anda akan mengonversi ${daysToConvert} hari sisa cuti untuk ${selectedEmployee.full_name} menjadi Rp ${totalAmount.toLocaleString('id-ID')}.\n\nApakah Anda yakin ingin melanjutkan?`,
      [
        { text: 'Batal', style: 'cancel' },
        { 
          text: 'Ya, Proses', 
          style: 'default', 
          onPress: () => processConversion(selectedEmployee, daysToConvert, totalAmount) 
        }
      ]
    );
  };

  const processConversion = async (employee: EmployeeLeaveData, days: number, amount: number) => {
    console.log('🔄 Step 1: Starting conversion process...');
    console.log('📋 Conversion data:', {
      employee_id: employee.id,
      employee_name: employee.full_name,
      conversion_year: new Date().getFullYear(),
      converted_days: days,
      amount: amount
    });

    setProcessingId(employee.id);
    closeConversionModal();
    
    try {
      console.log('🔄 Step 2: Getting current user...');
      const { data: { user }, error: userError } = await supabase.auth.getUser();
      
      if (userError) {
        console.error('❌ User error:', userError);
        throw new Error('Tidak bisa mendapatkan user: ' + userError.message);
      }
      if (!user) {
        console.error('❌ No user found');
        throw new Error('User tidak login. Silakan login ulang.');
      }

      console.log('✅ Current user:', user.id);
      console.log('🔄 Step 3: Inserting conversion to database...');

      const insertData = {
        employee_id: employee.id,
        conversion_year: new Date().getFullYear(),
        converted_days: days,
        amount: amount,
        status: 'processed',
        processed_at: new Date().toISOString(),
        processed_by: user.id
      };

      console.log('📤 Insert data:', insertData);

      const { data, error } = await supabase
        .from('leave_conversions')
        .insert(insertData)
        .select();

      if (error) {
        console.error('❌ Insert error:', error);
        console.error('Error code:', error.code);
        console.error('Error message:', error.message);
        console.error('Error details:', error.details);
        console.error('Error hint:', error.hint);
        
        // Handle specific errors
        if (error.code === '23505') {
          throw new Error(`${employee.full_name} sudah melakukan konversi cuti di tahun ${new Date().getFullYear()}`);
        }
        if (error.code === '23503') {
          throw new Error('Data karyawan tidak valid. Silakan coba lagi.');
        }
        if (error.message.includes('permission') || error.message.includes('policy')) {
          throw new Error('Anda tidak memiliki izin untuk melakukan konversi. Coba login ulang.');
        }
        if (error.message.includes('violates foreign key')) {
          throw new Error('Karyawan tidak ditemukan di database.');
        }
        
        throw new Error(`Database error: ${error.message}`);
      }

      console.log('✅ Conversion inserted successfully:', data);

      Alert.alert(
        'Sukses!', 
        `Konversi ${days} hari cuti untuk ${employee.full_name} berhasil diproses.\n\nNilai konversi: Rp ${amount.toLocaleString('id-ID')}`,
        [{ text: 'OK', onPress: () => fetchData() }]
      );
      
    } catch (error: any) {
      console.error('💥 Final conversion error:', error);
      Alert.alert('Gagal', error.message || 'Tidak dapat memproses konversi. Silakan coba lagi.');
    } finally {
      setProcessingId(null);
    }
  };

  const openEditModal = (conversion: ConversionHistory) => {
    console.log('✏️ Opening edit modal for conversion:', conversion.id);
    fetchConversionDetail(conversion.id);
  };

  const fetchConversionDetail = async (conversionId: number) => {
    try {
      console.log('📄 Fetching conversion detail:', conversionId);
      
      const { data, error } = await supabase
        .from('leave_conversions')
        .select(`
          *,
          employees!employee_id(full_name)
        `)
        .eq('id', conversionId)
        .single();

      if (error) throw error;

      const editData: EditConversionData = {
        id: data.id,
        employee_id: data.employee_id,
        employee_name: (data.employees as any)?.full_name || 'Unknown',
        converted_days: data.converted_days,
        amount: data.amount,
        conversion_year: data.conversion_year,
        status: data.status,
        notes: data.notes
      };

      setEditingConversion(editData);
      setEditDays(data.converted_days.toString());
      setEditNotes(data.notes || '');
      setEditModalVisible(true);
      console.log('✅ Edit data loaded');
    } catch (error: any) {
      console.error('💥 Error fetching conversion detail:', error);
      Alert.alert('Error', 'Gagal memuat detail konversi: ' + error.message);
    }
  };

  const handleUpdateConversion = async () => {
    if (!editingConversion) return;

    const newDays = parseInt(editDays);
    
    if (isNaN(newDays) || newDays <= 0) {
      Alert.alert('Input Tidak Valid', 'Masukkan jumlah hari yang valid.');
      return;
    }

    const newAmount = newDays * LEAVE_CONVERSION_RATE;

    Alert.alert(
      'Konfirmasi Update',
      `Update konversi untuk ${editingConversion.employee_name}?\n\nHari: ${editingConversion.converted_days} → ${newDays}\nNilai: Rp ${editingConversion.amount.toLocaleString('id-ID')} → Rp ${newAmount.toLocaleString('id-ID')}`,
      [
        { text: 'Batal', style: 'cancel' },
        { 
          text: 'Ya, Update', 
          onPress: () => processUpdate(editingConversion.id, newDays, newAmount) 
        }
      ]
    );
  };

  const processUpdate = async (conversionId: number, newDays: number, newAmount: number) => {
    try {
      console.log('🔄 Updating conversion:', conversionId);
      
      const { error } = await supabase
        .from('leave_conversions')
        .update({
          converted_days: newDays,
          amount: newAmount,
          notes: editNotes,
          updated_at: new Date().toISOString()
        })
        .eq('id', conversionId);

      if (error) throw error;

      console.log('✅ Conversion updated successfully');
      Alert.alert('Sukses', 'Konversi berhasil diupdate.');
      setEditModalVisible(false);
      setEditingConversion(null);
      fetchConversionHistory();
      fetchData();
    } catch (error: any) {
      console.error('💥 Update error:', error);
      Alert.alert('Gagal', `Tidak dapat update konversi: ${error.message}`);
    }
  };

  const handleDeleteConversion = async (conversionId: number, employeeName: string) => {
    Alert.alert(
      'Konfirmasi Hapus',
      `Yakin ingin menghapus konversi untuk ${employeeName}?\n\nTindakan ini tidak dapat dibatalkan.`,
      [
        { text: 'Batal', style: 'cancel' },
        { 
          text: 'Ya, Hapus', 
          style: 'destructive',
          onPress: () => processDelete(conversionId) 
        }
      ]
    );
  };

  const processDelete = async (conversionId: number) => {
    try {
      console.log('🗑️ Deleting conversion:', conversionId);
      
      const { error } = await supabase
        .from('leave_conversions')
        .delete()
        .eq('id', conversionId);

      if (error) throw error;

      console.log('✅ Conversion deleted successfully');
      Alert.alert('Sukses', 'Konversi berhasil dihapus.');
      fetchConversionHistory();
      fetchData();
    } catch (error: any) {
      console.error('💥 Delete error:', error);
      Alert.alert('Gagal', `Tidak dapat menghapus konversi: ${error.message}`);
    }
  };

  const filteredData = employeeData
    .filter(emp => {
      const matchesSearch = 
        emp.full_name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        emp.department?.toLowerCase().includes(searchQuery.toLowerCase()) ||
        emp.position?.toLowerCase().includes(searchQuery.toLowerCase());

      if (!matchesSearch) return false;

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

  const getEligibilityColor = (employee: EmployeeLeaveData) => {
    if (employee.hasConvertedThisYear) return AppColors.success;
    if (employee.isEligible) return AppColors.warning;
    return AppColors.error;
  };

  const getEligibilityText = (employee: EmployeeLeaveData) => {
    if (employee.hasConvertedThisYear) return 'Telah Dikonversi';
    if (employee.isEligible) return 'Memenuhi Syarat';
    return 'Tidak Memenuhi';
  };

  const getEligibilityIcon = (employee: EmployeeLeaveData) => {
    if (employee.hasConvertedThisYear) return 'check-circle';
    if (employee.isEligible) return 'clock-check';
    return 'close-circle';
  };

  const StatCard = ({ title, value, subtitle, color, icon }: any) => (
    <Card style={[styles.statCard, { borderLeftColor: color }]}>
      <Card.Content style={styles.statContent}>
        <View style={styles.statHeader}>
          <MaterialCommunityIcons name={icon} size={32} color={color} />
          <Text variant="headlineMedium" style={[styles.statValue, { color }]}>
            {value}
          </Text>
        </View>
        <Text variant="bodyMedium" style={styles.statTitle}>
          {title}
        </Text>
        {subtitle && (
          <Text variant="bodySmall" style={styles.statSubtitle}>
            {subtitle}
          </Text>
        )}
      </Card.Content>
    </Card>
  );

  // Calculate statistics
  const stats = {
    totalEmployees: employeeData.length,
    eligibleEmployees: employeeData.filter(emp => emp.isEligible && !emp.hasConvertedThisYear).length,
    convertedThisYear: employeeData.filter(emp => emp.hasConvertedThisYear).length,
    totalConversion: employeeData
      .filter(emp => emp.hasConvertedThisYear)
      .reduce((sum, emp) => sum + emp.conversionAmount, 0)
  };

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
                <IconButton
                  icon="close"
                  size={24}
                  onPress={closeConversionModal}
                />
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
                    <Text variant="bodySmall" style={styles.employeeInfoDept}>
                      {selectedEmployee.department}
                    </Text>
                  </View>
                </View>

                {/* Leave Summary */}
                <Card style={styles.summaryCard} mode="outlined">
                  <Card.Content>
                    <Text variant="titleMedium" style={styles.summaryTitle}>
                      Ringkasan Cuti
                    </Text>
                    <View style={styles.summaryGrid}>
                      <View style={styles.summaryItem}>
                        <MaterialCommunityIcons name="calendar-star" size={20} color={AppColors.primary} />
                        <Text style={styles.summaryLabel}>Jatah Tahunan</Text>
                        <Text style={styles.summaryValue}>{selectedEmployee.leaveAllocation} hari</Text>
                      </View>
                      <View style={styles.summaryItem}>
                        <MaterialCommunityIcons name="calendar-check" size={20} color={AppColors.error} />
                        <Text style={styles.summaryLabel}>Terpakai</Text>
                        <Text style={styles.summaryValue}>{selectedEmployee.usedLeave} hari</Text>
                      </View>
                      <View style={styles.summaryItem}>
                        <MaterialCommunityIcons name="calendar-clock" size={20} color={AppColors.success} />
                        <Text style={styles.summaryLabel}>Sisa Cuti</Text>
                        <Text style={[styles.summaryValue, { color: AppColors.success, fontWeight: '700' }]}>
                          {selectedEmployee.remainingLeave} hari
                        </Text>
                      </View>
                    </View>

                    {/* Progress Bar */}
                    <View style={styles.progressSection}>
                      <Text variant="bodySmall" style={styles.progressLabel}>
                        Penggunaan Cuti
                      </Text>
                      <ProgressBar
                        progress={selectedEmployee.usedLeave / selectedEmployee.leaveAllocation}
                        color={
                          selectedEmployee.usedLeave / selectedEmployee.leaveAllocation > 0.8
                            ? AppColors.error
                            : selectedEmployee.usedLeave / selectedEmployee.leaveAllocation > 0.5
                            ? AppColors.warning
                            : AppColors.success
                        }
                        style={styles.progressBar}
                      />
                      <Text variant="bodySmall" style={styles.progressValue}>
                        {((selectedEmployee.usedLeave / selectedEmployee.leaveAllocation) * 100).toFixed(0)}% terpakai
                      </Text>
                    </View>
                  </Card.Content>
                </Card>

                {/* Conversion Input */}
                <View style={styles.conversionSection}>
                  <Text variant="titleMedium" style={styles.conversionTitle}>
                    Jumlah Hari yang Dikonversi
                  </Text>
                  <TextInput
                    mode="outlined"
                    label="Jumlah Hari"
                    value={customDays}
                    onChangeText={setCustomDays}
                    keyboardType="number-pad"
                    style={styles.conversionInput}
                    error={
                      parseInt(customDays) > selectedEmployee.remainingLeave ||
                      parseInt(customDays) < selectedEmployee.minConvertibleDays
                    }
                  />
                  
                  <View style={styles.conversionHint}>
                    <MaterialCommunityIcons name="information" size={16} color={AppColors.info} />
                    <Text variant="bodySmall" style={styles.conversionHintText}>
                      Minimal: {selectedEmployee.minConvertibleDays} hari (50% dari jatah)
                    </Text>
                  </View>
                  <View style={styles.conversionHint}>
                    <MaterialCommunityIcons name="information" size={16} color={AppColors.info} />
                    <Text variant="bodySmall" style={styles.conversionHintText}>
                      Maksimal: {selectedEmployee.maxConvertibleDays} hari (sisa cuti)
                    </Text>
                  </View>

                  {/* Quick Selection */}
                  <View style={styles.quickSelection}>
                    <Text variant="bodySmall" style={styles.quickSelectionLabel}>
                      Pilih Cepat:
                    </Text>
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
                  </View>

                  {/* Conversion Amount Preview */}
                  <Card style={styles.amountPreviewCard} mode="elevated">
                    <Card.Content>
                      <View style={styles.amountPreview}>
                        <MaterialCommunityIcons name="cash-multiple" size={32} color={AppColors.success} />
                        <View style={styles.amountPreviewText}>
                          <Text variant="bodySmall" style={styles.amountPreviewLabel}>
                            Total Nilai Konversi
                          </Text>
                          <Text variant="headlineSmall" style={styles.amountPreviewValue}>
                            Rp {((parseInt(customDays) || 0) * LEAVE_CONVERSION_RATE).toLocaleString('id-ID')}
                          </Text>
                          <Text variant="bodySmall" style={styles.amountPreviewDetail}>
                            {customDays || 0} hari × Rp {LEAVE_CONVERSION_RATE.toLocaleString('id-ID')}
                          </Text>
                        </View>
                      </View>
                    </Card.Content>
                  </Card>
                </View>
              </ScrollView>

              {/* Action Buttons */}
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
                  disabled={
                    !customDays ||
                    parseInt(customDays) < selectedEmployee.minConvertibleDays ||
                    parseInt(customDays) > selectedEmployee.remainingLeave
                  }
                >
                  Proses Konversi
                </Button>
              </View>
            </View>
          )}
        </Modal>

        {/* Edit Modal */}
        <Modal
          visible={isEditModalVisible}
          onDismiss={() => setEditModalVisible(false)}
          contentContainerStyle={styles.modalContainer}
        >
          {editingConversion && (
            <View style={styles.modalContent}>
              <View style={styles.modalHeader}>
                <Text variant="headlineSmall" style={styles.modalTitle}>
                  Edit Konversi
                </Text>
                <IconButton
                  icon="close"
                  size={24}
                  onPress={() => setEditModalVisible(false)}
                />
              </View>

              <Divider style={styles.modalDivider} />

              <ScrollView showsVerticalScrollIndicator={false} style={styles.modalScrollView}>
                <View style={styles.editSection}>
                  <Text variant="titleMedium" style={styles.editLabel}>
                    Karyawan: {editingConversion.employee_name}
                  </Text>
                  <Text variant="bodySmall" style={styles.editSubLabel}>
                    Tahun: {editingConversion.conversion_year}
                  </Text>

                  <TextInput
                    mode="outlined"
                    label="Jumlah Hari"
                    value={editDays}
                    onChangeText={setEditDays}
                    keyboardType="number-pad"
                    style={styles.editInput}
                  />

                  <Card style={styles.editAmountCard} mode="outlined">
                    <Card.Content>
                      <Text variant="bodySmall">Nilai Konversi Baru:</Text>
                      <Text variant="headlineSmall" style={styles.editAmountValue}>
                        Rp {((parseInt(editDays) || 0) * LEAVE_CONVERSION_RATE).toLocaleString('id-ID')}
                      </Text>
                    </Card.Content>
                  </Card>

                  <TextInput
                    mode="outlined"
                    label="Catatan (Opsional)"
                    value={editNotes}
                    onChangeText={setEditNotes}
                    multiline
                    numberOfLines={3}
                    style={styles.editInput}
                  />
                </View>
              </ScrollView>

              <View style={styles.modalActions}>
                <Button
                  mode="outlined"
                  onPress={() => setEditModalVisible(false)}
                  style={styles.modalButton}
                  icon="close"
                >
                  Batal
                </Button>
                <Button
                  mode="contained"
                  onPress={handleUpdateConversion}
                  style={[styles.modalButton, styles.modalButtonPrimary]}
                  icon="check"
                >
                  Update
                </Button>
              </View>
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
              <IconButton
                icon="close"
                size={24}
                onPress={() => setHistoryModalVisible(false)}
              />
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
                      <View style={styles.historyHeader}>
                        <Text variant="titleMedium" style={styles.historyName}>
                          {item.employee_name}
                        </Text>
                        <View style={styles.historyActions}>
                          <Chip mode="flat" style={styles.historyYearChip}>
                            {item.conversion_year}
                          </Chip>
                          <IconButton
                            icon="pencil"
                            size={20}
                            onPress={() => openEditModal(item)}
                            iconColor={AppColors.primary}
                          />
                          <IconButton
                            icon="delete"
                            size={20}
                            onPress={() => handleDeleteConversion(item.id, item.employee_name)}
                            iconColor={AppColors.error}
                          />
                        </View>
                      </View>
                      <View style={styles.historyDetails}>
                        <View style={styles.historyDetail}>
                          <MaterialCommunityIcons name="calendar" size={16} color={AppColors.textLight} />
                          <Text variant="bodySmall" style={styles.historyDetailText}>
                            {item.converted_days} hari
                          </Text>
                        </View>
                        <View style={styles.historyDetail}>
                          <MaterialCommunityIcons name="cash" size={16} color={AppColors.success} />
                          <Text variant="bodySmall" style={[styles.historyDetailText, { color: AppColors.success, fontWeight: '600' }]}>
                            Rp {item.amount.toLocaleString('id-ID')}
                          </Text>
                        </View>
                      </View>
                      <Text variant="bodySmall" style={styles.historyDate}>
                        {new Date(item.processed_at).toLocaleDateString('id-ID', {
                          day: 'numeric',
                          month: 'long',
                          year: 'numeric',
                          hour: '2-digit',
                          minute: '2-digit'
                        })}
                      </Text>
                    </Card.Content>
                  </Card>
                ))}
                {conversionHistory.length === 0 && (
                  <View style={styles.emptyHistory}>
                    <MaterialCommunityIcons name="history" size={48} color={AppColors.textLight} />
                    <Text style={styles.emptyHistoryText}>Belum ada riwayat konversi</Text>
                  </View>
                )}
              </ScrollView>
            )}
          </View>
        </Modal>
      </Portal>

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
        {/* Header */}
        <View style={styles.header}>
          <View style={styles.headerContent}>
            <View>
              <Text variant="headlineLarge" style={styles.headerTitle}>
                Konversi Cuti
              </Text>
              <Text variant="bodyMedium" style={styles.headerSubtitle}>
                Kelola konversi sisa cuti karyawan menjadi tunjangan
              </Text>
            </View>
            <IconButton
              icon="history"
              size={28}
              iconColor={AppColors.primary}
              onPress={() => {
                setHistoryModalVisible(true);
                fetchConversionHistory();
              }}
              style={styles.historyButton}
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

        {/* Search and Filters */}
        <Card style={styles.filterCard} mode="elevated">
          <Card.Content>
            <Searchbar
              placeholder="Cari nama karyawan, departemen, atau posisi..."
              value={searchQuery}
              onChangeText={setSearchQuery}
              style={styles.searchBar}
              iconColor={AppColors.primary}
            />
            
            <View style={styles.filterChips}>
              <Chip
                mode={filterStatus === 'all' ? 'flat' : 'outlined'}
                selected={filterStatus === 'all'}
                onPress={() => setFilterStatus('all')}
                style={styles.filterChip}
                showSelectedCheck={false}
              >
                Semua ({employeeData.length})
              </Chip>
              <Chip
                mode={filterStatus === 'eligible' ? 'flat' : 'outlined'}
                selected={filterStatus === 'eligible'}
                onPress={() => setFilterStatus('eligible')}
                style={styles.filterChip}
                showSelectedCheck={false}
                icon="clock-check"
              >
                Eligible ({stats.eligibleEmployees})
              </Chip>
              <Chip
                mode={filterStatus === 'converted' ? 'flat' : 'outlined'}
                selected={filterStatus === 'converted'}
                onPress={() => setFilterStatus('converted')}
                style={styles.filterChip}
                showSelectedCheck={false}
                icon="check-circle"
              >
                Dikonversi ({stats.convertedThisYear})
              </Chip>
              <Chip
                mode={filterStatus === 'ineligible' ? 'flat' : 'outlined'}
                selected={filterStatus === 'ineligible'}
                onPress={() => setFilterStatus('ineligible')}
                style={styles.filterChip}
                showSelectedCheck={false}
                icon="close-circle"
              >
                Tidak Eligible
              </Chip>
            </View>
          </Card.Content>
        </Card>

        {/* Conversion Table */}
        <Card style={styles.contentCard} mode="elevated">
          <Card.Content>
            <Text variant="titleLarge" style={styles.sectionTitle}>
              Daftar Konversi Cuti ({filteredData.length} karyawan)
            </Text>

            {loading ? (
              <View style={styles.loadingContainer}>
                <ActivityIndicator size="large" color={AppColors.primary} />
                <Text style={styles.loadingText}>Memuat data konversi...</Text>
              </View>
            ) : (
              <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                <DataTable style={styles.dataTable}>
                  <DataTable.Header>
                    <DataTable.Title style={styles.tableCell}>Karyawan</DataTable.Title>
                    <DataTable.Title style={styles.tableCell}>Departemen</DataTable.Title>
                    <DataTable.Title numeric style={styles.tableCell}>Jatah</DataTable.Title>
                    <DataTable.Title numeric style={styles.tableCell}>Terpakai</DataTable.Title>
                    <DataTable.Title numeric style={styles.tableCell}>Sisa</DataTable.Title>
                    <DataTable.Title numeric style={styles.tableCell}>Min. Konversi</DataTable.Title>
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
                        <Text style={styles.departmentText}>{emp.department || '-'}</Text>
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
                            backgroundColor: emp.remainingLeave >= emp.minConvertibleDays 
                              ? AppColors.success + '20' 
                              : AppColors.error + '20'
                          }}
                          textStyle={{
                            color: emp.remainingLeave >= emp.minConvertibleDays 
                              ? AppColors.success 
                              : AppColors.error,
                            fontWeight: '700'
                          }}
                        >
                          {emp.remainingLeave}
                        </Chip>
                      </DataTable.Cell>
                      <DataTable.Cell numeric style={styles.tableCell}>
                        <Text style={styles.minConvertText}>
                          {emp.minConvertibleDays} hari
                        </Text>
                      </DataTable.Cell>
                      <DataTable.Cell numeric style={styles.tableCell}>
                        <Text style={styles.conversionText}>
                          {emp.isEligible ? `Rp${emp.conversionAmount.toLocaleString('id-ID')}` : '-'}
                        </Text>
                      </DataTable.Cell>
                      <DataTable.Cell style={styles.tableCell}>
                        <Chip
                          mode="outlined"
                          icon={getEligibilityIcon(emp)}
                          style={[
                            styles.statusChip,
                            { 
                              borderColor: getEligibilityColor(emp),
                              backgroundColor: getEligibilityColor(emp) + '10'
                            }
                          ]}
                          textStyle={[
                            styles.statusText,
                            { color: getEligibilityColor(emp) }
                          ]}
                        >
                          {getEligibilityText(emp)}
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
                            disabled={!emp.isEligible || emp.hasConvertedThisYear || emp.remainingLeave === 0}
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
                          <MaterialCommunityIcons name="alert-circle-outline" size={48} color={AppColors.textLight} />
                          <Text style={styles.emptyTitle}>
                            {searchQuery ? 'Tidak ada data yang cocok' : 'Tidak ada data karyawan'}
                          </Text>
                          <Text style={styles.emptySubtitle}>
                            {searchQuery 
                              ? 'Coba ubah kata kunci pencarian atau filter' 
                              : 'Data karyawan akan muncul di sini'
                            }
                          </Text>
                        </View>
                      </DataTable.Cell>
                    </DataTable.Row>
                  )}
                </DataTable>
              </ScrollView>
            )}
          </Card.Content>
        </Card>

        {/* Information Card */}
        <Card style={styles.infoCard} mode="elevated">
          <Card.Content>
            <View style={styles.infoHeader}>
              <MaterialCommunityIcons name="information" size={24} color={AppColors.primary} />
              <Text variant="titleMedium" style={styles.infoTitle}>
                Ketentuan Konversi Cuti
              </Text>
            </View>
            <View style={styles.infoContent}>
              <View style={styles.infoItem}>
                <MaterialCommunityIcons name="check-circle" size={20} color={AppColors.success} />
                <Text style={styles.infoText}>
                  Karyawan dapat mengonversi sisa cuti jika memiliki minimal <Text style={styles.infoBold}>50% dari jatah tahunan</Text>
                </Text>
              </View>
              <View style={styles.infoItem}>
                <MaterialCommunityIcons name="cash" size={20} color={AppColors.success} />
                <Text style={styles.infoText}>
                  Nilai konversi: <Text style={styles.infoBold}>Rp100.000 per hari cuti</Text>
                </Text>
              </View>
              <View style={styles.infoItem}>
                <MaterialCommunityIcons name="calendar-check" size={20} color={AppColors.warning} />
                <Text style={styles.infoText}>
                  Konversi dapat dilakukan <Text style={styles.infoBold}>sekali per tahun</Text>
                </Text>
              </View>
              <View style={styles.infoItem}>
                <MaterialCommunityIcons name="format-list-numbered" size={20} color={AppColors.info} />
                <Text style={styles.infoText}>
                  Jumlah hari yang dikonversi <Text style={styles.infoBold}>dapat disesuaikan</Text> antara minimal dan maksimal
                </Text>
              </View>
              <View style={styles.infoItem}>
                <MaterialCommunityIcons name="alert" size={20} color={AppColors.error} />
                <Text style={styles.infoText}>
                  Karyawan dengan sisa cuti kurang dari 50% <Text style={styles.infoBold}>tidak eligible</Text> untuk konversi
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
    backgroundColor: AppColors.surface,
    borderBottomWidth: 1,
    borderBottomColor: AppColors.border,
  },
  headerContent: {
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
  historyButton: {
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
    marginBottom: 2,
  },
  statSubtitle: {
    color: AppColors.textLight,
    fontSize: 11,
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
    marginBottom: 12,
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
  departmentText: {
    color: AppColors.text,
    fontSize: 13,
  },
  allocationText: {
    color: AppColors.text,
    fontWeight: '600',
    fontSize: 14,
  },
  usedText: {
    color: AppColors.textLight,
    fontSize: 14,
  },
  minConvertText: {
    color: AppColors.warning,
    fontWeight: '600',
    fontSize: 12,
  },
  conversionText: {
    fontWeight: '700',
    color: AppColors.success,
    fontSize: 13,
  },
  statusChip: {
    height: 28,
    alignSelf: 'flex-start',
  },
  statusText: {
    fontSize: 11,
    fontWeight: '600',
  },
  actionButton: {
    borderRadius: 6,
  },
  emptyState: {
    paddingVertical: 60,
    alignItems: 'center',
  },
  emptyTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: AppColors.text,
    marginTop: 12,
    marginBottom: 8,
  },
  emptySubtitle: {
    color: AppColors.textLight,
    textAlign: 'center',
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
    flex: 1,
  },
  modalScrollView: {
    flex: 1,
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
  employeeInfoDept: {
    color: AppColors.textLight,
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
    gap: 16,
    marginBottom: 20,
  },
  summaryItem: {
    flex: 1,
    alignItems: 'center',
    gap: 8,
  },
  summaryLabel: {
    fontSize: 12,
    color: AppColors.textLight,
    textAlign: 'center',
  },
  summaryValue: {
    fontSize: 16,
    fontWeight: '700',
    color: AppColors.text,
  },
  progressSection: {
    gap: 8,
  },
  progressLabel: {
    color: AppColors.textLight,
  },
  progressBar: {
    height: 8,
    borderRadius: 4,
  },
  progressValue: {
    color: AppColors.textLight,
    textAlign: 'right',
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
  conversionHint: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  conversionHintText: {
    color: AppColors.info,
  },
  quickSelection: {
    marginTop: 8,
  },
  quickSelectionLabel: {
    color: AppColors.textLight,
    marginBottom: 8,
  },
  quickButtons: {
    flexDirection: 'row',
    gap: 8,
    flexWrap: 'wrap',
  },
  quickChip: {
    height: 32,
  },
  amountPreviewCard: {
    marginTop: 8,
    backgroundColor: AppColors.success + '10',
    borderColor: AppColors.success,
    borderWidth: 1,
  },
  amountPreview: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
  },
  amountPreviewText: {
    flex: 1,
  },
  amountPreviewLabel: {
    color: AppColors.textLight,
    marginBottom: 4,
  },
  amountPreviewValue: {
    color: AppColors.success,
    fontWeight: '700',
    marginBottom: 4,
  },
  amountPreviewDetail: {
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
  // History Modal Styles
  historyCard: {
    marginBottom: 12,
    marginHorizontal: 20,
    backgroundColor: AppColors.background,
  },
  historyHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  historyName: {
    fontWeight: '600',
    color: AppColors.text,
    flex: 1,
  },
  historyActions: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  historyYearChip: {
    height: 24,
    backgroundColor: AppColors.primary + '20',
  },
  historyDetails: {
    flexDirection: 'row',
    gap: 16,
    marginBottom: 8,
  },
  historyDetail: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  historyDetailText: {
    color: AppColors.textLight,
    fontSize: 13,
  },
  historyDate: {
    color: AppColors.textLight,
    fontSize: 12,
  },
  emptyHistory: {
    paddingVertical: 60,
    alignItems: 'center',
  },
  emptyHistoryText: {
    color: AppColors.textLight,
    marginTop: 12,
  },
  // Edit Modal Styles
  editSection: {
    padding: 20,
    paddingTop: 0,
    gap: 16,
  },
  editLabel: {
    fontWeight: '600',
    color: AppColors.text,
  },
  editSubLabel: {
    color: AppColors.textLight,
  },
  editInput: {
    backgroundColor: AppColors.background,
  },
  editAmountCard: {
    backgroundColor: AppColors.info + '10',
    borderColor: AppColors.info,
  },
  editAmountValue: {
    color: AppColors.info,
    fontWeight: '700',
    marginTop: 4,
  },
});