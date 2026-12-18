import { UsePipes, ValidationPipe } from '@nestjs/common';
import { OnEvent } from '@nestjs/event-emitter';
import {
  ConnectedSocket,
  MessageBody,
  type OnGatewayConnection,
  type OnGatewayDisconnect,
  SubscribeMessage,
  WebSocketGateway,
  WebSocketServer,
  WsException,
} from '@nestjs/websockets';
import { Type } from 'class-transformer';
import { IsInt, Min } from 'class-validator';
import { PinoLogger } from 'nestjs-pino';
import type { Server, Socket } from 'socket.io';
import { getAllowedOrigins } from '../app.setup.js';
import type { AuthUser } from '../common/decorators/current-user.decorator.js';
import { WsAuthService } from '../common/ws/ws-auth.service.js';
import {
  DISH_EVENTS,
  DISH_INTERNAL_EVENTS,
  type DishUpdatedEvent,
} from '../shared/events.js';

interface SocketData {
  user?: AuthUser;
}

class WatchRestaurantDto {
  @Type(() => Number)
  @IsInt()
  @Min(1)
  restaurantId!: number;
}

@WebSocketGateway({
  namespace: '/restaurants',
  cors: {
    origin: getAllowedOrigins(),
    credentials: true,
  },
})
export class RestaurantsGateway
  implements OnGatewayConnection, OnGatewayDisconnect
{
  @WebSocketServer()
  private readonly server!: Server;

  constructor(
    private readonly wsAuth: WsAuthService,
    private readonly logger: PinoLogger,
  ) {
    this.logger.setContext(RestaurantsGateway.name);
  }

  async handleConnection(client: Socket): Promise<void> {
    const user = await this.wsAuth.fromHandshake(client);
    if (!user) {
      this.logger.warn(
        { socketId: client.id },
        'unauthenticated restaurant socket disconnected',
      );
      client.disconnect(true);
      return;
    }

    (client.data as SocketData).user = user;
    await client.join(`user:${user.id}`);
    if (user.roles.includes('restaurant') && user.restaurantId !== undefined) {
      await client.join(`restaurant:${user.restaurantId}`);
    }
    this.logger.info(
      { userId: user.id, socketId: client.id },
      `restaurant gateway connected user=${user.id}`,
    );
  }

  handleDisconnect(client: Socket): void {
    const user = (client.data as SocketData).user;
    this.logger.info(
      { userId: user?.id ?? null, socketId: client.id },
      `restaurant gateway disconnected ${client.id}`,
    );
  }

  @UsePipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  )
  @SubscribeMessage('watchRestaurant')
  async watchRestaurant(
    @ConnectedSocket() client: Socket,
    @MessageBody() body: WatchRestaurantDto,
  ) {
    const user = (client.data as SocketData).user;
    if (!user) {
      client.disconnect(true);
      throw new WsException('Unauthorized');
    }

    const isStaff = user.roles.includes('staff');
    const isOwner =
      user.roles.includes('restaurant') &&
      user.restaurantId === body.restaurantId;
    if (!isStaff && !isOwner) {
      throw new WsException('Forbidden');
    }

    await client.join(`restaurant:${body.restaurantId}`);
    return { status: 'watching', restaurantId: body.restaurantId };
  }

  @OnEvent(DISH_INTERNAL_EVENTS.updated)
  handleDishUpdated(event: DishUpdatedEvent): void {
    if (!this.server) return;
    // Targeted room emit only — never broadcast to unrelated restaurants or customers
    this.server
      .to(`restaurant:${event.restaurantId}`)
      .emit(DISH_EVENTS.updated, event);
  }
}
