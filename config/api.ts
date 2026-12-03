import { Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';

const SERVER_OPTIONS_KEY = 'developer:server-options';
export const SERVICE_NAMES = ['rest', 'graphql', 'websocket', 'files'] as const;
export type ServiceName = (typeof SERVICE_NAMES)[number];
export type ServerOptions = {
  address: string;
  ports: Record<ServiceName, string>;
};
/**
 * Create empty developer overrides so environment defaults remain in effect.
 *
 * @returns A fresh server-options object.
 */
export function defaultServerOptions(): ServerOptions {
  return {
    address: '',
    ports: { rest: '', graphql: '', websocket: '', files: '' },
  };
}
let serverOptions = defaultServerOptions();

/**
 * Validate a bare hostname or IP address without a protocol, port or path.
 *
 * @param value - User-entered server address.
 * @returns The normalized hostname, or an empty string for no override.
 * @throws When the address or a port is invalid.
 */
export function normalizeServerAddress(value: string) {
  const address = value.trim();
  if (!address) return '';
  const url = new URL(`http://${address}`);
  const hasInvalidServerAddress =
    url.host !== address.toLowerCase() ||
    url.port ||
    url.pathname !== '/' ||
    url.username ||
    url.password ||
    url.search ||
    url.hash;

  if (hasInvalidServerAddress)
    throw new Error(
      'Enter a hostname or IP address without a protocol, port or path.',
    );
  return url.hostname;
}

/**
 * Validate and normalize the host and service-port overrides.
 *
 * @param options - User-entered host and per-service ports.
 * @returns A normalized copy of the options.
 * @throws When the address or a port is invalid.
 */
export function normalizeServerOptions(options: ServerOptions): ServerOptions {
  const normalized = defaultServerOptions();
  normalized.address = normalizeServerAddress(options.address);
  for (const service of SERVICE_NAMES) {
    const port = options.ports[service].trim();
    const hasInvalidServicePort =
      port && (!/^\d+$/.test(port) || Number(port) < 1 || Number(port) > 65535);

    if (hasInvalidServicePort)
      throw new Error(`${service} port must be between 1 and 65535.`);
    normalized.ports[service] = port ? String(Number(port)) : '';
  }
  return normalized;
}

/**
 * Load persisted developer endpoint overrides into the in-memory configuration.
 *
 * @returns A promise that resolves after the operation completes.
 */
export async function loadDeveloperSettings() {
  const saved = await AsyncStorage.getItem(SERVER_OPTIONS_KEY);
  serverOptions = saved
    ? normalizeServerOptions(JSON.parse(saved))
    : defaultServerOptions();
}

/**
 * Read a defensive copy of the current developer endpoint overrides.
 *
 * @returns Current host and per-service port overrides.
 */
export function getServerOptions(): ServerOptions {
  return { address: serverOptions.address, ports: { ...serverOptions.ports } };
}

/**
 * Validate and persist developer overrides, removing storage when all overrides are empty.
 *
 * @param options - Host and per-service ports to apply.
 * @returns A promise that resolves after the operation completes.
 */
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
/**
 * Substitute the native development host for loopback URLs while preserving browser and remote endpoints.
 *
 * @param url - Environment-provided endpoint URL.
 * @returns The platform-adjusted endpoint URL, or an empty string.
 */
function serviceUrl(url: string | undefined) {
  const shouldKeepOriginalUrl = !url || Platform.OS === 'web' || !nativeHost;

  if (shouldKeepOriginalUrl) return url || '';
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

/**
 * Apply the current developer host and port overrides to a service endpoint.
 *
 * @param service - Service whose endpoint should be resolved.
 * @returns The effective URL for the requested service.
 */
function configuredUrl(service: ServiceName) {
  const value = DEFAULT_API_CONFIG[service];
  if (!value) return value;
  const url = new URL(value);
  if (serverOptions.address) url.hostname = serverOptions.address;
  if (serverOptions.ports[service]) url.port = serverOptions.ports[service];
  return url.toString().replace(/\/$/, '');
}

export const API_CONFIG = {
  /**
   * Resolve the current rest endpoint from environment defaults and applicable developer overrides.
   *
   * @returns The current configured URL or path.
   */
  get rest() {
    return configuredUrl('rest');
  },
  /**
   * Resolve the current graphql endpoint from environment defaults and applicable developer overrides.
   *
   * @returns The current configured URL or path.
   */
  get graphql() {
    return configuredUrl('graphql');
  },
  /**
   * Resolve the current websocket endpoint from environment defaults and applicable developer overrides.
   *
   * @returns The current configured URL or path.
   */
  get websocket() {
    return configuredUrl('websocket');
  },
  /**
   * Resolve the current files endpoint from environment defaults and applicable developer overrides.
   *
   * @returns The current configured URL or path.
   */
  get files() {
    return configuredUrl('files');
  },
  /**
   * Resolve the current Socket.IO path from environment defaults and applicable developer overrides.
   *
   * @returns The current configured URL or path.
   */
  get websocketPath() {
    return DEFAULT_API_CONFIG.websocketPath;
  },
};
