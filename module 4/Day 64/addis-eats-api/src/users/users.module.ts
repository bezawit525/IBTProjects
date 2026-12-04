import { Module } from '@nestjs/common';
import { InMemoryUserRepository, USER_REPOSITORY } from './users.repository.js';
import { UsersService } from './users.service.js';

@Module({
  providers: [
    {
      provide: USER_REPOSITORY,
      useClass: InMemoryUserRepository,
    },
    UsersService,
  ],
  exports: [UsersService, USER_REPOSITORY],
})
export class UsersModule {}
