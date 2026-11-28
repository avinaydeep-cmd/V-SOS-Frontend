import { io, Socket } from 'socket.io-client';
import { getApiBaseUrl } from './apiClient';

class BikeSosSocketClient {
  private socket: Socket | null = null;

  connect(accessToken: string): Socket {
    if (this.socket?.connected) {
      return this.socket;
    }
    this.disconnect();
    const base = getApiBaseUrl() || undefined;
    this.socket = io(base, {
      path: '/socket.io',
      auth: { token: accessToken },
      transports: ['websocket', 'polling'],
      reconnection: true,
      reconnectionAttempts: 10,
      reconnectionDelay: 1500,
    });
    return this.socket;
  }

  disconnect(): void {
    if (this.socket) {
      this.socket.disconnect();
      this.socket = null;
    }
  }

  subscribeSos(sosId: string): void {
    this.socket?.emit('sos:subscribe', sosId);
  }

  on<T = unknown>(event: string, handler: (payload: T) => void): () => void {
    if (!this.socket) return () => {};
    this.socket.on(event, handler);
    return () => {
      this.socket?.off(event, handler);
    };
  }
}

export const socketClient = new BikeSosSocketClient();
