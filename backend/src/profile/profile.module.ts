import { Module } from '@nestjs/common';
import { ProfileController } from './profile.controller';
import { ProfileService } from './profile.service';
import { RolesController } from './roles.controller';
@Module({ controllers: [ProfileController, RolesController], providers: [ProfileService] })
export class ProfileModule {}
