import type { UserProfile, StageConfig, ChannelItem, StageId } from '@/types/soulmar';

export const OFFICIAL_PROFILES: UserProfile[] = [
  {
    id: 'rich-moshe',
    name: 'Rich Moshé',
    email: 'designwebrich@gmail.com',
    roleTitle: 'Administrador',
    systemRole: 'admin',
    avatarUrl: '/assets/avatar-rich-moshe.png',
  },
  {
    id: 'mariana-caicedo',
    name: 'Dra. Mariana Caicedo',
    email: 'soulmar.org@gmail.com',
    roleTitle: 'Doctora',
    systemRole: 'doctor',
    avatarUrl: '/assets/avatar-dra-mariana.jpg',
  },
];

export const STAGES: Record<StageId, StageConfig> = {
  planificacion: {
    id: 'planificacion',
    name: 'Planificación',
    color: '#067EFC', // Azul Eléctrico
    badgeBg: '#E6F2FF',
    textColor: '#0058B8',
    iconColor: '#FFFFFF', // Icono blanco
    iconName: 'Lightbulb',
    progressPercent: 25,
  },
  produccion: {
    id: 'produccion',
    name: 'Producción',
    color: '#FFC876', // Ámbar
    badgeBg: '#FEF6E9',
    textColor: '#7C2D12',
    iconColor: '#131314', // Icono negro
    iconName: 'PenTool',
    progressPercent: 50,
  },
  revision: {
    id: 'revision',
    name: 'Revisión',
    color: '#C1FF38', // Lima
    badgeBg: '#F4FEE4',
    textColor: '#3D5900',
    iconColor: '#131314', // Icono negro
    iconName: 'CheckSquare',
    progressPercent: 70,
  },
  aprobada: {
    id: 'aprobada',
    name: 'Aprobada',
    color: '#8DA9C4', // Azul Soulmar
    badgeBg: '#EEF4F9',
    textColor: '#2B4A6F',
    iconColor: '#FFFFFF', // Icono blanco
    iconName: 'CheckCircle2',
    progressPercent: 90,
  },
  publicada: {
    id: 'publicada',
    name: 'Publicada',
    color: '#A78BF7', // Lavanda
    badgeBg: '#F3EEFD',
    textColor: '#4C1D95',
    iconColor: '#FFFFFF', // Icono blanco
    iconName: 'Send',
    progressPercent: 100,
  },
};

export const INITIAL_CHANNELS: ChannelItem[] = [
  { id: 'instagram', name: 'Instagram', icon: 'Instagram', color: '#E4405F' },
  { id: 'tiktok', name: 'TikTok', icon: 'Video', color: '#000000' },
  { id: 'youtube', name: 'YouTube', icon: 'Youtube', color: '#FF0000' },
  { id: 'linkedin', name: 'LinkedIn', icon: 'Linkedin', color: '#0A66C2' },
  { id: 'facebook', name: 'Facebook', icon: 'Facebook', color: '#1877F2' },
  { id: 'web', name: 'Web', icon: 'Globe', color: '#8DA9C3' },
];

export const CONTENT_FORMATS = [
  'Reel',
  'Short',
  'Carrusel',
  'Historia',
  'Artículo',
  'Banner',
  'Post',
];

export const INTERVENTION_CATEGORIES = [
  'Web',
  'Redes',
  'Diseño',
  'Corporativo',
  'Contenido',
];
