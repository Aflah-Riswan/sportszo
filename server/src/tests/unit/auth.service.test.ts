import { describe, expect, it, vi } from 'vitest';
import { AuthService } from '../../services/auth.service';
import { IOwnerRepository } from '../../types/repository.types';

describe('AuthService.deleteOwner', () => {
  it('blocks removing your own signed-in owner account', async () => {
    const ownerRepo = {
      findById: vi.fn(),
      findAllActive: vi.fn(),
      deleteById: vi.fn(),
    } as unknown as IOwnerRepository;

    const service = new AuthService(ownerRepo);
    await expect(service.deleteOwner('owner-1', 'owner-1')).rejects.toThrow(
      'You cannot remove your own currently signed-in account'
    );
    expect(ownerRepo.deleteById).not.toHaveBeenCalled();
  });

  it('blocks removing the last active owner account', async () => {
    const ownerRepo = {
      findById: vi.fn(async () => ({ _id: 'owner-2', name: 'Partner', email: 'p@shop.in', isActive: true })),
      findAllActive: vi.fn(async () => [{ _id: 'owner-2', name: 'Partner', email: 'p@shop.in', isActive: true }]),
      deleteById: vi.fn(),
    } as unknown as IOwnerRepository;

    const service = new AuthService(ownerRepo);
    await expect(service.deleteOwner('owner-2', 'owner-1')).rejects.toThrow(
      'At least one active owner account is required'
    );
    expect(ownerRepo.deleteById).not.toHaveBeenCalled();
  });

  it('removes another owner when more than one active owner exists', async () => {
    const ownerRepo = {
      findById: vi.fn(async () => ({ _id: 'owner-2', name: 'Partner', email: 'p@shop.in', isActive: true })),
      findAllActive: vi.fn(async () => [
        { _id: 'owner-1', name: 'Aflah', email: 'a@shop.in', isActive: true },
        { _id: 'owner-2', name: 'Partner', email: 'p@shop.in', isActive: true },
      ]),
      deleteById: vi.fn(async () => true),
    } as unknown as IOwnerRepository;

    const service = new AuthService(ownerRepo);
    await service.deleteOwner('owner-2', 'owner-1');
    expect(ownerRepo.deleteById).toHaveBeenCalledWith('owner-2');
  });
});
