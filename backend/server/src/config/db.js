import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import { User } from '../models/User.js';

export async function connectDB() {
  const uri = process.env.MONGODB_URI;
  if (!uri) {
    throw new Error('MONGODB_URI is missing in environment variables');
  }

  await mongoose.connect(uri);
  console.log('Connected to MongoDB Atlas');

  await seedLeadUser();
}

async function seedLeadUser() {
  const leadEmail = process.env.LEAD_EMAIL?.trim().toLowerCase();
  const leadPassword = process.env.LEAD_PASSWORD;
  if (!leadEmail || !leadPassword) return;

  const existing = await User.findOne({ email: leadEmail });
  if (!existing) {
    const passwordHash = await bcrypt.hash(leadPassword, 12);
    await User.create({
      email: leadEmail,
      name: 'Team Lead',
      role: 'lead',
      authProvider: 'local',
      passwordHash,
    });
    console.log(`Seeded initial Team Lead account: ${leadEmail}`);
  }
}