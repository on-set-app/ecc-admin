import { theme as antdTheme, type ThemeConfig } from 'antd';

import type { ResolvedTheme } from '@/stores/theme';

// =============================================================================
// AntD ⇄ ON-SET "Call Sheet". AntD derives hover/active shades from real
// colours, so it needs hex values, not var() references: these mirror the
// light and dark blocks of src/styles/tokens.css (refresh both together).
// Everything hand-styled in the app reads the CSS variables directly.
// =============================================================================

interface OnSetPalette {
  bg: string;
  surface: string;
  chip: string;
  border: string;
  borderControl: string;
  textPrimary: string;
  textSecondary: string;
  textTertiary: string;
  accent: string;
  accentPressed: string;
  accentContrast: string;
  accentSoft: string;
  success: string;
  successSoft: string;
  warning: string;
  warningSoft: string;
  danger: string;
  dangerContrast: string;
  dangerSoft: string;
  info: string;
  infoSoft: string;
  pressedFill: string;
  focusRing: string;
  shadowFloat: string;
  shadowSheet: string;
  scrimSheet: string;
}

export const ON_SET_PALETTE: Record<ResolvedTheme, OnSetPalette> = {
  light: {
    bg: '#F6F5F3',
    surface: '#FFFFFF',
    chip: '#EEEDEA',
    border: '#E4E2DE',
    borderControl: '#8A867F',
    textPrimary: '#121212',
    textSecondary: '#5A5650',
    textTertiary: '#66625B',
    accent: '#E8A33D',
    accentPressed: '#D18E28',
    accentContrast: '#121212',
    accentSoft: '#FBEFD9',
    success: '#12845A',
    successSoft: '#E2F5EC',
    warning: '#8A5300',
    warningSoft: '#FCF0DE',
    danger: '#C2362F',
    dangerContrast: '#FFFFFF',
    dangerSoft: '#FBE9E7',
    info: '#2357B8',
    infoSoft: '#E7EEFB',
    pressedFill: '#ECEBE7',
    focusRing: '#8A5600',
    shadowFloat: '0 4px 16px rgba(18,18,18,0.08)',
    shadowSheet: '0 12px 32px rgba(18,18,18,0.14)',
    scrimSheet: 'rgba(12,12,13,0.32)',
  },
  dark: {
    bg: '#0C0C0D',
    surface: '#18181A',
    chip: '#232326',
    border: '#2B2B2F',
    borderControl: '#7A7873',
    textPrimary: '#F2F1EE',
    textSecondary: '#A9A6A0',
    textTertiary: '#8F8C86',
    accent: '#F0B23E',
    accentPressed: '#D99C2B',
    accentContrast: '#121212',
    accentSoft: '#33270F',
    success: '#34C38A',
    successSoft: '#10302A',
    warning: '#E9B35B',
    warningSoft: '#33260F',
    danger: '#F2706A',
    dangerContrast: '#1A0605',
    dangerSoft: '#381A19',
    info: '#86B2F4',
    infoSoft: '#16243C',
    pressedFill: '#26262A',
    focusRing: '#F0B23E',
    shadowFloat: '0 4px 16px rgba(0,0,0,0.5)',
    shadowSheet: '0 12px 32px rgba(0,0,0,0.6)',
    scrimSheet: 'rgba(0,0,0,0.5)',
  },
};

/** The ink every primary (amber) control carries — never white on amber. */
const INK = '#121212';
/** Tally red is the same in both themes: unread / overdue / urgent badges only. */
const TALLY = '#E5484D';

const FONT_SANS =
  'var(--font-plex-sans), var(--font-plex-arabic), "IBM Plex Sans", "IBM Plex Sans Arabic", system-ui, -apple-system, "Segoe UI", sans-serif';
const FONT_MONO = 'var(--font-plex-mono), "IBM Plex Mono", ui-monospace, Menlo, monospace';

export function buildAntdTheme(resolved: ResolvedTheme): ThemeConfig {
  const p = ON_SET_PALETTE[resolved];
  return {
    cssVar: { key: 'ecc-admin' },
    algorithm: resolved === 'dark' ? antdTheme.darkAlgorithm : antdTheme.defaultAlgorithm,
    token: {
      colorPrimary: p.accent,
      colorTextLightSolid: INK,
      colorLink: p.textPrimary,
      colorLinkHover: p.textSecondary,
      colorLinkActive: p.textPrimary,
      colorInfo: p.info,
      colorSuccess: p.success,
      colorWarning: p.warning,
      colorError: p.danger,
      colorBgLayout: p.bg,
      colorBgContainer: p.surface,
      colorBgElevated: p.surface,
      colorBgSpotlight: p.textPrimary,
      colorBgMask: p.scrimSheet,
      colorBorder: p.border,
      colorBorderSecondary: p.border,
      colorSplit: p.border,
      colorText: p.textPrimary,
      colorTextHeading: p.textPrimary,
      colorTextSecondary: p.textSecondary,
      colorTextTertiary: p.textTertiary,
      colorTextDescription: p.textSecondary,
      colorTextPlaceholder: p.textTertiary,
      colorFillTertiary: p.chip,
      colorFillQuaternary: p.chip,
      controlItemBgHover: p.pressedFill,
      controlItemBgActive: p.chip,
      controlItemBgActiveHover: p.pressedFill,
      controlOutline: p.focusRing,
      controlOutlineWidth: 2,
      fontFamily: FONT_SANS,
      fontFamilyCode: FONT_MONO,
      fontSize: 14,
      borderRadius: 12,
      borderRadiusLG: 16,
      borderRadiusSM: 8,
      borderRadiusXS: 6,
      controlHeight: 40,
      controlHeightLG: 48,
      controlHeightSM: 32,
      // Light content is flat; only floating layers (menus, tooltips, drawer) cast shadow.
      boxShadow: p.shadowFloat,
      boxShadowSecondary: p.shadowFloat,
      boxShadowTertiary: 'none',
      motionEaseOut: 'cubic-bezier(0.16, 1, 0.3, 1)',
      motionEaseInOut: 'cubic-bezier(0.2, 0, 0, 1)',
    },
    components: {
      Layout: { bodyBg: p.bg, headerBg: p.bg, siderBg: p.surface, headerPadding: 0 },
      Button: {
        primaryColor: INK,
        primaryShadow: 'none',
        defaultShadow: 'none',
        dangerShadow: 'none',
        dangerColor: p.dangerContrast,
        fontWeight: 600,
      },
      Segmented: {
        trackBg: p.chip,
        itemSelectedBg: resolved === 'dark' ? p.bg : p.surface,
        itemSelectedColor: p.textPrimary,
        itemColor: p.textSecondary,
        itemHoverColor: p.textPrimary,
        itemHoverBg: 'transparent',
        itemActiveBg: 'transparent',
        trackPadding: 3,
      },
      Table: {
        headerBg: p.surface,
        headerColor: p.textSecondary,
        rowHoverBg: p.pressedFill,
        borderColor: p.border,
      },
      Tabs: {
        inkBarColor: p.textPrimary,
        itemSelectedColor: p.textPrimary,
        itemHoverColor: p.textPrimary,
        itemColor: p.textSecondary,
      },
      Drawer: { colorBgElevated: p.bg },
      Tooltip: { colorBgSpotlight: p.textPrimary, colorTextLightSolid: p.bg },
      Badge: { colorError: TALLY },
    },
  };
}
