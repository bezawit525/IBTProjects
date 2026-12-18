import { Inject, Injectable } from '@nestjs/common';
import Handlebars from 'handlebars';
import { PinoLogger } from 'nestjs-pino';
import { readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { ConfigService } from '../common/config.service.js';
import { MAILER, type MailerService } from '../common/mail/mail.interface.js';
import { formatEtb } from '../common/utils/format-etb.js';
import type { Order } from '../orders/order.types.js';
import { RestaurantsService } from '../restaurants/restaurants.service.js';
import { UsersService } from '../users/users.service.js';

interface ConfirmationLineContext {
  name: string;
  quantity: number;
  priceSantim: number;
}

interface OrderConfirmedContext {
  subject: string;
  id: number;
  customer: string;
  restaurantName: string;
  area: string;
  totalSantim: number;
  appUrl: string;
  lines: ConfirmationLineContext[];
}

@Injectable()
export class NotificationsService {
  private readonly sentKeys = new Set<string>();
  private readonly inFlightKeys = new Set<string>();
  private readonly htmlTemplate: Handlebars.TemplateDelegate<OrderConfirmedContext>;
  private readonly textTemplate: Handlebars.TemplateDelegate<OrderConfirmedContext>;

  constructor(
    @Inject(MAILER) private readonly mailer: MailerService,
    private readonly users: UsersService,
    private readonly restaurants: RestaurantsService,
    private readonly config: ConfigService,
    private readonly logger: PinoLogger,
  ) {
    this.logger.setContext(NotificationsService.name);
    const hbs = Handlebars.create();
    hbs.registerHelper('formatEtb', (santim: number) => formatEtb(santim));

    const templatesDir = resolve(process.cwd(), 'templates');
    const header = readFileSync(
      join(templatesDir, 'partials', 'header.hbs'),
      'utf8',
    );
    const footer = readFileSync(
      join(templatesDir, 'partials', 'footer.hbs'),
      'utf8',
    );
    hbs.registerPartial('header', header);
    hbs.registerPartial('footer', footer);

    const htmlSrc = readFileSync(
      join(templatesDir, 'order-confirmed.hbs'),
      'utf8',
    );
    const textSrc = readFileSync(
      join(templatesDir, 'order-confirmed.txt'),
      'utf8',
    );
    this.htmlTemplate = hbs.compile(htmlSrc);
    this.textTemplate = hbs.compile(textSrc, { noEscape: true });
  }

  orderPlaced(order: Order): void {
    void this.sendOrderPlacedAsync(order).catch((e: unknown) => {
      this.logger.error(
        {
          orderId: order.id,
          err: e instanceof Error ? e.message : String(e),
        },
        `confirmation failed for order ${order.id}`,
      );
    });
  }

  async sendOrderPlacedAsync(order: Order): Promise<void> {
    const key = `order-confirmed:${order.id}`;
    if (this.sentKeys.has(key) || this.inFlightKeys.has(key)) {
      return;
    }

    this.inFlightKeys.add(key);
    try {
      const owner = await this.users.findById(order.customerId);
      if (!owner || owner.id !== order.customerId) {
        this.logger.error(
          { orderId: order.id, customerId: order.customerId },
          'order confirmation recipient mismatch or missing owner',
        );
        return;
      }

      const restaurant = this.restaurants.findRawOne(order.restaurantId);
      const lines: ConfirmationLineContext[] = order.lines.map((line) => ({
        name: line.name,
        quantity: line.quantity,
        priceSantim: line.unitPriceSantim * line.quantity,
      }));

      const subject = `Your ${restaurant.name} order is confirmed — ${formatEtb(order.totalSantim)}`;
      const context: OrderConfirmedContext = {
        subject,
        id: order.id,
        customer: order.customerName,
        restaurantName: restaurant.name,
        area: order.area,
        totalSantim: order.totalSantim,
        appUrl: this.config.get('APP_URL') ?? 'https://addiseats.et',
        lines,
      };

      const html = this.htmlTemplate(context);
      const text = this.textTemplate(context);

      await this.mailer.send({
        to: owner.email,
        subject,
        html,
        text,
        idempotencyKey: key,
      });

      this.sentKeys.add(key);
      this.logger.info(
        { orderId: order.id, userId: owner.id, idempotencyKey: key },
        'order confirmation sent',
      );
    } finally {
      this.inFlightKeys.delete(key);
    }
  }

  async sendOrderStatusAsync(
    order: Order,
    status: Order['status'],
  ): Promise<void> {
    const key = `order-status:${order.id}:${status}`;
    if (this.sentKeys.has(key) || this.inFlightKeys.has(key)) {
      return;
    }

    this.inFlightKeys.add(key);
    try {
      const owner = await this.users.findById(order.customerId);
      if (!owner || owner.id !== order.customerId) {
        return;
      }

      const restaurant = this.restaurants.findRawOne(order.restaurantId);
      const subject = `Order #${order.id} at ${restaurant.name} is now ${status}`;
      const text = `Hello ${order.customerName}, your order #${order.id} from ${restaurant.name} (${formatEtb(order.totalSantim)}) is now ${status}.`;
      await this.mailer.send({
        to: owner.email,
        subject,
        html: `<p>${text}</p>`,
        text,
        idempotencyKey: key,
      });

      this.sentKeys.add(key);
      this.logger.info(
        { orderId: order.id, status, idempotencyKey: key },
        'order status notification sent',
      );
    } finally {
      this.inFlightKeys.delete(key);
    }
  }
}
