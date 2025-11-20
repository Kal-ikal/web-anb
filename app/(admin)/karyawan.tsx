// app/(admin)/karyawan.tsx (ENHANCED - Modern Layout with Gradient & Better UX)
import React, { useState, useCallback, useEffect } from 'react';
import { View, StyleSheet, ScrollView, FlatList, Alert, Dimensions, Platform, TouchableOpacity } from 'react-native';
import { 
    Text, Card, Button, Searchbar, Avatar, IconButton, 
    Modal, Portal, TextInput, Provider, Menu, ActivityIndicator,
    Divider, Chip, Dialog, Surface, ProgressBar
} from 'react-native-paper';
import { supabase } from '../../lib/supabase';
import { useFocusEffect } from 'expo-router';
import { AppColors } from '../../theme/colors';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import DateTimePicker from '@react-native-community/datetimepicker';
import { LinearGradient } from 'expo-linear-gradient';

const { width } = Dimensions.get('window');

interface Employee {
  id: string;
  full_name: string;
  email: string;
  position?: string;
  department?: string;
  avatar_url?: string;
  join_date?: string;
  phone_number?: string;
  user_id?: string;
}

interface EmployeeCardProps {
  item: Employee;
  onEdit: (employee: Employee) => void;
  onDelete: (id: string, name: string) => void;
}

const DEPARTMENTS = ["Engineering", "Marketing", "Sales", "HR", "Design", "Product", "Finance", "Operations"];
const POSITIONS = [
  "Frontend Developer", "Backend Developer", "Fullstack Developer",
  "UI/UX Designer", "Product Designer", "Product Manager",
  "HR Manager", "HR Specialist", "Recruiter",
  "Sales Executive", "Account Manager", "Business Development",
  "Marketing Specialist", "Content Creator", "Digital Marketer",
  "Finance Manager", "Accountant", "Financial Analyst",
  "Operations Manager", "Project Manager", "Team Lead"
];

const StatCard = ({ title, value, subtitle, color, icon, trend }: any) => (
  <View style={styles.statCardWrapper}>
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
  </View>
);

const EmployeeCard: React.FC<EmployeeCardProps> = ({ item, onEdit, onDelete }) => {
    const getDepartmentColor = (dept?: string) => {
        const colors: { [key: string]: string } = {
            'Engineering': '#3b82f6',
            'Marketing': '#8b5cf6',
            'Sales': '#06b6d4',
            'HR': '#10b981',
            'Design': '#f59e0b',
            'Product': '#ef4444',
            'Finance': '#84cc16',
            'Operations': '#f97316'
        };
        return colors[dept as keyof typeof colors] || AppColors.textLight;
    };

    const getJoinDuration = (joinDate?: string) => {
        if (!joinDate) return null;
        const now = new Date();
        const join = new Date(joinDate);
        const months = (now.getFullYear() - join.getFullYear()) * 12 + (now.getMonth() - join.getMonth());
        const years = Math.floor(months / 12);
        const remainingMonths = months % 12;
        
        if (years > 0) {
            return `${years} tahun ${remainingMonths > 0 ? `${remainingMonths} bulan` : ''}`;
        }
        return `${remainingMonths} bulan`;
    };

    return (
        <Card style={styles.employeeCard} mode="elevated">
            <Card.Content>
                <View style={styles.employeeHeader}>
                    <View style={styles.employeeMainInfo}>
                        <Avatar.Image 
                            size={64} 
                            source={{ uri: item.avatar_url || `https://ui-avatars.com/api/?name=${item.full_name}&background=${AppColors.primary.replace('#', '')}&color=fff` }} 
                            style={styles.avatar}
                        />
                        <View style={styles.employeeInfo}>
                            <Text variant="titleLarge" style={styles.employeeName}>
                                {item.full_name}
                            </Text>
                            <Text variant="bodyMedium" style={styles.employeePosition}>
                                {item.position || 'Tidak ada posisi'}
                            </Text>
                            <View style={styles.tagsRow}>
                                {item.department && (
                                    <Chip 
                                        mode="flat"
                                        textStyle={styles.departmentChipText}
                                        style={[
                                            styles.departmentChip,
                                            { backgroundColor: `${getDepartmentColor(item.department)}15` }
                                        ]}
                                        icon="office-building"
                                        compact
                                    >
                                        {item.department}
                                    </Chip>
                                )}
                                {getJoinDuration(item.join_date) && (
                                    <Chip 
                                        mode="outlined"
                                        textStyle={styles.durationChipText}
                                        style={styles.durationChip}
                                        icon="calendar-clock"
                                        compact
                                    >
                                        {getJoinDuration(item.join_date)}
                                    </Chip>
                                )}
                            </View>
                        </View>
                    </View>
                    <View style={styles.employeeActions}>
                        <IconButton 
                            icon="pencil" 
                            size={20} 
                            iconColor={AppColors.primary}
                            onPress={() => onEdit(item)}
                            style={styles.actionButton}
                            mode="contained-tonal"
                        />
                        <IconButton 
                            icon="delete" 
                            size={20} 
                            iconColor={AppColors.error}
                            onPress={() => onDelete(item.id, item.full_name)}
                            style={styles.actionButton}
                            mode="contained-tonal"
                        />
                    </View>
                </View>
                
                <Divider style={styles.cardDivider} />
                
                <View style={styles.employeeDetails}>
                    <View style={styles.detailItem}>
                        <View style={styles.detailIcon}>
                            <MaterialCommunityIcons name="email" size={18} color={AppColors.primary} />
                        </View>
                        <View style={styles.detailContent}>
                            <Text style={styles.detailLabel}>Email</Text>
                            <Text style={styles.detailValue} numberOfLines={1}>
                                {item.email}
                            </Text>
                        </View>
                    </View>
                    {item.phone_number && (
                        <View style={styles.detailItem}>
                            <View style={styles.detailIcon}>
                                <MaterialCommunityIcons name="phone" size={18} color={AppColors.primary} />
                            </View>
                            <View style={styles.detailContent}>
                                <Text style={styles.detailLabel}>Telepon</Text>
                                <Text style={styles.detailValue}>{item.phone_number}</Text>
                            </View>
                        </View>
                    )}
                    {item.join_date && (
                        <View style={styles.detailItem}>
                            <View style={styles.detailIcon}>
                                <MaterialCommunityIcons name="calendar-check" size={18} color={AppColors.primary} />
                            </View>
                            <View style={styles.detailContent}>
                                <Text style={styles.detailLabel}>Bergabung</Text>
                                <Text style={styles.detailValue}>
                                    {new Date(item.join_date).toLocaleDateString('id-ID', {
                                        day: 'numeric',
                                        month: 'long',
                                        year: 'numeric'
                                    })}
                                </Text>
                            </View>
                        </View>
                    )}
                </View>
            </Card.Content>
        </Card>
    );
};

export default function KaryawanScreen() {
    const [employees, setEmployees] = useState<Employee[]>([]);
    const [allEmployees, setAllEmployees] = useState<Employee[]>([]); // Store all data
    const [loading, setLoading] = useState(true);
    const [searchQuery, setSearchQuery] = useState('');
    const [departmentFilter, setDepartmentFilter] = useState('Semua');
    const [departmentFilterMenuVisible, setDepartmentFilterMenuVisible] = useState(false);
    const [modalVisible, setModalVisible] = useState(false);
    const [isEditMode, setIsEditMode] = useState(false);
    const [selectedEmployee, setSelectedEmployee] = useState<Employee | null>(null);
    const [deleteDialogVisible, setDeleteDialogVisible] = useState(false);
    const [employeeToDelete, setEmployeeToDelete] = useState<{id: string, name: string} | null>(null);
    const [deleting, setDeleting] = useState(false);
    
    // Form states
    const [fullName, setFullName] = useState('');
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [position, setPosition] = useState('');
    const [department, setDepartment] = useState('');
    const [phoneNumber, setPhoneNumber] = useState('');
    const [joinDate, setJoinDate] = useState<Date | null>(null);
    const [showDatePicker, setShowDatePicker] = useState(false);
    
    const [isSaving, setIsSaving] = useState(false);
    const [departmentMenuVisible, setDepartmentMenuVisible] = useState(false);
    const [positionMenuVisible, setPositionMenuVisible] = useState(false);

    // Fetch all data from database
    const fetchData = useCallback(async () => {
        setLoading(true);
        try {
            const { data, error } = await supabase
                .from('employees')
                .select('*')
                .order('full_name');

            if (error) throw error;
            setAllEmployees(data || []);
            setEmployees(data || []); // Initialize displayed data

        } catch(error: any) {
            Alert.alert('Error', 'Gagal memuat data karyawan: ' + error.message);
        } finally {
            setLoading(false);
        }
    }, []);

    // Client-side filtering (no API calls)
    useEffect(() => {
        let filtered = [...allEmployees];

        // Filter by department
        if (departmentFilter !== 'Semua') {
            filtered = filtered.filter(emp => emp.department === departmentFilter);
        }

        // Filter by search query
        if (searchQuery.trim()) {
            const query = searchQuery.toLowerCase().trim();
            filtered = filtered.filter(emp => 
                emp.full_name.toLowerCase().includes(query) ||
                emp.email.toLowerCase().includes(query) ||
                emp.position?.toLowerCase().includes(query) ||
                emp.department?.toLowerCase().includes(query)
            );
        }

        setEmployees(filtered);
    }, [searchQuery, departmentFilter, allEmployees]);

    useFocusEffect(
        useCallback(() => {
            fetchData();
        }, [fetchData])
    );

    const openModalToAdd = () => {
        setIsEditMode(false);
        setSelectedEmployee(null);
        setFullName('');
        setEmail('');
        setPassword('');
        setPosition('');
        setDepartment('');
        setPhoneNumber('');
        setJoinDate(null);
        setModalVisible(true);
    };

    const openModalToEdit = (employee: Employee) => {
        setIsEditMode(true);
        setSelectedEmployee(employee);
        setFullName(employee.full_name);
        setEmail(employee.email);
        setPosition(employee.position || '');
        setDepartment(employee.department || '');
        setPhoneNumber(employee.phone_number || '');
        setJoinDate(employee.join_date ? new Date(employee.join_date) : null);
        setPassword('');
        setModalVisible(true);
    };

    const showDeleteDialog = (id: string, name: string) => {
        setEmployeeToDelete({ id, name });
        setDeleteDialogVisible(true);
    };

    const handleDelete = async () => {
        if (!employeeToDelete) return;
        
        setDeleting(true);
        try {
            const employee = employees.find(emp => emp.id === employeeToDelete.id);
            
            if (!employee) {
                throw new Error('Data karyawan tidak ditemukan');
            }

            const { error: employeeError } = await supabase
                .from('employees')
                .delete()
                .eq('id', employeeToDelete.id);

            if (employeeError) throw employeeError;

            if (employee.user_id) {
                // PANGGIL EDGE FUNCTION DISINI
                const { data, error: functionError } = await supabase.functions.invoke('delete-user', {
                    body: { user_id: employee.user_id }
                });

                if (functionError) {
                    console.warn('Gagal menghapus auth user:', functionError.message);
                } else {
                    console.log('Auth user berhasil dihapus via Edge Function');
                }
            }

            Alert.alert('Sukses', `Karyawan "${employeeToDelete.name}" berhasil dihapus.`);
            fetchData();
            
        } catch (error: any) {
            console.error('Delete error:', error);
            Alert.alert('Error', `Gagal menghapus data: ${error.message}`);
        } finally {
            setDeleting(false);
            setDeleteDialogVisible(false);
            setEmployeeToDelete(null);
        }
    };
    
    const handleSave = async () => {
        if (!fullName.trim()) {
            Alert.alert('Input Tidak Lengkap', 'Nama lengkap wajib diisi.');
            return;
        }

        if (!isEditMode) {
            if (!email.trim()) {
                Alert.alert('Input Tidak Lengkap', 'Email wajib diisi.');
                return;
            }
            if (!password || password.length < 6) {
                Alert.alert('Password Terlalu Pendek', 'Password minimal harus 6 karakter.');
                return;
            }
        }

        if (!position.trim()) {
            Alert.alert('Input Tidak Lengkap', 'Posisi wajib diisi.');
            return;
        }

        if (!department.trim()) {
            Alert.alert('Input Tidak Lengkap', 'Departemen wajib diisi.');
            return;
        }

        if (!joinDate) {
            Alert.alert('Input Tidak Lengkap', 'Tanggal bergabung wajib diisi.');
            return;
        }

        setIsSaving(true);
        const joinDateString = joinDate ? joinDate.toISOString().split('T')[0] : null;
        try {
            if (isEditMode && selectedEmployee) {
                const updateData: any = { 
                    full_name: fullName.trim(), 
                    position: position.trim(), 
                    department: department.trim(),
                    phone_number: phoneNumber.trim() || null,
                    join_date: joinDateString,
                    updated_at: new Date().toISOString()
                };

                const { data, error } = await supabase
                    .from('employees')
                    .update(updateData)
                    .eq('id', selectedEmployee.id)
                    .select();

                if (error) throw error;

                Alert.alert('Sukses', 'Profil karyawan berhasil diperbarui.');
                setModalVisible(false);
                
            } else {
                const { data, error } = await supabase.functions.invoke('create-employee', {
                    body: { 
                        fullName: fullName.trim(), 
                        email: email.trim(), 
                        password, 
                        position: position.trim(), 
                        department: department.trim(), 
                        phone: phoneNumber.trim() || null,
                        join_date: joinDateString,
                        role: 'karyawan' 
                    },
                });

                if (error) throw error;

                Alert.alert('Sukses', data.message || 'Karyawan baru dan akun loginnya berhasil dibuat.');
                setModalVisible(false);
            }
        } catch (error: any) {
            console.error('Save error:', error);
            Alert.alert('Gagal', `Terjadi kesalahan: ${error.message}`);
        } finally {
            setIsSaving(false);
            fetchData();
        }
    };

    const resetFilters = () => {
        setSearchQuery('');
        setDepartmentFilter('Semua');
    };

    const onDateChangeNative = (event: any, selectedDate?: Date) => {
        setShowDatePicker(Platform.OS === 'ios');
        if (event.type === 'set' && selectedDate) {
            setJoinDate(selectedDate);
        } else if (event.type === 'dismissed') {
            setShowDatePicker(false);
        }
    };

    const onDateChangeWeb = (event: React.ChangeEvent<HTMLInputElement>) => {
        const dateString = event.target.value;
        const selectedDate = new Date(dateString + 'T00:00:00Z');
        if (!isNaN(selectedDate.getTime())) {
            setJoinDate(selectedDate);
        }
    };

    const formatDisplayDate = (date: Date | null): string => {
        if (!date) return "Pilih Tanggal";
        return date.toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' });
    };

    const formatDateForInput = (date: Date | null): string => {
        if (!date || !(date instanceof Date) || isNaN(date.getTime())) {
            return '';
        }
        const year = date.getUTCFullYear();
        const month = (date.getUTCMonth() + 1).toString().padStart(2, '0');
        const day = date.getUTCDate().toString().padStart(2, '0');
        return `${year}-${month}-${day}`;
    };

    // Calculate stats based on filtered data
    const stats = {
        total: allEmployees.length, // Total dari semua data
        byDepartment: employees.length, // Yang tampil setelah filter
        newThisMonth: allEmployees.filter(e => {
            if (!e.join_date) return false;
            const joinDate = new Date(e.join_date);
            const now = new Date();
            return joinDate.getMonth() === now.getMonth() && joinDate.getFullYear() === now.getFullYear();
        }).length,
        departments: Array.from(new Set(allEmployees.map(e => e.department).filter(Boolean))).length
    };

    return (
        <Provider>
            <Portal>
                {/* Delete Confirmation Dialog */}
                <Dialog 
                    visible={deleteDialogVisible} 
                    onDismiss={() => setDeleteDialogVisible(false)}
                    style={styles.dialog}
                >
                    <Dialog.Icon icon="alert-circle" size={48} color={AppColors.error} />
                    <Dialog.Title style={styles.dialogTitle}>
                        Hapus Karyawan
                    </Dialog.Title>
                    <Dialog.Content>
                        <Text variant="bodyMedium" style={styles.dialogText}>
                            Apakah Anda yakin ingin menghapus <Text style={styles.dialogEmployeeName}>{employeeToDelete?.name}</Text>?
                        </Text>
                        <Surface style={styles.dialogWarningBox} elevation={0}>
                            <MaterialCommunityIcons name="information" size={20} color={AppColors.warning} />
                            <Text variant="bodySmall" style={styles.dialogWarning}>
                                Tindakan ini akan menghapus data karyawan dan akun loginnya secara permanen. Tindakan ini tidak dapat dibatalkan.
                            </Text>
                        </Surface>
                    </Dialog.Content>
                    <Dialog.Actions style={styles.dialogActions}>
                        <Button 
                            onPress={() => setDeleteDialogVisible(false)} 
                            disabled={deleting}
                            textColor={AppColors.text}
                            style={styles.dialogButton}
                        >
                            Batal
                        </Button>
                        <Button 
                            onPress={handleDelete} 
                            loading={deleting}
                            disabled={deleting}
                            mode="contained"
                            buttonColor={AppColors.error}
                            style={styles.dialogButton}
                        >
                            {deleting ? 'Menghapus...' : 'Hapus'}
                        </Button>
                    </Dialog.Actions>
                </Dialog>

                {/* Add/Edit Modal */}
                <Modal 
                    visible={modalVisible} 
                    onDismiss={() => !isSaving && setModalVisible(false)} 
                    contentContainerStyle={styles.modalContainer}
                >
                   <ScrollView style={styles.modalScrollView} showsVerticalScrollIndicator={false}>
                       <View style={styles.modalHeader}>
                           <View style={styles.modalTitleContainer}>
                               <Avatar.Icon 
                                   size={48} 
                                   icon={isEditMode ? "account-edit" : "account-plus"} 
                                   style={styles.modalIcon}
                               />
                               <View>
                                   <Text variant="headlineSmall" style={styles.modalTitle}>
                                       {isEditMode ? 'Edit Karyawan' : 'Tambah Karyawan Baru'}
                                   </Text>
                                   <Text variant="bodyMedium" style={styles.modalSubtitle}>
                                       {isEditMode ? 'Perbarui informasi karyawan' : 'Isi data karyawan yang akan ditambahkan'}
                                   </Text>
                               </View>
                           </View>
                           <IconButton
                               icon="close"
                               size={24}
                               onPress={() => setModalVisible(false)}
                               disabled={isSaving}
                           />
                       </View>
                       <Divider style={styles.modalDivider} />

                       <Card style={styles.formSection} mode="outlined">
                           <Card.Content>
                               <Text variant="titleMedium" style={styles.formSectionTitle}>
                                   Informasi Dasar
                               </Text>
                               
                               <TextInput 
                                   label="Nama Lengkap *" 
                                   value={fullName} 
                                   onChangeText={setFullName} 
                                   mode="outlined" 
                                   style={styles.input} 
                                   placeholder="Masukkan nama lengkap"
                                   error={!fullName.trim()}
                                   left={<TextInput.Icon icon="account" />}
                               />
                               
                               <TextInput 
                                   label="Email *" 
                                   value={email} 
                                   onChangeText={setEmail} 
                                   mode="outlined" 
                                   style={styles.input} 
                                   keyboardType="email-address" 
                                   autoCapitalize="none" 
                                   disabled={isEditMode}
                                   placeholder="email@perusahaan.com"
                                   error={!isEditMode && !email.trim()}
                                   left={<TextInput.Icon icon="email" />}
                               />
                               
                               {!isEditMode && (
                                   <TextInput 
                                       label="Password *" 
                                       value={password} 
                                       onChangeText={setPassword} 
                                       mode="outlined" 
                                       style={styles.input} 
                                       secureTextEntry 
                                       placeholder="Minimal 6 karakter"
                                       error={password.length > 0 && password.length < 6}
                                       helperText={password.length > 0 && password.length < 6 ? "Password minimal 6 karakter" : undefined}
                                       left={<TextInput.Icon icon="lock" />}
                                   />
                               )}
                               
                               <TextInput 
                                   label="Nomor Telepon" 
                                   value={phoneNumber} 
                                   onChangeText={setPhoneNumber} 
                                   mode="outlined" 
                                   style={styles.input} 
                                   keyboardType="phone-pad"
                                   placeholder="+62 ..."
                                   left={<TextInput.Icon icon="phone" />}
                               />
                           </Card.Content>
                       </Card>

                       <Card style={styles.formSection} mode="outlined">
                           <Card.Content>
                               <Text variant="titleMedium" style={styles.formSectionTitle}>
                                   Informasi Pekerjaan
                               </Text>

                               <Text variant="bodyMedium" style={styles.menuLabel}>
                                   Pilih Departemen *
                               </Text>
                               <Menu
                                    visible={departmentMenuVisible}
                                    onDismiss={() => setDepartmentMenuVisible(false)}
                                    anchor={
                                        <Button 
                                            mode="outlined" 
                                            onPress={() => setDepartmentMenuVisible(true)} 
                                            style={[
                                                styles.menuButton,
                                                !department && styles.menuButtonError
                                            ]}
                                            contentStyle={styles.menuButtonContent}
                                            icon="office-building"
                                        >
                                            <Text style={department ? styles.menuButtonText : styles.menuButtonPlaceholder}>
                                                {department || "Pilih Departemen"}
                                            </Text>
                                        </Button>
                                    }>
                                    <ScrollView style={styles.menuScrollView}>
                                        {DEPARTMENTS.map(dep => (
                                            <Menu.Item 
                                                key={dep} 
                                                onPress={() => { 
                                                    setDepartment(dep); 
                                                    setDepartmentMenuVisible(false); 
                                                }} 
                                                title={dep}
                                                style={styles.menuItem}
                                            />
                                        ))}
                                    </ScrollView>
                               </Menu>

                               <Text variant="bodyMedium" style={styles.menuLabel}>
                                   Pilih Posisi *
                               </Text>
                               <Menu
                                    visible={positionMenuVisible}
                                    onDismiss={() => setPositionMenuVisible(false)}
                                    anchor={
                                        <Button 
                                            mode="outlined" 
                                            onPress={() => setPositionMenuVisible(true)} 
                                            style={[
                                                styles.menuButton,
                                                !position && styles.menuButtonError
                                            ]}
                                            contentStyle={styles.menuButtonContent}
                                            icon="briefcase"
                                        >
                                            <Text style={position ? styles.menuButtonText : styles.menuButtonPlaceholder}>
                                                {position || "Pilih Posisi"}
                                            </Text>
                                        </Button>
                                    }>
                                    <ScrollView style={styles.menuScrollView}>
                                        {POSITIONS.map(pos => (
                                            <Menu.Item 
                                                key={pos} 
                                                onPress={() => { 
                                                    setPosition(pos); 
                                                    setPositionMenuVisible(false); 
                                                }} 
                                                title={pos}
                                                style={styles.menuItem}
                                            />
                                        ))}
                                    </ScrollView>
                               </Menu>

                               <Text variant="bodyMedium" style={styles.menuLabel}>
                                   Tanggal Bergabung
                               </Text>
                               {Platform.OS === 'web' ? (
                                   <input
                                       type="date"
                                       value={formatDateForInput(joinDate)}
                                       onChange={onDateChangeWeb}
                                       max={formatDateForInput(new Date())}
                                       style={webDateStyle}
                                   />
                               ) : (
                                   <>
                                       <Button
                                           mode="outlined"
                                           onPress={() => setShowDatePicker(true)}
                                           style={styles.menuButton}
                                           contentStyle={styles.menuButtonContent}
                                           icon="calendar"
                                       >
                                           <Text style={joinDate ? styles.menuButtonText : styles.menuButtonPlaceholder}>
                                               {formatDisplayDate(joinDate)}
                                           </Text>
                                       </Button>
                                       {showDatePicker && (
                                           <DateTimePicker
                                               value={joinDate || new Date()}
                                               mode="date"
                                               display={Platform.OS === 'ios' ? 'spinner' : 'default'}
                                               onChange={onDateChangeNative}
                                               maximumDate={new Date()}
                                           />
                                       )}
                                   </>
                               )}
                           </Card.Content>
                       </Card>

                       <View style={styles.validationSummary}>
                           {(!fullName.trim() || !position.trim() || !department.trim() || (!isEditMode && (!email.trim() || password.length < 6))) && (
                               <Surface style={styles.validationBox} elevation={0}>
                                   <MaterialCommunityIcons name="alert-circle" size={20} color={AppColors.warning} />
                                   <Text style={styles.validationText}>
                                       Harap lengkapi semua field yang wajib diisi (*)
                                   </Text>
                               </Surface>
                           )}
                       </View>
                       
                       <View style={styles.modalActions}>
                           <Button 
                               onPress={() => setModalVisible(false)} 
                               disabled={isSaving}
                               mode="outlined"
                               style={styles.cancelButton}
                               icon="close"
                           >
                               Batal
                           </Button>
                           <Button 
                               onPress={handleSave} 
                               mode="contained" 
                               loading={isSaving} 
                               disabled={isSaving || !fullName.trim() || !position.trim() || !department.trim() || (!isEditMode && (!email.trim() || password.length < 6))}
                               style={styles.saveButton}
                               icon="check"
                           >
                               {isSaving ? 'Menyimpan...' : 'Simpan'}
                           </Button>
                       </View>
                   </ScrollView>
                </Modal>
            </Portal>

            <View style={styles.container}>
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
                                Karyawan 👥
                            </Text>
                            <Text variant="bodyMedium" style={styles.headerSubtitle}>
                                Kelola data dan informasi karyawan perusahaan
                            </Text>
                        </View>
                        <Button 
                            mode="contained" 
                            icon="account-plus" 
                            onPress={openModalToAdd}
                            style={styles.addButton}
                            buttonColor={AppColors.surface}
                            textColor={AppColors.primary}
                        >
                            Tambah
                        </Button>
                    </View>
                </LinearGradient>

                {loading ? (
                    <View style={styles.loadingContainer}>
                        <ActivityIndicator size="large" color={AppColors.primary} />
                        <Text style={styles.loadingText}>Memuat data karyawan...</Text>
                    </View>
                ) : (
                    <FlatList
                        ListHeaderComponent={
                            <>
                                {/* Statistics */}
                                <View style={styles.statsContainer}>
                                    <StatCard 
                                        title="Total Karyawan" 
                                        value={stats.total} 
                                        subtitle="karyawan aktif"
                                        color="#3b82f6"
                                        icon="account-group"
                                    />
                                    <StatCard 
                                        title="Departemen" 
                                        value={stats.departments} 
                                        subtitle="departemen"
                                        color="#10b981"
                                        icon="office-building"
                                    />
                                    <StatCard 
                                        title="Bergabung Bulan Ini" 
                                        value={stats.newThisMonth} 
                                        subtitle="karyawan baru"
                                        color="#8b5cf6"
                                        icon="account-plus"
                                        trend={stats.newThisMonth > 0 ? 12 : 0}
                                    />
                                    <StatCard 
                                        title={departmentFilter} 
                                        value={stats.byDepartment} 
                                        subtitle="di filter"
                                        color="#f59e0b"
                                        icon="filter"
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
                                        </View>

                                        <View style={styles.filterContainer}>
                                            <Searchbar
                                                placeholder="Cari nama, email, posisi, atau departemen..."
                                                value={searchQuery}
                                                onChangeText={setSearchQuery}
                                                style={styles.searchBar}
                                                iconColor={AppColors.primary}
                                            />
                                            <View style={styles.filterActions}>
                                                <Menu
                                                    visible={departmentFilterMenuVisible}
                                                    onDismiss={() => setDepartmentFilterMenuVisible(false)}
                                                    anchor={
                                                        <Button 
                                                            mode="outlined" 
                                                            icon="office-building" 
                                                            onPress={() => setDepartmentFilterMenuVisible(true)} 
                                                            style={styles.filterButton}
                                                            contentStyle={styles.filterButtonContent}
                                                        >
                                                            {departmentFilter}
                                                        </Button>
                                                    }
                                                >
                                                    {["Semua", ...DEPARTMENTS].map(dep => (
                                                        <Menu.Item 
                                                            key={dep} 
                                                            onPress={() => { 
                                                                setDepartmentFilter(dep); 
                                                                setDepartmentFilterMenuVisible(false); 
                                                            }} 
                                                            title={dep}
                                                        />
                                                    ))}
                                                </Menu>
                                                
                                                {(searchQuery || departmentFilter !== 'Semua') && (
                                                    <Button 
                                                        mode="text" 
                                                        icon="filter-remove" 
                                                        onPress={resetFilters}
                                                        textColor={AppColors.textLight}
                                                    >
                                                        Reset
                                                    </Button>
                                                )}
                                            </View>
                                        </View>
                                    </Card.Content>
                                </Card>
                            </>
                        }
                        data={employees}
                        renderItem={({ item }) => (
                            <EmployeeCard 
                                item={item} 
                                onEdit={openModalToEdit} 
                                onDelete={showDeleteDialog} 
                            />
                        )}
                        keyExtractor={item => item.id}
                        ListEmptyComponent={
                            <Card style={styles.emptyCard} mode="elevated">
                                <Card.Content style={styles.emptyContainer}>
                                    <MaterialCommunityIcons 
                                        name="account-search" 
                                        size={64} 
                                        color={AppColors.textLight} 
                                    />
                                    <Text style={styles.emptyTitle}>
                                        Tidak ada data karyawan
                                    </Text>
                                    <Text style={styles.emptySubtitle}>
                                        {searchQuery || departmentFilter !== 'Semua' 
                                            ? 'Coba ubah filter pencarian Anda' 
                                            : 'Tambahkan karyawan pertama Anda'
                                        }
                                    </Text>
                                    {!searchQuery && departmentFilter === 'Semua' && (
                                        <Button 
                                            mode="contained" 
                                            onPress={openModalToAdd}
                                            style={styles.emptyButton}
                                            icon="account-plus"
                                        >
                                            Tambah Karyawan Pertama
                                        </Button>
                                    )}
                                </Card.Content>
                            </Card>
                        }
                        showsVerticalScrollIndicator={false}
                        contentContainerStyle={styles.listContent}
                    />
                )}
            </View>
        </Provider>
    );
}

const webDateStyle = {
    width: '100%',
    height: 56,
    borderWidth: 1,
    borderColor: AppColors.border,
    borderRadius: 4,
    paddingHorizontal: 14,
    fontSize: 16,
    backgroundColor: AppColors.background,
    color: AppColors.text,
    marginBottom: 16,
} as React.CSSProperties;

const styles = StyleSheet.create({
    container: { 
        flex: 1, 
        backgroundColor: AppColors.background 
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
    addButton: {
        borderRadius: 12,
    },
    statsContainer: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        padding: 16,
        gap: 12,
        marginTop: -30,
    },
    statCardWrapper: {
        width: '48%',
        marginBottom: 12,
    },
    statCard: {
        borderRadius: 16,
        overflow: 'hidden',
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
    filterContainer: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
    },
    searchBar: {
        flex: 1,
        backgroundColor: AppColors.background,
        borderRadius: 8,
    },
    filterActions: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
    },
    filterButton: {
        borderColor: AppColors.border,
        borderRadius: 8,
    },
    filterButtonContent: {
        flexDirection: 'row-reverse',
    },
    loadingContainer: {
        flex: 1,
        justifyContent: 'center',
        alignItems: 'center',
    },
    loadingText: {
        marginTop: 16,
        color: AppColors.textLight,
        fontSize: 16,
    },
    listContent: {
        padding: 16,
        paddingTop: 0,
    },
    contentContainer: {
        flex: 1,
    },
    emptyCard: {
        borderRadius: 16,
        backgroundColor: AppColors.surface,
    },
    emptyContainer: {
        alignItems: 'center',
        paddingVertical: 60,
        paddingHorizontal: 20,
    },
    emptyTitle: {
        fontSize: 18,
        fontWeight: '600',
        color: AppColors.text,
        marginTop: 16,
        marginBottom: 8,
    },
    emptySubtitle: {
        fontSize: 14,
        color: AppColors.textLight,
        textAlign: 'center',
        marginBottom: 24,
    },
    emptyButton: {
        borderRadius: 8,
    },
    // Employee Card Styles
    employeeCard: {
        borderRadius: 16,
        backgroundColor: AppColors.surface,
        marginBottom: 16,
    },
    employeeHeader: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'flex-start',
    },
    employeeMainInfo: {
        flexDirection: 'row',
        flex: 1,
        gap: 12,
    },
    avatar: {
        backgroundColor: AppColors.primary,
    },
    employeeInfo: {
        flex: 1,
    },
    employeeName: {
        fontWeight: '700',
        color: AppColors.text,
        marginBottom: 4,
    },
    employeePosition: {
        color: AppColors.textLight,
        marginBottom: 8,
    },
    tagsRow: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        gap: 8,
    },
    departmentChip: {
        height: 28,
    },
    departmentChipText: {
        fontSize: 11,
        fontWeight: '600',
    },
    durationChip: {
        height: 28,
        borderColor: AppColors.border,
        backgroundColor: 'transparent',
    },
    durationChipText: {
        fontSize: 11,
        color: AppColors.textLight,
    },
    employeeActions: {
        flexDirection: 'row',
        gap: 4,
    },
    actionButton: {
        margin: 0,
    },
    cardDivider: {
        marginVertical: 16,
        backgroundColor: AppColors.border,
    },
    employeeDetails: {
        gap: 12,
    },
    detailItem: {
        flexDirection: 'row',
        alignItems: 'flex-start',
        gap: 12,
    },
    detailIcon: {
        width: 32,
        height: 32,
        borderRadius: 8,
        backgroundColor: `${AppColors.primary}10`,
        justifyContent: 'center',
        alignItems: 'center',
    },
    detailContent: {
        flex: 1,
    },
    detailLabel: {
        fontSize: 12,
        color: AppColors.textLight,
        fontWeight: '500',
        marginBottom: 2,
    },
    detailValue: {
        fontSize: 14,
        color: AppColors.text,
        fontWeight: '500',
    },
    // Modal Styles
    modalContainer: {
        backgroundColor: AppColors.surface,
        margin: 20,
        borderRadius: 16,
        maxHeight: '90%',
        elevation: 8,
    },
    modalScrollView: {
        padding: 20,
    },
    modalHeader: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'flex-start',
        marginBottom: 8,
    },
    modalTitleContainer: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
        flex: 1,
    },
    modalIcon: {
        backgroundColor: AppColors.primary,
    },
    modalTitle: {
        fontWeight: '700',
        color: AppColors.text,
        marginBottom: 4,
    },
    modalSubtitle: {
        color: AppColors.textLight,
        fontSize: 13,
    },
    modalDivider: {
        marginBottom: 20,
        backgroundColor: AppColors.border,
    },
    formSection: {
        marginBottom: 16,
        borderRadius: 12,
        borderColor: AppColors.border,
    },
    formSectionTitle: {
        fontWeight: '600',
        color: AppColors.text,
        marginBottom: 16,
    },
    input: {
        marginBottom: 16,
        backgroundColor: AppColors.background,
    },
    menuLabel: {
        marginBottom: 8,
        color: AppColors.text,
        fontWeight: '500',
    },
    menuButton: {
        marginBottom: 16,
        borderColor: AppColors.border,
    },
    menuButtonError: {
        borderColor: AppColors.error,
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
    validationSummary: {
        marginBottom: 16,
    },
    validationBox: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
        padding: 12,
        backgroundColor: `${AppColors.warning}10`,
        borderRadius: 8,
        borderLeftWidth: 4,
        borderLeftColor: AppColors.warning,
    },
    validationText: {
        flex: 1,
        color: AppColors.warning,
        fontSize: 13,
        fontWeight: '500',
    },
    modalActions: {
        flexDirection: 'row',
        gap: 12,
        marginTop: 8,
    },
    cancelButton: {
        flex: 1,
        borderColor: AppColors.border,
        borderRadius: 8,
    },
    saveButton: {
        flex: 2,
        borderRadius: 8,
    },
    // Dialog Styles
    dialog: {
        backgroundColor: AppColors.surface,
        borderRadius: 16,
    },
    dialogTitle: {
        textAlign: 'center',
        color: AppColors.error,
        fontWeight: '700',
    },
    dialogText: {
        textAlign: 'center',
        marginBottom: 16,
        color: AppColors.text,
        fontSize: 15,
    },
    dialogEmployeeName: {
        fontWeight: '700',
        color: AppColors.primary,
    },
    dialogWarningBox: {
        flexDirection: 'row',
        gap: 12,
        padding: 12,
        backgroundColor: `${AppColors.warning}10`,
        borderRadius: 8,
        borderLeftWidth: 4,
        borderLeftColor: AppColors.warning,
    },
    dialogWarning: {
        flex: 1,
        color: AppColors.textLight,
        fontStyle: 'italic',
        lineHeight: 18,
    },
    dialogActions: {
        paddingHorizontal: 16,
        paddingBottom: 16,
        gap: 8,
    },
    dialogButton: {
        flex: 1,
        borderRadius: 8,
    },
});