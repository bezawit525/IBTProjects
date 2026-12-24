import { Test, TestingModule } from '@nestjs/testing';
import { ORDER_REPOSITORY } from './order.constants';
import { InMemoryOrderRepository } from './order.repository';
import { OrderService } from './order.service';
import { OrdersController } from './orders.controller';

describe('OrdersController', () => {
  let controller: OrdersController;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [OrdersController],
      providers: [
        OrderService,
        {
          provide: ORDER_REPOSITORY,
          useValue: new InMemoryOrderRepository(),
        },
      ],
    }).compile();

    controller = module.get<OrdersController>(OrdersController);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });
});
