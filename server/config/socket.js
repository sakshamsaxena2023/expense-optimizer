const { Server } = require('socket.io');

let ioInstance = null;

const initSocket = (server) => {
  const allowedOrigins = process.env.CORS_ALLOWED_ORIGINS
    ? process.env.CORS_ALLOWED_ORIGINS.split(',')
    : ['http://localhost:5173'];

  const io = new Server(server, {
    cors: {
      origin: (origin, callback) => {
        if (!origin || allowedOrigins.indexOf(origin) !== -1 || process.env.NODE_ENV !== 'production') {
          callback(null, true);
        } else {
          callback(new Error('Not allowed by CORS Policy (Socket.io)'));
        }
      },
      methods: ['GET', 'POST', 'PATCH', 'PUT', 'DELETE'],
      credentials: true
    },
    pingTimeout: 60000,
    pingInterval: 25000
  });

  io.on('connection', (socket) => {
    console.log(`Socket client connected: ${socket.id}`);

    // Join a room specific to the user's ID
    socket.on('joinUserRoom', (userId) => {
      if (userId) {
        socket.join(`user:${userId}`);
        console.log(`Socket ${socket.id} joined user room: user:${userId}`);
      }
    });

    // Join a room specific to a shared expense group
    socket.on('joinGroupRoom', (groupId) => {
      if (groupId) {
        socket.join(`group:${groupId}`);
        console.log(`Socket ${socket.id} joined group room: group:${groupId}`);
      }
    });

    socket.on('disconnect', () => {
      console.log(`Socket client disconnected: ${socket.id}`);
    });
  });

  ioInstance = io;
  return io;
};

const getIO = () => {
  if (!ioInstance) {
    throw new Error('Socket.io is not initialized!');
  }
  return ioInstance;
};

// Emit dynamic updates to a specific user (e.g. personal dashboard)
const emitToUser = (userId, event, data) => {
  try {
    const io = getIO();
    io.to(`user:${userId}`).emit(event, data);
  } catch (err) {
    console.warn('Could not emit socket event to user:', err.message);
  }
};

// Emit updates to an entire group (e.g. shared splitter)
const emitToGroup = (groupId, event, data) => {
  try {
    const io = getIO();
    io.to(`group:${groupId}`).emit(event, data);
  } catch (err) {
    console.warn('Could not emit socket event to group:', err.message);
  }
};

module.exports = {
  initSocket,
  getIO,
  emitToUser,
  emitToGroup
};
