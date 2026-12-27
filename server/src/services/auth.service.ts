import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { env } from '../config/env';
import {
  AuthResponseDto,
  ChangePasswordDto,
  CreateOwnerDto,
  LoginDto,
  OwnerPublicDto,
  UpdateOwnerDto,
} from '../dtos/auth.dto';
import { IOwner } from '../types/domain.types';
import { IOwnerRepository } from '../types/repository.types';
import { IAuthService } from '../types/service.types';
import {
  BadRequestError,
  ConflictError,
  NotFoundError,
  UnauthorizedError,
} from '../utils/appError';

export class AuthService implements IAuthService {
  constructor(private readonly ownerRepo: IOwnerRepository) {}

  private toPublicDto(owner: Omit<IOwner, 'passwordHash'>): OwnerPublicDto {
    return {
      id: owner._id,
      name: owner.name,
      email: owner.email,
      phone: owner.phone,
      role: owner.role === 'STAFF' ? 'STAFF' : 'ADMIN',
      isActive: owner.isActive,
    };
  }

  async login(dto: LoginDto): Promise<AuthResponseDto> {
    const owner = await this.ownerRepo.findByEmail(dto.email);
    if (!owner || !owner.isActive) {
      throw new UnauthorizedError('Invalid email or password');
    }

    const isPasswordValid = await bcrypt.compare(dto.password, owner.passwordHash);
    if (!isPasswordValid) {
      throw new UnauthorizedError('Invalid email or password');
    }

    const ownerPublic = this.toPublicDto(owner);
    const token = jwt.sign(
      { id: owner._id, name: owner.name, email: owner.email, role: ownerPublic.role },
      env.jwtSecret,
      { expiresIn: env.jwtExpiresIn as jwt.SignOptions['expiresIn'] }
    );

    return { token, owner: ownerPublic };
  }

  async getCurrentOwner(ownerId: string): Promise<OwnerPublicDto> {
    const owner = await this.ownerRepo.findById(ownerId);
    if (!owner || !owner.isActive) {
      throw new NotFoundError('Owner account not found');
    }
    return this.toPublicDto(owner);
  }

  async listOwners(): Promise<OwnerPublicDto[]> {
    const owners = await this.ownerRepo.findAllActive();
    return owners.map((o) => this.toPublicDto(o));
  }

  async createOwner(dto: CreateOwnerDto): Promise<OwnerPublicDto> {
    const existing = await this.ownerRepo.findByEmail(dto.email);
    if (existing) {
      throw new ConflictError(`An owner with email "${dto.email}" already exists`);
    }

    const passwordHash = await bcrypt.hash(dto.password, 10);
    const created = await this.ownerRepo.create({
      name: dto.name,
      email: dto.email,
      phone: dto.phone,
      role: dto.role === 'STAFF' ? 'STAFF' : 'ADMIN',
      passwordHash,
      isActive: true,
    });
    return this.toPublicDto(created);
  }

  async updateOwner(targetOwnerId: string, dto: UpdateOwnerDto): Promise<OwnerPublicDto> {
    const existing = await this.ownerRepo.findById(targetOwnerId);
    if (!existing) {
      throw new NotFoundError('Owner account not found');
    }

    const existingRole = existing.role === 'STAFF' ? 'STAFF' : 'ADMIN';
    if (
      existingRole === 'ADMIN' &&
      (dto.role === 'STAFF' || dto.isActive === false)
    ) {
      const activeAdmins = (await this.ownerRepo.findAllActive()).filter(
        (o) => (o.role || 'ADMIN') === 'ADMIN'
      );
      if (activeAdmins.length <= 1 && activeAdmins.some((a) => a._id === targetOwnerId)) {
        throw new BadRequestError('At least one active Admin account is required');
      }
    }

    if (dto.email && dto.email.toLowerCase() !== existing.email) {
      const dup = await this.ownerRepo.findByEmail(dto.email);
      if (dup && dup._id !== targetOwnerId) {
        throw new ConflictError(`Email "${dto.email}" is already in use`);
      }
    }

    const patch: Partial<IOwner> = {};
    if (dto.name !== undefined) patch.name = dto.name;
    if (dto.email !== undefined) patch.email = dto.email;
    if (dto.phone !== undefined) patch.phone = dto.phone;
    if (dto.role !== undefined) patch.role = dto.role;
    if (dto.isActive !== undefined) patch.isActive = dto.isActive;
    if (dto.newPassword) {
      patch.passwordHash = await bcrypt.hash(dto.newPassword, 10);
    }

    const updated = await this.ownerRepo.updateById(targetOwnerId, patch);
    if (!updated) throw new NotFoundError('Owner account not found');
    return this.toPublicDto(updated);
  }

  async deleteOwner(targetOwnerId: string, requesterOwnerId: string): Promise<void> {
    if (targetOwnerId === requesterOwnerId) {
      throw new BadRequestError('You cannot remove your own currently signed-in account');
    }

    const existing = await this.ownerRepo.findById(targetOwnerId);
    if (!existing) {
      throw new NotFoundError('Account not found');
    }

    const existingRole = existing.role === 'STAFF' ? 'STAFF' : 'ADMIN';
    if (existingRole === 'ADMIN') {
      const activeAdmins = (await this.ownerRepo.findAllActive()).filter(
        (o) => (o.role || 'ADMIN') === 'ADMIN'
      );
      if (activeAdmins.length <= 1) {
        throw new BadRequestError('At least one active Admin account is required');
      }
    }

    await this.ownerRepo.deleteById(targetOwnerId);
  }

  async changePassword(ownerId: string, dto: ChangePasswordDto): Promise<void> {
    const owner = await this.ownerRepo.findById(ownerId);
    if (!owner) {
      throw new NotFoundError('Owner account not found');
    }

    const valid = await bcrypt.compare(dto.currentPassword, owner.passwordHash);
    if (!valid) {
      throw new BadRequestError('Current password is incorrect');
    }

    const passwordHash = await bcrypt.hash(dto.newPassword, 10);
    await this.ownerRepo.updateById(ownerId, { passwordHash });
  }
}
