import { Controller, Get } from '@nestjs/common';

@Controller('reports')
export class BlockControllerStarter {
  @Get('blocking')
  blocking(): { ok: boolean } {
    // Deliberate ~300ms CPU loop to show event-loop lag blocking /health
    const end = Date.now() + 300;
    while (Date.now() < end) {
      // spin
    }
    return { ok: true };
  }
}
