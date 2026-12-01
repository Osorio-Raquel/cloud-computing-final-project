import { config as dotenvConfig } from 'dotenv';
import { createApp } from './app/createApp';
import socket from './app/util/socket';
import { runSeed } from './app/database/seed';
import { connectDatabase } from './app/database/connectDb';
import { Match } from './app/models/Match';

dotenvConfig();

const port = Number(process.env.PORT || 3333);
const env = process.env.NODE_ENV || 'development';
const connectionUri = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/KKBetsEsports';
const allowedOrigins = (process.env.CORS_ORIGINS || process.env.APP_URL || 'http://localhost:4200,http://localhost:8080')
  .split(',')
  .map((o) => o.trim());

const app = createApp();

async function startServer() {
  try {
    await connectDatabase(connectionUri);
    console.log(`[API] Connected to MongoDB/DocumentDB (${env})`);

    const matchCount = await Match.countDocuments({});
    if (matchCount === 0 || process.env.AUTO_SEED === 'true') {
      console.log('[API] Running automatic database migrations & DEMO seed...');
      await runSeed();
      console.log('[API] Seed completed.');
    }

    const server = app.listen(port, '0.0.0.0', () => {
      console.log(`[API] KKbets E-Sports API listening on port ${port}`);
    });

    socket.init(server, allowedOrigins);
    console.log('[API] Socket.io real-time engine initialized.');
  } catch (err) {
    console.error('[API] Fatal startup error:', err);
    process.exit(1);
  }
}

startServer();
