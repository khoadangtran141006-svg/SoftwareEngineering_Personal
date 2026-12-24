import { Injectable, Logger, OnApplicationBootstrap, OnApplicationShutdown } from '@nestjs/common';
import { DataSource } from 'typeorm';

@Injectable()
export class SheetsSyncService implements OnApplicationBootstrap, OnApplicationShutdown {
  private readonly logger = new Logger(SheetsSyncService.name);
  private timer: NodeJS.Timeout | undefined;
  private running = false;

  constructor(private readonly db: DataSource) {}

  onApplicationBootstrap(): void {
    this.timer = setInterval(() => void this.flush(), 15_000);
    this.timer.unref();
    void this.flush();
  }

  onApplicationShutdown(): void { if (this.timer) clearInterval(this.timer); }

  private async flush(): Promise<void> {
    const url = process.env.GOOGLE_SHEETS_WEBHOOK_URL;
    if (!url || this.running || !this.db.isInitialized) return;
    this.running = true;
    try {
      const events = await this.db.query(`SELECT id,event_type,payload,attempts FROM sheet_sync_outbox WHERE synced_at IS NULL AND next_attempt_at<=now() ORDER BY id LIMIT 10`);
      for (const event of events as Array<{id:number;event_type:string;payload:unknown;attempts:number}>) {
        try {
          const response = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ secret: process.env.GOOGLE_SHEETS_WEBHOOK_SECRET ?? '', eventId: event.id, event: event.event_type, data: event.payload }), signal: AbortSignal.timeout(8_000) });
          if (!response.ok) throw new Error(`Sheets trả mã ${response.status}`);
          const result=await response.json() as {ok?:boolean;error?:string};
          if(result.ok!==true)throw new Error(result.error??'Google Sheets không xác nhận đã lưu sự kiện');
          await this.db.query(`UPDATE sheet_sync_outbox SET synced_at=now(),last_error=NULL WHERE id=$1`, [event.id]);
        } catch (error) {
          const attempts = Number(event.attempts) + 1;
          const delay = Math.min(3600, 15 * 2 ** Math.min(attempts, 8));
          await this.db.query(`UPDATE sheet_sync_outbox SET attempts=$2,next_attempt_at=now()+($3::int*interval '1 second'),last_error=$4 WHERE id=$1`, [event.id, attempts, delay, error instanceof Error ? error.message.slice(0, 1000) : 'Lỗi đồng bộ']);
          this.logger.warn(`Sheets event ${event.id} chờ thử lại: ${error instanceof Error ? error.message : 'lỗi không rõ'}`);
        }
      }
    } catch (error) {
      this.logger.warn(`Không đọc được hàng đợi Sheets: ${error instanceof Error ? error.message : 'lỗi không rõ'}`);
    } finally { this.running = false; }
  }
}
