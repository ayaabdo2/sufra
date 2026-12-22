import { Injectable, Logger, NotFoundException, OnModuleInit } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import * as bcrypt from 'bcryptjs';
import { Model } from 'mongoose';
import { User, UserDocument } from './user.schema';

const COLORS = ['#e5372a', '#2f6b3a', '#f2b705', '#2563eb', '#a855f7', '#0d9488', '#db2777'];

@Injectable()
export class UsersService implements OnModuleInit {
  private readonly logger = new Logger(UsersService.name);
  constructor(@InjectModel(User.name) private readonly users: Model<UserDocument>) {}

  /** Seed demo accounts so the system is usable right after deployment. */
  async onModuleInit() {
    const demo = [
      { name: 'Sufra Admin', email: process.env.ADMIN_EMAIL ?? 'admin@sufra.app', password: process.env.ADMIN_PASSWORD ?? 'Admin@123', role: 'admin' as const, area: 'Zamalek' },
      { name: 'Restaurant & Support Staff', email: 'staff@sufra.app', password: 'Staff@123', role: 'staff' as const, area: 'Dokki' },
      { name: 'Hassan the Courier', email: 'courier@sufra.app', password: 'Courier@123', role: 'courier' as const, area: 'Dokki' },
      { name: 'Demo Customer', email: 'customer@sufra.app', password: 'Customer@123', role: 'customer' as const, area: 'Maadi' },
    ];
    for (const u of demo) {
      const exists = await this.users.exists({ email: u.email });
      if (!exists) {
        await this.create(u.name, u.email, u.password, u.role, u.area);
        this.logger.log(`Seeded ${u.role} account ${u.email}`);
      }
    }
  }

  async create(name: string, email: string, password: string, role: 'customer' | 'staff' | 'courier' | 'admin' = 'customer', area?: string) {
    const passwordHash = await bcrypt.hash(password, 10);
    const avatarColor = COLORS[Math.floor(Math.random() * COLORS.length)];
    const user = await this.users.create({ name, email, passwordHash, role, area, avatarColor });
    return this.toPublic(user);
  }

  findByEmailWithPassword(email: string) {
    return this.users.findOne({ email: email.toLowerCase() }).select('+passwordHash');
  }

  async findById(id: string) {
    const user = await this.users.findById(id);
    if (!user) throw new NotFoundException('User not found');
    return this.toPublic(user);
  }

  async list() {
    const users = await this.users.find().sort({ createdAt: -1 }).limit(200);
    return users.map((u) => this.toPublic(u));
  }

  async updateRole(id: string, role: 'customer' | 'staff' | 'courier' | 'admin') {
    const user = await this.users.findByIdAndUpdate(id, { role }, { new: true });
    if (!user) throw new NotFoundException('User not found');
    return this.toPublic(user);
  }

  async touchLogin(id: string) {
    await this.users.updateOne({ _id: id }, { lastLoginAt: new Date() });
  }

  toPublic(u: UserDocument) {
    return { id: u.id, name: u.name, email: u.email, role: u.role, area: u.area ?? null, avatarColor: u.avatarColor };
  }
}
