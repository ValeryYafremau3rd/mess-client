import { io, Socket } from 'socket.io-client';
import { listen } from './listeners';
import { listenChannels } from './channels';
import { API_CONFIG } from '@/config/api';

export let socket: Socket;
let heartbeatInterval: ReturnType<typeof setInterval> | undefined;

export const disconnectChatSocket = () => {
  if (heartbeatInterval) clearInterval(heartbeatInterval);
  heartbeatInterval = undefined;
  socket?.disconnect();
  socket?.removeAllListeners();
};

export const initChatSocket = (token: string) => {
  if (socket?.auth && (socket.auth as any).token === token && socket.active)
    return;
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
