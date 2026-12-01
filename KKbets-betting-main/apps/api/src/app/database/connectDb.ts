import * as mongoose from 'mongoose';
import * as fs from 'fs';

/**
 * Connects to MongoDB (local, Docker, MongoDB Atlas on AWS, or Amazon DocumentDB).
 * Automatically attaches AWS RDS/DocumentDB TLS CA certificate when MONGODB_TLS_CA_FILE is configured
 * or when connecting to an Amazon DocumentDB endpoint (*.docdb.amazonaws.com).
 */
export async function connectDatabase(uri?: string): Promise<typeof mongoose> {
  const connectionUri = uri || process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/KKBetsEsports';
  const isDocDb = connectionUri.includes('docdb.amazonaws.com') || process.env.MONGODB_TLS === 'true';
  const caFile = process.env.MONGODB_TLS_CA_FILE || '/app/certs/global-bundle.pem';

  const options: mongoose.ConnectOptions = {};

  if (isDocDb) {
    options.tls = true;
    options.retryWrites = false; // Required by Amazon DocumentDB
    if (fs.existsSync(caFile)) {
      options.tlsCAFile = caFile;
    }
  }

  return mongoose.connect(connectionUri, options);
}
