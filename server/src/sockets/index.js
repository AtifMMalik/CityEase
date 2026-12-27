import { Server } from 'socket.io';
import { verifyJwt } from '../utils/crypto.js';
import { User } from '../models/index.js';
import { env } from '../config/env.js';

let io = null;

export function initSockets(httpServer) {
  io = new Server(httpServer, {
    cors: {
      origin: env.clientOrigin === '*' ? true : [env.clientOrigin, 'http://localhost:5173', 'http://127.0.0.1:5173'],
      methods: ['GET', 'POST', 'PATCH'],
      credentials: true,
    },
    transports: ['websocket', 'polling'], // long-polling fallback per PRD
  });

  io.use(async (socket, next) => {
    try {
      const token = socket.handshake.auth?.token || socket.handshake.query?.token;
      if (token) {
        const decoded = verifyJwt(token);
        const user = await User.findById(decoded.sub).select('-passwordHash').lean();
        if (user && user.active) {
          socket.user = user;
        }
      }
      return next();
    } catch {
      return next(); // allow anonymous public alert listeners cleanly
    }
  });

  io.on('connection', (socket) => {
    socket.join('public');

    if (socket.user) {
      socket.join(`user:${socket.user._id}`);
      socket.join(`role:${socket.user.role}`);
      if (socket.user.departmentId) {
        socket.join(`dept:${socket.user.departmentId}`);
      }
      if (socket.user.role !== 'citizen') {
        socket.join('officials');
      }
    }

    socket.on('corridor:subscribe', (corridorId) => {
      if (corridorId && typeof corridorId === 'string') {
        socket.join(`corridor:${corridorId}`);
      }
    });

    socket.on('report:subscribe', (reportId) => {
      if (reportId && typeof reportId === 'string' && socket.user) {
        socket.join(`report:${reportId}`);
      }
    });

    socket.on('disconnect', () => {
      // cleanup automatic
    });
  });

  return io;
}

export function getIO() {
  return io;
}

export function emitToUser(userId, event, payload) {
  if (!io || !userId) return;
  io.to(`user:${String(userId)}`).emit(event, payload);
}

export function emitToDept(departmentId, event, payload) {
  if (!io || !departmentId) return;
  io.to(`dept:${String(departmentId)}`).emit(event, payload);
}

export function emitToRoles(roles, event, payload) {
  if (!io) return;
  for (const r of roles) {
    io.to(`role:${r}`).emit(event, payload);
  }
}

export function emitToCorridor(corridorId, event, payload) {
  if (!io || !corridorId) return;
  io.to(`corridor:${String(corridorId)}`).emit(event, payload);
}

export function emitPublic(event, payload) {
  if (!io) return;
  io.emit(event, payload);
}
