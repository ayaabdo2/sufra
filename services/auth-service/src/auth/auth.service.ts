import { ConflictException, Injectable, UnauthorizedException } from '@nestjs/common';
import * as bcrypt from 'bcryptjs';
import * as jwt from 'jsonwebtoken';
import { config } from '../common/config';
import { UsersService } from '../users/users.service';
import { LoginDto, RegisterDto } from './auth.dto';

@Injectable()
export class AuthService {
  constructor(private readonly users: UsersService) {}

  async register(dto: RegisterDto) {
    const existing = await this.users.findByEmailWithPassword(dto.email);
    if (existing) throw new ConflictException('An account with this email already exists');
    const user = await this.users.create(dto.name, dto.email, dto.password, 'customer', dto.area);
    return { accessToken: this.sign(user), user };
  }

  async login(dto: LoginDto) {
    const doc = await this.users.findByEmailWithPassword(dto.email);
    if (!doc || !(await bcrypt.compare(dto.password, doc.passwordHash))) {
      throw new UnauthorizedException('Wrong email or password');
    }
    await this.users.touchLogin(doc.id);
    const user = this.users.toPublic(doc);
    return { accessToken: this.sign(user), user };
  }

  /** JWT payload is shared by every service: they all verify it with the same JWT_SECRET. */
  private sign(user: { id: string; email: string; name: string; role: string }) {
    return jwt.sign({ sub: user.id, email: user.email, name: user.name, role: user.role }, config.jwtSecret, {
      expiresIn: (process.env.JWT_EXPIRES_IN ?? '7d') as any,
    });
  }
}
