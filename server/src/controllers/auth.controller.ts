import { Response } from 'express';
import {
  ChangePasswordDto,
  CreateOwnerDto,
  LoginDto,
  UpdateOwnerDto,
} from '../dtos/auth.dto';
import { AuthenticatedRequest } from '../types/express.types';
import { IAuthService } from '../types/service.types';
import { asyncHandler } from '../utils/asyncHandler';

export class AuthController {
  constructor(private readonly authService: IAuthService) {}

  login = asyncHandler(async (req, res: Response) => {
    const result = await this.authService.login(req.body as LoginDto);
    res.status(200).json({ success: true, data: result });
  });

  me = asyncHandler<AuthenticatedRequest>(async (req, res: Response) => {
    const owner = await this.authService.getCurrentOwner(req.owner!.id);
    res.status(200).json({ success: true, data: owner });
  });

  listOwners = asyncHandler<AuthenticatedRequest>(async (_req, res: Response) => {
    const owners = await this.authService.listOwners();
    res.status(200).json({ success: true, data: owners });
  });

  createOwner = asyncHandler<AuthenticatedRequest>(async (req, res: Response) => {
    const owner = await this.authService.createOwner(req.body as CreateOwnerDto);
    res.status(201).json({ success: true, data: owner });
  });

  updateOwner = asyncHandler<AuthenticatedRequest>(async (req, res: Response) => {
    const owner = await this.authService.updateOwner(
      String(req.params.id),
      req.body as UpdateOwnerDto
    );
    res.status(200).json({ success: true, data: owner });
  });

  deleteOwner = asyncHandler<AuthenticatedRequest>(async (req, res: Response) => {
    await this.authService.deleteOwner(String(req.params.id), req.owner!.id);
    res.status(200).json({ success: true, message: 'Owner account removed' });
  });

  changePassword = asyncHandler<AuthenticatedRequest>(async (req, res: Response) => {
    await this.authService.changePassword(req.owner!.id, req.body as ChangePasswordDto);
    res.status(200).json({ success: true, message: 'Password updated successfully' });
  });
}
