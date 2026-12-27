const env = import.meta.env;

export const STORE_CONFIG = {
  name: (env.VITE_STORE_NAME as string | undefined)?.trim() || 'AksesApp',
  defaultWhatsappNumber:
    ((env.VITE_DEFAULT_WA_NUMBER as string | undefined) || '6281234567890').replace(/\D/g, '') ||
    '6281234567890',
  adminPath: ((env.VITE_ADMIN_PATH as string | undefined) || 'kelola-katalog-x9k2')
    .trim()
    .replace(/^\/+|\/+$/g, ''),
  logoBucket: 'product-logos',
} as const;
