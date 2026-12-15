import http from 'http';
import cookieParser from 'cookie-parser';
import cors from 'cors';
import 'dotenv/config';
import express from 'express';
import { Server as SocketIOServer } from 'socket.io';
import { connectDB } from './config/db.js';
import authRoutes from './routes/auth.js';
import designRoutes from './routes/designs.js';
import reviewRoutes from './routes/review.js';
import teamRoutes from './routes/team.js';

const app = express();
const server = http.createServer(app);

const clientUrl = process.env.CLIENT_URL || 'http://localhost:5173';

const io = new SocketIOServer(server, {
  cors: {
    origin: clientUrl,
    credentials: true,
  },
});

app.set('io', io);

io.on('connection', (socket) => {
  socket.on('design:join', ({ designId }) => {
    if (designId && typeof designId === 'string') {
      socket.join(`design:${designId}`);
    }
  });
});

app.use(
  cors({
    origin: clientUrl,
    credentials: true,
  })
);
app.use(express.json({ limit: '2mb' }));
app.use(cookieParser());

app.get('/api/health', (req, res) => {
  res.json({ ok: true });
});

app.use('/api/auth', authRoutes);
app.use('/api/team', teamRoutes);
app.use('/api/designs', designRoutes);
app.use('/api/review', reviewRoutes);

// Centralized error handler
app.use((err, req, res, next) => {
  const status = err.status || (err.name === 'MulterError' ? 400 : 500);
  if (status >= 500) {
    console.error(err);
  }
  res.status(status).json({
    error: err.message || 'Internal server error',
  });
});

const PORT = Number(process.env.PORT) || 5000;

connectDB()
  .then(() => {
    server.listen(PORT, () => {
      console.log(`Server listening on http://localhost:${PORT}`);
    });
  })
  .catch((err) => {
    console.error('Failed to start server:', err);
    process.exit(1);
  });