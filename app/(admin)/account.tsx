// app/(admin)/account.tsx (MODERN LAYOUT - Enhanced UI/UX)
import React, { useState, useCallback } from 'react';
import { View, StyleSheet, ScrollView, Alert, TouchableOpacity, Dimensions } from 'react-native';
import { 
  Text, Card, Button, TextInput, ActivityIndicator, Divider, 
  Provider, Avatar, Chip, IconButton, Surface, ProgressBar
} from 'react-native-paper';
import { useAuth } from '../../contexts/AuthContext';
import { supabase } from '../../lib/supabase';
import { useFocusEffect } from 'expo-router';
import { AppColors } from '../../theme/colors';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';

const { width } = Dimensions.get('window');

export default function AccountScreen() {
  const { session } = useAuth();
  const [loading, setLoading] = useState(true);
  const [profileLoading, setProfileLoading] = useState(false);
  const [passwordLoading, setPasswordLoading] = useState(false);
  
  // State untuk form profil
  const [fullName, setFullName] = useState('');
  const [position, setPosition] = useState('');
  const [department, setDepartment] = useState('');
  const [phoneNumber, setPhoneNumber] = useState('');
  const [bio, setBio] = useState('');

  // State untuk form password
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  
  // UI State
  const [showPasswordSection, setShowPasswordSection] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [editMode, setEditMode] = useState(false);

  // Stats
  const [accountStats, setAccountStats] = useState({
    totalLeaves: 0,
    pendingLeaves: 0,
    approvedLeaves: 0,
    memberSince: ''
  });

  const fetchProfile = useCallback(async () => {
    if (!session) return;
    setLoading(true);

    try {
      const { data, error } = await supabase
        .from('employees')
        .select('full_name, position, department, avatar_url, phone_number, bio, created_at')
        .eq('user_id', session.user.id)
        .maybeSingle();

      if (error) {
        console.error('Error fetching profile:', error);
        Alert.alert('Error', 'Gagal memuat profil.');
      } else if (data) {
        setFullName(data.full_name || '');
        setPosition(data.position || '');
        setDepartment(data.department || '');
        setPhoneNumber(data.phone_number || '');
        setBio(data.bio || '');
        
        // Get member since date
        const memberSince = new Date(data.created_at).toLocaleDateString('id-ID', {
          month: 'long',
          year: 'numeric'
        });
        setAccountStats(prev => ({ ...prev, memberSince }));
      }

      // Fetch leave statistics
      const { data: leaveData, error: leaveError } = await supabase
        .from('leave_requests')
        .select('status')
        .eq('user_id', session.user.id);

      if (!leaveError && leaveData) {
        setAccountStats(prev => ({
          ...prev,
          totalLeaves: leaveData.length,
          pendingLeaves: leaveData.filter(l => l.status === 'Dalam Proses').length,
          approvedLeaves: leaveData.filter(l => l.status === 'Disetujui').length
        }));
      }

    } catch (error) {
      console.error('Error:', error);
      Alert.alert('Error', 'Terjadi kesalahan saat memuat profil.');
    } finally {
      setLoading(false);
    }
  }, [session]);

  useFocusEffect(
    useCallback(() => {
      fetchProfile();
    }, [fetchProfile])
  );

  const handleUpdateProfile = async () => {
    if (!session) return;
    
    if (!fullName.trim()) {
      Alert.alert('Error', 'Nama lengkap wajib diisi.');
      return;
    }

    setProfileLoading(true);

    try {
      const { error } = await supabase
        .from('employees')
        .update({ 
          full_name: fullName.trim(), 
          position: position.trim(), 
          department: department.trim(),
          phone_number: phoneNumber.trim(),
          bio: bio.trim()
        })
        .eq('user_id', session.user.id);
      
      if (error) throw error;
      
      Alert.alert('Sukses', 'Profil berhasil diperbarui.');
      setEditMode(false);
      fetchProfile();
    } catch (error: any) {
      console.error('Update profile error:', error);
      Alert.alert('Error', `Gagal memperbarui profil: ${error.message}`);
    } finally {
      setProfileLoading(false);
    }
  };

  const handleUpdatePassword = async () => {
    if (newPassword.length < 6) {
      Alert.alert('Error', 'Password baru minimal harus 6 karakter.');
      return;
    }

    if (newPassword !== confirmPassword) {
      Alert.alert('Error', 'Konfirmasi password tidak cocok.');
      return;
    }

    setPasswordLoading(true);

    try {
      const { error } = await supabase.auth.updateUser({ 
        password: newPassword 
      });

      if (error) throw error;

      Alert.alert('Sukses', 'Password berhasil diperbarui.');
      setNewPassword('');
      setConfirmPassword('');
      setShowPasswordSection(false);
    } catch (error: any) {
      console.error('Update password error:', error);
      Alert.alert('Error', `Gagal memperbarui password: ${error.message}`);
    } finally {
      setPasswordLoading(false);
    }
  };

  const getProfileCompleteness = () => {
    let completeness = 0;
    if (fullName) completeness += 25;
    if (position) completeness += 25;
    if (department) completeness += 25;
    if (phoneNumber) completeness += 15;
    if (bio) completeness += 10;
    return completeness / 100;
  };

  if (loading) {
    return (
      <View style={styles.loaderContainer}>
        <ActivityIndicator animating={true} size="large" color={AppColors.primary} />
        <Text style={styles.loadingText}>Memuat profil...</Text>
      </View>
    );
  }

  const profileCompleteness = getProfileCompleteness();

  return (
    <Provider>
      <ScrollView style={styles.container} showsVerticalScrollIndicator={false}>
        {/* Header dengan Gradient */}
        <LinearGradient
          colors={[AppColors.primary, AppColors.primaryLight]}
          style={styles.headerGradient}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
        >
          <View style={styles.headerContent}>
            <View style={styles.avatarContainer}>
              <Avatar.Text 
                size={100} 
                label={fullName.substring(0, 2).toUpperCase() || 'AD'} 
                style={styles.avatar}
                color={AppColors.primary}
              />
              <TouchableOpacity style={styles.avatarEditButton}>
                <MaterialCommunityIcons name="camera" size={20} color={AppColors.surface} />
              </TouchableOpacity>
            </View>
            <Text variant="headlineMedium" style={styles.headerName}>
              {fullName || 'Admin User'}
            </Text>
            <Text variant="bodyMedium" style={styles.headerRole}>
              {position || 'Administrator'}
            </Text>
            <Chip 
              mode="flat" 
              style={styles.departmentChip}
              textStyle={styles.departmentChipText}
              icon="office-building"
            >
              {department || 'HR Department'}
            </Chip>
          </View>
        </LinearGradient>

        {/* Quick Stats */}
        <View style={styles.statsContainer}>
          <Surface style={styles.statCard} elevation={2}>
            <MaterialCommunityIcons name="calendar-check" size={28} color={AppColors.success} />
            <Text style={styles.statValue}>{accountStats.approvedLeaves}</Text>
            <Text style={styles.statLabel}>Cuti Disetujui</Text>
          </Surface>
          <Surface style={styles.statCard} elevation={2}>
            <MaterialCommunityIcons name="calendar-clock" size={28} color={AppColors.warning} />
            <Text style={styles.statValue}>{accountStats.pendingLeaves}</Text>
            <Text style={styles.statLabel}>Cuti Pending</Text>
          </Surface>
          <Surface style={styles.statCard} elevation={2}>
            <MaterialCommunityIcons name="calendar-multiple" size={28} color={AppColors.primary} />
            <Text style={styles.statValue}>{accountStats.totalLeaves}</Text>
            <Text style={styles.statLabel}>Total Cuti</Text>
          </Surface>
        </View>

        {/* Profile Completeness */}
        <Card style={styles.card} mode="elevated">
          <Card.Content>
            <View style={styles.completenessHeader}>
              <View style={styles.completenessInfo}>
                <Text variant="titleMedium" style={styles.cardTitle}>
                  Kelengkapan Profil
                </Text>
                <Text variant="bodySmall" style={styles.completenessSubtitle}>
                  Lengkapi profil Anda untuk pengalaman yang lebih baik
                </Text>
              </View>
              <View style={styles.completenessPercentage}>
                <Text style={styles.percentageText}>{Math.round(profileCompleteness * 100)}%</Text>
              </View>
            </View>
            <ProgressBar 
              progress={profileCompleteness} 
              color={profileCompleteness === 1 ? AppColors.success : AppColors.primary}
              style={styles.progressBar}
            />
          </Card.Content>
        </Card>

        {/* Profile Information */}
        <Card style={styles.card} mode="elevated">
          <Card.Content>
            <View style={styles.sectionHeader}>
              <View style={styles.sectionTitleContainer}>
                <MaterialCommunityIcons name="account-circle" size={24} color={AppColors.primary} />
                <Text variant="titleLarge" style={styles.sectionTitle}>
                  Informasi Profil
                </Text>
              </View>
              {!editMode ? (
                <IconButton
                  icon="pencil"
                  size={20}
                  iconColor={AppColors.primary}
                  onPress={() => setEditMode(true)}
                  style={styles.editButton}
                />
              ) : (
                <View style={styles.editActions}>
                  <IconButton
                    icon="close"
                    size={20}
                    iconColor={AppColors.error}
                    onPress={() => {
                      setEditMode(false);
                      fetchProfile();
                    }}
                  />
                  <IconButton
                    icon="check"
                    size={20}
                    iconColor={AppColors.success}
                    onPress={handleUpdateProfile}
                  />
                </View>
              )}
            </View>

            {editMode ? (
              <View style={styles.formContainer}>
                <TextInput 
                  label="Email" 
                  value={session?.user?.email || ''} 
                  mode="outlined" 
                  style={styles.input} 
                  disabled 
                  left={<TextInput.Icon icon="email" />}
                  editable={false}
                />
                <TextInput 
                  label="Nama Lengkap *" 
                  value={fullName} 
                  onChangeText={setFullName} 
                  mode="outlined" 
                  style={styles.input}
                  left={<TextInput.Icon icon="account" />}
                  placeholder="Masukkan nama lengkap"
                />
                <TextInput 
                  label="Posisi" 
                  value={position} 
                  onChangeText={setPosition} 
                  mode="outlined" 
                  style={styles.input}
                  left={<TextInput.Icon icon="briefcase" />}
                  placeholder="Posisi/jabatan Anda"
                />
                <TextInput 
                  label="Departemen" 
                  value={department} 
                  onChangeText={setDepartment} 
                  mode="outlined" 
                  style={styles.input}
                  left={<TextInput.Icon icon="office-building" />}
                  placeholder="Departemen Anda"
                />
                <TextInput 
                  label="Nomor Telepon" 
                  value={phoneNumber} 
                  onChangeText={setPhoneNumber} 
                  mode="outlined" 
                  style={styles.input}
                  left={<TextInput.Icon icon="phone" />}
                  placeholder="+62 ..."
                  keyboardType="phone-pad"
                />
                <TextInput 
                  label="Bio" 
                  value={bio} 
                  onChangeText={setBio} 
                  mode="outlined" 
                  style={styles.input}
                  left={<TextInput.Icon icon="text" />}
                  placeholder="Ceritakan tentang Anda"
                  multiline
                  numberOfLines={3}
                />
                <Button 
                  mode="contained" 
                  onPress={handleUpdateProfile} 
                  loading={profileLoading} 
                  disabled={profileLoading}
                  style={styles.saveButton}
                  icon="content-save"
                  contentStyle={styles.buttonContent}
                >
                  Simpan Perubahan
                </Button>
              </View>
            ) : (
              <View style={styles.profileDisplay}>
                <View style={styles.infoRow}>
                  <MaterialCommunityIcons name="email" size={20} color={AppColors.primary} />
                  <View style={styles.infoContent}>
                    <Text style={styles.infoLabel}>Email</Text>
                    <Text style={styles.infoValue}>{session?.user?.email}</Text>
                  </View>
                </View>
                <Divider style={styles.infoDivider} />
                
                <View style={styles.infoRow}>
                  <MaterialCommunityIcons name="account" size={20} color={AppColors.primary} />
                  <View style={styles.infoContent}>
                    <Text style={styles.infoLabel}>Nama Lengkap</Text>
                    <Text style={styles.infoValue}>{fullName || '-'}</Text>
                  </View>
                </View>
                <Divider style={styles.infoDivider} />
                
                <View style={styles.infoRow}>
                  <MaterialCommunityIcons name="briefcase" size={20} color={AppColors.primary} />
                  <View style={styles.infoContent}>
                    <Text style={styles.infoLabel}>Posisi</Text>
                    <Text style={styles.infoValue}>{position || '-'}</Text>
                  </View>
                </View>
                <Divider style={styles.infoDivider} />
                
                <View style={styles.infoRow}>
                  <MaterialCommunityIcons name="office-building" size={20} color={AppColors.primary} />
                  <View style={styles.infoContent}>
                    <Text style={styles.infoLabel}>Departemen</Text>
                    <Text style={styles.infoValue}>{department || '-'}</Text>
                  </View>
                </View>
                <Divider style={styles.infoDivider} />
                
                <View style={styles.infoRow}>
                  <MaterialCommunityIcons name="phone" size={20} color={AppColors.primary} />
                  <View style={styles.infoContent}>
                    <Text style={styles.infoLabel}>Nomor Telepon</Text>
                    <Text style={styles.infoValue}>{phoneNumber || '-'}</Text>
                  </View>
                </View>
                
                {bio && (
                  <>
                    <Divider style={styles.infoDivider} />
                    <View style={styles.infoRow}>
                      <MaterialCommunityIcons name="text" size={20} color={AppColors.primary} />
                      <View style={styles.infoContent}>
                        <Text style={styles.infoLabel}>Bio</Text>
                        <Text style={styles.infoValue}>{bio}</Text>
                      </View>
                    </View>
                  </>
                )}
              </View>
            )}
          </Card.Content>
        </Card>

        {/* Security Section */}
        <Card style={styles.card} mode="elevated">
          <Card.Content>
            <View style={styles.sectionHeader}>
              <View style={styles.sectionTitleContainer}>
                <MaterialCommunityIcons name="shield-lock" size={24} color={AppColors.primary} />
                <Text variant="titleLarge" style={styles.sectionTitle}>
                  Keamanan Akun
                </Text>
              </View>
            </View>

            {!showPasswordSection ? (
              <View style={styles.securityInfo}>
                <View style={styles.securityItem}>
                  <MaterialCommunityIcons name="lock-check" size={20} color={AppColors.success} />
                  <Text style={styles.securityText}>Password Anda aman</Text>
                </View>
                <Button 
                  mode="outlined" 
                  onPress={() => setShowPasswordSection(true)}
                  style={styles.changePasswordButton}
                  icon="key-change"
                >
                  Ubah Password
                </Button>
              </View>
            ) : (
              <View style={styles.passwordForm}>
                <TextInput
                  label="Password Baru *"
                  value={newPassword}
                  onChangeText={setNewPassword}
                  secureTextEntry={!showPassword}
                  mode="outlined"
                  style={styles.input}
                  placeholder="Minimal 6 karakter"
                  left={<TextInput.Icon icon="lock" />}
                  right={
                    <TextInput.Icon 
                      icon={showPassword ? "eye-off" : "eye"} 
                      onPress={() => setShowPassword(!showPassword)}
                    />
                  }
                />
                <TextInput
                  label="Konfirmasi Password Baru *"
                  value={confirmPassword}
                  onChangeText={setConfirmPassword}
                  secureTextEntry={!showConfirmPassword}
                  mode="outlined"
                  style={styles.input}
                  placeholder="Ulangi password baru"
                  left={<TextInput.Icon icon="lock-check" />}
                  right={
                    <TextInput.Icon 
                      icon={showConfirmPassword ? "eye-off" : "eye"} 
                      onPress={() => setShowConfirmPassword(!showConfirmPassword)}
                    />
                  }
                />
                
                {/* Password Strength Indicator */}
                {newPassword.length > 0 && (
                  <View style={styles.passwordStrength}>
                    <Text style={styles.passwordStrengthLabel}>Kekuatan Password:</Text>
                    <View style={styles.strengthBars}>
                      <View style={[
                        styles.strengthBar,
                        { backgroundColor: newPassword.length >= 6 ? AppColors.warning : AppColors.border }
                      ]} />
                      <View style={[
                        styles.strengthBar,
                        { backgroundColor: newPassword.length >= 8 ? AppColors.success : AppColors.border }
                      ]} />
                      <View style={[
                        styles.strengthBar,
                        { backgroundColor: newPassword.length >= 10 && /[A-Z]/.test(newPassword) ? AppColors.success : AppColors.border }
                      ]} />
                    </View>
                  </View>
                )}

                <View style={styles.passwordActions}>
                  <Button 
                    mode="outlined" 
                    onPress={() => {
                      setShowPasswordSection(false);
                      setNewPassword('');
                      setConfirmPassword('');
                    }}
                    style={styles.actionButton}
                  >
                    Batal
                  </Button>
                  <Button 
                    mode="contained" 
                    onPress={handleUpdatePassword} 
                    loading={passwordLoading} 
                    disabled={passwordLoading || !newPassword || !confirmPassword || newPassword !== confirmPassword}
                    style={styles.actionButton}
                    icon="check"
                  >
                    Simpan Password
                  </Button>
                </View>
              </View>
            )}
          </Card.Content>
        </Card>

        {/* Account Details */}
        <Card style={styles.card} mode="elevated">
          <Card.Content>
            <View style={styles.sectionTitleContainer}>
              <MaterialCommunityIcons name="information" size={24} color={AppColors.primary} />
              <Text variant="titleLarge" style={styles.sectionTitle}>
                Detail Akun
              </Text>
            </View>
            
            <View style={styles.detailsContainer}>
              <View style={styles.detailRow}>
                <Text style={styles.detailLabel}>ID Pengguna</Text>
                <Text style={styles.detailValue} numberOfLines={1} ellipsizeMode="middle">
                  {session?.user?.id?.substring(0, 20)}...
                </Text>
              </View>
              <Divider style={styles.detailDivider} />
              
              <View style={styles.detailRow}>
                <Text style={styles.detailLabel}>Status Verifikasi</Text>
                <View style={styles.verificationBadge}>
                  <MaterialCommunityIcons 
                    name={session?.user?.email_confirmed_at ? "check-circle" : "alert-circle"} 
                    size={16} 
                    color={session?.user?.email_confirmed_at ? AppColors.success : AppColors.warning} 
                  />
                  <Text style={[
                    styles.verificationText,
                    { color: session?.user?.email_confirmed_at ? AppColors.success : AppColors.warning }
                  ]}>
                    {session?.user?.email_confirmed_at ? 'Terverifikasi' : 'Belum Terverifikasi'}
                  </Text>
                </View>
              </View>
              <Divider style={styles.detailDivider} />
              
              <View style={styles.detailRow}>
                <Text style={styles.detailLabel}>Bergabung Sejak</Text>
                <Text style={styles.detailValue}>
                  {accountStats.memberSince}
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
  headerGradient: {
    paddingTop: 40,
    paddingBottom: 30,
    borderBottomLeftRadius: 30,
    borderBottomRightRadius: 30,
    elevation: 8,
    shadowColor: AppColors.primary,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
  },
  headerContent: {
    alignItems: 'center',
  },
  avatarContainer: {
    position: 'relative',
    marginBottom: 16,
  },
  avatar: {
    backgroundColor: AppColors.surface,
    elevation: 4,
  },
  avatarEditButton: {
    position: 'absolute',
    bottom: 0,
    right: 0,
    backgroundColor: AppColors.primary,
    borderRadius: 20,
    width: 36,
    height: 36,
    justifyContent: 'center',
    alignItems: 'center',
    elevation: 4,
  },
  headerName: {
    fontWeight: '700',
    color: AppColors.surface,
    marginBottom: 4,
  },
  headerRole: {
    color: AppColors.surface,
    opacity: 0.9,
    marginBottom: 8,
  },
  departmentChip: {
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
  },
  departmentChipText: {
    color: AppColors.surface,
    fontWeight: '600',
  },
  statsContainer: {
    flexDirection: 'row',
    padding: 16,
    gap: 12,
  },
  statCard: {
    flex: 1,
    padding: 16,
    borderRadius: 12,
    alignItems: 'center',
    backgroundColor: AppColors.surface,
  },
  statValue: {
    fontSize: 24,
    fontWeight: '700',
    color: AppColors.text,
    marginTop: 8,
    marginBottom: 4,
  },
  statLabel: {
    fontSize: 12,
    color: AppColors.textLight,
    textAlign: 'center',
  },
  card: {
    marginHorizontal: 16,
    marginBottom: 16,
    borderRadius: 16,
    backgroundColor: AppColors.surface,
  },
  completenessHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 12,
  },
  completenessInfo: {
    flex: 1,
  },
  cardTitle: {
    fontWeight: '600',
    color: AppColors.text,
    marginBottom: 4,
  },
  completenessSubtitle: {
    color: AppColors.textLight,
  },
  completenessPercentage: {
    backgroundColor: `${AppColors.primary}15`,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
  },
  percentageText: {
    fontSize: 16,
    fontWeight: '700',
    color: AppColors.primary,
  },
  progressBar: {
    height: 8,
    borderRadius: 4,
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 20,
  },
  sectionTitleContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  sectionTitle: {
    fontWeight: '600',
    color: AppColors.text,
  },
  editButton: {
    margin: 0,
  },
  editActions: {
    flexDirection: 'row',
  },
  formContainer: {
    gap: 16,
  },
  input: {
    backgroundColor: AppColors.background,
  },
  saveButton: {
    borderRadius: 12,
    marginTop: 8,
  },
  buttonContent: {
    paddingVertical: 8,
  },
  profileDisplay: {
    gap: 16,
  },
  infoRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
  },
  infoContent: {
    flex: 1,
  },
  infoLabel: {
    fontSize: 12,
    color: AppColors.textLight,
    marginBottom: 4,
    fontWeight: '500',
  },
  infoValue: {
    fontSize: 16,
    color: AppColors.text,
    fontWeight: '500',
  },
  infoDivider: {
    backgroundColor: AppColors.border,
  },
  securityInfo: {
    gap: 16,
  },
  securityItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 16,
    backgroundColor: `${AppColors.success}10`,
    borderRadius: 12,
  },
  securityText: {
    fontSize: 16,
    color: AppColors.text,
    fontWeight: '500',
  },
  changePasswordButton: {
    borderRadius: 12,
  },
  passwordForm: {
    gap: 16,
  },
  passwordStrength: {
    marginTop: -8,
  },
  passwordStrengthLabel: {
    fontSize: 12,
    color: AppColors.textLight,
    marginBottom: 8,
  },
  strengthBars: {
    flexDirection: 'row',
    gap: 8,
  },
  strengthBar: {
    flex: 1,
    height: 4,
    borderRadius: 2,
  },
  passwordActions: {
    flexDirection: 'row',
    gap: 12,
  },
  actionButton: {
    flex: 1,
    borderRadius: 12,
  },
  detailsContainer: {
    marginTop: 16,
  },
  detailRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 12,
  },
  detailLabel: {
    fontSize: 14,
    color: AppColors.textLight,
    fontWeight: '500',
  },
  detailValue: {
    fontSize: 14,
    color: AppColors.text,
    fontWeight: '600',
    maxWidth: width * 0.5,
  },
  detailDivider: {
    backgroundColor: AppColors.border,
  },
  verificationBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  verificationText: {
    fontSize: 14,
    fontWeight: '600',
  },
  bottomSpacer: {
    height: 20,
  },
});