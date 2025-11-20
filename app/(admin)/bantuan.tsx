// app/(admin)/bantuan.tsx (FIXED - Unicode characters corrected)
import React, { useState } from 'react';
import {
  View,
  StyleSheet,
  ScrollView,
  Linking,
  Alert,
} from 'react-native';
import {
  Text,
  Card,
  Button,
  Divider,
  List,
  Searchbar,
  Chip,
  IconButton,
  ActivityIndicator,
} from 'react-native-paper';
import { Stack, router } from 'expo-router';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { AppColors } from '../../theme/colors';

// Data FAQ
const FAQ_DATA = [
  {
    id: 1,
    question: "Bagaimana cara menyetujui pengajuan cuti?",
    answer: "Untuk menyetujui pengajuan cuti:\n1. Buka menu 'Persetujuan Cuti'\n2. Pilih pengajuan yang ingin ditinjau\n3. Klik tombol 'Setujui' atau 'Tolak'\n4. Berikan alasan jika diperlukan\n5. Konfirmasi tindakan Anda",
    category: 'cuti',
    popular: true
  },
  {
    id: 2,
    question: "Cara menambahkan karyawan baru?",
    answer: "Untuk menambahkan karyawan baru:\n1. Buka menu 'Manajemen Karyawan'\n2. Klik tombol 'Tambah Karyawan'\n3. Isi formulir data karyawan\n4. Upload foto profil (opsional)\n5. Simpan data",
    category: 'karyawan',
    popular: true
  },
  {
    id: 3,
    question: "Bagaimana sistem konversi cuti bekerja?",
    answer: "Sistem konversi cuti:\n• Cuti yang tidak digunakan dapat dikonversi\n• Nilai konversi berdasarkan kebijakan perusahaan\n• Proses otomatis di akhir tahun\n• Laporan tersedia di menu 'Konversi Cuti'",
    category: 'konversi',
    popular: false
  },
  {
    id: 4,
    question: "Cara membuat laporan cuti?",
    answer: "Untuk membuat laporan:\n1. Buka menu 'Sistem Laporan'\n2. Pilih periode tanggal\n3. Filter berdasarkan departemen/status\n4. Ekspor ke PDF atau CSV\n5. Download atau bagikan laporan",
    category: 'laporan',
    popular: true
  },
  {
    id: 5,
    question: "Apa yang harus dilakukan jika lupa password?",
    answer: "Jika lupa password:\n1. Klik 'Lupa Password' di halaman login\n2. Masukkan email terdaftar\n3. Periksa email untuk link reset\n4. Buat password baru\n5. Login dengan password baru",
    category: 'akun',
    popular: false
  },
  {
    id: 6,
    question: "Bagaimana melihat sisa cuti karyawan?",
    answer: "Untuk melihat sisa cuti:\n1. Buka menu 'Sisa Cuti'\n2. Pilih karyawan atau departemen\n3. Lihat ringkasan sisa cuti\n4. Export data jika diperlukan",
    category: 'cuti',
    popular: false
  },
  {
    id: 7,
    question: "Cara mengupdate data karyawan?",
    answer: "Mengupdate data karyawan:\n1. Buka 'Manajemen Karyawan'\n2. Cari karyawan yang ingin diupdate\n3. Klik edit pada data karyawan\n4. Perubahan data yang diperlukan\n5. Simpan perubahan",
    category: 'karyawan',
    popular: false
  },
  {
    id: 8,
    question: "Bagaimana notifikasi sistem bekerja?",
    answer: "Sistem notifikasi:\n• Notifikasi pengajuan cuti baru\n• Pengingat cuti yang perlu persetujuan\n• Notifikasi status pengajuan\n• Dapat diakses melalui icon bell di header",
    category: 'sistem',
    popular: false
  }
];

// Data kontak support
const SUPPORT_TEAM = [
  {
    id: 1,
    name: "Tim IT Support",
    role: "Technical Support",
    email: "it-support@company.com",
    phone: "+62-21-1234-5678",
    availability: "Senin - Jumat, 08:00 - 17:00 WIB"
  },
  {
    id: 2,
    name: "HR Department",
    role: "Kebijakan & Prosedur",
    email: "hr@company.com",
    phone: "+62-21-1234-5679",
    availability: "Senin - Jumat, 09:00 - 16:00 WIB"
  },
  {
    id: 3,
    name: "Admin System",
    role: "Akses & Permissions",
    email: "admin@company.com",
    phone: "+62-21-1234-5680",
    availability: "Setiap hari, 24/7"
  }
];

// Video tutorial links
const VIDEO_TUTORIALS = [
  {
    id: 1,
    title: "Cara Menyetujui Cuti",
    duration: "5:30",
    category: "cuti",
    icon: "chart-line"
  },
  {
    id: 2,
    title: "Manajemen Data Karyawan",
    duration: "7:15",
    category: "karyawan",
    icon: "account-group"
  },
  {
    id: 3,
    title: "Membuat Laporan",
    duration: "6:45",
    category: "laporan",
    icon: "chart-bar"
  },
  {
    id: 4,
    title: "Konversi Cuti",
    duration: "4:20",
    category: "konversi",
    icon: "cash-sync"
  }
];

export default function BantuanScreen() {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('semua');
  const [expandedFAQ, setExpandedFAQ] = useState<number | null>(null);
  const [loading, setLoading] = useState(false);

  // Filter FAQ berdasarkan pencarian dan kategori
  const filteredFAQs = FAQ_DATA.filter(faq => {
    const matchesSearch = faq.question.toLowerCase().includes(searchQuery.toLowerCase()) ||
                         faq.answer.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesCategory = selectedCategory === 'semua' || faq.category === selectedCategory;
    return matchesSearch && matchesCategory;
  });

  const categories = [
    { id: 'semua', label: 'Semua', icon: 'apps' },
    { id: 'cuti', label: 'Cuti', icon: 'calendar' },
    { id: 'karyawan', label: 'Karyawan', icon: 'account-group' },
    { id: 'laporan', label: 'Laporan', icon: 'chart-bar' },
    { id: 'konversi', label: 'Konversi', icon: 'cash-sync' },
    { id: 'akun', label: 'Akun', icon: 'account' },
    { id: 'sistem', label: 'Sistem', icon: 'cog' }
  ];

  const handleContact = async (contact: any, method: 'email' | 'phone') => {
    try {
      if (method === 'email') {
        await Linking.openURL(`mailto:${contact.email}?subject=Bantuan HR Portal&body=Halo ${contact.name},`);
      } else if (method === 'phone') {
        await Linking.openURL(`tel:${contact.phone}`);
      }
    } catch (error) {
      Alert.alert('Error', 'Tidak dapat membuka aplikasi yang diperlukan');
    }
  };

  const handleVideoTutorial = (video: any) => {
    Alert.alert(
      'Video Tutorial',
      `Video "${video.title}" akan segera tersedia.\nDurasi: ${video.duration} menit`,
      [{ text: 'Mengerti' }]
    );
  };

  const handleQuickAction = (action: string) => {
    switch (action) {
      case 'panduan':
        Alert.alert('Panduan Pengguna', 'Panduan lengkap akan dibuka di browser...');
        break;
      case 'video':
        Alert.alert('Video Tutorial', 'Koleksi video tutorial akan segera tersedia');
        break;
      case 'faq':
        setSearchQuery('');
        setSelectedCategory('semua');
        break;
      case 'support':
        // Scroll to support section
        break;
    }
  };

  return (
    <>
      <Stack.Screen 
        options={{ 
          title: 'Bantuan & Dukungan',
          headerShown: true
        }} 
      />
      
      <ScrollView style={styles.container} showsVerticalScrollIndicator={false}>
        {/* Header Section */}
        <View style={styles.header}>
          <MaterialCommunityIcons 
            name="help-circle-outline" 
            size={48} 
            color={AppColors.primary} 
          />
          <Text variant="headlineMedium" style={styles.headerTitle}>
            Bantuan & Dukungan
          </Text>
          <Text variant="bodyMedium" style={styles.headerSubtitle}>
            Temukan solusi untuk pertanyaan Anda atau hubungi tim support kami
          </Text>
        </View>

        {/* Quick Actions */}
        <Card style={styles.quickActionsCard}>
          <Card.Content>
            <Text variant="titleMedium" style={styles.sectionTitle}>
              Akses Cepat
            </Text>
            <View style={styles.quickActionsGrid}>
              <Button
                mode="contained-tonal"
                icon="book-open-outline"
                onPress={() => handleQuickAction('panduan')}
                style={styles.quickActionButton}
                contentStyle={styles.quickActionContent}
              >
                Panduan
              </Button>
              <Button
                mode="contained-tonal"
                icon="play-circle-outline"
                onPress={() => handleQuickAction('video')}
                style={styles.quickActionButton}
                contentStyle={styles.quickActionContent}
              >
                Video
              </Button>
              <Button
                mode="contained-tonal"
                icon="frequently-asked-questions"
                onPress={() => handleQuickAction('faq')}
                style={styles.quickActionButton}
                contentStyle={styles.quickActionContent}
              >
                FAQ
              </Button>
              <Button
                mode="contained-tonal"
                icon="headset"
                onPress={() => handleQuickAction('support')}
                style={styles.quickActionButton}
                contentStyle={styles.quickActionContent}
              >
                Support
              </Button>
            </View>
          </Card.Content>
        </Card>

        {/* Search Section */}
        <Card style={styles.searchCard}>
          <Card.Content>
            <Text variant="titleMedium" style={styles.sectionTitle}>
              Cari Solusi
            </Text>
            <Searchbar
              placeholder="Ketik pertanyaan Anda..."
              value={searchQuery}
              onChangeText={setSearchQuery}
              style={styles.searchBar}
              iconColor={AppColors.primary}
            />
            
            {/* Category Filter */}
            <ScrollView 
              horizontal 
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.categoryContainer}
            >
              {categories.map(category => (
                <Chip
                  key={category.id}
                  selected={selectedCategory === category.id}
                  onPress={() => setSelectedCategory(category.id)}
                  style={[
                    styles.categoryChip,
                    selectedCategory === category.id && styles.selectedCategoryChip
                  ]}
                  textStyle={[
                    styles.categoryChipText,
                    selectedCategory === category.id && styles.selectedCategoryChipText
                  ]}
                  icon={category.icon}
                  showSelectedCheck={false}
                >
                  {category.label}
                </Chip>
              ))}
            </ScrollView>
          </Card.Content>
        </Card>

        {/* FAQ Section */}
        <Card style={styles.faqCard}>
          <Card.Content>
            <View style={styles.sectionHeader}>
              <Text variant="titleMedium" style={styles.sectionTitle}>
                Pertanyaan Umum (FAQ)
              </Text>
              <Text variant="bodySmall" style={styles.resultCount}>
                {filteredFAQs.length} hasil ditemukan
              </Text>
            </View>

            {filteredFAQs.length === 0 ? (
              <View style={styles.emptyState}>
                <MaterialCommunityIcons 
                  name="magnify-close" 
                  size={48} 
                  color={AppColors.textLight} 
                />
                <Text style={styles.emptyTitle}>
                  Tidak ada hasil ditemukan
                </Text>
                <Text style={styles.emptySubtitle}>
                  Coba kata kunci lain atau lihat semua kategori
                </Text>
              </View>
            ) : (
              <View style={styles.faqList}>
                {filteredFAQs.map(faq => (
                  <Card 
                    key={faq.id} 
                    style={[
                      styles.faqItem,
                      expandedFAQ === faq.id && styles.expandedFaqItem
                    ]}
                    mode="elevated"
                  >
                    <Card.Content style={styles.faqContent}>
                      <View style={styles.faqHeader}>
                        <View style={styles.faqInfo}>
                          {faq.popular && (
                            <Chip 
                              mode="outlined" 
                              compact 
                              textStyle={{ fontSize: 10 }}
                              style={styles.popularChip}
                            >
                              Populer
                            </Chip>
                          )}
                          <Text variant="titleSmall" style={styles.faqQuestion}>
                            {faq.question}
                          </Text>
                        </View>
                        <IconButton
                          icon={expandedFAQ === faq.id ? "chevron-up" : "chevron-down"}
                          size={20}
                          onPress={() => setExpandedFAQ(expandedFAQ === faq.id ? null : faq.id)}
                        />
                      </View>
                      
                      {expandedFAQ === faq.id && (
                        <View style={styles.faqAnswer}>
                          <Divider style={styles.faqDivider} />
                          <Text variant="bodyMedium" style={styles.answerText}>
                            {faq.answer}
                          </Text>
                        </View>
                      )}
                    </Card.Content>
                  </Card>
                ))}
              </View>
            )}
          </Card.Content>
        </Card>

        {/* Video Tutorials */}
        <Card style={styles.videoCard}>
          <Card.Content>
            <Text variant="titleMedium" style={styles.sectionTitle}>
              Video Tutorial
            </Text>
            <Text variant="bodyMedium" style={styles.sectionSubtitle}>
              Pelajari fitur-fitur sistem melalui video panduan
            </Text>
            
            <ScrollView 
              horizontal 
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.videoContainer}
            >
              {VIDEO_TUTORIALS.map(video => (
                <Card 
                  key={video.id} 
                  style={styles.videoItem}
                  onPress={() => handleVideoTutorial(video)}
                >
                  <Card.Content style={styles.videoContent}>
                    <MaterialCommunityIcons 
                      name={video.icon as any}
                      size={32}
                      color={AppColors.primary}
                    />
                    <View style={styles.videoInfo}>
                      <Text variant="titleSmall" style={styles.videoTitle}>
                        {video.title}
                      </Text>
                      <Text variant="bodySmall" style={styles.videoDuration}>
                        ⏱️ {video.duration}
                      </Text>
                    </View>
                    <MaterialCommunityIcons 
                      name="play-circle-outline" 
                      size={24} 
                      color={AppColors.primary} 
                    />
                  </Card.Content>
                </Card>
              ))}
            </ScrollView>
          </Card.Content>
        </Card>

        {/* Support Team */}
        <Card style={styles.supportCard}>
          <Card.Content>
            <Text variant="titleMedium" style={styles.sectionTitle}>
              Hubungi Support
            </Text>
            <Text variant="bodyMedium" style={styles.sectionSubtitle}>
              Tim kami siap membantu Anda 24/7
            </Text>

            <View style={styles.supportList}>
              {SUPPORT_TEAM.map(contact => (
                <Card key={contact.id} style={styles.contactCard}>
                  <Card.Content>
                    <View style={styles.contactHeader}>
                      <View style={styles.contactInfo}>
                        <Text variant="titleSmall" style={styles.contactName}>
                          {contact.name}
                        </Text>
                        <Text variant="bodyMedium" style={styles.contactRole}>
                          {contact.role}
                        </Text>
                        <Text variant="bodySmall" style={styles.contactAvailability}>
                          🕒 {contact.availability}
                        </Text>
                      </View>
                    </View>
                    
                    <View style={styles.contactActions}>
                      <Button
                        mode="outlined"
                        icon="email"
                        onPress={() => handleContact(contact, 'email')}
                        style={styles.contactButton}
                        compact
                      >
                        Email
                      </Button>
                      <Button
                        mode="contained"
                        icon="phone"
                        onPress={() => handleContact(contact, 'phone')}
                        style={styles.contactButton}
                        compact
                      >
                        Telepon
                      </Button>
                    </View>
                  </Card.Content>
                </Card>
              ))}
            </View>
          </Card.Content>
        </Card>

        {/* Emergency Support */}
        <Card style={styles.emergencyCard}>
          <Card.Content>
            <View style={styles.emergencyHeader}>
              <MaterialCommunityIcons 
                name="alert-circle-outline" 
                size={32} 
                color={AppColors.error} 
              />
              <View style={styles.emergencyText}>
                <Text variant="titleMedium" style={styles.emergencyTitle}>
                  Butuh Bantuan Cepat?
                </Text>
                <Text variant="bodyMedium" style={styles.emergencySubtitle}>
                  Untuk masalah urgent, hubungi langsung tim IT Support
                </Text>
              </View>
            </View>
            <Button
              mode="contained"
              icon="phone"
              buttonColor={AppColors.error}
              onPress={() => handleContact(SUPPORT_TEAM[0], 'phone')}
              style={styles.emergencyButton}
              contentStyle={styles.emergencyButtonContent}
            >
              Hubungi Emergency Support
            </Button>
          </Card.Content>
        </Card>

        <View style={styles.bottomSpacer} />
      </ScrollView>
    </>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: AppColors.background,
  },
  header: {
    alignItems: 'center',
    padding: 24,
    backgroundColor: AppColors.surface,
  },
  headerTitle: {
    fontWeight: '700',
    color: AppColors.text,
    marginTop: 12,
    marginBottom: 8,
    textAlign: 'center',
  },
  headerSubtitle: {
    color: AppColors.textLight,
    textAlign: 'center',
    lineHeight: 20,
  },
  quickActionsCard: {
    margin: 16,
    marginTop: 8,
    borderRadius: 12,
  },
  searchCard: {
    margin: 16,
    marginTop: 0,
    borderRadius: 12,
  },
  faqCard: {
    margin: 16,
    marginTop: 0,
    borderRadius: 12,
  },
  videoCard: {
    margin: 16,
    marginTop: 0,
    borderRadius: 12,
  },
  supportCard: {
    margin: 16,
    marginTop: 0,
    borderRadius: 12,
  },
  emergencyCard: {
    margin: 16,
    marginTop: 0,
    borderRadius: 12,
    borderColor: AppColors.error,
    borderWidth: 1,
  },
  sectionTitle: {
    fontWeight: '600',
    color: AppColors.text,
    marginBottom: 8,
  },
  sectionSubtitle: {
    color: AppColors.textLight,
    marginBottom: 16,
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  resultCount: {
    color: AppColors.textLight,
  },
  quickActionsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  quickActionButton: {
    flex: 1,
    minWidth: 80,
  },
  quickActionContent: {
    height: 44,
  },
  searchBar: {
    backgroundColor: AppColors.background,
    marginBottom: 16,
  },
  categoryContainer: {
    gap: 8,
    paddingBottom: 4,
  },
  categoryChip: {
    backgroundColor: AppColors.background,
  },
  selectedCategoryChip: {
    backgroundColor: AppColors.primary,
  },
  categoryChipText: {
    color: AppColors.text,
    fontSize: 12,
    fontWeight: '500',
  },
  selectedCategoryChipText: {
    color: AppColors.surface,
  },
  faqList: {
    gap: 8,
  },
  faqItem: {
    borderRadius: 8,
  },
  expandedFaqItem: {
    backgroundColor: `${AppColors.primary}08`,
  },
  faqContent: {
    paddingVertical: 8,
  },
  faqHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
  },
  faqInfo: {
    flex: 1,
    marginRight: 8,
  },
  popularChip: {
    alignSelf: 'flex-start',
    marginBottom: 4,
  },
  faqQuestion: {
    fontWeight: '600',
    color: AppColors.text,
    lineHeight: 20,
  },
  faqAnswer: {
    marginTop: 12,
  },
  faqDivider: {
    marginBottom: 12,
  },
  answerText: {
    color: AppColors.text,
    lineHeight: 20,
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
  videoContainer: {
    gap: 12,
    paddingRight: 16,
  },
  videoItem: {
    width: 200,
    borderRadius: 8,
  },
  videoContent: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  videoInfo: {
    flex: 1,
  },
  videoTitle: {
    fontWeight: '600',
    color: AppColors.text,
    marginBottom: 4,
  },
  videoDuration: {
    color: AppColors.textLight,
    fontSize: 12,
  },
  supportList: {
    gap: 12,
  },
  contactCard: {
    borderRadius: 8,
  },
  contactHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 12,
  },
  contactInfo: {
    flex: 1,
  },
  contactName: {
    fontWeight: '600',
    color: AppColors.text,
    marginBottom: 4,
  },
  contactRole: {
    color: AppColors.textLight,
    marginBottom: 4,
  },
  contactAvailability: {
    color: AppColors.textLight,
    fontSize: 12,
  },
  contactActions: {
    flexDirection: 'row',
    gap: 8,
  },
  contactButton: {
    flex: 1,
  },
  emergencyHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginBottom: 16,
  },
  emergencyText: {
    flex: 1,
  },
  emergencyTitle: {
    fontWeight: '600',
    color: AppColors.error,
    marginBottom: 4,
  },
  emergencySubtitle: {
    color: AppColors.textLight,
    lineHeight: 18,
  },
  emergencyButton: {
    borderRadius: 8,
  },
  emergencyButtonContent: {
    height: 48,
  },
  bottomSpacer: {
    height: 20,
  },
});