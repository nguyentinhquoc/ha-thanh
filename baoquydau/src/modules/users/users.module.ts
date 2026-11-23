import { Module } from '@nestjs/common';
import { UsersService } from './services/users.service.js';
import { AuthController } from './controllers/auth.controller.js';
import { UsersApiController, UsersPageController } from './controllers/users-admin.controller.js';

@Module({
  controllers: [AuthController, UsersPageController, UsersApiController],
  providers: [UsersService],
  exports: [UsersService],
})
export class UsersModule {}
