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
import { PinoLogger } from 'nestjs-pino';
import type { Server, Socket } from 'socket.io';
import { getAllowedOrigins } from '../app.setup.js';
import type { AuthUser } from '../common/decorators/current-user.decorator.js';
import { OrderNotFoundError } from '../common/errors/domain.errors.js';
import { OrderPolicy } from '../common/policies/order.policy.js';
import { WsAuthService } from '../common/ws/ws-auth.service.js';
import {
  ORDER_EVENTS,
  ORDER_INTERNAL_EVENTS,
  toOrderCreatedEvent,
  toOrderStatusEvent,
} from '../shared/events.js';
import { WatchOrderDto } from './dto/watch-order.dto.js';
import type { Order } from './order.types.js';
import { OrdersService } from './orders.service.js';

interface SocketData {
  user?: AuthUser;
}

@WebSocketGateway({
  namespace: '/orders',
  cors: {
    origin: getAllowedOrigins(),
    credentials: true,
  },
})
export class OrdersGateway
  implements OnGatewayConnection, OnGatewayDisconnect
{
  @WebSocketServer()
  private readonly server!: Server;

  constructor(
    private readonly wsAuth: WsAuthService,
    private readonly orders: OrdersService,
    private readonly policy: OrderPolicy,
    private readonly logger: PinoLogger,
  ) {
    this.logger.setContext(OrdersGateway.name);
  }

  async handleConnection(client: Socket): Promise<void> {
    const user = await this.wsAuth.fromHandshake(client);
    if (!user) {
      this.logger.warn(
        { socketId: client.id },
        'unauthenticated socket disconnected',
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
      `connected user=${user.id} socket=${client.id}`,
    );
  }

  handleDisconnect(client: Socket): void {
    const user = (client.data as SocketData).user;
    this.logger.info(
      { userId: user?.id ?? null, socketId: client.id },
      `disconnected ${client.id}`,
    );
  }

  @UsePipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  )
  @SubscribeMessage('watchOrder')
  async watchOrder(
    @ConnectedSocket() client: Socket,
    @MessageBody() body: WatchOrderDto,
  ) {
    const user = (client.data as SocketData).user;
    if (!user) {
      client.disconnect(true);
      throw new WsException('Unauthorized');
    }

    let order: Order;
    try {
      order = this.orders.findOne(body.orderId);
    } catch (error) {
      if (error instanceof OrderNotFoundError) {
        throw new WsException('Not found');
      }
      throw error;
    }

    if (!this.policy.can(user, 'read', order)) {
      this.logger.warn(
        { userId: user.id, orderId: body.orderId },
        'socket blocked from unauthorized order room',
      );
      throw new WsException('Not found');
    }

    await client.join(`order:${order.id}`);
    const data = { orderId: order.id };
    client.emit('watching', data);
    // Return a plain object (not { event, data }) so NestJS triggers Socket.IO ack callback.
    return { status: 'watching', ...data };
  }

  @UsePipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  )
  @SubscribeMessage('unwatchOrder')
  async unwatchOrder(
    @ConnectedSocket() client: Socket,
    @MessageBody() body: WatchOrderDto,
  ) {
    await client.leave(`order:${body.orderId}`);
    return { event: 'unwatched', data: { orderId: body.orderId } };
  }

  @OnEvent(ORDER_INTERNAL_EVENTS.statusChanged)
  handleOrderStatusChanged(order: Order): void {
    if (!this.server) return;
    const payload = toOrderStatusEvent(order);
    this.server.to(`order:${order.id}`).emit(ORDER_EVENTS.status, payload);
    this.server
      .to(`restaurant:${order.restaurantId}`)
      .emit(ORDER_EVENTS.status, payload);
    if (order.status === 'CANCELLED') {
      this.server.to(`order:${order.id}`).emit(ORDER_EVENTS.cancelled, payload);
      this.server
        .to(`restaurant:${order.restaurantId}`)
        .emit(ORDER_EVENTS.cancelled, payload);
    }
  }

  @OnEvent(ORDER_INTERNAL_EVENTS.created)
  handleOrderCreated(order: Order): void {
    if (!this.server) return;
    const payload = toOrderCreatedEvent(order);
    this.server
      .to(`restaurant:${order.restaurantId}`)
      .emit(ORDER_EVENTS.created, payload);
  }
}
