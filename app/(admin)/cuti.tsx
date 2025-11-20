import React, { useState, useCallback, useEffect } from 'react';
import { View, StyleSheet, ScrollView, Alert, Platform, RefreshControl, Dimensions } from 'react-native';
import {
  Text, Card, Button, Divider, ActivityIndicator,
  DataTable, Chip, Modal, Portal, Provider, IconButton, TextInput, Avatar, Menu
} from 'react-native-paper';
import { useFocusEffect, router } from 'expo-router';
import { supabase } from '../../lib/supabase';
import DateTimePicker from '@react-native-community/datetimepicker';
import { AppColors } from '../../theme/colors';
import { MaterialCommunityIcons } from '@expo/vector-icons';

const { width } = Dimensions.get('window');

interface Employee { 
  id: string; 
  full_name: string; 
  department?: string;
  avatar_url?: string;
  position?: string;
  role?: string;
}

interface ApprovalStep {
  id: number;
  leave_request_id: number;
  step_order: number;
  step_name: string;
  approver_role: string;
  approver_user_id?: string | null;
  status: 'Menunggu' | 'Disetujui' | 'Ditolak';
  approver_user?: {
    full_name: string;
    avatar_url?: string;
  } | null;
  comment?: string;
  updated_at: string;
}

interface LeaveRequest {
  id: number;
  start_date: string;
  end_date: string;
  leave_type: string;
  reason?: string;
  status: 'Dalam Proses' | 'Disetujui' | 'Ditolak';
  employees: Employee | null;
  created_at: string;
  updated_at: string;
  current_step_order: number;
  approval_steps: ApprovalStep[];
}

interface Comment {
  id: number;
  comment_text: string;
  leave_request_id: number;
  created_at: string;
  author: { 
    full_name: string; 
    avatar_url?: string; 
    role: string;
    email: string;
  } | null;
}

interface CurrentUser {
  id: string;
  email?: string;
  role?: string;
}

// --- HELPER FUNCTIONS ---
const getDuration = (start: string, end: string): number => {
  const s = new Date(start);
  const e = new Date(end);
  if (isNaN(s.getTime()) || isNaN(e.getTime())) return 0;
  const diffTime = Math.abs(e.getTime() - s.getTime());
  return Math.ceil(diffTime / (1000 * 60 * 60 * 24)) + 1;
};

const formatDateRange = (start: string, end: string): string => {
  const opts: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'short', year: 'numeric' };
  const startStr = new Date(start).toLocaleDateString('id-ID', opts);
  const endStr = new Date(end).toLocaleDateString('id-ID', opts);
  return `${startStr} - ${endStr}`;
};

const formatDateTime = (dateString: string): string => {
  return new Date(dateString).toLocaleString('id-ID', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  });
};

const getStatusColor = (status: string): string => {
  const colors: { [key: string]: string } = {
    'Disetujui': AppColors.success,
    'Ditolak': AppColors.error,
    'Dalam Proses': AppColors.warning,
    'Menunggu': AppColors.textLight
  };
  return colors[status] || AppColors.textLight;
};

const getStatusIcon = (status: string): string => {
  const icons: { [key: string]: string } = {
    'Disetujui': 'check-circle',
    'Ditolak': 'close-circle',
    'Dalam Proses': 'clock-outline',
    'Menunggu': 'circle-outline'
  };
  return icons[status] || 'circle-outline';
};

// --- DATE PICKER COMPONENT ---
const DatePickerField = ({ label, value, onChange, minDate, maxDate }: any) => {
  const [show, setShow] = useState(false);

  if (Platform.OS === 'web') {
    return (
      <View style={styles.dateInput}>
        <Text style={styles.dateLabel}>{label}</Text>
        <input
          type="date"
          value={value.toISOString().split('T')[0]}
          min={minDate ? minDate.toISOString().split('T')[0] : undefined}
          max={maxDate ? maxDate.toISOString().split('T')[0] : undefined}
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
          maximumDate={maxDate}
          onChange={(event, date) => {
            setShow(false);
            if (event.type === 'set' && date) onChange(date);
          }}
        />
      )}
    </View>
  );
};

// --- COMMENT COMPONENT ---
const CommentItem = ({ comment }: { comment: Comment }) => {
  const isAdmin = comment.author?.role === 'admin';
  
  return (
    <View style={[
      styles.commentItem,
      isAdmin && styles.adminComment
    ]}>
      <View style={styles.commentHeader}>
        <View style={styles.commentAuthor}>
          <Avatar.Image 
            size={36} 
            source={{ 
              uri: comment.author?.avatar_url || `https://ui-avatars.com/api/?name=${comment.author?.full_name || 'User'}&background=${AppColors.primary.replace('#', '')}&color=fff`
            }} 
          />
          <View style={styles.commentAuthorInfo}>
            <View style={styles.commentAuthorRow}>
              <Text style={styles.commentAuthorName}>
                {comment.author?.full_name || 'Unknown User'}
              </Text>
              {isAdmin && (
                <Chip 
                  mode="flat" 
                  compact 
                  style={styles.adminBadge}
                  textStyle={styles.adminBadgeText}
                >
                  Admin
                </Chip>
              )}
            </View>
            <Text style={styles.commentTime}>
              {formatDateTime(comment.created_at)}
            </Text>
          </View>
        </View>
      </View>
      <Text style={styles.commentText}>{comment.comment_text}</Text>
    </View>
  );
};

const ApprovalStepItem = ({ step, isActive, canApprove, onApprove, onReject, isUpdating }: {
  step: ApprovalStep;
  isActive: boolean;
  canApprove: boolean;
  onApprove: () => void;
  onReject: () => void;
  isUpdating: boolean;
}) => {
  const statusColor = getStatusColor(step.status);
  const statusIcon = getStatusIcon(step.status);

  return (
    <View style={[
      styles.stepItem, 
      isActive && styles.stepItemActive,
      step.status === 'Disetujui' && styles.stepItemDisetujui,
      step.status === 'Ditolak' && styles.stepItemDitolak
    ]}>
      <View style={styles.stepHeader}>
        <View style={styles.stepTitleRow}>
          <Text style={styles.stepOrder}>{step.step_order}.</Text>
          <Text style={styles.stepName}>{step.step_name}</Text>
        </View>
        <Chip 
          icon={statusIcon} 
          style={[styles.stepStatusChip, { backgroundColor: statusColor + '20' }]}
          textStyle={{ color: statusColor, fontSize: 12, fontWeight: 'bold' }}
          compact
        >
          {step.status}
        </Chip>
      </View>
      <Text style={styles.stepRole}>Membutuhkan persetujuan: <Text style={styles.stepRoleName}>{step.approver_role}</Text></Text>

      {step.status !== 'Menunggu' && (
        <View style={styles.stepApproverInfo}>
          <MaterialCommunityIcons name={step.status === 'Disetujui' ? 'check' : 'close'} size={16} color={statusColor} />
          <Text style={[styles.stepApproverText, { color: statusColor }]}>
            {step.status} oleh {step.approver_user?.full_name || 'Sistem'}
          </Text>
          <Text style={styles.stepTimeText}>
            {formatDateTime(step.updated_at)}
          </Text>
        </View>
      )}
      {step.comment && (
        <Text style={styles.stepComment}>Komentar: "{step.comment}"</Text>
      )}

      {isActive && canApprove && step.status === 'Menunggu' && (
        <View style={styles.actionButtons}>
          <Button
            mode="outlined"
            onPress={onReject}
            disabled={isUpdating}
            style={[styles.actionButton, styles.rejectButton]}
            icon="close"
            textColor={AppColors.error}
            compact
          >
            Tolak
          </Button>
          <Button
            mode="contained"
            onPress={onApprove}
            disabled={isUpdating}
            style={[styles.actionButton, styles.approveButton]}
            icon="check"
          >
            Setujui
          </Button>
        </View>
      )}
      {isUpdating && isActive && (
        <ActivityIndicator size="small" color={AppColors.primary} style={styles.actionLoading} />
      )}
    </View>
  );
};

export default function CutiScreen() {
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [requests, setRequests] = useState<LeaveRequest[]>([]);
  const [stats, setStats] = useState({ total: 0, dalamProses: 0, disetujui: 0, ditolak: 0 });
  const [currentUser, setCurrentUser] = useState<CurrentUser | null>(null);

  // Modal states
  const [isSubmitModalVisible, setSubmitModalVisible] = useState(false);
  const [allEmployees, setAllEmployees] = useState<Employee[]>([]);
  const [selectedEmployeeId, setSelectedEmployeeId] = useState<string | null>(null);
  const [leaveType, setLeaveType] = useState('');
  const [reason, setReason] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [employeeMenuVisible, setEmployeeMenuVisible] = useState(false);
  const [leaveTypeMenuVisible, setLeaveTypeMenuVisible] = useState(false);
  const [startDate, setStartDate] = useState(new Date());
  const [endDate, setEndDate] = useState(new Date());

  // Detail modal states
  const [selectedRequest, setSelectedRequest] = useState<LeaveRequest | null>(null);
  const [isDetailModalVisible, setDetailModalVisible] = useState(false);
  const [comments, setComments] = useState<Comment[]>([]);
  const [newComment, setNewComment] = useState('');
  const [isSendingComment, setIsSendingComment] = useState(false);
  const [commentsLoading, setCommentsLoading] = useState(false);

  // Action states
  const [updatingRequestId, setUpdatingRequestId] = useState<number | null>(null);

  // Fungsi untuk mendapatkan alur approval berdasarkan employee
  const getApprovalFlow = (employee: Employee | undefined) => {
    const flow: { order: number; name: string; role: string }[] = [
      { order: 1, name: 'Handover/Rekan Kerja', role: 'manager' },
      { order: 2, name: 'DFD', role: 'dfd_lead' },
      { order: 3, name: 'HRD', role: 'hrd' }
    ];

    // Contoh: Jika departemen 'IT' atau 'Engineering', butuh 5 tahap
    if (employee?.department === 'IT' || employee?.department === 'Engineering') {
      flow.push({ order: 4, name: 'Head of Dept', role: 'head_dept' });
      flow.push({ order: 5, name: 'Admin Final', role: 'admin' });
    } else {
      // Karyawan lain hanya 4 tahap
      flow.push({ order: 4, name: 'Admin Final', role: 'admin' });
    }

    return flow;
  };

  // Fungsi untuk mendapatkan user yang sedang login dari tabel employees
  const fetchCurrentUser = async () => {
    try {
      const { data: { user }, error: userError } = await supabase.auth.getUser();
      if (userError) {
        console.error('Error fetching user:', userError);
        return;
      }
      if (!user) {
        console.log('No user logged in');
        return;
      }
      
      // Ambil role dari tabel employees berdasarkan user_id
      const { data: employee, error: employeeError } = await supabase
        .from('employees')
        .select('id, role, email')
        .eq('user_id', user.id)
        .single();
        
      if (employeeError) {
        console.error('Error fetching employee role:', employeeError);
        setCurrentUser({ id: user.id, email: user.email }); // Set user tanpa role
      } else {
        setCurrentUser({ 
          id: user.id, 
          email: user.email,
          role: employee?.role 
        });
        console.log('Current user role from employees:', employee?.role);
      }
    } catch (error) {
      console.error('Error in fetchCurrentUser:', error);
    }
  };

  const fetchData = useCallback(async () => {
    setLoading(true);
    try {
      console.log('📄 Fetching leave requests data...');
      
      const { data: reqData, error: reqError } = await supabase
        .from('leave_requests')
        .select(`
          *, 
          employees!user_id (id, full_name, department, avatar_url, position, role),
          approval_steps (
            *,
            approver_user:employees!approver_user_id (full_name, avatar_url)
          )
        `)
        .order('created_at', { ascending: false });

      if (reqError) throw reqError;

      const [statsData, empData] = await Promise.all([
        supabase.from('leave_requests').select('status'),
        supabase.from('employees').select('id, full_name, department, avatar_url, position, role').order('full_name')
      ]);

      if (empData.error) throw empData.error;

      // Sort approval_steps manually
      const sortedData = (reqData as LeaveRequest[])?.map(req => ({
        ...req,
        approval_steps: req.approval_steps.sort((a, b) => a.step_order - b.step_order)
      })) || [];

      console.log('📊 Leave requests data:', sortedData);

      setRequests(sortedData);
      setAllEmployees(empData.data || []);

      // Calculate stats
      const statusData = statsData.data || [];
      setStats({
        total: statusData.length,
        dalamProses: statusData.filter((s: any) => s.status === 'Dalam Proses').length,
        disetujui: statusData.filter((s: any) => s.status === 'Disetujui').length,
        ditolak: statusData.filter((s: any) => s.status === 'Ditolak').length
      });

      console.log('✅ Data loaded successfully');

    } catch (error: any) {
      console.error('💥 Error fetching data:', error);
      Alert.alert('Error', 'Gagal memuat data cuti: ' + error.message);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      fetchCurrentUser();
      fetchData();
    }, [fetchData])
  );

  useEffect(() => {
    console.log('🔴 Setting up realtime subscriptions...');
    
    const leaveRequestsChannel = supabase
      .channel('leave_requests_changes')
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'leave_requests'
        },
        (payload) => {
          console.log('🔄 Leave request changed:', payload);
          fetchData();
        }
      )
      .subscribe((status) => {
        if (status === 'SUBSCRIBED') {
          console.log('✅ Subscribed to leave_requests changes');
        }
      });

    const approvalStepsChannel = supabase
      .channel('approval_steps_changes')
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'approval_steps'
        },
        (payload) => {
          console.log('🔄 Approval step changed:', payload);
          fetchData();
        }
      )
      .subscribe((status) => {
        if (status === 'SUBSCRIBED') {
          console.log('✅ Subscribed to approval_steps changes');
        }
      });

    return () => {
      console.log('🔌 Cleaning up realtime subscriptions');
      supabase.removeChannel(leaveRequestsChannel);
      supabase.removeChannel(approvalStepsChannel);
    };
  }, [fetchData]);

  useEffect(() => {
    // Update selected request when main list changes
    if (selectedRequest && isDetailModalVisible) {
      const updatedRequest = requests.find(req => req.id === selectedRequest.id);
      
      if (updatedRequest) {
        console.log('🔄 Updating selected request from main list change');
        setSelectedRequest(updatedRequest);
      } else {
        console.log('⚠️ Selected request not found. Closing modal.');
        closeDetailModal();
      }
    }
  }, [requests, isDetailModalVisible]);

  const onRefresh = useCallback(() => {
    setRefreshing(true);
    fetchData();
    fetchCurrentUser();
  }, [fetchData]);

  const handleSubmitLeave = async () => {
    console.log('🚀 Starting leave submission...');
    console.log('📝 Form data:', {
      selectedEmployeeId,
      leaveType,
      reason: reason ? `${reason.substring(0, 50)}...` : 'empty',
      startDate: startDate.toISOString().split('T')[0],
      endDate: endDate.toISOString().split('T')[0]
    });

    // Validasi input
    if (!selectedEmployeeId) {
      Alert.alert('Input Tidak Lengkap', 'Harap pilih karyawan.');
      return;
    }

    if (!leaveType) {
      Alert.alert('Input Tidak Lengkap', 'Harap pilih jenis cuti.');
      return;
    }

    if (!reason || reason.trim().length === 0) {
      Alert.alert('Input Tidak Lengkap', 'Harap isi alasan cuti.');
      return;
    }

    if (startDate > endDate) {
      Alert.alert('Tanggal Tidak Valid', 'Tanggal selesai harus setelah tanggal mulai.');
      return;
    }

    // Validasi: tidak bisa mengajukan cuti untuk tanggal yang sudah lewat
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    if (startDate < today) {
      Alert.alert('Tanggal Tidak Valid', 'Tidak bisa mengajukan cuti untuk tanggal yang sudah lewat.');
      return;
    }

    setIsSubmitting(true);

    try {
      console.log('🔍 Getting current user...');
      const { data: { user }, error: userError } = await supabase.auth.getUser();
      if (userError || !user) throw userError || new Error('User not found');
      
      const selectedEmployee = allEmployees.find(emp => emp.id === selectedEmployeeId);
      if (!selectedEmployee) throw new Error('Data karyawan tidak ditemukan');

      // 1. Tentukan alur approval
      const approvalFlow = getApprovalFlow(selectedEmployee);
      console.log(`📋 Flow approval untuk ${selectedEmployee.department}:`, approvalFlow);

      // 2. Buat data leave_request
      const leaveData = {
        employee_id: selectedEmployeeId,
        user_id: user.id,
        leave_type: leaveType,
        start_date: startDate.toISOString().split('T')[0],
        end_date: endDate.toISOString().split('T')[0],
        reason: reason.trim(),
        status: 'Dalam Proses' as const,
        current_step_order: 1
      };
      
      // 3. Insert leave_request dan ambil ID-nya
      const { data: newRequest, error: reqError } = await supabase
        .from('leave_requests')
        .insert(leaveData)
        .select('id')
        .single();

      if (reqError) throw reqError;
      if (!newRequest) throw new Error('Gagal membuat data cuti utama.');
      
      console.log('✅ Leave request created, ID:', newRequest.id);
      
      // 4. Buat data untuk approval_steps
      const stepsToCreate = approvalFlow.map(step => ({
        leave_request_id: newRequest.id,
        step_order: step.order,
        step_name: step.name,
        approver_role: step.role,
        status: 'Menunggu' as const
      }));

      console.log('📦 Creating approval steps:', stepsToCreate);

      // 5. Insert semua approval_steps
      const { error: stepsError } = await supabase
        .from('approval_steps')
        .insert(stepsToCreate);
      
      if (stepsError) {
        // Jika gagal membuat steps, hapus leave_request yang sudah dibuat (ROLLBACK)
        console.warn('⚠️ Gagal membuat steps, rollback request cuti...');
        await supabase.from('leave_requests').delete().eq('id', newRequest.id);
        throw stepsError;
      }

      console.log('✅ Approval steps created successfully');
      
      Alert.alert('Sukses!', 'Permohonan cuti berhasil diajukan dan masuk ke alur persetujuan.');
      setSubmitModalVisible(false);
      resetSubmitForm();
      await fetchData();

    } catch (err: any) {
      console.error('💥 Submission error:', err);
      Alert.alert('Gagal Mengajukan Cuti', err.message);
    } finally {
      setIsSubmitting(false);
    }
  };

  const resetSubmitForm = () => {
    setSelectedEmployeeId(null);
    setLeaveType('');
    setReason('');
    setStartDate(new Date());
    setEndDate(new Date());
  };

  const calculateDuration = () => {
    return getDuration(startDate.toISOString().split('T')[0], endDate.toISOString().split('T')[0]);
  };

  const handleStepApproval = async (step: ApprovalStep, newStatus: 'Disetujui' | 'Ditolak') => {
    if (!selectedRequest || !currentUser) return;
    
    setUpdatingRequestId(selectedRequest.id);
    
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error('User tidak ditemukan');
      
      console.log(`🔄 Processing ${newStatus} for step ${step.step_order} (ID: ${step.id})`);

      // Update approval step
      const { error: stepError } = await supabase
        .from('approval_steps')
        .update({ 
          status: newStatus, 
          approver_user_id: user.id,
          updated_at: new Date().toISOString()
        })
        .eq('id', step.id);

      if (stepError) {
        console.error('❌ Step update error:', stepError);
        throw stepError;
      }

      console.log('✅ Step updated successfully');

      // Update request status based on action
      if (newStatus === 'Ditolak') {
        console.log('🚫 Rejecting entire request');
        const { error: reqError } = await supabase
          .from('leave_requests')
          .update({ 
            status: 'Ditolak' as const, 
            updated_at: new Date().toISOString() 
          })
          .eq('id', step.leave_request_id);
        
        if (reqError) {
          console.error('❌ Request update error:', reqError);
          throw reqError;
        }
        
        Alert.alert('✅ Sukses', 'Pengajuan cuti telah ditolak.');
      } else {
        console.log('✅ Approving step...');
        
        const totalSteps = selectedRequest.approval_steps.length;
        const isLastStep = step.step_order === totalSteps;

        console.log(`📊 Current step: ${step.step_order}, Total steps: ${totalSteps}, Is last: ${isLastStep}`);

        if (isLastStep) {
          console.log('🏁 This is the LAST step. Approving entire request...');
          const { error: reqError } = await supabase
            .from('leave_requests')
            .update({ 
              status: 'Disetujui' as const,
              updated_at: new Date().toISOString()
            })
            .eq('id', step.leave_request_id);
          
          if (reqError) {
            console.error('❌ Request approval error:', reqError);
            throw reqError;
          }
          
          Alert.alert('🎉 Sukses', 'Pengajuan cuti telah disetujui sepenuhnya!');
        } else {
          const nextStepOrder = step.step_order + 1;
          console.log(`➡️ Advancing to step ${nextStepOrder}`);
          
          const { error: reqError } = await supabase
            .from('leave_requests')
            .update({ 
              current_step_order: nextStepOrder,
              updated_at: new Date().toISOString()
            })
            .eq('id', step.leave_request_id);
          
          if (reqError) {
            console.error('❌ Advance step error:', reqError);
            throw reqError;
          }
          
          Alert.alert('✅ Sukses', `Tahap "${step.step_name}" disetujui. Lanjut ke tahap berikutnya (${nextStepOrder}).`);
        }
      }

      console.log('🔄 Refreshing data...');
      await fetchData();

      setTimeout(() => {
        console.log('✅ Closing detail modal');
        closeDetailModal();
      }, 300);
      
    } catch (err: any) {
      console.error('Error updating step status:', err);
      Alert.alert('Gagal', `Terjadi kesalahan: ${err.message}`);
    } finally {
      setUpdatingRequestId(null);
    }
  };

  const fetchComments = async (requestId: number) => {
    setCommentsLoading(true);
    try {
      const { data, error } = await supabase
        .from('leave_request_comments')
        .select(`
          id,
          comment_text,
          leave_request_id,
          created_at,
          author:employees!user_id(full_name, avatar_url, role, email)
        `)
        .eq('leave_request_id', requestId)
        .order('created_at', { ascending: true });
      
      if (error) throw error;
      setComments(data || []);
    } catch (error: any) {
      console.error('Error fetching comments:', error);
      Alert.alert('Error', 'Gagal memuat komentar: ' + error.message);
    } finally {
      setCommentsLoading(false);
    }
  };

  const handleSendComment = async () => {
    if (!selectedRequest || !newComment.trim()) return;
    
    setIsSendingComment(true);
    try {
      const { data: { user }, error: userError } = await supabase.auth.getUser();
      if (userError) throw userError;
      if (!user) throw new Error('User belum login.');

      const { error } = await supabase.from('leave_request_comments').insert({
        leave_request_id: selectedRequest.id,
        user_id: user.id,
        comment_text: newComment.trim(),
      });

      if (error) throw error;

      setNewComment('');
      await fetchComments(selectedRequest.id);
    } catch (error: any) {
      Alert.alert('Gagal', `Tidak bisa mengirim komentar: ${error.message}`);
    } finally {
      setIsSendingComment(false);
    }
  };

  const showDetails = async (req: LeaveRequest) => {
    setSelectedRequest(req);
    setDetailModalVisible(true);
    await fetchComments(req.id);
  };

  const closeDetailModal = () => {
    setDetailModalVisible(false);
    setSelectedRequest(null);
    setComments([]);
    setNewComment('');
  };

  const StatCard = ({ title, value, color }: { title: string; value: number; color: string }) => (
    <Card style={[styles.statCard, { borderLeftColor: color }]}>
      <Card.Content style={styles.statContent}>
        <Text variant="titleLarge" style={[styles.statValue, { color }]}>{value}</Text>
        <Text variant="bodyMedium" style={styles.statTitle}>{title}</Text>
      </Card.Content>
    </Card>
  );

  const leaveTypes = [
    { value: 'Cuti Tahunan', icon: 'calendar-star', description: 'Cuti tahunan reguler' },
    { value: 'Cuti Sakit', icon: 'hospital-box', description: 'Cuti karena sakit dengan surat dokter' },
    { value: 'Cuti Darurat', icon: 'alert-circle', description: 'Cuti untuk keperluan mendesak' },
    { value: 'Cuti Melahirkan', icon: 'baby-carriage', description: 'Cuti melahirkan untuk karyawan wanita' },
    { value: 'Cuti Lainnya', icon: 'dots-horizontal', description: 'Jenis cuti lainnya' },
  ];

  const selectedEmployee = allEmployees.find(emp => emp.id === selectedEmployeeId);

  return (
    <Provider>
      <Portal>
        {/* Modal Pengajuan Cuti */}
        <Modal 
          visible={isSubmitModalVisible} 
          onDismiss={() => setSubmitModalVisible(false)} 
          contentContainerStyle={styles.submitModalContainer}
        >
          <View style={styles.submitModalContent}>
            {/* Header */}
            <View style={styles.submitModalHeader}>
              <View style={styles.submitModalTitleContainer}>
                <Avatar.Icon 
                  size={48} 
                  icon="calendar-plus" 
                  style={styles.submitModalIcon}
                />
                <View>
                  <Text variant="headlineSmall" style={styles.submitModalTitle}>
                    Ajukan Cuti Baru
                  </Text>
                  <Text variant="bodyMedium" style={styles.submitModalSubtitle}>
                    Isi formulir pengajuan cuti
                  </Text>
                </View>
              </View>
              <IconButton
                icon="close"
                size={24}
                onPress={() => setSubmitModalVisible(false)}
                style={styles.closeButton}
              />
            </View>
            
            <Divider style={styles.modalDivider} />

            <ScrollView style={styles.submitModalScrollView} showsVerticalScrollIndicator={false}>
              {/* Employee Selection */}
              <Card style={styles.formSectionCard}>
                <Card.Content>
                  <Text variant="titleMedium" style={styles.sectionTitle}>
                    Pilih Karyawan *
                  </Text>
                  <Menu
                    visible={employeeMenuVisible}
                    onDismiss={() => setEmployeeMenuVisible(false)}
                    anchor={
                      <Button 
                        mode="outlined" 
                        onPress={() => setEmployeeMenuVisible(true)} 
                        style={styles.menuButton}
                        contentStyle={styles.menuButtonContent}
                        icon="account"
                      >
                        <Text style={selectedEmployeeId ? styles.menuButtonText : styles.menuButtonPlaceholder}>
                          {selectedEmployee ? selectedEmployee.full_name : 'Pilih Karyawan'}
                        </Text>
                      </Button>
                    }
                  >
                    <ScrollView style={styles.menuScrollView}>
                      {allEmployees.map(emp => (
                        <Menu.Item 
                          key={emp.id} 
                          onPress={() => { 
                            setSelectedEmployeeId(emp.id); 
                            setEmployeeMenuVisible(false); 
                          }} 
                          title={emp.full_name}
                          leadingIcon="account"
                          style={styles.menuItem}
                        />
                      ))}
                    </ScrollView>
                  </Menu>
                  {selectedEmployee && (
                    <View style={styles.selectedEmployeeInfo}>
                      <Text variant="bodySmall" style={styles.selectedEmployeeText}>
                        {selectedEmployee.department} • {selectedEmployee.position}
                      </Text>
                    </View>
                  )}
                </Card.Content>
              </Card>

              {/* Leave Type Selection */}
              <Card style={styles.formSectionCard}>
                <Card.Content>
                  <Text variant="titleMedium" style={styles.sectionTitle}>
                    Jenis Cuti *
                  </Text>
                  <Menu
                    visible={leaveTypeMenuVisible}
                    onDismiss={() => setLeaveTypeMenuVisible(false)}
                    anchor={
                      <Button 
                        mode="outlined" 
                        onPress={() => setLeaveTypeMenuVisible(true)} 
                        style={styles.menuButton}
                        contentStyle={styles.menuButtonContent}
                        icon="format-list-bulleted"
                      >
                        <Text style={leaveType ? styles.menuButtonText : styles.menuButtonPlaceholder}>
                          {leaveType || 'Pilih Jenis Cuti'}
                        </Text>
                      </Button>
                    }
                  >
                    {leaveTypes.map(type => (
                      <Menu.Item 
                        key={type.value} 
                        onPress={() => { 
                          setLeaveType(type.value); 
                          setLeaveTypeMenuVisible(false); 
                        }} 
                        title={type.value}
                        leadingIcon={type.icon}
                        style={styles.menuItem}
                      />
                    ))}
                  </Menu>
                </Card.Content>
              </Card>

              {/* Date Selection */}
              <Card style={styles.formSectionCard}>
                <Card.Content>
                  <Text variant="titleMedium" style={styles.sectionTitle}>
                    Periode Cuti
                  </Text>
                  <View style={styles.datePickerContainer}>
                    <DatePickerField 
                      label="Tanggal Mulai *" 
                      value={startDate} 
                      onChange={(d: Date) => { 
                        setStartDate(d); 
                        if (d > endDate) setEndDate(d); 
                      }} 
                      minDate={new Date()}
                    />
                    <DatePickerField 
                      label="Tanggal Selesai *" 
                      value={endDate} 
                      onChange={setEndDate} 
                      minDate={startDate}
                    />
                  </View>
                  
                  {/* Duration Summary */}
                  {startDate && endDate && (
                    <View style={styles.durationSummary}>
                      <MaterialCommunityIcons name="clock-outline" size={20} color={AppColors.primary} />
                      <Text variant="bodyMedium" style={styles.durationText}>
                        Total durasi: <Text style={styles.durationHighlight}>{calculateDuration()} hari</Text>
                      </Text>
                    </View>
                  )}
                </Card.Content>
              </Card>

              {/* Reason Input */}
              <Card style={styles.formSectionCard}>
                <Card.Content>
                  <Text variant="titleMedium" style={styles.sectionTitle}>
                    Alasan Cuti *
                  </Text>
                  <TextInput 
                    label="Jelaskan alasan cuti" 
                    value={reason} 
                    onChangeText={setReason} 
                    mode="outlined" 
                    multiline 
                    numberOfLines={4} 
                    style={styles.reasonInput} 
                    placeholder="Tuliskan alasan pengajuan cuti secara detail..."
                    error={!reason && isSubmitting}
                  />
                  <Text variant="bodySmall" style={styles.charCount}>
                    {reason.length}/500 karakter
                  </Text>
                </Card.Content>
              </Card>

              {/* Validation Summary */}
              <Card style={styles.validationCard}>
                <Card.Content>
                  <Text variant="titleMedium" style={styles.validationTitle}>
                    Status Formulir
                  </Text>
                  <View style={styles.validationList}>
                    <View style={styles.validationItem}>
                      <MaterialCommunityIcons 
                        name={selectedEmployeeId ? "check-circle" : "close-circle"} 
                        size={20} 
                        color={selectedEmployeeId ? AppColors.success : AppColors.error} 
                      />
                      <Text style={styles.validationText}>Karyawan dipilih</Text>
                    </View>
                    <View style={styles.validationItem}>
                      <MaterialCommunityIcons 
                        name={leaveType ? "check-circle" : "close-circle"} 
                        size={20} 
                        color={leaveType ? AppColors.success : AppColors.error} 
                      />
                      <Text style={styles.validationText}>Jenis cuti dipilih</Text>
                    </View>
                    <View style={styles.validationItem}>
                      <MaterialCommunityIcons 
                        name={reason ? "check-circle" : "close-circle"} 
                        size={20} 
                        color={reason ? AppColors.success : AppColors.error} 
                      />
                      <Text style={styles.validationText}>Alasan diisi</Text>
                    </View>
                    <View style={styles.validationItem}>
                      <MaterialCommunityIcons 
                        name={startDate <= endDate ? "check-circle" : "close-circle"} 
                        size={20} 
                        color={startDate <= endDate ? AppColors.success : AppColors.error} 
                      />
                      <Text style={styles.validationText}>Periode valid</Text>
                    </View>
                  </View>
                </Card.Content>
              </Card>

              {/* Actions */}
              <View style={styles.submitModalActions}>
                <Button 
                  onPress={() => {
                    setSubmitModalVisible(false);
                    resetSubmitForm();
                  }} 
                  disabled={isSubmitting}
                  mode="outlined"
                  style={styles.cancelButton}
                  icon="close"
                >
                  Batal
                </Button>
                <Button 
                  onPress={handleSubmitLeave} 
                  mode="contained" 
                  loading={isSubmitting} 
                  disabled={isSubmitting || !selectedEmployeeId || !leaveType || !reason || startDate > endDate}
                  style={styles.submitButton}
                  icon="send"
                  contentStyle={styles.submitButtonContent}
                >
                  {isSubmitting ? 'Mengajukan...' : 'Ajukan Cuti'}
                </Button>
              </View>
            </ScrollView>
          </View>
        </Modal>

        {/* Modal Detail Cuti */}
        <Modal 
          visible={isDetailModalVisible} 
          onDismiss={closeDetailModal}
          contentContainerStyle={styles.detailModalContainer}
        >
          {selectedRequest && (
            <View style={styles.detailModalContent}>
              {/* Header */}
              <View style={styles.detailHeader}>
                <View style={styles.detailTitleContainer}>
                  <Text variant="headlineSmall" style={styles.detailTitle}>
                    Detail Pengajuan Cuti
                  </Text>
                  <Chip 
                    mode="flat"
                    style={[
                      styles.detailStatusChip,
                      { backgroundColor: getStatusColor(selectedRequest.status) + '20' }
                    ]}
                    textStyle={{ color: getStatusColor(selectedRequest.status) }}
                    icon={getStatusIcon(selectedRequest.status)}
                  >
                    {selectedRequest.status}
                  </Chip>
                </View>
                <IconButton
                  icon="close"
                  size={24}
                  onPress={closeDetailModal}
                  style={styles.closeButton}
                />
              </View>
              
              <Divider style={styles.modalDivider} />

              <ScrollView style={styles.detailScrollView} showsVerticalScrollIndicator={false}>
                {/* Informasi Karyawan */}
                <Card style={styles.detailSectionCard}>
                  <Card.Content>
                    <Text variant="titleMedium" style={styles.sectionTitle}>
                      Informasi Karyawan
                    </Text>
                    <View style={styles.employeeInfo}>
                      <Avatar.Image 
                        size={60} 
                        source={{ 
                          uri: selectedRequest.employees?.avatar_url || `https://ui-avatars.com/api/?name=${selectedRequest.employees?.full_name || 'Karyawan'}&background=${AppColors.primary.replace('#', '')}&color=fff`
                        }} 
                      />
                      <View style={styles.employeeDetails}>
                        <Text variant="titleLarge" style={styles.employeeName}>
                          {selectedRequest.employees?.full_name}
                        </Text>
                        <Text variant="bodyMedium" style={styles.employeePosition}>
                          {selectedRequest.employees?.position || 'Tidak ada posisi'}
                        </Text>
                        <Text variant="bodyMedium" style={styles.employeeDepartment}>
                          {selectedRequest.employees?.department || 'Tidak ada departemen'}
                        </Text>
                      </View>
                    </View>
                  </Card.Content>
                </Card>

                {/* Informasi Cuti */}
                <Card style={styles.detailSectionCard}>
                  <Card.Content>
                    <Text variant="titleMedium" style={styles.sectionTitle}>
                      Informasi Cuti
                    </Text>
                    <View style={styles.leaveInfoGrid}>
                      <View style={styles.leaveInfoItem}>
                        <MaterialCommunityIcons name="calendar" size={20} color={AppColors.primary} />
                        <View style={styles.leaveInfoText}>
                          <Text variant="bodySmall" style={styles.leaveInfoLabel}>Periode</Text>
                          <Text variant="bodyMedium" style={styles.leaveInfoValue}>
                            {formatDateRange(selectedRequest.start_date, selectedRequest.end_date)}
                          </Text>
                        </View>
                      </View>
                      
                      <View style={styles.leaveInfoItem}>
                        <MaterialCommunityIcons name="clock-outline" size={20} color={AppColors.primary} />
                        <View style={styles.leaveInfoText}>
                          <Text variant="bodySmall" style={styles.leaveInfoLabel}>Durasi</Text>
                          <Text variant="bodyMedium" style={styles.leaveInfoValue}>
                            {getDuration(selectedRequest.start_date, selectedRequest.end_date)} hari
                          </Text>
                        </View>
                      </View>
                      
                      <View style={styles.leaveInfoItem}>
                        <MaterialCommunityIcons name="format-list-bulleted" size={20} color={AppColors.primary} />
                        <View style={styles.leaveInfoText}>
                          <Text variant="bodySmall" style={styles.leaveInfoLabel}>Jenis Cuti</Text>
                          <Text variant="bodyMedium" style={styles.leaveInfoValue}>
                            {selectedRequest.leave_type}
                          </Text>
                        </View>
                      </View>
                      
                      <View style={styles.leaveInfoItem}>
                        <MaterialCommunityIcons name="calendar-clock" size={20} color={AppColors.primary} />
                        <View style={styles.leaveInfoText}>
                          <Text variant="bodySmall" style={styles.leaveInfoLabel}>Diajukan Pada</Text>
                          <Text variant="bodyMedium" style={styles.leaveInfoValue}>
                            {formatDateTime(selectedRequest.created_at)}
                          </Text>
                        </View>
                      </View>
                    </View>

                    <View style={styles.reasonSection}>
                      <Text variant="bodyMedium" style={styles.reasonLabel}>Alasan Cuti:</Text>
                      <Card style={styles.reasonCard} mode="outlined">
                        <Card.Content>
                          <Text variant="bodyMedium" style={styles.reasonText}>
                            {selectedRequest.reason || 'Tidak ada alasan yang diberikan'}
                          </Text>
                        </Card.Content>
                      </Card>
                    </View>
                  </Card.Content>
                </Card>

                {/* Alur Persetujuan */}
                <Card style={styles.detailSectionCard}>
                  <Card.Content>
                    <Text variant="titleMedium" style={styles.sectionTitle}>
                      Alur Persetujuan
                    </Text>
                    <View style={styles.stepsContainer}>
                      {selectedRequest.approval_steps.map((step) => {
                        const canApprove = currentUser?.role === step.approver_role;
                        const isActive = selectedRequest.current_step_order === step.step_order &&
                                       selectedRequest.status === 'Dalam Proses';
                        
                        return (
                          <ApprovalStepItem
                            key={step.id}
                            step={step}
                            isActive={isActive}
                            canApprove={canApprove}
                            isUpdating={updatingRequestId === selectedRequest.id}
                            onApprove={() => handleStepApproval(step, 'Disetujui')}
                            onReject={() => handleStepApproval(step, 'Ditolak')}
                          />
                        );
                      })}
                    </View>
                  </Card.Content>
                </Card>

                {/* Komentar Section */}
                <Card style={styles.commentsCard}>
                  <Card.Content>
                    <Text variant="titleMedium" style={styles.sectionTitle}>
                      Diskusi ({comments.length})
                    </Text>
                    
                    {commentsLoading ? (
                      <ActivityIndicator size="large" color={AppColors.primary} style={styles.commentsLoading} />
                    ) : comments.length > 0 ? (
                      <View style={styles.commentsList}>
                        {comments.map(comment => (
                          <CommentItem key={comment.id} comment={comment} />
                        ))}
                      </View>
                    ) : (
                      <View style={styles.noComments}>
                        <MaterialCommunityIcons name="comment-outline" size={48} color={AppColors.textLight} />
                        <Text variant="bodyMedium" style={styles.noCommentsText}>
                          Belum ada komentar
                        </Text>
                        <Text variant="bodySmall" style={styles.noCommentsSubtext}>
                          Jadilah yang pertama memberikan komentar
                        </Text>
                      </View>
                    )}

                    {/* Input Komentar */}
                    <View style={styles.commentInputSection}>
                      <TextInput
                        label="Tulis komentar..."
                        value={newComment}
                        onChangeText={setNewComment}
                        mode="outlined"
                        multiline
                        numberOfLines={3}
                        style={styles.commentInput}
                        placeholder="Berikan komentar atau pertanyaan..."
                      />
                      <Button
                        mode="contained"
                        onPress={handleSendComment}
                        loading={isSendingComment}
                        disabled={isSendingComment || !newComment.trim()}
                        style={styles.commentButton}
                        icon="send"
                        contentStyle={styles.commentButtonContent}
                      >
                        Kirim
                      </Button>
                    </View>
                  </Card.Content>
                </Card>
              </ScrollView>
            </View>
          )}
        </Modal>
      </Portal>

      {/* Main Content */}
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
          <View>
            <Text variant="headlineLarge" style={styles.headerTitle}>
              Persetujuan Cuti
            </Text>
            <Text variant="bodyMedium" style={styles.headerSubtitle}>
              Kelola pengajuan cuti karyawan
            </Text>
          </View>
          <Button 
            icon="plus" 
            mode="contained" 
            onPress={() => setSubmitModalVisible(true)}
            style={styles.addButton}
            contentStyle={styles.addButtonContent}
          >
            Ajukan Cuti
          </Button>
        </View>

        {/* Statistics */}
        <View style={styles.statsContainer}>
          <StatCard title="Total" value={stats.total} color={AppColors.primary} />
          <StatCard title="Dalam Proses" value={stats.dalamProses} color={AppColors.warning} />
          <StatCard title="Disetujui" value={stats.disetujui} color={AppColors.success} />
          <StatCard title="Ditolak" value={stats.ditolak} color={AppColors.error} />
        </View>

        {/* Requests Table */}
        <Card style={styles.contentCard} mode="elevated">
          <Card.Content>
            <Text variant="titleLarge" style={styles.sectionTitle}>
              Daftar Pengajuan Cuti
            </Text>
            
            {loading ? (
              <View style={styles.loadingContainer}>
                <ActivityIndicator size="large" color={AppColors.primary} />
                <Text style={styles.loadingText}>Memuat data cuti...</Text>
              </View>
            ) : (
              <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                <DataTable style={styles.dataTable}>
                  <DataTable.Header>
                    <DataTable.Title style={styles.tableCell}>Karyawan</DataTable.Title>
                    <DataTable.Title style={styles.tableCell}>Jenis Cuti</DataTable.Title>
                    <DataTable.Title style={styles.tableCell}>Periode</DataTable.Title>
                    <DataTable.Title style={styles.tableCell}>Status</DataTable.Title>
                    <DataTable.Title style={styles.tableCell}>Tahap Saat Ini</DataTable.Title>
                    <DataTable.Title style={[styles.tableCell, styles.actionsCell]}>Aksi</DataTable.Title>
                  </DataTable.Header>

                  {requests.map(req => {
                    const currentStep = req.approval_steps.find(
                      s => s.step_order === req.current_step_order
                    );
                    const currentStepName = (req.status === 'Dalam Proses') 
                      ? `${req.current_step_order}. ${currentStep?.step_name || 'N/A'}`
                      : '-';

                    return (
                      <DataTable.Row key={req.id} style={styles.tableRow}>
                        <DataTable.Cell style={styles.tableCell}>
                          <View style={styles.employeeCell}>
                            <Avatar.Image 
                              size={32} 
                              source={{ 
                                uri: req.employees?.avatar_url || `https://ui-avatars.com/api/?name=${req.employees?.full_name || 'Karyawan'}&background=${AppColors.primary.replace('#', '')}&color=fff`
                              }} 
                            />
                            <View style={styles.employeeText}>
                              <Text style={styles.employeeName}>{req.employees?.full_name}</Text>
                              <Text style={styles.employeeDept}>{req.employees?.department}</Text>
                            </View>
                          </View>
                        </DataTable.Cell>
                        <DataTable.Cell style={styles.tableCell}>
                          <Text>{req.leave_type}</Text>
                        </DataTable.Cell>
                        <DataTable.Cell style={styles.tableCell}>
                          <Text style={styles.dateText}>
                            {formatDateRange(req.start_date, req.end_date)}
                          </Text>
                        </DataTable.Cell>
                        <DataTable.Cell style={styles.tableCell}>
                          <Chip 
                            mode="outlined"
                            style={{ borderColor: getStatusColor(req.status) }}
                            textStyle={{ color: getStatusColor(req.status), fontSize: 14 }}
                          >
                            {req.status}
                          </Chip>
                        </DataTable.Cell>
                        <DataTable.Cell style={styles.tableCell}>
                          <Text>{currentStepName}</Text>
                        </DataTable.Cell>
                        <DataTable.Cell style={[styles.tableCell, styles.actionsCell]}>
                          {updatingRequestId === req.id ? (
                            <ActivityIndicator size="small" color={AppColors.primary} />
                          ) : (
                            <IconButton
                              icon="eye"
                              iconColor={AppColors.primary}
                              size={20}
                              onPress={() => showDetails(req)}
                              style={styles.actionIcon}
                            />
                          )}
                        </DataTable.Cell>
                      </DataTable.Row>
                    );
                  })}

                  {requests.length === 0 && (
                    <DataTable.Row>
                      <DataTable.Cell>
                        <View style={styles.emptyState}>
                          <MaterialCommunityIcons name="calendar-remove" size={48} color={AppColors.textLight} />
                          <Text style={styles.emptyText}>Tidak ada pengajuan cuti</Text>
                          <Button 
                            mode="contained" 
                            onPress={() => setSubmitModalVisible(true)}
                            style={styles.emptyButton}
                            icon="plus"
                          >
                            Ajukan Cuti Pertama
                          </Button>
                        </View>
                      </DataTable.Cell>
                    </DataTable.Row>
                  )}
                </DataTable>
              </ScrollView>
            )}
          </Card.Content>
        </Card>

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
    backgroundColor: AppColors.surface,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    borderBottomWidth: 1,
    borderBottomColor: AppColors.border,
  },
  headerTitle: {
    fontWeight: '700',
    color: AppColors.text,
    marginBottom: 4,
  },
  headerSubtitle: {
    color: AppColors.textLight,
  },
  addButton: {
    borderRadius: 8,
  },
  addButtonContent: {
    flexDirection: 'row-reverse',
  },
  statsContainer: {
    flexDirection: 'row',
    padding: 16,
    gap: 12,
  },
  statCard: {
    flex: 1,
    borderLeftWidth: 4,
    borderRadius: 8,
    backgroundColor: AppColors.surface,
  },
  statContent: {
    alignItems: 'center',
    paddingVertical: 16,
  },
  statValue: {
    fontWeight: '700',
    color: AppColors.text,
    marginBottom: 4,
  },
  statTitle: {
    color: AppColors.textLight,
    fontSize: 14,
    fontWeight: '500',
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
    minWidth: 80,
  },
  tableRow: {
    borderBottomWidth: 1,
    borderBottomColor: AppColors.border,
  },
  employeeCell: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  employeeText: {
    flex: 1,
  },
  employeeDept: {
    fontSize: 14,
    color: AppColors.textLight,
  },
  dateText: {
    fontSize: 14,
  },
  actionIcon: {
    margin: 0,
  },
  emptyState: {
    paddingVertical: 40,
    alignItems: 'center',
    gap: 16,
  },
  emptyText: {
    color: AppColors.textLight,
    fontSize: 16,
  },
  emptyButton: {
    borderRadius: 8,
  },
  bottomSpacer: {
    height: 20,
  },
  submitModalContainer: {
    backgroundColor: AppColors.surface,
    margin: 20,
    borderRadius: 16,
    maxHeight: '90%',
    elevation: 8,
    overflow: 'hidden',
  },
  submitModalContent: {
    flex: 1,
  },
  submitModalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    padding: 20,
    paddingBottom: 0,
  },
  submitModalTitleContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    flex: 1,
  },
  submitModalIcon: {
    backgroundColor: AppColors.primary,
  },
  submitModalTitle: {
    fontWeight: '700',
    color: AppColors.text,
    marginBottom: 4,
  },
  submitModalSubtitle: {
    color: AppColors.textLight,
  },
  closeButton: {
    margin: -8,
  },
  submitModalScrollView: {
    flex: 1,
    padding: 20,
    paddingTop: 0,
  },
  formSectionCard: {
    marginBottom: 16,
    borderRadius: 12,
    backgroundColor: AppColors.surface,
  },
  menuButton: {
    borderColor: AppColors.border,
    width: '100%',
  },
  menuButtonContent: {
    justifyContent: 'space-between',
  },
  menuButtonText: {
    color: AppColors.text,
  },
  menuButtonPlaceholder: {
    color: AppColors.textLight,
  },
  menuScrollView: {
    maxHeight: 200,
  },
  menuItem: {
    paddingVertical: 8,
  },
  selectedEmployeeInfo: {
    marginTop: 8,
  },
  selectedEmployeeText: {
    color: AppColors.textLight,
    fontStyle: 'italic',
  },
  datePickerContainer: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: 12,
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
  durationSummary: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 12,
    backgroundColor: `${AppColors.primary}08`,
    borderRadius: 8,
    marginTop: 8,
  },
  durationText: {
    color: AppColors.text,
  },
  durationHighlight: {
    color: AppColors.primary,
    fontWeight: '700',
  },
  reasonInput: {
    backgroundColor: AppColors.background,
    minHeight: 100,
  },
  charCount: {
    textAlign: 'right',
    color: AppColors.textLight,
    marginTop: 8,
  },
  validationCard: {
    marginBottom: 16,
    borderRadius: 12,
    backgroundColor: AppColors.background,
  },
  validationTitle: {
    fontWeight: '600',
    color: AppColors.text,
    marginBottom: 12,
  },
  validationList: {
    gap: 8,
  },
  validationItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  validationText: {
    color: AppColors.text,
    fontSize: 14,
  },
  submitModalActions: {
    flexDirection: 'row',
    gap: 12,
    marginTop: 8,
  },
  cancelButton: {
    flex: 1,
    borderColor: AppColors.border,
  },
  submitButton: {
    flex: 2,
    borderRadius: 8,
  },
  submitButtonContent: {
    flexDirection: 'row-reverse',
  },
  modalDivider: {
    marginVertical: 20,
    backgroundColor: AppColors.border,
  },
  detailModalContainer: {
    backgroundColor: AppColors.surface,
    margin: 20,
    borderRadius: 16,
    maxHeight: '90%',
    elevation: 8,
    overflow: 'hidden',
  },
  detailModalContent: {
    flex: 1,
  },
  detailHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    padding: 20,
    paddingBottom: 0,
  },
  detailTitleContainer: {
    flex: 1,
  },
  detailTitle: {
    fontWeight: '700',
    color: AppColors.text,
    marginBottom: 8,
  },
  detailStatusChip: {
    alignSelf: 'flex-start',
  },
  detailScrollView: {
    flex: 1,
    padding: 20,
    paddingTop: 0,
  },
  detailSectionCard: {
    marginBottom: 16,
    borderRadius: 12,
    backgroundColor: AppColors.surface,
  },
  employeeInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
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
    color: AppColors.primary,
    fontWeight: '500',
    marginBottom: 2,
  },
  employeeDepartment: {
    color: AppColors.textLight,
    fontSize: 14,
  },
  leaveInfoGrid: {
    gap: 12,
    marginBottom: 16,
  },
  leaveInfoItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  leaveInfoText: {
    flex: 1,
  },
  leaveInfoLabel: {
    color: AppColors.textLight,
    fontWeight: '500',
    marginBottom: 2,
  },
  leaveInfoValue: {
    color: AppColors.text,
    fontWeight: '600',
  },
  reasonSection: {
    marginTop: 8,
  },
  reasonLabel: {
    fontWeight: '600',
    color: AppColors.text,
    marginBottom: 8,
  },
  reasonCard: {
    backgroundColor: AppColors.background,
  },
  reasonText: {
    color: AppColors.text,
    lineHeight: 20,
  },
  commentsCard: {
    borderRadius: 12,
    backgroundColor: AppColors.surface,
  },
  commentsLoading: {
    marginVertical: 20,
  },
  commentsList: {
    gap: 12,
    marginBottom: 16,
  },
  commentItem: {
    backgroundColor: AppColors.background,
    padding: 16,
    borderRadius: 12,
    borderLeftWidth: 3,
    borderLeftColor: AppColors.border,
  },
  adminComment: {
    backgroundColor: `${AppColors.primary}08`,
    borderLeftColor: AppColors.primary,
  },
  commentHeader: {
    marginBottom: 8,
  },
  commentAuthor: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  commentAuthorInfo: {
    flex: 1,
  },
  commentAuthorRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 2,
  },
  commentAuthorName: {
    fontWeight: '600',
    color: AppColors.text,
  },
  adminBadge: {
    backgroundColor: AppColors.primary,
    height: 20,
  },
  adminBadgeText: {
    color: AppColors.surface,
    fontSize: 10,
    fontWeight: '600',
  },
  commentTime: {
    fontSize: 12,
    color: AppColors.textLight,
  },
  commentText: {
    color: AppColors.text,
    lineHeight: 20,
    fontSize: 14,
  },
  noComments: {
    alignItems: 'center',
    paddingVertical: 40,
  },
  noCommentsText: {
    color: AppColors.textLight,
    marginTop: 12,
    marginBottom: 4,
  },
  noCommentsSubtext: {
    color: AppColors.textLight,
    fontSize: 12,
  },
  commentInputSection: {
    gap: 12,
  },
  commentInput: {
    backgroundColor: AppColors.background,
  },
  commentButton: {
    borderRadius: 8,
    alignSelf: 'flex-end',
  },
  commentButtonContent: {
    flexDirection: 'row-reverse',
  },
  stepsContainer: {
    gap: 12,
  },
  stepItem: {
    borderWidth: 1,
    borderColor: AppColors.border,
    borderRadius: 12,
    padding: 16,
    backgroundColor: AppColors.background,
    opacity: 0.7,
  },
  stepItemActive: {
    borderColor: AppColors.primary,
    borderWidth: 2,
    backgroundColor: AppColors.surface,
    opacity: 1,
    shadowColor: AppColors.primary,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  stepItemDisetujui: {
    borderColor: AppColors.success,
    backgroundColor: `${AppColors.success}08`,
    opacity: 1,
  },
  stepItemDitolak: {
    borderColor: AppColors.error,
    backgroundColor: `${AppColors.error}08`,
    opacity: 1,
  },
  stepHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  stepTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  stepOrder: {
    fontSize: 18,
    fontWeight: 'bold',
    color: AppColors.textLight,
  },
  stepName: {
    fontSize: 18,
    fontWeight: '600',
    color: AppColors.text,
  },
  stepStatusChip: {
    height: 26,
  },
  stepRole: {
    fontSize: 14,
    color: AppColors.textLight,
    marginBottom: 12,
  },
  stepRoleName: {
    fontWeight: 'bold',
    color: AppColors.text,
  },
  stepApproverInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 4,
  },
  stepApproverText: {
    fontSize: 12,
    fontWeight: 'bold',
  },
  stepTimeText: {
    fontSize: 12,
    color: AppColors.textLight,
    marginLeft: 'auto',
  },
  stepComment: {
    fontSize: 12,
    color: AppColors.textLight,
    fontStyle: 'italic',
    marginTop: 4,
  },
  actionButtons: {
    flexDirection: 'row',
    gap: 12,
    marginTop: 12,
  },
  actionButton: {
    flex: 1,
    borderRadius: 8,
  },
  rejectButton: {
    borderColor: AppColors.error,
  },
  approveButton: {
    backgroundColor: AppColors.success,
  },
  actionLoading: {
    marginTop: 12,
  },
});