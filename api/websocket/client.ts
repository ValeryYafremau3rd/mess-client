import { io, Socket } from 'socket.io-client';
import { listenDeletions } from './deletion';
import { listen } from './listeners';
import { listenChannels } from './channels';
import { API_CONFIG } from '@/config/api';

export let socket: Socket;
let heartbeatInterval: ReturnType<typeof setInterval> | undefined;

/**
 * Stop heartbeat scheduling, disconnect the current socket and remove its event listeners.
 *
 * @returns No value; updates the associated state or resources.
 */
export const disconnectChatSocket = () => {
  if (heartbeatInterval) clearInterval(heartbeatInterval);
  heartbeatInterval = undefined;
  socket?.disconnect();
  socket?.removeAllListeners();
};

/**
 * Create a token-authenticated socket and install listeners before connecting. Reuse an active socket already using the same token.
 *
 * @param token - Account JWT used by the Socket.IO handshake.
 * @returns No value; updates the associated state or resources.
 */
export const initChatSocket = (token: string) => {
  const hasMatchingActiveConnection =
    socket?.auth && (socket.auth as any).token === token && socket.active;

  if (hasMatchingActiveConnection) return;
  disconnectChatSocket();
  if (!token) return;

  const connection = io(API_CONFIG.websocket, {
    auth: { token },
    path: API_CONFIG.websocketPath,
    transports: ['websocket'],
    autoConnect: false,
  });
  socket = connection;
  // Register once, before connecting: pending messages can arrive immediately.
  listenDeletions(connection);
  listen(connection);
  listenChannels(connection);
  connection.on('connect', () => {
    if (heartbeatInterval) clearInterval(heartbeatInterval);
    heartbeatInterval = setInterval(() => connection.emit('HEARTBEAT'), 30000);
  });
  connection.on('disconnect', () => {
    if (heartbeatInterval) clearInterval(heartbeatInterval);
    heartbeatInterval = undefined;
  });
  connection.connect();
};
