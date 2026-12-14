import EventEmitter from "events";
import os from "os";

type TranscodeTask = {
  id: string;
  run: () => Promise<void>;
  cancel: () => void;
};

class MediaTaskQueue extends EventEmitter {
  private readonly label: string;
  private maxConcurrency: number;
  private runningCount: number = 0;
  private queue: TranscodeTask[] = [];

  constructor(label: string, maxConcurrency = 2) {
    super();
    this.label = label;
    this.maxConcurrency = Math.max(1, maxConcurrency);
    this.setMaxListeners(100);
  }

  public enqueue(
    id: string,
    run: () => Promise<void>,
    cancel: () => void
  ): Promise<void> {
    return new Promise((resolve, reject) => {
      const task: TranscodeTask = {
        id,
        run: async () => {
          try {
            await run();
            resolve();
          } catch (err) {
            reject(err);
          }
        },
        cancel,
      };

      this.queue.push(task);
      this.processNext();
    });
  }

  public cancel(id: string) {
    const index = this.queue.findIndex((t) => t.id === id);
    if (index !== -1) {
      const [removed] = this.queue.splice(index, 1);
      removed.cancel();
      return;
    }
    this.emit(`cancel_${id}`);
  }

  private async processNext() {
    if (this.runningCount >= this.maxConcurrency || this.queue.length === 0) {
      return;
    }

    const task = this.queue.shift();
    if (!task) return;

    this.runningCount++;
    console.log(
      `[${this.label}] Starting task ${task.id}. Active: ${this.runningCount}/${this.maxConcurrency}, Queued: ${this.queue.length}`
    );

    const onCancel = () => {
      task.cancel();
    };
    this.once(`cancel_${task.id}`, onCancel);

    try {
      await task.run();
    } finally {
      this.removeListener(`cancel_${task.id}`, onCancel);
      this.runningCount--;
      this.processNext();
    }
  }
}

const cpuCount = Math.max(1, os.cpus()?.length || 2);
const transcodeConcurrency = Math.max(2, Math.min(4, cpuCount - 1));

// Heavy CPU-bound transcoding lane
export const videoTranscodeQueue = new MediaTaskQueue(
  "video-transcode",
  transcodeConcurrency
);

// Fast I/O-bound stream-copy remuxing lane (never waits behind heavy transcodes)
export const videoRemuxQueue = new MediaTaskQueue("video-remux", 4);
