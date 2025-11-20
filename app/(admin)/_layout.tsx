// app/(admin)/_layout.tsx (FIXED - Modern Layout with Better UX)
import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  StyleSheet,
  useWindowDimensions,
  ScrollView,
  TouchableOpacity,
  Alert,
} from 'react-native';
import {
  Text,
  Searchbar,
  IconButton,
  Menu,
  Button,
  Avatar,
  Divider,
  Provider as PaperProvider,
  List,
  ActivityIndicator,
} from 'react-native-paper';
import { Stack, router, usePathname } from 'expo-router';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../../contexts/AuthContext';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { MaterialCommunityIcons } from '@expo/vector-icons';

// Import tema yang sudah diperbaiki
import { AppTheme } from '../../theme/AppTheme';
import { AppColors } from '../../theme/colors';

const HISTORY_STORAGE_KEY = '@search_history';

// ===== HEADER YANG DIPERBAIKI =====
const AppHeader = ({ onToggleSidebar }: { onToggleSidebar?: () => void }) => {
  const { session } = useAuth();
  const userId = session?.user?.id;

  const [userMenuVisible, setUserMenuVisible] = useState(false);
  const [notifMenuVisible, setNotifMenuVisible] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<any[]>([]);
  const [loadingSearch, setLoadingSearch] = useState(false);
  const [notifications, setNotifications] = useState<any[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  
  const [isSearchFocused, setIsSearchFocused] = useState(false);
  const [searchHistory, setSearchHistory] = useState<string[]>([]);

  const fetchNotifications = useCallback(async () => {
    if (!userId) return;
    try {
      const { data, error } = await supabase
        .from('notifications')
        .select('*')
        .eq('user_id', userId)
        .order('created_at', { ascending: false })
        .limit(10);
      
      if (!error && data) {
        setNotifications(data);
        setUnreadCount(data.filter((n) => !n.is_read).length);
      }
    } catch (error) {
      console.error('Error fetching notifications:', error);
    }
  }, [userId]);

  useEffect(() => {
    fetchNotifications();
    
    // Real-time subscription dengan error handling
    try {
      const channel = supabase
        .channel(`notifications:${userId}`)
        .on(
          'postgres_changes',
          { 
            event: 'INSERT', 
            schema: 'public', 
            table: 'notifications', 
            filter: `user_id=eq.${userId}` 
          },
          () => {
            fetchNotifications();
          }
        )
        .subscribe();

      return () => {
        supabase.removeChannel(channel);
      };
    } catch (error) {
      console.error('Error setting up real-time subscription:', error);
    }
  }, [fetchNotifications, userId]);

  const loadSearchHistory = async () => {
    try {
      const historyJson = await AsyncStorage.getItem(HISTORY_STORAGE_KEY);
      if (historyJson) {
        setSearchHistory(JSON.parse(historyJson));
      }
    } catch (e) {
      console.error('Gagal memuat riwayat pencarian.', e);
    }
  };

  const saveToHistory = async (query: string) => {
    try {
      const filteredHistory = searchHistory.filter(
        (item) => item.toLowerCase() !== query.toLowerCase()
      );
      const newHistory = [query, ...filteredHistory].slice(0, 8);
      setSearchHistory(newHistory);
      await AsyncStorage.setItem(HISTORY_STORAGE_KEY, JSON.stringify(newHistory));
    } catch (e) {
      console.error('Gagal menyimpan riwayat pencarian.', e);
    }
  };

  const handleSearch = async (queryToSearch: string) => {
    const trimmedQuery = queryToSearch.trim();
    if (!trimmedQuery) return;

    setLoadingSearch(true);
    setSearchResults([]);
    setIsSearchFocused(false);

    try {
      const { data, error } = await supabase
        .from('employees')
        .select('id, full_name, department, position, avatar_url')
        .ilike('full_name', `%${trimmedQuery}%`);

      if (error) {
        console.error(error);
        Alert.alert('Error', 'Gagal mencari data karyawan.');
        setSearchResults([]);
      } else {
        setSearchResults(data || []);
        if (data && data.length > 0) {
          await saveToHistory(trimmedQuery);
        }
      }
    } catch (err) {
      Alert.alert('Error', 'Terjadi kesalahan saat mencari data.');
    } finally {
      setLoadingSearch(false);
    }
  };

  const handleResultPress = (employee: any) => {
    router.push(`/(admin)/karyawan/${employee.id}`);
    setSearchQuery('');
    setSearchResults([]);
  };

  const markAllAsRead = async () => {
    try {
      await supabase
        .from('notifications')
        .update({ is_read: true })
        .eq('user_id', userId);
      fetchNotifications();
      setNotifMenuVisible(false);
    } catch (error) {
      console.error('Error marking notifications as read:', error);
    }
  };

  const handleLogout = async () => {
    setUserMenuVisible(false);
    try {
      await supabase.auth.signOut();
      router.replace('/login');
    } catch (error) {
      console.error('Error during logout:', error);
    }
  };

  return (
    <View style={styles.header}>
      {onToggleSidebar && (
        <IconButton
          icon="menu"
          size={28}
          onPress={onToggleSidebar}
          iconColor={AppColors.primary}
          style={{ marginRight: 8 }}
        />
      )}

      {/* Search Bar */}
      <View style={{ flex: 1, position: 'relative' }}>
        <Searchbar
          placeholder="Cari karyawan..."
          style={styles.searchbar}
          value={searchQuery}
          onChangeText={(query) => {
            setSearchQuery(query);
            if (query.trim() === '') {
              setSearchResults([]);
            }
          }}
          onSubmitEditing={() => handleSearch(searchQuery)}
          onClearIconPress={() => {
            setSearchQuery('');
            setSearchResults([]);
          }}
          onFocus={() => {
            loadSearchHistory();
            setIsSearchFocused(true);
          }}
          onBlur={() => {
            setTimeout(() => {
              setIsSearchFocused(false);
            }, 200);
          }}
          inputStyle={{ fontSize: 14 }}
          elevation={1}
        />
        
        {loadingSearch && (
          <ActivityIndicator
            style={{ position: 'absolute', top: 10, right: 10 }}
            color={AppColors.primary}
            size="small"
          />
        )}

        {/* Search Results Dropdown */}
        {(searchResults.length > 0 || (isSearchFocused && searchQuery.trim() === '' && searchHistory.length > 0)) && (
          <View style={styles.searchDropdown}>
            {searchResults.length > 0 ? (
              <>
                {searchResults.map((item) => (
                  <List.Item
                    key={item.id}
                    title={item.full_name}
                    description={`${item.department || '-'} • ${item.position || '-'}`}
                    onPress={() => handleResultPress(item)}
                    style={styles.searchResultItem}
                    titleStyle={styles.searchResultTitle}
                    descriptionStyle={styles.searchResultDescription}
                    left={props => (
                      <Avatar.Image 
                        size={40} 
                        source={{ uri: item.avatar_url || `https://i.pravatar.cc/150?u=${item.id}` }} 
                        style={styles.avatar}
                      />
                    )}
                  />
                ))}
              </>
            ) : (
              <>
                <Text style={styles.historyTitle}>Riwayat Pencarian</Text>
                {searchHistory.map((item, index) => (
                  <List.Item
                    key={index}
                    title={item}
                    style={styles.searchResultItem}
                    titleStyle={styles.searchResultTitle}
                    left={(props) => (
                      <List.Icon {...props} icon="history" color={AppColors.primary} />
                    )}
                    onPress={() => {
                      setSearchQuery(item);
                      handleSearch(item);
                    }}
                  />
                ))}
              </>
            )}
          </View>
        )}
      </View>

      {/* Header Actions */}
      <View style={styles.headerActions}>
        {/* Notifications */}
        <Menu
          visible={notifMenuVisible}
          onDismiss={() => setNotifMenuVisible(false)}
          anchor={
            <View style={styles.notifContainer}>
              <IconButton
                icon="bell-outline" 
                size={24} 
                iconColor={AppColors.primary}
                onPress={() => setNotifMenuVisible(true)}
              />
              {unreadCount > 0 && (
                <View style={[
                  styles.badge,
                  unreadCount > 9 && styles.badgeLarge
                ]}>
                  <Text style={styles.badgeText}>
                    {unreadCount > 99 ? '99+' : unreadCount}
                  </Text>
                </View>
              )}
            </View>
          }
          contentStyle={styles.menuContent}
        >
          <View style={styles.notifHeader}>
            <Text variant="titleMedium" style={{ fontWeight: '600' }}>Notifikasi</Text>
            {notifications.length > 0 && (
              <Button 
                mode="text" 
                onPress={markAllAsRead}
                textColor={AppColors.primary}
              >
                Tandai Baca
              </Button>
            )}
          </View>
          <Divider />
          {notifications.length === 0 ? (
            <View style={styles.emptyNotif}>
              <Text variant="bodyMedium" style={{ color: AppColors.textLight }}>
                Tidak ada notifikasi
              </Text>
            </View>
          ) : (
            <ScrollView style={{ maxHeight: 300 }}>
              {notifications.map((n) => (
                <List.Item
                  key={n.id}
                  title={n.message}
                  description={new Date(n.created_at).toLocaleDateString('id-ID', {
                    day: 'numeric',
                    month: 'short',
                    year: 'numeric'
                  })}
                  style={[
                    styles.notifItem,
                    !n.is_read && styles.unreadNotif
                  ]}
                  onPress={async () => {
                    try {
                      if (!n.is_read) {
                        await supabase
                          .from('notifications')
                          .update({ is_read: true })
                          .eq('id', n.id);
                        fetchNotifications();
                      }
                      if (n.link_to) router.push(n.link_to);
                      setNotifMenuVisible(false);
                    } catch (error) {
                      console.error('Error handling notification click:', error);
                    }
                  }}
                  left={props => (
                    <List.Icon 
                      {...props} 
                      icon={n.is_read ? "email-open" : "email"} 
                      color={n.is_read ? AppColors.textLight : AppColors.primary}
                    />
                  )}
                />
              ))}
            </ScrollView>
          )}
        </Menu>

        {/* User Menu */}
        <Menu
          visible={userMenuVisible}
          onDismiss={() => setUserMenuVisible(false)}
          anchor={
            <Button
              onPress={() => setUserMenuVisible(true)}
              icon="account-circle"
              textColor={AppColors.primary}
              contentStyle={{ flexDirection: 'row-reverse' }}
              mode="text"
              style={styles.userButton}
            >
              {session?.user?.email?.split('@')[0] || 'Admin'}
            </Button>
          }
          contentStyle={styles.menuContent}
        >
          <List.Item
            title="Profil Saya"
            description={session?.user?.email}
            left={props => <List.Icon {...props} icon="account" color={AppColors.primary} />}
            style={styles.userInfoItem}
          />
          <Divider />
          <List.Item
            title="Pengaturan Akun"
            left={props => <List.Icon {...props} icon="cog" color={AppColors.text} />}
            onPress={() => {
              setUserMenuVisible(false);
              router.push('/(admin)/account');
            }}
          />
          <List.Item
            title="Bantuan & Dukungan"
            left={props => <List.Icon {...props} icon="help-circle" color={AppColors.text} />}
            onPress={() => {
              setUserMenuVisible(false);
              router.push('/(admin)/bantuan');
            }}
          />
          <Divider />
          <List.Item
            title="Keluar"
            titleStyle={{ color: AppColors.error }}
            left={props => <List.Icon {...props} icon="logout" color={AppColors.error} />}
            onPress={handleLogout}
          />
        </Menu>
      </View>
    </View>
  );
};

// ===== SIDEBAR YANG DIPERBAIKI =====
const Sidebar = ({ onNavigate }: { onNavigate?: () => void }) => {
  const pathname = usePathname();

  const menuItems = [
    { key: '/(admin)/', title: 'Dashboard', icon: 'view-dashboard-outline' },
    { key: '/(admin)/cuti', title: 'Persetujuan Cuti', icon: 'calendar-check-outline' },
    { key: '/(admin)/konversi-advanced', title: 'Konversi Cuti', icon: 'cash-sync' },
    { key: '/(admin)/karyawan', title: 'Manajemen Karyawan', icon: 'account-group-outline' },
    { key: '/(admin)/laporan', title: 'Sistem Laporan', icon: 'chart-bar' },
    { key: '/(admin)/sisa-cuti', title: 'Sisa Cuti', icon: 'calendar-account' },
    { key: '/(admin)/bantuan', title: 'Bantuan & Dukungan', icon: 'help-circle-outline' },
  ];

  return (
    <View style={styles.sidebar}>
      {/* Sidebar Header */}
      <View style={styles.sidebarHeader}>
        <View style={styles.logoContainer}>
          <Avatar.Icon 
            size={48} 
            icon="shield-account" 
            color="#fff" 
            style={{ backgroundColor: AppColors.primary }}
          />
          <View style={styles.logoText}>
            <Text variant="titleLarge" style={styles.sidebarTitle}>HR Portal</Text>
            <Text variant="bodySmall" style={styles.sidebarSubtitle}>Administrator</Text>
          </View>
        </View>
      </View>
      
      <Divider />
      
      {/* Navigation Menu */}
      <ScrollView style={styles.sidebarContent}>
        {menuItems.map((item) => {
          const isActive = pathname === item.key;
          return (
            <List.Item
              key={item.key}
              title={item.title}
              left={(props) => (
                <List.Icon
                  {...props}
                  icon={item.icon}
                  color={isActive ? AppColors.primary : AppColors.textLight}
                />
              )}
              onPress={() => {
                router.push(item.key as any);
                if (onNavigate) onNavigate();
              }}
              style={[
                styles.sidebarItem,
                isActive && styles.activeSidebarItem
              ]}
              titleStyle={[
                styles.sidebarItemText,
                isActive && styles.activeSidebarItemText
              ]}
              right={props => 
                isActive ? (
                  <List.Icon {...props} icon="chevron-right" color={AppColors.primary} />
                ) : null
              }
            />
          );
        })}
      </ScrollView>
      
      {/* Sidebar Footer */}
      <View style={styles.sidebarFooter}>
        <Divider />
        <List.Item
          title="Pengaturan Akun"
          left={props => <List.Icon {...props} icon="cog" color={AppColors.textLight} />}
          onPress={() => {
            router.push('/(admin)/account');
            if (onNavigate) onNavigate();
          }}
          style={styles.sidebarItem}
          titleStyle={styles.sidebarItemText}
        />
      </View>
    </View>
  );
};

// ===== LAYOUT UTAMA YANG DIPERBAIKI =====
export default function AdminLayout() {
  const { width } = useWindowDimensions();
  const isDesktop = width >= 768;
  const [sidebarVisible, setSidebarVisible] = useState(false);

  return (
    <PaperProvider theme={AppTheme}>
      <View style={styles.container}>
        {isDesktop ? (
          <Sidebar />
        ) : (
          sidebarVisible && (
            <TouchableOpacity 
              style={styles.overlay} 
              activeOpacity={1} 
              onPress={() => setSidebarVisible(false)}
            >
              <View 
                style={styles.sidebarFloating} 
                onStartShouldSetResponder={() => true}
              >
                <Sidebar onNavigate={() => setSidebarVisible(false)} />
              </View>
            </TouchableOpacity>
          )
        )}

        <View style={styles.mainContent}>
          <Stack
            screenOptions={{
              header: (props) => (
                <AppHeader
                  {...props}
                  onToggleSidebar={
                    !isDesktop ? () => setSidebarVisible(true) : undefined
                  }
                />
              ),
              animation: 'none',
            }}
          >
            <Stack.Screen name="index" options={{ headerShown: true }} />
            <Stack.Screen name="cuti" options={{ headerShown: true }} />
            <Stack.Screen name="karyawan" options={{ headerShown: true }} />
            <Stack.Screen name="laporan" options={{ headerShown: true }} />
            <Stack.Screen name="konversi" options={{ headerShown: true }} />
            <Stack.Screen name="sisa-cuti" options={{ headerShown: true }} />
            <Stack.Screen name="account" options={{ headerShown: true }} />
            <Stack.Screen name="bantuan" options={{ headerShown: true }} />
          </Stack>
        </View>
      </View>
    </PaperProvider>
  );
}

// ===== STYLES =====
const styles = StyleSheet.create({
  container: { 
    flex: 1, 
    flexDirection: 'row',
    backgroundColor: AppColors.background 
  },
  mainContent: { 
    flex: 1, 
    backgroundColor: AppColors.background 
  },
  header: {
    height: 70,
    paddingHorizontal: 16,
    backgroundColor: AppColors.surface,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderBottomWidth: 1,
    borderBottomColor: AppColors.border,
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 3,
  },
  searchbar: {
    flex: 1,
    maxWidth: 480,
    height: 42,
    backgroundColor: AppColors.background,
    borderRadius: 8,
  },
  searchDropdown: {
    position: 'absolute',
    top: 50,
    left: 0,
    right: 0,
    backgroundColor: AppColors.surface,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: AppColors.border,
    zIndex: 1000,
    elevation: 8,
    maxHeight: 350,
  },
  searchResultItem: {
    borderBottomWidth: 1,
    borderBottomColor: AppColors.border,
  },
  searchResultTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: AppColors.text,
  },
  searchResultDescription: {
    fontSize: 12,
    color: AppColors.textLight
  },
  historyTitle: {
    fontSize: 12,
    fontWeight: '600',
    color: AppColors.textLight,
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 8,
  },
  avatar: {
    marginRight: 8,
  },
  headerActions: { 
    flexDirection: 'row', 
    alignItems: 'center',
    gap: 4,
  },
  notifContainer: {
    position: 'relative',
  },
  badge: {
    position: 'absolute',
    top: 6,
    right: 6,
    minWidth: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: AppColors.error,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1.5,
    borderColor: AppColors.surface,
  },
  badgeLarge: {
    minWidth: 22,
    height: 22,
    borderRadius: 11,
    top: 4,
    right: 4,
  },
  badgeText: {
    color: '#FFFFFF',
    fontSize: 10,
    fontWeight: 'bold',
    textAlign: 'center',
    lineHeight: 14,
  },
  userButton: {
    marginLeft: 8,
  },
  menuContent: {
    backgroundColor: AppColors.surface,
    borderRadius: 8,
    elevation: 8,
    minWidth: 280,
  },
  notifHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  emptyNotif: {
    padding: 20,
    alignItems: 'center',
  },
  notifItem: {
    paddingVertical: 8,
    paddingHorizontal: 4,
  },
  unreadNotif: {
    backgroundColor: `${AppColors.primary}08`,
  },
  userInfoItem: {
    backgroundColor: `${AppColors.primary}08`,
    margin: 8,
    borderRadius: 8,
  },
  sidebar: { 
    width: 280, 
    backgroundColor: AppColors.surface,
    borderRightWidth: 1, 
    borderRightColor: AppColors.border,
    elevation: 4,
    shadowColor: '#000',
    shadowOffset: { width: 2, height: 0 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
  },
  sidebarHeader: {
    paddingVertical: 24,
    paddingHorizontal: 20,
  },
  logoContainer: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  logoText: {
    marginLeft: 12,
  },
  sidebarTitle: { 
    fontWeight: '700', 
    color: AppColors.primary,
    fontSize: 18,
  },
  sidebarSubtitle: { 
    color: AppColors.textLight,
    marginTop: 2,
  },
  sidebarContent: {
    flex: 1,
    paddingVertical: 8,
  },
  sidebarItem: {
    marginHorizontal: 8,
    marginVertical: 2,
    borderRadius: 8,
  },
  activeSidebarItem: {
    backgroundColor: `${AppColors.primary}12`,
  },
  sidebarItemText: {
    fontSize: 14,
    color: AppColors.text,
    fontWeight: '500',
  },
  activeSidebarItemText: {
    color: AppColors.primary,
    fontWeight: '600',
  },
  sidebarFooter: {
    paddingBottom: 8,
  },
  overlay: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: 'rgba(0,0,0,0.5)',
    zIndex: 1000,
  },
  sidebarFloating: {
    width: 280,
    height: '100%',
    backgroundColor: AppColors.surface,
  },
});