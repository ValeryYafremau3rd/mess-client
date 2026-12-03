import { Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';

const SERVER_OPTIONS_KEY = 'developer:server-options';
export const SERVICE_NAMES = ['rest', 'graphql', 'websocket', 'files'] as const;
export type ServiceName = (typeof SERVICE_NAMES)[number];
export type ServerOptions = {
  address: string;
  ports: Record<ServiceName, string>;
};
export function defaultServerOptions(): ServerOptions {
  return {
    address: '',
    ports: { rest: '', graphql: '', websocket: '', files: '' },
  };
}
let serverOptions = defaultServerOptions();

export function normalizeServerAddress(value: string) {
  const address = value.trim();
  if (!address) return '';
  const url = new URL(`http://${address}`);
  if (
    url.host !== address.toLowerCase() ||
    url.port ||
    url.pathname !== '/' ||
    url.username ||
    url.password ||
    url.search ||
    url.hash
  )
    throw new Error(
      'Enter a hostname or IP address without a protocol, port or path.',
    );
  return url.hostname;
}

export function normalizeServerOptions(options: ServerOptions): ServerOptions {
  const normalized = defaultServerOptions();
  normalized.address = normalizeServerAddress(options.address);
  for (const service of SERVICE_NAMES) {
    const port = options.ports[service].trim();
    if (
      port &&
      (!/^\d+$/.test(port) || Number(port) < 1 || Number(port) > 65535)
    )
      throw new Error(`${service} port must be between 1 and 65535.`);
    normalized.ports[service] = port ? String(Number(port)) : '';
  }
  return normalized;
}

export async function loadDeveloperSettings() {
  const saved = await AsyncStorage.getItem(SERVER_OPTIONS_KEY);
  serverOptions = saved
    ? normalizeServerOptions(JSON.parse(saved))
    : defaultServerOptions();
}

export function getServerOptions(): ServerOptions {
  return { address: serverOptions.address, ports: { ...serverOptions.ports } };
}

export async function saveDeveloperSettings(options: ServerOptions) {
  const normalized = normalizeServerOptions(options);
  if (
    normalized.address ||
    SERVICE_NAMES.some((service) => normalized.ports[service])
  )
    await AsyncStorage.setItem(SERVER_OPTIONS_KEY, JSON.stringify(normalized));
  else await AsyncStorage.removeItem(SERVER_OPTIONS_KEY);
  serverOptions = normalized;
}

// Expo requires direct process.env references to inline public values into builds.
const nativeHost = process.env.EXPO_PUBLIC_NATIVE_API_HOST;
function serviceUrl(url: string | undefined) {
  if (!url || Platform.OS === 'web' || !nativeHost) return url || '';
  const parsed = new URL(url);
  if (['localhost', '127.0.0.1', '[::1]'].includes(parsed.hostname))
    parsed.hostname = nativeHost;
  return parsed.toString().replace(/\/$/, '');
}

export const DEFAULT_API_CONFIG = {
  rest: serviceUrl(process.env.EXPO_PUBLIC_REST_API_URL),
  graphql: serviceUrl(process.env.EXPO_PUBLIC_GRAPHQL_API_URL),
  websocket: serviceUrl(process.env.EXPO_PUBLIC_WEBSOCKET_API_URL),
  files: serviceUrl(process.env.EXPO_PUBLIC_FILE_API_URL),
  websocketPath: process.env.EXPO_PUBLIC_WEBSOCKET_PATH || '/socket.io/',
};

function configuredUrl(service: ServiceName) {
  const value = DEFAULT_API_CONFIG[service];
  if (!value) return value;
  const url = new URL(value);
  if (serverOptions.address) url.hostname = serverOptions.address;
  if (serverOptions.ports[service]) url.port = serverOptions.ports[service];
  return url.toString().replace(/\/$/, '');
}

export const API_CONFIG = {
  get rest() {
    return configuredUrl('rest');
  },
  get graphql() {
    return configuredUrl('graphql');
  },
  get websocket() {
    return configuredUrl('websocket');
  },
  get files() {
    return configuredUrl('files');
  },
  get websocketPath() {
    return DEFAULT_API_CONFIG.websocketPath;
  },
};
