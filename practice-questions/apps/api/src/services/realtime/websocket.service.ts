import { WebSocket, WebSocketServer } from 'ws';
import { Server } from 'http';
import jwt from 'jsonwebtoken';
import { config } from '../../config';

interface AuthenticatedSocket extends WebSocket {
  userId: string;
  firmId: string;
  isAlive: boolean;
}

interface WebSocketMessage {
  type: string;
  payload: any;
}

class WebSocketService {
  private wss: WebSocketServer | null = null;
  private connections: Map<string, Set<AuthenticatedSocket>> = new Map();
  private userSockets: Map<string, AuthenticatedSocket[]> = new Map();
  private heartbeatInterval: NodeJS.Timeout | null = null;

  initialize = (server: Server) => {
    this.wss = new WebSocketServer({ server, path: '/ws' });

    this.wss.on('connection', this.handleConnection);

    this.heartbeatInterval = setInterval(() => {
      this.wss?.clients.forEach((ws) => {
        const socket = ws as AuthenticatedSocket;
        if (!socket.isAlive) {
          this.removeSocket(socket);
          return socket.terminate();
        }
        socket.isAlive = false;
        socket.ping();
      });
    }, 30000);

    console.log('WebSocket server initialized');
  };

  private handleConnection = (ws: WebSocket, req: any) => {
    const socket = ws as AuthenticatedSocket;

    const url = new URL(req.url, `http://${req.headers.host}`);
    const token = url.searchParams.get('token');

    if (!token) {
      socket.close(4001, 'No token provided');
      return;
    }

    try {
      const decoded = jwt.verify(token, config.jwtSecret) as {
        sub: string;
        firmId: string;
      };

      socket.userId = decoded.sub;
      socket.firmId = decoded.firmId;
      socket.isAlive = true;

      this.addSocket(socket);

      socket.on('pong', () => {
        socket.isAlive = true;
      });

      socket.on('message', (data) => {
        this.handleMessage(socket, data.toString());
      });

      socket.on('close', () => {
        this.removeSocket(socket);
      });

      socket.on('error', (error) => {
        console.error('WebSocket error:', error);
        this.removeSocket(socket);
      });

      this.send(socket, {
        type: 'connected',
        payload: { userId: socket.userId },
      });

      this.broadcastPresence(socket.firmId);
    } catch (error) {
      socket.close(4002, 'Invalid token');
    }
  };

  private addSocket = (socket: AuthenticatedSocket) => {
    if (!this.connections.has(socket.firmId)) {
      this.connections.set(socket.firmId, new Set());
    }
    this.connections.get(socket.firmId)!.add(socket);

    if (!this.userSockets.has(socket.userId)) {
      this.userSockets.set(socket.userId, []);
    }
    this.userSockets.get(socket.userId)!.push(socket);
  };

  private removeSocket = (socket: AuthenticatedSocket) => {
    const firmSockets = this.connections.get(socket.firmId);
    if (firmSockets) {
      firmSockets.delete(socket);
      if (firmSockets.size === 0) {
        this.connections.delete(socket.firmId);
      }
    }

    const userSockets = this.userSockets.get(socket.userId);
    if (userSockets) {
      const index = userSockets.indexOf(socket);
      if (index > -1) {
        userSockets.splice(index, 1);
      }
      if (userSockets.length === 0) {
        this.userSockets.delete(socket.userId);
      }
    }

    this.broadcastPresence(socket.firmId);
  };

  private handleMessage = (socket: AuthenticatedSocket, data: string) => {
    try {
      const message = JSON.parse(data) as WebSocketMessage;

      switch (message.type) {
        case 'ping':
          this.send(socket, { type: 'pong', payload: {} });
          break;

        case 'subscribe':
          break;

        case 'unsubscribe':
          break;

        case 'presence_update':
          this.handlePresenceUpdate(socket, message.payload);
          break;

        default:
          console.log('Unknown message type:', message.type);
      }
    } catch (error) {
      console.error('Failed to parse WebSocket message:', error);
    }
  };

  private handlePresenceUpdate = (
    socket: AuthenticatedSocket,
    payload: { status: string; activeDocument?: string }
  ) => {
    this.broadcastToFirm(socket.firmId, {
      type: 'presence_update',
      payload: {
        userId: socket.userId,
        ...payload,
      },
    });
  };

  private broadcastPresence = (firmId: string) => {
    const onlineUsers = Array.from(this.userSockets.entries())
      .filter(([userId]) => {
        const sockets = this.userSockets.get(userId);
        return sockets?.some((s) => s.firmId === firmId);
      })
      .map(([userId]) => userId);

    this.broadcastToFirm(firmId, {
      type: 'presence_list',
      payload: { users: onlineUsers },
    });
  };

  private send = (socket: AuthenticatedSocket, message: WebSocketMessage) => {
    if (socket.readyState === WebSocket.OPEN) {
      socket.send(JSON.stringify(message));
    }
  };

  broadcastToFirm = (firmId: string, message: WebSocketMessage) => {
    const sockets = this.connections.get(firmId);
    if (!sockets) return;

    const data = JSON.stringify(message);
    sockets.forEach((socket) => {
      if (socket.readyState === WebSocket.OPEN) {
        socket.send(data);
      }
    });
  };

  broadcastToUser = (userId: string, message: WebSocketMessage) => {
    const sockets = this.userSockets.get(userId);
    if (!sockets) return;

    const data = JSON.stringify(message);
    sockets.forEach((socket) => {
      if (socket.readyState === WebSocket.OPEN) {
        socket.send(data);
      }
    });
  };

  notifyTaskUpdate = (firmId: string, task: any) => {
    this.broadcastToFirm(firmId, {
      type: 'task_updated',
      payload: task,
    });
  };

  notifyDocumentUpdate = (firmId: string, document: any) => {
    this.broadcastToFirm(firmId, {
      type: 'document_updated',
      payload: document,
    });
  };

  notifyInvoiceUpdate = (firmId: string, invoice: any) => {
    this.broadcastToFirm(firmId, {
      type: 'invoice_updated',
      payload: invoice,
    });
  };

  notifyNotification = (userId: string, notification: any) => {
    this.broadcastToUser(userId, {
      type: 'notification',
      payload: notification,
    });
  };

  getOnlineUsers = (firmId: string): string[] => {
    return Array.from(this.userSockets.entries())
      .filter(([userId]) => {
        const sockets = this.userSockets.get(userId);
        return sockets?.some((s) => s.firmId === firmId);
      })
      .map(([userId]) => userId);
  };

  shutdown = () => {
    if (this.heartbeatInterval) {
      clearInterval(this.heartbeatInterval);
    }
    this.wss?.clients.forEach((client) => {
      client.close(1000, 'Server shutting down');
    });
    this.wss?.close();
  };
}

export const websocketService = new WebSocketService();
