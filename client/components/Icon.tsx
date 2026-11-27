import React from 'react';
import { Ionicons } from '@expo/vector-icons';
import { useColorScheme } from 'react-native';

export type IconName = keyof typeof Ionicons.glyphMap;

const COLOR_MAP = {
  light: {
    foreground: '#18181b',
    muted: '#737373',
    accent: '#2563eb',
    danger: '#dc2626',
    'primary-foreground': '#fafafa',
    background: '#fafafa',
    card: '#ffffff',
    border: '#e4e4e7',
  },
  dark: {
    foreground: '#fafafa',
    muted: '#a1a1aa',
    accent: '#3b82f6',
    danger: '#ef4444',
    'primary-foreground': '#fafafa',
    background: '#09090b',
    card: '#18181b',
    border: '#27272a',
  },
};

export type IconColorKey = keyof typeof COLOR_MAP.light;

interface IconProps {
  name: IconName;
  size?: number;
  color?: string;
  colorKey?: IconColorKey;
}

export function Icon({ name, size = 24, color, colorKey = 'foreground' }: IconProps) {
  const scheme = useColorScheme() ?? 'light';
  const palette = COLOR_MAP[scheme];
  const resolvedColor = color ?? palette[colorKey] ?? palette.foreground;
  return <Ionicons name={name} size={size} color={resolvedColor} />;
}
