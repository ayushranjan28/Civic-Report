import { Server } from 'socket.io';
import type { Server as HTTPServer } from 'http';
import jwt from 'jsonwebtoken';

let io: Server;

export const initSocket = (server: HTTPServer) => {
  io = new Server(server, { cors: { origin: '*' } });

  // Authentication Middleware
  io.use((socket, next) => {
    const token = socket.handshake.auth?.token;
    if (!token) {
      return next(new Error('Authentication error: Token missing'));
    }

    try {
      const secret = process.env.JWT_SECRET || 'fallback_secret';
      const decoded = jwt.verify(token, secret) as any;
      socket.data.user = decoded; // { sub, role, email, etc. }
      next();
    } catch (err) {
      next(new Error('Authentication error: Invalid token'));
    }
  });

  // Room Assignment
  io.on('connection', (socket) => {
    const user = socket.data.user;
    
    // Everyone joins their personal room
    socket.join(`user_${user.sub}`);

    // Role-based rooms
    if (user.role === 'ADMIN') {
      socket.join('admin');
    } else if (user.role === 'STAFF') {
      socket.join('staff');
      // If the staff client provides their active departmentId
      const departmentId = socket.handshake.auth?.departmentId;
      if (departmentId) {
        socket.join(`department_${departmentId}`);
      }
    }

    socket.on('disconnect', () => {
      // Automatic cleanup handled by socket.io
    });
  });

  return io;
};

export const getIO = () => {
  if (!io) {
    throw new Error('Socket.io is not initialized');
  }
  return io;
};
