export type Mode = 'dark' | 'light'

export type ThemePalette = {
    mode: Mode
    bg: string
    btnColor: string
    card: string
    surface: string
    border: string
    accent: string
    accentDark: string
    accentSoft: string
    success: string
    successBg: string
    danger: string
    dangerBg: string
    textPrimary: string
    textMuted: string
    textDim: string
    overlay: string
    chipBg: string
    gradientScreen: [string, string]
    gradientCard: [string, string]
    gradientHero: [string, string]
    gradientAccent: [string, string]
    gradientModal: [string, string]
    headerBg: string
    inputBg: string
    histBg: string
    shadow: string
    home: {
        background: string[]
        border: string[]
        iconBg: string[]
        iconColor: string[]
        record: {
            cardBg: string
            cardBorder: string
            cardGlow: string
            sequence: string
            volume: string
        }
        chart: {
            latest: [string, string]
            palette: [string, string][]
        }
        danger: string
        buttonText: string
    }
}

export const dark: ThemePalette = {
    mode: 'dark',
    bg: '#0E1014',
    card: '#161920',
    btnColor: '#FFFFFF',
    surface: '#1E222B',
    border: '#272C37',
    accent: '#F97316',
    accentDark: '#EA580C',
    accentSoft: 'rgba(249, 115, 22, 0.14)',
    success: '#22C55E',
    successBg: 'rgba(34, 197, 94, 0.16)',
    danger: '#EF4444',
    dangerBg: 'rgba(239, 68, 68, 0.14)',
    textPrimary: '#F8FAFC',
    textMuted: '#94A3B8',
    textDim: '#64748B',
    overlay: 'rgba(0, 0, 0, 0.72)',
    chipBg: 'rgba(249, 115, 22, 0.14)',
    gradientScreen: ['#0E1014', '#0E1014'],
    gradientCard: ['#161920', '#161920'],
    gradientHero: ['#161920', '#161920'],
    gradientAccent: ['#F97316', '#EA580C'],
    gradientModal: ['#161920', '#161920'],
    headerBg: '#12151B',
    inputBg: '#1E222B',
    histBg: '#161920',
    shadow: '#000000',
    home: {
        background: ['#161920', '#161920', '#161920'],
        border: ['#272C37', '#272C37', '#272C37'],
        iconBg: [
            'rgba(249, 115, 22, 0.14)',
            'rgba(249, 115, 22, 0.14)',
            'rgba(249, 115, 22, 0.14)',
        ],
        iconColor: ['#F97316', '#F97316', '#F97316'],
        record: {
            cardBg: 'rgba(249, 115, 22, 0.1)',
            cardBorder: 'rgba(249, 115, 22, 0.25)',
            cardGlow: 'rgba(249, 115, 22, 0.08)',
            sequence: '#F8FAFC',
            volume: '#F97316',
        },
        chart: {
            latest: ['#F97316', '#FB923C'],
            palette: [
                ['#F97316', '#EA580C'],
                ['#22C55E', '#16A34A'],
                ['#94A3B8', '#64748B'],
            ],
        },
        danger: '#EF4444',
        buttonText: '#FFFFFF',
    },
}

export const light: ThemePalette = {
    mode: 'light',
    bg: '#F7F8FA',
    card: '#FFFFFF',
    btnColor: '#FFFFFF',
    surface: '#EFF1F5',
    border: '#E5E7EB',
    accent: '#F06B2A',
    accentDark: '#D9581B',
    accentSoft: '#FFF2EB',
    success: '#22C55E',
    successBg: '#DCFCE7',
    danger: '#EF4444',
    dangerBg: '#FEE2E2',
    textPrimary: '#111827',
    textMuted: '#6B7280',
    textDim: '#9CA3AF',
    overlay: 'rgba(15, 23, 42, 0.42)',
    chipBg: '#FFF2EB',
    gradientScreen: ['#F7F8FA', '#F7F8FA'],
    gradientCard: ['#FFFFFF', '#FFFFFF'],
    gradientHero: ['#FFFFFF', '#FFFFFF'],
    gradientAccent: ['#F06B2A', '#E35D1C'],
    gradientModal: ['#FFFFFF', '#FFFFFF'],
    headerBg: '#FFFFFF',
    inputBg: '#F3F4F6',
    histBg: '#FFFFFF',
    shadow: '#000000',
    home: {
        background: ['#FFFFFF', '#FFFFFF', '#FFFFFF'],
        border: ['#E5E7EB', '#E5E7EB', '#E5E7EB'],
        iconBg: ['#FFF2EB', '#FFF2EB', '#FFF2EB'],
        iconColor: ['#F06B2A', '#F06B2A', '#F06B2A'],
        record: {
            cardBg: '#FFF7F2',
            cardBorder: '#FED7AA',
            cardGlow: '#FFF2EB',
            sequence: '#111827',
            volume: '#EA580C',
        },
        chart: {
            latest: ['#F06B2A', '#FB923C'],
            palette: [
                ['#F06B2A', '#D9581B'],
                ['#22C55E', '#16A34A'],
                ['#6B7280', '#4B5563'],
            ],
        },
        danger: '#EF4444',
        buttonText: '#FFFFFF',
    },
}
