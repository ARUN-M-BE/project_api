import mongoose, { type Model, type Document } from "mongoose";
import { getMusicEnv } from "../../../config/music-env.js";

const { Schema } = mongoose;

export interface ISong {
  _id: string;
  name: string;
  imageURL: string;
  songURL: string;
  album: string;
  artist: string;
  language: string;
  category: string;
  fileId: string;
  songId: string;
  playsCount: number;
  createdAt?: Date;
  updatedAt?: Date;
}

export interface IAlbum {
  _id: string;
  name: string;
  imageURL: string;
  fileId: string;
  createdAt?: Date;
  updatedAt?: Date;
}

export interface IArtist {
  _id: string;
  name: string;
  imageURL: string;
  twetter?: string;
  instagram: string;
  fileId: string;
  createdAt?: Date;
  updatedAt?: Date;
}

export interface IUser {
  _id: string;
  name: string;
  email: string;
  imageURL?: string;
  user_id: string; // Clerk user ID or legacy Firebase UID
  email_verified: boolean;
  status?: "approved" | "pending";
  role: "admin" | "member" | "superadmin";
  auth_time?: string;
  favorites?: string[];
  createdAt?: Date;
  updatedAt?: Date;
}

const songSchema = new Schema(
  {
    name: { type: String, required: true, trim: true },
    imageURL: { type: String, required: true },
    songURL: { type: String, required: true },
    album: { type: String, default: "Single" },
    artist: { type: String, required: true },
    language: { type: String, default: "English" },
    category: { type: String, required: true },
    fileId: { type: String, default: "" },
    songId: { type: String, default: "" },
    playsCount: { type: Number, default: 0 },
  },
  { timestamps: true }
);

songSchema.index({ createdAt: -1 });
songSchema.index({ playsCount: -1 });
songSchema.index({ category: 1 });
songSchema.index({ artist: 1 });
songSchema.index({ album: 1 });
songSchema.index({ name: 1 });

const albumSchema = new Schema(
  {
    name: { type: String, required: true },
    imageURL: { type: String, required: true },
    fileId: { type: String, default: "" },
  },
  { timestamps: true }
);
albumSchema.index({ createdAt: -1 });
albumSchema.index({ name: 1 });

const artistSchema = new Schema(
  {
    name: { type: String, required: true },
    imageURL: { type: String, required: true },
    twetter: { type: String, default: "" },
    instagram: { type: String, default: "" },
    fileId: { type: String, default: "" },
  },
  { timestamps: true }
);
artistSchema.index({ createdAt: -1 });
artistSchema.index({ name: 1 });

const userSchema = new Schema(
  {
    name: { type: String, required: true },
    email: { type: String, required: true, unique: true },
    imageURL: { type: String, default: "" },
    user_id: { type: String, required: true, index: true },
    email_verified: { type: Boolean, default: false },
    status: { type: String, enum: ["approved", "pending"], default: "approved" },
    role: { type: String, default: "member" },
    auth_time: { type: String, default: "" },
    favorites: { type: [String], default: [] },
  },
  { timestamps: true }
);
userSchema.index({ role: 1 });
userSchema.index({ createdAt: -1 });

const playlistSchema = new Schema(
  {
    name: { type: String, required: true },
    description: { type: String, default: "" },
    coverImage: { type: String, default: "" },
    userId: { type: String, required: true, index: true },
    songs: { type: [Schema.Types.Mixed], default: [] },
  },
  { timestamps: true }
);

const securityEventSchema = new Schema(
  {
    type: { type: String, required: true, index: true },
    severity: { type: String, enum: ["info", "warning", "critical"], default: "info" },
    actorEmail: { type: String, default: "" },
    ipHash: { type: String, default: "" },
    path: { type: String, default: "" },
    meta: { type: Schema.Types.Mixed, default: {} },
    createdAt: { type: Date, default: Date.now, expires: 60 * 60 * 24 * 90 }, // 90 days TTL
  },
  { versionKey: false }
);

const analyticsEventSchema = new Schema(
  {
    name: { type: String, required: true, index: true },
    actorId: { type: String, default: "" },
    songId: { type: String, default: "" },
    language: { type: String, default: "" },
    provider: { type: String, default: "" },
    meta: { type: Schema.Types.Mixed, default: {} },
    createdAt: { type: Date, default: Date.now, expires: 60 * 60 * 24 * 30 }, // 30 days TTL
  },
  { versionKey: false }
);

export const Song = (mongoose.models.song as Model<ISong>) || mongoose.model<ISong>("song", songSchema);
export const Album = (mongoose.models.album as Model<IAlbum>) || mongoose.model<IAlbum>("album", albumSchema);
export const Artist = (mongoose.models.artist as Model<IArtist>) || mongoose.model<IArtist>("artist", artistSchema);
export const User = (mongoose.models.user as Model<IUser>) || mongoose.model<IUser>("user", userSchema);
export const Playlist = mongoose.models.playlist || mongoose.model("playlist", playlistSchema);
export const SecurityEvent = mongoose.models.securityEvent || mongoose.model("securityEvent", securityEventSchema);
export const AnalyticsEvent = mongoose.models.analyticsEvent || mongoose.model("analyticsEvent", analyticsEventSchema);

// Cached connection on globalThis for serverless execution
declare global {
  // eslint-disable-next-line no-var
  var mongooseConn: { conn: typeof mongoose | null; promise: Promise<typeof mongoose> | null } | undefined;
}

const cached = globalThis.mongooseConn || { conn: null, promise: null };
globalThis.mongooseConn = cached;

export async function connectMongo(): Promise<typeof mongoose> {
  if (mongoose.connection.readyState === 1) {
    cached.conn = mongoose;
    return mongoose;
  }
  if (cached.conn) {
    return cached.conn;
  }

  const env = getMusicEnv();
  if (!cached.promise) {
    cached.promise = mongoose.connect(env.MONGODB_URI, {
      bufferCommands: false,
      maxPoolSize: 10,
      serverSelectionTimeoutMS: 5000,
      connectTimeoutMS: 5000,
    });
  }

  try {
    cached.conn = await cached.promise;
    return cached.conn;
  } catch (err) {
    cached.promise = null;
    throw err;
  }
}
