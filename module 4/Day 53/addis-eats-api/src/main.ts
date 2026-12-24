import { InMemoryOrderRepository, OrderService } from './orders';
import { seedOrders } from './seed-orders';

const repository = new InMemoryOrderRepository(seedOrders);

const service = new OrderService(repository);

console.log('Find order:', service.find(1));

console.log('All orders:', repository.all());

console.log('Fees by area:', service.feesByArea());

console.log('Customer names:', service.summarise('customerName'));

console.log('Order statuses:', service.summarise('status'));
