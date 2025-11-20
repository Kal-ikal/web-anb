// app/(admin)/laporan.tsx (ULTIMATE - PDF/CSV Working + Modern Layout)
import React, { useState, useEffect, useCallback } from 'react';
import type { ComponentProps } from 'react';
import { View, StyleSheet, ScrollView, Alert, Platform, RefreshControl, Dimensions, useWindowDimensions } from 'react-native';
import { 
  Text, Card, Button, Divider, ActivityIndicator, Menu, Provider, 
  Searchbar, Chip, Avatar, Surface, ProgressBar
} from 'react-native-paper';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { useFocusEffect } from 'expo-router';
import { supabase } from '../../lib/supabase';
import DateTimePicker from '@react-native-community/datetimepicker';
import * as FileSystem from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import * as Print from 'expo-print';
import { AppColors } from '../../theme/colors';
import { LinearGradient } from 'expo-linear-gradient';

let VictoryChart: any, VictoryBar: any, VictoryAxis: any, VictoryTheme: any, VictoryPie: any, VictoryLabel: any;

// 🔹 Komponen Statistik yang Diperbaiki
type MCIName = ComponentProps<typeof MaterialCommunityIcons>['name'];
interface ReportStatCardProps {
  title: string;
  value: string | number;
  icon: MCIName;
  color: string;
  subtitle?: string;
  trend?: number;
}

const ReportStatCard = ({ title, value, icon, color, subtitle, trend }: ReportStatCardProps) => (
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
);

// 🔹 Komponen Date Picker yang Diperbaiki
const DatePickerField = ({ label, value, onChange, minDate }: any) => {
  const [show, setShow] = useState(false);

  if (Platform.OS === 'web') {
    return (
      <View style={styles.dateInput}>
        <Text style={styles.dateLabel}>{label}</Text>
        <input
          type="date"
          value={value.toISOString().split('T')[0]}
          min={minDate ? minDate.toISOString().split('T')[0] : undefined}
          onChange={(e) => {
            const d = new Date(e.target.value);
            if (!isNaN(d.getTime())) onChange(d);
          }}
          style={webDateStyle}
        />
      </View>
    );
  }

  return (
    <View style={styles.dateInput}>
      <Text style={styles.dateLabel}>{label}</Text>
      <Button
        mode="outlined"
        onPress={() => setShow(true)}
        style={styles.dateButton}
        contentStyle={styles.dateButtonContent}
        icon="calendar"
      >
        {value.toLocaleDateString('id-ID')}
      </Button>
      {show && (
        <DateTimePicker
          value={value}
          mode="date"
          display="default"
          minimumDate={minDate}
          onChange={(event, date) => {
            setShow(false);
            if (event.type === 'set' && date) onChange(date);
          }}
        />
      )}
    </View>
  );
};

// 🔹 Komponen Filter Chip
const FilterChip = ({ label, selected, onPress }: any) => (
  <Chip
    selected={selected}
    onPress={onPress}
    style={[
      styles.filterChip,
      selected && styles.selectedFilterChip
    ]}
    textStyle={[
      styles.filterChipText,
      selected && styles.selectedFilterChipText
    ]}
    mode={selected ? "flat" : "outlined"}
    showSelectedCheck={false}
  >
    {label}
  </Chip>
);

export default function LaporanScreen() {
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [isExporting, setIsExporting] = useState(false);
  const [exportProgress, setExportProgress] = useState(0);
  const [stats, setStats] = useState({ 
    totalCuti: 0, 
    approvalRate: '0%', 
    activeEmployees: 0,
    cutiDisetujui: 0,
    cutiDitolak: 0,
    cutiMenunggu: 0
  });
  const [departmentData, setDepartmentData] = useState<{ x: string; y: number }[]>([]);
  const [statusData, setStatusData] = useState<{ status: string; count: number }[]>([]);
  const [startDate, setStartDate] = useState(new Date(new Date().setDate(new Date().getDate() - 30)));
  const [endDate, setEndDate] = useState(new Date());
  const [statusFilter, setStatusFilter] = useState<string>('Semua');
  const [searchQuery, setSearchQuery] = useState('');
  const [VictoryLoaded, setVictoryLoaded] = useState(false);

  const { width: windowWidth } = useWindowDimensions();
  const isDesktop = windowWidth >= 768;

  useEffect(() => {
    (async () => {
      try {
        if (Platform.OS === 'web') {
          const victory = await import('victory');
          VictoryChart = victory.VictoryChart;
          VictoryBar = victory.VictoryBar;
          VictoryAxis = victory.VictoryAxis;
          VictoryTheme = victory.VictoryTheme;
          VictoryPie = victory.VictoryPie;
          VictoryLabel = victory.VictoryLabel;
        } else {
          const victoryNative = await import('victory-native');
          VictoryChart = victoryNative.VictoryChart;
          VictoryBar = victoryNative.VictoryBar;
          VictoryAxis = victoryNative.VictoryAxis;
          VictoryTheme = victoryNative.VictoryTheme;
          VictoryPie = victoryNative.VictoryPie;
          VictoryLabel = victoryNative.VictoryLabel;
        }
        setVictoryLoaded(true);
      } catch (e) {
        console.warn('Gagal load Victory:', e);
      }
    })();
  }, []);

  const fetchReportData = useCallback(async () => {
    setLoading(true);
    try {
      // Build query dasar dengan filter tanggal
      let baseQuery = supabase
        .from('leave_requests')
        .select('*', { count: 'exact', head: true })
        .gte('start_date', startDate.toISOString().split('T')[0])
        .lte('end_date', endDate.toISOString().split('T')[0]);

      if (statusFilter !== 'Semua') {
        baseQuery = baseQuery.eq('status', statusFilter);
      }

      if (searchQuery.trim()) {
        baseQuery = baseQuery.or(`employees.full_name.ilike.%${searchQuery}%,employees.department.ilike.%${searchQuery}%,leave_type.ilike.%${searchQuery}%`);
      }

      const [
        totalCutiRes, 
        totalDisetujuiRes, 
        totalDitolakRes,
        totalMenungguRes,
        activeEmployeesRes
      ] = await Promise.all([
        baseQuery,
        statusFilter === 'Semua' || statusFilter === 'Disetujui' 
          ? supabase
              .from('leave_requests')
              .select('*', { count: 'exact', head: true })
              .eq('status', 'Disetujui')
              .gte('start_date', startDate.toISOString().split('T')[0])
              .lte('end_date', endDate.toISOString().split('T')[0])
          : { data: null, count: 0, error: null },
        statusFilter === 'Semua' || statusFilter === 'Ditolak'
          ? supabase
              .from('leave_requests')
              .select('*', { count: 'exact', head: true })
              .eq('status', 'Ditolak')
              .gte('start_date', startDate.toISOString().split('T')[0])
              .lte('end_date', endDate.toISOString().split('T')[0])
          : { data: null, count: 0, error: null },
        statusFilter === 'Semua' || statusFilter === 'Dalam Proses'
          ? supabase
              .from('leave_requests')
              .select('*', { count: 'exact', head: true })
              .eq('status', 'Dalam Proses')
              .gte('start_date', startDate.toISOString().split('T')[0])
              .lte('end_date', endDate.toISOString().split('T')[0])
          : { data: null, count: 0, error: null },
        supabase.from('employees').select('*', { count: 'exact', head: true })
      ]);

      const [deptDataRes, statusDataRes] = await Promise.all([
        supabase.rpc('get_leave_count_by_department', {
          p_start_date: startDate.toISOString().split('T')[0], 
          p_end_date: endDate.toISOString().split('T')[0],
          status_filter: statusFilter === 'Semua' ? null : statusFilter,
          search_query: searchQuery.trim() || null
        }),
        supabase.rpc('get_leave_count_by_status', {
          p_start_date: startDate.toISOString().split('T')[0], 
          p_end_date: endDate.toISOString().split('T')[0],
          search_query: searchQuery.trim() || null
        })
      ]);

      const errors = [totalCutiRes, totalDisetujuiRes, totalDitolakRes, totalMenungguRes, activeEmployeesRes, deptDataRes, statusDataRes]
        .filter(res => res.error)
        .map(res => res.error);

      if (errors.length > 0) {
        throw new Error(errors[0]?.message || 'Gagal memuat data laporan');
      }

      const totalCuti = totalCutiRes.count || 0;
      const totalDisetujui = totalDisetujuiRes.count || 0;
      const approvalRate = totalCuti > 0 ? ((totalDisetujui / totalCuti) * 100).toFixed(0) + '%' : '0%';

      setStats({
        totalCuti,
        approvalRate,
        activeEmployees: activeEmployeesRes.count || 0,
        cutiDisetujui: totalDisetujui,
        cutiDitolak: totalDitolakRes.count || 0,
        cutiMenunggu: totalMenungguRes.count || 0
      });

      setDepartmentData(
        (deptDataRes.data || []).map(
          (item: { department: string; leave_count: number }) => ({
            x: item.department || 'Tidak Ada',
            y: item.leave_count,
          })
        )
      );

      setStatusData(statusDataRes.data || []);

    } catch (error: any) {
      console.error('Error fetching report data:', error);
      Alert.alert('Error', 'Gagal memuat data laporan: ' + error.message);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [startDate, endDate, statusFilter, searchQuery]);

  useFocusEffect(
    useCallback(() => {
      fetchReportData();
    }, [fetchReportData])
  );

  const onRefresh = useCallback(() => {
    setRefreshing(true);
    fetchReportData();
  }, [fetchReportData]);

  const fetchFilteredData = async () => {
    try {
      let query = supabase
        .from('leave_requests')
        .select('start_date, end_date, leave_type, status, reason, employees(full_name, department, position)')
        .gte('start_date', startDate.toISOString().split('T')[0])
        .lte('end_date', endDate.toISOString().split('T')[0])
        .order('created_at', { ascending: false });

      if (statusFilter !== 'Semua') {
        query = query.eq('status', statusFilter);
      }

      if (searchQuery.trim()) {
        query = query.or(`employees.full_name.ilike.%${searchQuery}%,employees.department.ilike.%${searchQuery}%,leave_type.ilike.%${searchQuery}%`);
      }

      const { data, error } = await query;

      if (error) throw error;
      return data || [];
    } catch (error: any) {
      console.error('Error fetching filtered data:', error);
      Alert.alert('Error', 'Gagal mengambil data untuk ekspor: ' + error.message);
      return [];
    }
  };

  const handleExportCSV = async () => {
    setIsExporting(true);
    setExportProgress(0);
    
    try {
      setExportProgress(0.2);
      const data = await fetchFilteredData();
      
      if (!data || data.length === 0) {
        Alert.alert('Tidak Ada Data', 'Tidak ada data cuti pada rentang tanggal dan filter ini.');
        setIsExporting(false);
        return;
      }

      setExportProgress(0.4);
      
      // Header dengan BOM untuk Excel UTF-8
      const BOM = '\uFEFF';
      const header = 'Nama Karyawan,Departemen,Posisi,Jenis Cuti,Tanggal Mulai,Tanggal Selesai,Durasi (Hari),Status,Alasan\n';
      
      setExportProgress(0.6);
      
      const csvRows = data.map((row) => {
        const employee = Array.isArray(row.employees) ? row.employees[0] : row.employees;
        const start = new Date(row.start_date);
        const end = new Date(row.end_date);
        const duration = Math.ceil((end.getTime() - start.getTime()) / (1000 * 60 * 60 * 24)) + 1;

        return [
          `"${(employee?.full_name || '-').replace(/"/g, '""')}"`,
          `"${(employee?.department || '-').replace(/"/g, '""')}"`,
          `"${(employee?.position || '-').replace(/"/g, '""')}"`,
          `"${row.leave_type.replace(/"/g, '""')}"`,
          start.toLocaleDateString('id-ID'),
          end.toLocaleDateString('id-ID'),
          duration,
          row.status,
          `"${(row.reason || '-').replace(/"/g, '""')}"`,
        ].join(',');
      });

      setExportProgress(0.8);

      const csvString = BOM + header + csvRows.join('\n');
      const fileName = `Laporan_Cuti_${startDate.toISOString().slice(0, 10)}_${endDate.toISOString().slice(0, 10)}.csv`;
      const fileUri = FileSystem.documentDirectory + fileName;

      await FileSystem.writeAsStringAsync(fileUri, csvString, { encoding: FileSystem.EncodingType.UTF8 });
      
      setExportProgress(1);
      
      if (await Sharing.isAvailableAsync()) {
        await Sharing.shareAsync(fileUri, {
          mimeType: 'text/csv',
          dialogTitle: 'Simpan Laporan Cuti CSV',
          UTI: 'public.comma-separated-values-text'
        });
        Alert.alert('Sukses! 🎉', `File CSV berhasil dibuat dengan ${data.length} data.\n\nFile: ${fileName}`);
      } else {
        Alert.alert('Sukses', `File CSV berhasil disimpan: ${fileName}`);
      }
    } catch (err: any) {
      console.error('Export CSV error:', err);
      Alert.alert('Gagal Ekspor', err.message || 'Terjadi kesalahan saat mengekspor data.');
    } finally {
      setIsExporting(false);
      setExportProgress(0);
    }
  };

  const handleExportPDF = async () => {
    setIsExporting(true);
    setExportProgress(0);
    
    try {
      setExportProgress(0.2);
      const data = await fetchFilteredData();

      if (!data || data.length === 0) {
        Alert.alert('Tidak Ada Data', 'Tidak ada data cuti pada rentang tanggal dan filter ini.');
        setIsExporting(false);
        return;
      }

      setExportProgress(0.4);

      const filteredStats = {
        total: data.length,
        disetujui: data.filter(item => item.status === 'Disetujui').length,
        ditolak: data.filter(item => item.status === 'Ditolak').length,
        menunggu: data.filter(item => item.status === 'Dalam Proses').length,
      };

      const approvalRate = filteredStats.total > 0 
        ? ((filteredStats.disetujui / filteredStats.total) * 100).toFixed(0) + '%' 
        : '0%';

      setExportProgress(0.6);

      const htmlContent = `
        <!DOCTYPE html>
        <html>
          <head>
            <meta charset="utf-8">
            <title>Laporan Cuti Perusahaan</title>
            <style>
              @page { 
                size: A4 landscape; 
                margin: 15mm;
              }
              body { 
                font-family: 'Segoe UI', Arial, sans-serif; 
                margin: 0;
                padding: 20px;
                color: #1e293b;
                font-size: 9pt;
              }
              .header { 
                text-align: center; 
                border-bottom: 3px solid #3b82f6;
                padding-bottom: 15px;
                margin-bottom: 20px;
              }
              .header h1 { 
                color: #3b82f6; 
                margin: 0 0 8px 0;
                font-size: 24pt;
              }
              .header .period { 
                color: #64748b; 
                font-size: 11pt;
                margin: 5px 0;
              }
              .filter-info {
                background: #f1f5f9;
                padding: 12px;
                border-radius: 6px;
                margin-bottom: 15px;
                border-left: 4px solid #3b82f6;
                font-size: 9pt;
              }
              .stats-grid { 
                display: grid;
                grid-template-columns: repeat(5, 1fr);
                gap: 10px;
                margin: 20px 0;
              }
              .stat-card { 
                text-align: center; 
                padding: 12px;
                border: 1px solid #e2e8f0; 
                border-radius: 6px;
                background: #ffffff;
              }
              .stat-value {
                font-size: 20pt;
                font-weight: bold;
                color: #3b82f6;
                margin: 8px 0;
              }
              .stat-label {
                color: #64748b;
                font-size: 8pt;
                text-transform: uppercase;
                letter-spacing: 0.5px;
              }
              table { 
                width: 100%; 
                border-collapse: collapse; 
                margin-top: 15px;
                font-size: 8pt;
                background: white;
              }
              th { 
                background: linear-gradient(135deg, #3b82f6 0%, #2563eb 100%);
                color: white;
                padding: 10px 6px;
                text-align: left;
                font-weight: 600;
                font-size: 8pt;
                text-transform: uppercase;
                letter-spacing: 0.3px;
              }
              td { 
                border: 1px solid #e2e8f0; 
                padding: 8px 6px;
              }
              tr:nth-child(even) {
                background-color: #f8fafc;
              }
              tr:hover {
                background-color: #eff6ff;
              }
              .status-badge {
                display: inline-block;
                padding: 3px 8px;
                border-radius: 12px;
                font-size: 7pt;
                font-weight: 600;
                text-transform: uppercase;
              }
              .status-disetujui {
                background: #dcfce7;
                color: #166534;
              }
              .status-ditolak {
                background: #fee2e2;
                color: #991b1b;
              }
              .status-proses {
                background: #fef3c7;
                color: #92400e;
              }
              .footer {
                margin-top: 25px;
                padding-top: 15px;
                text-align: center;
                color: #64748b;
                font-size: 8pt;
                border-top: 1px solid #e2e8f0;
              }
              .page-number {
                position: fixed;
                bottom: 10mm;
                right: 15mm;
                font-size: 8pt;
                color: #94a3b8;
              }
            </style>
          </head>
          <body>
            <div class="header">
              <h1>📊 Laporan Cuti Perusahaan</h1>
              <div class="period">Periode: ${startDate.toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' })} - ${endDate.toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' })}</div>
            </div>
            
            <div class="filter-info">
              <strong>🔍 Filter yang diterapkan:</strong><br>
              • Status: <strong>${statusFilter}</strong><br>
              • Pencarian: <strong>${searchQuery || 'Tidak ada'}</strong><br>
              • Total Data: <strong>${filteredStats.total} records</strong>
            </div>
            
            <div class="stats-grid">
              <div class="stat-card">
                <div class="stat-value">${filteredStats.total}</div>
                <div class="stat-label">Total Pengajuan</div>
              </div>
              <div class="stat-card">
                <div class="stat-value">${approvalRate}</div>
                <div class="stat-label">Tingkat Persetujuan</div>
              </div>
              <div class="stat-card">
                <div class="stat-value">${filteredStats.disetujui}</div>
                <div class="stat-label">Disetujui</div>
              </div>
              <div class="stat-card">
                <div class="stat-value">${filteredStats.ditolak}</div>
                <div class="stat-label">Ditolak</div>
              </div>
              <div class="stat-card">
                <div class="stat-value">${filteredStats.menunggu}</div>
                <div class="stat-label">Dalam Proses</div>
              </div>
            </div>

            <table>
              <thead>
                <tr>
                  <th width="15%">Nama Karyawan</th>
                  <th width="10%">Departemen</th>
                  <th width="12%">Posisi</th>
                  <th width="12%">Jenis Cuti</th>
                  <th width="9%">Tgl Mulai</th>
                  <th width="9%">Tgl Selesai</th>
                  <th width="6%">Durasi</th>
                  <th width="8%">Status</th>
                  <th width="19%">Alasan</th>
                </tr>
              </thead>
              <tbody>
                ${data.map(row => {
                  const employee = Array.isArray(row.employees) ? row.employees[0] : row.employees;
                  const start = new Date(row.start_date);
                  const end = new Date(row.end_date);
                  const duration = Math.ceil((end.getTime() - start.getTime()) / (1000 * 60 * 60 * 24)) + 1;
                  
                  let statusClass = 'status-proses';
                  if (row.status === 'Disetujui') statusClass = 'status-disetujui';
                  if (row.status === 'Ditolak') statusClass = 'status-ditolak';
                  
                  return `
                    <tr>
                      <td><strong>${employee?.full_name || '-'}</strong></td>
                      <td>${employee?.department || '-'}</td>
                      <td>${employee?.position || '-'}</td>
                      <td>${row.leave_type}</td>
                      <td>${start.toLocaleDateString('id-ID', { day: '2-digit', month: 'short', year: 'numeric' })}</td>
                      <td>${end.toLocaleDateString('id-ID', { day: '2-digit', month: 'short', year: 'numeric' })}</td>
                      <td style="text-align: center;"><strong>${duration} hari</strong></td>
                      <td><span class="status-badge ${statusClass}">${row.status}</span></td>
                      <td style="font-size: 7pt;">${(row.reason || '-').substring(0, 100)}${(row.reason?.length || 0) > 100 ? '...' : ''}</td>
                    </tr>
                  `;
                }).join('')}
              </tbody>
            </table>
            
            <div class="footer">
              <strong>HR Portal System</strong> | Dokumen dibuat pada ${new Date().toLocaleDateString('id-ID', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })} pukul ${new Date().toLocaleTimeString('id-ID')}<br>
              <small>Dokumen ini digenerate secara otomatis oleh sistem</small>
            </div>
            
            <div class="page-number">Halaman 1</div>
          </body>
        </html>
      `;

      setExportProgress(0.8);

      const { uri } = await Print.printToFileAsync({ 
        html: htmlContent,
        width: 842,
        height: 595
      });
      
      setExportProgress(1);
      
      if (await Sharing.isAvailableAsync()) {
        await Sharing.shareAsync(uri, {
          mimeType: 'application/pdf',
          dialogTitle: 'Simpan Laporan Cuti PDF',
          UTI: 'com.adobe.pdf'
        });
        Alert.alert('Sukses! 🎉', `PDF berhasil dibuat dengan ${data.length} data.`);
      } else {
        Alert.alert('Sukses', 'PDF berhasil dibuat namun sharing tidak tersedia di platform ini.');
      }
    } catch (err: any) {
      console.error('Export PDF error:', err);
      Alert.alert('Gagal Ekspor PDF', err.message || 'Terjadi kesalahan saat mengekspor PDF.');
    } finally {
      setIsExporting(false);
      setExportProgress(0);
    }
  };

  const resetFilters = () => {
    setStatusFilter('Semua');
    setSearchQuery('');
    setStartDate(new Date(new Date().setDate(new Date().getDate() - 30)));
    setEndDate(new Date());
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'Disetujui': return AppColors.success;
      case 'Ditolak': return AppColors.error;
      case 'Dalam Proses': return AppColors.warning;
      default: return AppColors.textLight;
    }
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
                📊 Sistem Laporan
              </Text>
              <Text variant="bodyMedium" style={styles.headerSubtitle}>
                Analisis dan ekspor data cuti perusahaan
              </Text>
            </View>
            <View style={styles.exportBadge}>
              <MaterialCommunityIcons name="file-download" size={20} color={AppColors.surface} />
              <Text style={styles.exportBadgeText}>Export Ready</Text>
            </View>
          </View>
        </LinearGradient>

        {/* Statistics */}
        {!loading && (
          <View style={[styles.statsContainer, isDesktop && styles.statsContainerDesktop]}>
            <View style={styles.statCardWrapper}>
            <ReportStatCard 
                title="Total Pengajuan" 
                value={stats.totalCuti} 
                icon="calendar-month" 
                color="#3b82f6"
                subtitle="permintaan"
                trend={5}
              />
            </View>
            <View style={styles.statCardWrapper}>
              <ReportStatCard 
                title="Tingkat Persetujuan" 
                value={stats.approvalRate} 
                icon="check-decagram" 
                color="#10b981"
                trend={12}
              />
            </View>
            <View style={styles.statCardWrapper}>
              <ReportStatCard 
                title="Total Karyawan" 
                value={stats.activeEmployees} 
                icon="account-group" 
                color="#8b5cf6"
              />
              </View>
            <View style={styles.statCardWrapper}>
              <ReportStatCard 
                title="Cuti Pending" 
                value={stats.cutiMenunggu} 
                icon="clock" 
                color="#f59e0b"
              />
            </View>
          </View>
        )}

        {/* Filter Section */}
        <Card style={styles.filterCard} mode="elevated">
          <Card.Content>
            <View style={styles.filterHeader}>
              <View style={styles.sectionTitleContainer}>
                <MaterialCommunityIcons name="filter-variant" size={24} color={AppColors.primary} />
                <Text variant="titleLarge" style={styles.sectionTitle}>
                  Konfigurasi Laporan
                </Text>
              </View>
            </View>
            
            <View style={styles.dateFilterContainer}>
              <DatePickerField label="Tanggal Mulai" value={startDate} onChange={setStartDate} />
              <DatePickerField label="Tanggal Selesai" value={endDate} onChange={setEndDate} minDate={startDate} />
            </View>

            <Searchbar
              placeholder="Cari nama, departemen, atau jenis cuti..."
              value={searchQuery}
              onChangeText={setSearchQuery}
              style={styles.searchBar}
              iconColor={AppColors.primary}
            />

            <Text variant="bodyMedium" style={styles.filterLabel}>
              Filter Status:
            </Text>
            <ScrollView 
              horizontal 
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.chipContainer}
            >
              {['Semua', 'Dalam Proses', 'Disetujui', 'Ditolak'].map(status => (
                <FilterChip
                  key={status}
                  label={status}
                  selected={statusFilter === status}
                  onPress={() => setStatusFilter(status)}
                />
              ))}
            </ScrollView>

            <Divider style={styles.filterDivider} />

            <View style={styles.exportSection}>
              <Text variant="titleMedium" style={styles.exportTitle}>
                📥 Export Laporan
              </Text>
              <Text variant="bodySmall" style={styles.exportSubtitle}>
                Download laporan dalam format yang Anda inginkan
              </Text>
              
              {isExporting && (
                <View style={styles.progressContainer}>
                  <ProgressBar 
                    progress={exportProgress} 
                    color={AppColors.primary}
                    style={styles.progressBar}
                  />
                  <Text style={styles.progressText}>
                    {Math.round(exportProgress * 100)}% - Memproses data...
                  </Text>
                </View>
              )}

              <View style={styles.exportButtons}>
                <Button
                  mode="outlined"
                  onPress={resetFilters}
                  style={styles.resetButton}
                  icon="filter-remove"
                  disabled={isExporting}
                >
                  Reset Filter
                </Button>
                <Button
                  mode="contained-tonal"
                  onPress={handleExportPDF}
                  loading={isExporting}
                  disabled={isExporting}
                  style={styles.pdfButton}
                  icon="file-pdf-box"
                  buttonColor="#ef4444"
                  textColor="#fff"
                >
                  Export PDF
                </Button>
                <Button
                  mode="contained"
                  onPress={handleExportCSV}
                  loading={isExporting}
                  disabled={isExporting}
                  style={styles.csvButton}
                  icon="file-excel"
                  buttonColor="#10b981"
                >
                  Export CSV
                </Button>
              </View>
            </View>
          </Card.Content>
        </Card>

        {/* Department Analysis */}
        <View style={[styles.chartsContainer, isDesktop && styles.chartsContainerDesktop]}>
          <Card style={[styles.chartCard, isDesktop && styles.chartCardDesktop]} mode="elevated">
            <Card.Content>
            <View style={styles.sectionTitleContainer}>
              <MaterialCommunityIcons name="chart-bar" size={24} color={AppColors.primary} />
              <Text variant="titleLarge" style={styles.sectionTitle}>
                Analisis Cuti Per Departemen
              </Text>
            </View>
            
            {loading ? (
              <View style={styles.loadingContainer}>
                <ActivityIndicator size="large" color={AppColors.primary} />
                <Text style={styles.loadingText}>Memuat data analisis...</Text>
              </View>
            ) : VictoryLoaded && departmentData.length > 0 ? (
              <View style={styles.chartsContainer}>
                <VictoryChart 
                  theme={VictoryTheme.material} 
                  domainPadding={{ x: 25 }} 
                  height={300}
                  padding={{ top: 20, bottom: 80, left: 50, right: 20 }}
                >
                  <VictoryAxis
                    dependentAxis
                    tickFormat={(tick: number) => (Number.isInteger(tick) ? tick : '')}
                    style={{
                      tickLabels: { fontSize: 12, fill: AppColors.text, fontWeight: '600' },
                      grid: { stroke: AppColors.border, strokeWidth: 0.5, strokeDasharray: '4,4' }
                    }}
                  />
                  <VictoryAxis
                    style={{
                      tickLabels: { 
                        angle: -45, 
                        textAnchor: 'end', 
                        fontSize: 11, 
                        padding: 5,
                        fill: AppColors.text,
                        fontWeight: '600'
                      }
                    }}
                  />
                  <VictoryBar
                    data={departmentData}
                    style={{ 
                      data: { 
                        fill: AppColors.primary,
                        width: 25
                      } 
                    }}
                    cornerRadius={{ top: 6 }}
                    labels={({ datum }) => datum.y}
                    labelComponent={
                      <VictoryLabel 
                        dy={-5} 
                        style={{ fontSize: 12, fontWeight: 'bold', fill: AppColors.primary }} 
                      />
                    }
                  />
                </VictoryChart>
              </View>
            ) : (
              <View style={styles.emptyState}>
                <MaterialCommunityIcons 
                  name="chart-bar" 
                  size={48} 
                  color={AppColors.textLight} 
                />
                <Text style={styles.emptyTitle}>
                  Tidak ada data untuk ditampilkan
                </Text>
                <Text style={styles.emptySubtitle}>
                  Tidak ada data cuti pada periode dan filter yang dipilih
                </Text>
              </View>
            )}
          </Card.Content>
        </Card>

        {/* Status Distribution */}
        {!loading && statusData.length > 0 && (
          <Card style={[styles.chartCard, isDesktop && styles.chartCardDesktop]} mode="elevated">
            <Card.Content>
              <View style={styles.sectionTitleContainer}>
                <MaterialCommunityIcons name="chart-donut" size={24} color={AppColors.primary} />
                <Text variant="titleLarge" style={styles.sectionTitle}>
                  Distribusi Status Cuti
                </Text>
              </View>
              
              {VictoryLoaded && (
                <View style={styles.pieChartContainer}>
                  <VictoryPie
                    data={statusData.map(item => ({ x: item.status, y: item.count }))}
                    height={280}
                    colorScale={['#10b981', '#f59e0b', '#ef4444']}
                    innerRadius={70}
                    labelRadius={100}
                    style={{
                      labels: { fontSize: 13, fontWeight: 'bold', fill: AppColors.text }
                    }}
                    labels={({ datum }) => `${datum.x}\n${datum.y}`}
                  />
                </View>
              )}
              
              <View style={styles.statusDistribution}>
                {statusData.map((item, index) => (
                  <View key={index} style={styles.statusItem}>
                    <View style={styles.statusHeader}>
                      <View style={[styles.statusDot, { backgroundColor: getStatusColor(item.status) }]} />
                      <Text style={styles.statusLabel}>{item.status}</Text>
                    </View>
                    <Text style={styles.statusCount}>{item.count}</Text>
                  </View>
                ))}
              </View>
            </Card.Content>
          </Card>
        )}
        </View>

        {/* Summary */}
        {!loading && (
          <Card style={styles.summaryCard} mode="elevated">
            <Card.Content>
              <View style={styles.sectionTitleContainer}>
                <MaterialCommunityIcons name="clipboard-text" size={24} color={AppColors.primary} />
                <Text variant="titleLarge" style={styles.summaryTitle}>
                  Ringkasan Laporan
                </Text>
              </View>
              <View style={styles.summaryGrid}>
                <Surface style={styles.summaryItem} elevation={1}>
                  <MaterialCommunityIcons name="calendar-range" size={20} color={AppColors.primary} />
                  <Text style={styles.summaryLabel}>Periode Laporan</Text>
                  <Text style={styles.summaryValue}>
                    {startDate.toLocaleDateString('id-ID', { day: 'numeric', month: 'short' })} - {endDate.toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' })}
                  </Text>
                </Surface>
                <Surface style={styles.summaryItem} elevation={1}>
                  <MaterialCommunityIcons name="database" size={20} color={AppColors.primary} />
                  <Text style={styles.summaryLabel}>Total Data</Text>
                  <Text style={styles.summaryValue}>{stats.totalCuti} records</Text>
                </Surface>
                <Surface style={styles.summaryItem} elevation={1}>
                  <MaterialCommunityIcons name="filter" size={20} color={AppColors.primary} />
                  <Text style={styles.summaryLabel}>Status Filter</Text>
                  <Text style={styles.summaryValue}>{statusFilter}</Text>
                </Surface>
                <Surface style={styles.summaryItem} elevation={1}>
                  <MaterialCommunityIcons name="magnify" size={20} color={AppColors.primary} />
                  <Text style={styles.summaryLabel}>Kata Kunci</Text>
                  <Text style={styles.summaryValue} numberOfLines={1}>
                    {searchQuery || 'Tidak ada'}
                  </Text>
                </Surface>
              </View>
            </Card.Content>
          </Card>
        )}

        <View style={styles.bottomSpacer} />
      </ScrollView>
    </Provider>
  );
}

const webDateStyle = {
  width: '100%',
  height: 40,
  border: '1px solid #e2e8f0',
  borderRadius: 8,
  padding: '0 12px',
  fontSize: 16,
  color: '#1e293b',
  backgroundColor: '#fff',
} as any;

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
  exportBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
  },
  exportBadgeText: {
    color: AppColors.surface,
    fontSize: 12,
    fontWeight: '600',
  },
  statsContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    padding: 16,
    gap: 12,
    marginTop: -30,
  },
  statsContainerDesktop: {
    maxWidth: 1200,
    alignSelf: 'center',
    width: '100%',
  },
  statCardWrapper: {
    width: 'calc(50% - 6px)',
    minWidth: 150,
  },
  statCard: {
    flex: 1,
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
    marginBottom: 16,
  },
  chartContainer: {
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
  sectionTitleContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginBottom: 16,
  },
  sectionTitle: {
    fontWeight: '700',
    color: AppColors.text,
    fontSize: 18,
  },
  dateFilterContainer: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: 16,
  },
  dateInput: {
    flex: 1,
  },
  dateLabel: {
    fontSize: 14,
    fontWeight: '500',
    color: AppColors.text,
    marginBottom: 8,
  },
  dateButton: {
    borderColor: AppColors.border,
  },
  dateButtonContent: {
    justifyContent: 'space-between',
  },
  searchBar: {
    backgroundColor: AppColors.background,
    borderRadius: 8,
    marginBottom: 16,
  },
  filterLabel: {
    color: AppColors.text,
    fontWeight: '500',
    marginBottom: 8,
  },
  chipContainer: {
    gap: 8,
    paddingBottom: 4,
  },
  filterChip: {
    backgroundColor: AppColors.background,
    borderColor: AppColors.border,
  },
  selectedFilterChip: {
    backgroundColor: AppColors.primary,
    borderColor: AppColors.primary,
  },
  filterChipText: {
    color: AppColors.text,
    fontSize: 12,
    fontWeight: '500',
  },
  selectedFilterChipText: {
    color: AppColors.surface,
  },
  filterDivider: {
    marginVertical: 20,
    backgroundColor: AppColors.border,
  },
  exportSection: {
    gap: 12,
  },
  exportTitle: {
    fontWeight: '600',
    color: AppColors.text,
  },
  exportSubtitle: {
    color: AppColors.textLight,
    marginBottom: 8,
  },
  progressContainer: {
    marginVertical: 12,
  },
  progressBar: {
    height: 8,
    borderRadius: 4,
    marginBottom: 8,
  },
  progressText: {
    fontSize: 12,
    color: AppColors.textLight,
    textAlign: 'center',
  },
  exportButtons: {
    flexDirection: 'row',
    gap: 8,
    flexWrap: 'wrap',
  },
  resetButton: {
    flex: 1,
    minWidth: 100,
    borderColor: AppColors.border,
    borderRadius: 8,
  },
  pdfButton: {
    flex: 1,
    minWidth: 120,
    borderRadius: 8,
  },
  csvButton: {
    flex: 1,
    minWidth: 120,
    borderRadius: 8,
  },
  loadingContainer: {
    paddingVertical: 40,
    alignItems: 'center',
  },
  loadingText: {
    marginTop: 12,
    color: AppColors.textLight,
  },
  chartInnerContainer: {
    marginTop: 8,
  },
  pieChartContainer: {
    alignItems: 'center',
    marginVertical: 16,
  },
  emptyState: {
    paddingVertical: 40,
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
  statusDistribution: {
    gap: 12,
    marginTop: 16,
  },
  statusItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 8,
    paddingHorizontal: 12,
    backgroundColor: AppColors.background,
    borderRadius: 8,
  },
  statusHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  statusDot: {
    width: 12,
    height: 12,
    borderRadius: 6,
  },
  statusLabel: {
    color: AppColors.text,
    fontWeight: '500',
  },
  statusCount: {
    color: AppColors.text,
    fontWeight: '700',
    fontSize: 18,
  },
  summaryCard: {
    margin: 16,
    borderRadius: 16,
    backgroundColor: AppColors.surface,
  },
  summaryTitle: {
    fontWeight: '700',
    color: AppColors.text,
    fontSize: 18,
  },
  summaryGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
    marginTop: 16,
  },
  summaryItem: {
    flex: 1,
    minWidth: 'calc(50% - 6px)',
    padding: 16,
    borderRadius: 12,
    backgroundColor: AppColors.background,
    alignItems: 'center',
  },
  summaryLabel: {
    fontSize: 11,
    color: AppColors.textLight,
    marginTop: 8,
    marginBottom: 4,
    textAlign: 'center',
  },
  summaryValue: {
    fontSize: 14,
    fontWeight: '600',
    color: AppColors.text,
    textAlign: 'center',
  },
  bottomSpacer: {
    height: 20,
  },
});