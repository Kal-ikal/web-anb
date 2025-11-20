// themes/colors.ts
export const AppColors = {
  // Primary Blues
  primary: '#1e40af',
  primaryLight: '#3b82f6',
  primaryDark: '#1e3a8a',
  primaryExtraLight: '#dbeafe',
  
  // Neutrals
  background: '#f8fafc',
  surface: '#ffffff',
  surfaceVariant: '#f1f5f9',
  
  // Text
  text: '#1e293b',
  textLight: '#64748b',
  textLighter: '#94a3b8',
  
  // Status
  success: '#16a34a',
  successLight: '#dcfce7',
  warning: '#d97706',
  warningLight: '#fef3c7',
  error: '#dc2626',
  errorLight: '#fecaca',
  info: '#0369a1',
  infoLight: '#e0f2fe',
  
  // Borders
  border: '#e2e8f0',
  borderLight: '#f1f5f9',
  
  // Shadows
  shadow: 'rgba(0, 0, 0, 0.1)',
};

export const AppGradients = {
  primary: ['#1e40af', '#3b82f6'],
  success: ['#16a34a', '#22c55e'],
  warning: ['#d97706', '#f59e0b'],
};

export const AppShadows = {
  small: {
    shadowColor: AppColors.shadow,
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.2,
    shadowRadius: 2,
    elevation: 2,
  },
  medium: {
    shadowColor: AppColors.shadow,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 4,
    elevation: 4,
  },
  large: {
    shadowColor: AppColors.shadow,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 8,
  },
};