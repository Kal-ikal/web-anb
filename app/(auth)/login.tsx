// app/(auth)/login.tsx - FIXED & MODERN LAYOUT
import React, { useState } from 'react';
import { 
  View, 
  StyleSheet, 
  ScrollView, 
  Alert, 
  Dimensions, 
  Platform,
  KeyboardAvoidingView 
} from 'react-native';
import { 
  TextInput, 
  Button, 
  Text, 
  Modal, 
  Portal, 
  Card, 
  Avatar, 
  Divider 
} from 'react-native-paper';
import { supabase } from '../../lib/supabase';
import { useRouter } from 'expo-router';
import { AppColors } from '../../theme/colors';
import { MaterialCommunityIcons } from '@expo/vector-icons';

const { width, height } = Dimensions.get('window');
const isDesktop = width >= 768;

export default function LoginScreen() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [resetModalVisible, setResetModalVisible] = useState(false);
  const [resetEmail, setResetEmail] = useState('');
  const [resetLoading, setResetLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  const router = useRouter();

  async function signInWithEmail() {
    if (!email || !password) {
      Alert.alert('Error', 'Harap isi email dan password');
      return;
    }

    setLoading(true);
    const { data, error } = await supabase.auth.signInWithPassword({
      email: email.trim().toLowerCase(),
      password,
    });

    if (error) {
      Alert.alert('Login Gagal', error.message);
      setLoading(false);
      return;
    }

    const user = data.user;
    if (!user) {
      Alert.alert('Error', 'User not found after login.');
      setLoading(false);
      return;
    }

    console.log("🔐 UID LOGIN:", user.id);

    const { data: employeeData, error: employeeError } = await supabase
      .from('employees')
      .select('role')
      .eq('user_id', user.id)
      .single();

    if (employeeError || !employeeData) {
      Alert.alert('Error', 'Data pengguna tidak ditemukan. Pastikan akun Anda telah dibuat oleh Admin.');
      console.log('❌ Employee error:', employeeError);
      await supabase.auth.signOut();
      setLoading(false);
      return;
    }

    console.log('👤 Role pengguna:', employeeData.role);

    if (employeeData.role === 'admin') {
      Alert.alert('Login Berhasil', 'Halo Admin!');
      router.replace('/(admin)');
    } else {
      Alert.alert('Login Berhasil', 'Selamat datang manager!');
      router.replace('/(admin)');
    }

    setLoading(false);
  }

  async function handlePasswordReset() {
    if (!resetEmail) {
      Alert.alert('Error', 'Silakan masukkan alamat email Anda.');
      return;
    }

    setResetLoading(true);
    const { error } = await supabase.auth.resetPasswordForEmail(resetEmail, {
      redirectTo: 'com.perusahaananda.app://reset-password',
    });

    if (error) {
      Alert.alert('Gagal', error.message);
    } else {
      Alert.alert('Cek Email Anda', 'Kami telah mengirim tautan reset password ke email Anda.');
      setResetModalVisible(false);
      setResetEmail('');
    }

    setResetLoading(false);
  }

  return (
    <>
      <Portal>
        <Modal
          visible={resetModalVisible}
          onDismiss={() => setResetModalVisible(false)}
          contentContainerStyle={styles.modalContainer}
        >
          <Card mode="elevated" style={styles.modalCard}>
            <Card.Content>
              <View style={styles.modalHeader}>
                <Avatar.Icon 
                  size={56} 
                  icon="lock-reset" 
                  style={styles.modalIcon}
                  color="#fff"
                />
                <Text variant="headlineSmall" style={styles.modalTitle}>
                  Reset Password
                </Text>
                <Text variant="bodyMedium" style={styles.modalDescription}>
                  Masukkan email akun Anda. Kami akan mengirimkan tautan reset password ke email Anda.
                </Text>
              </View>
              
              <TextInput
                label="Email"
                value={resetEmail}
                onChangeText={setResetEmail}
                autoCapitalize="none"
                keyboardType="email-address"
                mode="outlined"
                style={styles.modalInput}
                left={<TextInput.Icon icon="email" />}
                placeholder="email@perusahaan.com"
              />
              
              <View style={styles.modalActions}>
                <Button 
                  onPress={() => {
                    setResetModalVisible(false);
                    setResetEmail('');
                  }} 
                  disabled={resetLoading}
                  mode="outlined"
                  style={styles.cancelButton}
                >
                  Batal
                </Button>
                <Button
                  mode="contained"
                  onPress={handlePasswordReset}
                  loading={resetLoading}
                  disabled={resetLoading || !resetEmail}
                  style={styles.submitButton}
                  icon="send"
                >
                  Kirim Link
                </Button>
              </View>
            </Card.Content>
          </Card>
        </Modal>
      </Portal>

      <KeyboardAvoidingView 
        style={styles.container}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
        <ScrollView 
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          {/* Background Decoration */}
          <View style={styles.backgroundDecoration}>
            <View style={[styles.circle, styles.circle1]} />
            <View style={[styles.circle, styles.circle2]} />
            <View style={[styles.circle, styles.circle3]} />
          </View>

          <View style={styles.content}>
            {/* Logo & Header Section */}
            <View style={styles.header}>
              <View style={styles.logoContainer}>
                <Avatar.Icon 
                  size={isDesktop ? 100 : 80} 
                  icon="shield-account" 
                  color="#fff"
                  style={styles.logoIcon}
                />
              </View>
              
              <Text variant={isDesktop ? "displaySmall" : "headlineLarge"} style={styles.title}>
                HR Portal
              </Text>
              <Text variant="titleMedium" style={styles.subtitle}>
                Sistem Manajemen Karyawan
              </Text>
              <View style={styles.dividerContainer}>
                <View style={styles.divider} />
              </View>
            </View>

            {/* Login Card */}
            <Card style={styles.loginCard} mode="elevated">
              <Card.Content style={styles.loginCardContent}>
                <View style={styles.welcomeSection}>
                  <Text variant="headlineMedium" style={styles.loginTitle}>
                    Selamat Datang Kembali 👋
                  </Text>
                  <Text variant="bodyMedium" style={styles.loginSubtitle}>
                    Silakan masuk ke akun Anda untuk melanjutkan
                  </Text>
                </View>

                <View style={styles.formContainer}>
                  <View style={styles.inputWrapper}>
                    <TextInput
                      label="Email"
                      value={email}
                      onChangeText={setEmail}
                      autoCapitalize="none"
                      keyboardType="email-address"
                      style={styles.input}
                      mode="outlined"
                      left={<TextInput.Icon icon="email" />}
                      placeholder="masukkan email Anda"
                      disabled={loading}
                    />
                  </View>
                  
                  <View style={styles.inputWrapper}>
                    <TextInput
                      label="Password"
                      value={password}
                      onChangeText={setPassword}
                      secureTextEntry={!showPassword}
                      style={styles.input}
                      mode="outlined"
                      left={<TextInput.Icon icon="lock" />}
                      right={
                        <TextInput.Icon 
                          icon={showPassword ? "eye-off" : "eye"} 
                          onPress={() => setShowPassword(!showPassword)}
                        />
                      }
                      placeholder="masukkan password Anda"
                      disabled={loading}
                    />
                  </View>

                  <Button
                    mode="contained"
                    onPress={signInWithEmail}
                    disabled={loading || !email || !password}
                    loading={loading}
                    style={styles.loginButton}
                    contentStyle={styles.buttonContent}
                    icon="login"
                  >
                    {loading ? 'Memproses...' : 'Masuk'}
                  </Button>

                  <Button 
                    onPress={() => setResetModalVisible(true)}
                    mode="text"
                    textColor={AppColors.primary}
                    style={styles.forgotButton}
                    icon="key"
                    disabled={loading}
                  >
                    Lupa Password?
                  </Button>
                </View>
              </Card.Content>
            </Card>

            {/* Info Section */}
            <Card style={styles.infoCard} mode="outlined">
              <Card.Content style={styles.infoContent}>
                <View style={styles.infoIcon}>
                  <Avatar.Icon 
                    size={40} 
                    icon="information-outline" 
                    style={styles.infoAvatar}
                  />
                </View>
                <Text variant="bodyMedium" style={styles.infoText}>
                  Akun dibuat dan dikelola oleh Administrator HR.
                  Hubungi HR jika Anda mengalami masalah login.
                </Text>
              </Card.Content>
            </Card>

            {/* Features Preview */}
            <View style={styles.featuresContainer}>
              <Text variant="titleMedium" style={styles.featuresTitle}>
                Fitur Utama Sistem
              </Text>
              <View style={styles.featuresGrid}>
                {[
                  { icon: 'calendar-check', label: 'Kelola Cuti', color: AppColors.success },
                  { icon: 'account-group', label: 'Data Karyawan', color: AppColors.primary },
                  { icon: 'chart-bar', label: 'Laporan HR', color: AppColors.warning },
                  { icon: 'clock-outline', label: 'Realtime Update', color: AppColors.error }
                ].map((feature, index) => (
                  <View key={index} style={styles.featureItem}>
                    <Avatar.Icon 
                      size={48} 
                      icon={feature.icon} 
                      style={[styles.featureIcon, { backgroundColor: feature.color }]}
                      color="#fff"
                    />
                    <Text variant="bodySmall" style={styles.featureText}>
                      {feature.label}
                    </Text>
                  </View>
                ))}
              </View>
            </View>

            {/* Footer */}
            <View style={styles.footer}>
              <Text variant="bodySmall" style={styles.footerText}>
                © 2024 HR Portal System. All rights reserved.
              </Text>
              <Text variant="bodySmall" style={styles.footerVersion}>
                v1.0.0
              </Text>
            </View>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: AppColors.background,
  },
  scrollContent: {
    flexGrow: 1,
    minHeight: height,
  },
  backgroundDecoration: {
    position: 'absolute',
    width: '100%',
    height: '100%',
    overflow: 'hidden',
  },
  circle: {
    position: 'absolute',
    borderRadius: 9999,
    opacity: 0.1,
  },
  circle1: {
    width: 300,
    height: 300,
    backgroundColor: AppColors.primary,
    top: -100,
    right: -100,
  },
  circle2: {
    width: 200,
    height: 200,
    backgroundColor: AppColors.warning,
    bottom: 100,
    left: -50,
  },
  circle3: {
    width: 150,
    height: 150,
    backgroundColor: AppColors.success,
    top: '50%',
    right: -75,
  },
  content: {
    flex: 1,
    paddingHorizontal: isDesktop ? 0 : 24,
    paddingVertical: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  header: {
    alignItems: 'center',
    marginBottom: 32,
  },
  logoContainer: {
    marginBottom: 24,
    shadowColor: AppColors.primary,
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.3,
    shadowRadius: 16,
    elevation: 10,
  },
  logoIcon: {
    backgroundColor: AppColors.primary,
  },
  title: {
    fontWeight: '800',
    color: AppColors.text,
    textAlign: 'center',
    marginBottom: 8,
    letterSpacing: -0.5,
  },
  subtitle: {
    color: AppColors.textLight,
    textAlign: 'center',
    fontWeight: '500',
  },
  dividerContainer: {
    marginTop: 20,
    width: 60,
  },
  divider: {
    height: 4,
    backgroundColor: AppColors.primary,
    borderRadius: 2,
  },
  loginCard: {
    width: '100%',
    maxWidth: 480,
    borderRadius: 24,
    backgroundColor: AppColors.surface,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.1,
    shadowRadius: 20,
    elevation: 8,
    marginBottom: 24,
  },
  loginCardContent: {
    padding: isDesktop ? 40 : 24,
  },
  welcomeSection: {
    marginBottom: 32,
  },
  loginTitle: {
    fontWeight: '700',
    color: AppColors.text,
    marginBottom: 8,
  },
  loginSubtitle: {
    color: AppColors.textLight,
    lineHeight: 22,
  },
  formContainer: {
    gap: 20,
  },
  inputWrapper: {
    marginBottom: 0,
  },
  input: {
    backgroundColor: AppColors.background,
  },
  loginButton: {
    borderRadius: 12,
    marginTop: 8,
  },
  buttonContent: {
    paddingVertical: 10,
  },
  forgotButton: {
    alignSelf: 'center',
    marginTop: 8,
  },
  infoCard: {
    width: '100%',
    maxWidth: 480,
    borderRadius: 16,
    borderColor: AppColors.border,
    backgroundColor: `${AppColors.primary}08`,
    borderWidth: 1,
    marginBottom: 32,
  },
  infoContent: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
    padding: 8,
  },
  infoIcon: {
    alignSelf: 'flex-start',
  },
  infoAvatar: {
    backgroundColor: AppColors.primary,
  },
  infoText: {
    flex: 1,
    color: AppColors.text,
    lineHeight: 20,
  },
  featuresContainer: {
    width: '100%',
    maxWidth: 480,
    marginBottom: 32,
  },
  featuresTitle: {
    fontWeight: '600',
    color: AppColors.text,
    textAlign: 'center',
    marginBottom: 20,
  },
  featuresGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    gap: 16,
  },
  featureItem: {
    width: isDesktop ? '22%' : '45%',
    alignItems: 'center',
    gap: 12,
    padding: 16,
    backgroundColor: AppColors.surface,
    borderRadius: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 2,
  },
  featureIcon: {
    marginBottom: 4,
  },
  featureText: {
    color: AppColors.text,
    textAlign: 'center',
    fontWeight: '600',
    fontSize: 12,
  },
  footer: {
    alignItems: 'center',
    gap: 4,
    paddingTop: 20,
  },
  footerText: {
    color: AppColors.textLight,
    textAlign: 'center',
  },
  footerVersion: {
    color: AppColors.textLight,
    fontSize: 11,
  },
  // Modal Styles
  modalContainer: {
    margin: 20,
    maxWidth: 480,
    alignSelf: 'center',
    width: '100%',
  },
  modalCard: {
    borderRadius: 24,
  },
  modalHeader: {
    alignItems: 'center',
    marginBottom: 24,
  },
  modalIcon: {
    backgroundColor: AppColors.primary,
    marginBottom: 16,
  },
  modalTitle: {
    fontWeight: '700',
    color: AppColors.text,
    marginBottom: 8,
    textAlign: 'center',
  },
  modalDescription: {
    color: AppColors.textLight,
    textAlign: 'center',
    lineHeight: 22,
    paddingHorizontal: 16,
  },
  modalInput: {
    marginBottom: 24,
    backgroundColor: AppColors.background,
  },
  modalActions: {
    flexDirection: 'row',
    gap: 12,
  },
  cancelButton: {
    flex: 1,
    borderColor: AppColors.border,
    borderRadius: 12,
  },
  submitButton: {
    flex: 2,
    borderRadius: 12,
  },
});